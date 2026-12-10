//! Internal history callback.

use std::str::FromStr;

use laravel::model::create;
use laravel::prelude::*;
use laravel::str::Uuid;
use serde_json::Value as JsonValue;

use crate::models::{Image, JobStatus, ProcessingJob};
use crate::services::normalize_operation;

#[laravel::input]
#[validate(anyone)]
pub struct SaveHistoryRequest {
    pub source: Option<String>,
    #[validate(required)]
    pub operation: String,
    pub image_path: Option<String>,
    pub image_id: Option<String>,
    pub parameters: Option<JsonValue>,
    #[validate(required)]
    pub status: String,
    pub output_path: Option<String>,
    pub output_size: Option<i64>,
    pub output_format: Option<String>,
    pub output_width: Option<i32>,
    pub output_height: Option<i32>,
    pub processing_time_ms: Option<i64>,
    pub metadata: Option<JsonValue>,
    pub error: Option<String>,
}

pub async fn processing_history(
    Valid(input): Valid<SaveHistoryRequest>,
) -> laravel::Result<Json<ProcessingJob>> {
    let image = resolve_image(input.image_id.as_deref(), input.image_path.as_deref()).await?;

    let mut parameters = input.parameters.unwrap_or_else(|| JsonValue::Object(Default::default()));
    if let Some(metadata) = input.metadata {
        if let JsonValue::Object(map) = &mut parameters {
            map.insert("metadata".into(), metadata);
        }
    }
    if let Some(source) = input.source {
        if let JsonValue::Object(map) = &mut parameters {
            map.insert("source".into(), JsonValue::String(source));
        }
    }

    let status = parse_status(&input.status);
    let completed_at = if matches!(status, JobStatus::Completed | JobStatus::Failed) {
        Some(laravel::now())
    } else {
        None
    };

    let job = create!(ProcessingJob {
        image: &image,
        operation: normalize_operation(&input.operation),
        parameters,
        status,
        output_path: input.output_path,
        output_size: input.output_size,
        output_format: input.output_format,
        output_width: input.output_width,
        output_height: input.output_height,
        processing_time_ms: input.processing_time_ms,
        error_message: input.error,
        completed_at,
    })
    .await?;

    Ok(Json(job))
}

fn parse_status(raw: &str) -> JobStatus {
    match raw {
        "processing" => JobStatus::Processing,
        "completed" => JobStatus::Completed,
        "failed" => JobStatus::Failed,
        _ => JobStatus::Pending,
    }
}

async fn resolve_image(image_id: Option<&str>, image_path: Option<&str>) -> laravel::Result<Image> {
    if let Some(id) = image_id {
        let Ok(uuid) = Uuid::from_str(id) else {
            laravel::abort!(422, "image_id is not a valid UUID");
        };
        return Image::find_or_fail(uuid).await;
    }

    if let Some(path) = image_path {
        return Image::query()
            .filter(Image::storage_path.eq(path))
            .first_or_fail()
            .await;
    }

    laravel::abort!(422, "image_id or image_path is required");
}