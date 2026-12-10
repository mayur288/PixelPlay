//! Image worker HTTP client.

use crate::config::services::ImageWorker;
use laravel::http::client::{self, Error as ClientError};
use laravel::str::Uuid;
use serde_json::{Value, json};

use crate::models::Image;

pub struct ImageWorkerClient;

impl ImageWorkerClient {
    pub async fn process_image(
        worker: &ImageWorker,
        processing_job_id: Uuid,
        image: &Image,
        operation: &str,
        parameters: &Value,
    ) -> laravel::Result<Value> {
        let url = format!(
            "{}/internal/process-image",
            worker.url.trim_end_matches('/')
        );

        let payload = json!({
            "job_id": processing_job_id.to_string(),
            "image_id": image.id.to_string(),
            "operation": operation,
            "parameters": parameters,
            "source_path": image.storage_path,
        });

        Self::post_json(&url, payload).await
    }

    pub async fn read_metadata(worker: &ImageWorker, image: &Image) -> laravel::Result<Value> {
        let url = format!(
            "{}/internal/image-metadata",
            worker.url.trim_end_matches('/')
        );

        let payload = json!({
            "image_id": image.id.to_string(),
            "source_path": image.storage_path,
        });

        Self::post_json(&url, payload).await
    }

    async fn post_json(url: &str, payload: Value) -> laravel::Result<Value> {
        match client::post(url).json(payload).await {
            Ok(response) if response.successful() => Ok(response.json()?),
            Ok(response) => {
                let body: Value = response.json().unwrap_or_else(|_| json!({}));
                let detail = body
                    .get("detail")
                    .or_else(|| body.get("error"))
                    .and_then(|value| value.as_str())
                    .unwrap_or("image worker request failed");

                Err(laravel::Error::msg(detail))
            }
            Err(ClientError::Status(response)) => {
                let body: Value = response.json().unwrap_or_else(|_| json!({}));
                let detail = body
                    .get("detail")
                    .or_else(|| body.get("error"))
                    .and_then(|value| value.as_str())
                    .unwrap_or("image worker request failed");

                Err(laravel::Error::msg(detail))
            }
            Err(error) => Err(error.into()),
        }
    }
}