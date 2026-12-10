//! Processing job model.

use laravel::model::{BelongsTo, model};
use laravel::prelude::*;
use laravel::str::Uuid;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};
use serde_json::Value as JsonValue;

use crate::models::Image;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum JobStatus {
    Pending,
    Processing,
    Completed,
    Failed,
}

#[model]
pub struct ProcessingJob {
    pub id: Uuid,
    pub image_id: Uuid,
    pub operation: String,
    pub parameters: JsonValue,
    #[default]
    pub status: JobStatus,
    pub output_path: Option<String>,
    pub output_size: Option<i64>,
    pub output_format: Option<String>,
    pub output_width: Option<i32>,
    pub output_height: Option<i32>,
    pub processing_time_ms: Option<i64>,
    pub error_message: Option<String>,
    pub completed_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub image: BelongsTo<Image>,
}