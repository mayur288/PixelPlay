//! Image upload helper.

use laravel::config::Section;
use crate::config::services::ImageWorker;
use laravel::http::UploadedFile;
use laravel::model::{create, update};
use laravel::storage;

use crate::models::Image;
use crate::services::{ImageWorkerClient, clean_filename};

pub async fn upload_image(
    file: UploadedFile,
    worker: Section<ImageWorker>,
) -> laravel::Result<Image> {
    let id = laravel::str::uuid();
    let extension = file.extension().unwrap_or("jpg");
    let original_filename = file.client_name().to_owned();
    let stem = clean_filename(&original_filename);
    let stored_name = format!("{id}-{stem}.{extension}");

    let storage_path = file
        .store_as("uploads", &stored_name)
        .disk("images")
        .await?;

    let disk = storage::disk("images")?;
    let file_size = i64::try_from(disk.size(&storage_path).await?)
        .map_err(|_| laravel::Error::msg("uploaded file size exceeds i64 range"))?;
    let mime_type = disk
        .mime_type(&storage_path)
        .await?
        .unwrap_or_else(|| "application/octet-stream".into());

    let mut image = create!(Image {
        id,
        original_filename,
        storage_path,
        mime_type,
        file_size,
        width: None,
        height: None,
    })
    .await?;

    if let Ok(metadata) = ImageWorkerClient::read_metadata(&worker, &image).await {
        let width = metadata
            .get("output_width")
            .or_else(|| metadata.pointer("/metadata/width"))
            .and_then(|value| value.as_i64())
            .map(|value| value as i32);
        let height = metadata
            .get("output_height")
            .or_else(|| metadata.pointer("/metadata/height"))
            .and_then(|value| value.as_i64())
            .map(|value| value as i32);

        if width.is_some() || height.is_some() {
            update!(image {
                width,
                height,
            })
            .await?;
        }
    }

    Ok(image)
}