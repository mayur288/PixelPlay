//! Images API.

use laravel::config::Section;
use crate::config::services::ImageWorker;
use laravel::http::UploadedFile;
use laravel::model::create;
use laravel::prelude::*;
use laravel::storage;
use serde_json::Value as JsonValue;

use crate::jobs::ProcessImage;
use crate::models::{Image, JobStatus, ProcessingJob};
use crate::services::{normalize_operation, upload_image};

#[laravel::input]
#[validate(anyone)]
pub struct StoreImage {
    #[validate(required, image, max_kilobytes(10240))]
    pub image: UploadedFile,
}

#[laravel::input]
#[validate(anyone)]
pub struct ProcessRequest {
    #[validate(required)]
    pub operation: String,
    pub parameters: Option<JsonValue>,
}

pub async fn store(
    worker: Section<ImageWorker>,
    Valid(input): Valid<StoreImage>,
) -> laravel::Result<Json<Image>> {
    let image = upload_image(input.image, worker).await?;
    Ok(Json(image))
}

pub async fn show(image: Image) -> Json<Image> {
    Json(image)
}

pub async fn download(image: Image) -> laravel::Result<impl IntoResponse> {
    Ok(storage::disk("images")?
        .download(&image.storage_path)?
        .name(&image.original_filename))
}

pub async fn process(
    image: Image,
    Valid(input): Valid<ProcessRequest>,
) -> laravel::Result<Json<ProcessingJob>> {
    let parameters = input.parameters.unwrap_or_else(|| JsonValue::Object(Default::default()));
    let operation = normalize_operation(&input.operation);

    let job = create!(ProcessingJob {
        image: &image,
        operation,
        parameters,
        status: JobStatus::Pending,
    })
    .await?;

    ProcessImage {
        processing_job_id: job.id,
    }
    .dispatch()
    .await?;

    Ok(Json(job))
}