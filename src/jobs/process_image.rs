//! Process-image queue job.

use laravel::config::Section;
use laravel::model::update;
use crate::config::services::ImageWorker;
use laravel::queue::{Queueable, job};
use laravel::str::Uuid;
use serde_json::Value;

use crate::models::{Image, JobStatus, ProcessingJob};
use crate::services::{ImageWorkerClient, is_metadata};

#[derive(Queueable)]
pub struct ProcessImage {
    pub processing_job_id: Uuid,
}

#[job]
impl ProcessImage {
    async fn handle(self, worker: Section<ImageWorker>) -> laravel::Result<()> {
        let mut job = ProcessingJob::find_or_fail(self.processing_job_id).await?;
        let image = Image::find_or_fail(job.image_id).await?;

        update!(job { status: JobStatus::Processing }).await?;

        let outcome = if is_metadata(&job.operation) {
            ImageWorkerClient::read_metadata(&worker, &image)
                .await
                .map_err(|error| error.to_string())
        } else {
            ImageWorkerClient::process_image(
                &worker,
                job.id,
                &image,
                &job.operation,
                &job.parameters,
            )
            .await
            .map_err(|error| error.to_string())
        };

        match outcome {
            Ok(result) => apply_success(&mut job, &image, &result).await?,
            Err(message) => {
                update!(job {
                    status: JobStatus::Failed,
                    error_message: Some(message),
                    completed_at: Some(laravel::now()),
                })
                .await?;
            }
        }

        Ok(())
    }
}

async fn apply_success(
    job: &mut ProcessingJob,
    image: &Image,
    result: &Value,
) -> laravel::Result<()> {
    if is_metadata(&job.operation) {
        let mut width = json_i32(result, "output_width")
            .or_else(|| json_pointer_i32(result, "/metadata/width"));
        let mut height = json_i32(result, "output_height")
            .or_else(|| json_pointer_i32(result, "/metadata/height"));

        if width.is_some() || height.is_some() {
            let mut image = image.clone();
            update!(image {
                width: width.take().or(image.width),
                height: height.take().or(image.height),
            })
            .await?;
        }

        let parameters = merge_metadata_parameters(&job.parameters, result);

        update!(job {
            status: JobStatus::Completed,
            parameters,
            output_path: json_string(result, "output_path"),
            output_size: json_i64(result, "output_size"),
            output_format: json_string(result, "output_format"),
            output_width: json_i32(result, "output_width")
                .or_else(|| json_pointer_i32(result, "/metadata/width")),
            output_height: json_i32(result, "output_height")
                .or_else(|| json_pointer_i32(result, "/metadata/height")),
            processing_time_ms: json_i64(result, "processing_time_ms"),
            error_message: None,
            completed_at: Some(laravel::now()),
        })
        .await?;

        return Ok(());
    }

    update!(job {
        status: JobStatus::Completed,
        output_path: json_string(result, "output_path"),
        output_size: json_i64(result, "output_size"),
        output_format: json_string(result, "output_format"),
        output_width: json_i32(result, "output_width"),
        output_height: json_i32(result, "output_height"),
        processing_time_ms: json_i64(result, "processing_time_ms"),
        error_message: None,
        completed_at: Some(laravel::now()),
    })
    .await
}

fn merge_metadata_parameters(existing: &Value, result: &Value) -> Value {
    let mut parameters = match existing {
        Value::Object(map) => Value::Object(map.clone()),
        _ => Value::Object(serde_json::Map::new()),
    };

    if let Some(metadata) = result.get("metadata") {
        if let Value::Object(map) = &mut parameters {
            map.insert("metadata".into(), metadata.clone());
        }
    }

    parameters
}

fn json_string(value: &Value, field: &str) -> Option<String> {
    value
        .get(field)
        .and_then(|entry| entry.as_str())
        .map(str::to_owned)
}

fn json_i64(value: &Value, field: &str) -> Option<i64> {
    value.get(field).and_then(|entry| entry.as_i64())
}

fn json_i32(value: &Value, field: &str) -> Option<i32> {
    json_i64(value, field).and_then(|entry| i32::try_from(entry).ok())
}

fn json_pointer_i32(value: &Value, pointer: &str) -> Option<i32> {
    value
        .pointer(pointer)
        .and_then(|entry| entry.as_i64())
        .and_then(|entry| i32::try_from(entry).ok())
}