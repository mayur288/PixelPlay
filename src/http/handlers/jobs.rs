//! Jobs API.

use laravel::pagination::Paginator;
use laravel::prelude::*;
use laravel::storage;

use crate::models::{Image, JobStatus, ProcessingJob};
use crate::services::{download_name, normalize_operation};

#[laravel::query]
pub struct JobIndexQuery {
    pub operation: Option<String>,
    pub status: Option<JobStatus>,
    #[default = 10]
    #[validate(min_value(1), max_value(100))]
    pub per_page: u64,
}

pub async fn index(
    Query(filters): Query<JobIndexQuery>,
) -> laravel::Result<Json<Paginator<ProcessingJob>>> {
    let mut query = ProcessingJob::query()
        .filter(filters.status.map(|status| ProcessingJob::status.eq(status)))
        .order_by(ProcessingJob::created_at.desc());

    if let Some(operation) = filters.operation.as_deref() {
        let values = related_operations(operation);
        query = query.filter(ProcessingJob::operation.is_in(values));
    }

    let jobs = query.paginate(filters.per_page).await?.with_query_string();

    Ok(Json(jobs))
}

pub async fn show(job: ProcessingJob) -> Json<ProcessingJob> {
    Json(job)
}

pub async fn download(job: ProcessingJob) -> laravel::Result<impl IntoResponse> {
    if !matches!(job.status, JobStatus::Completed) {
        laravel::abort!(409, "job has not completed yet");
    }

    let Some(output_path) = job.output_path.as_deref() else {
        laravel::abort!(404, "processed output is not available");
    };

    let image = Image::find_or_fail(job.image_id).await?;
    let filename = download_name(&image.original_filename, &job.operation, output_path);

    Ok(storage::disk("images")?
        .download(output_path)?
        .name(&filename))
}

fn related_operations(operation: &str) -> Vec<String> {
    match normalize_operation(operation).as_str() {
        "thumbnail" => vec!["thumbnail".into(), "generate_thumbnail".into()],
        "metadata" => vec![
            "metadata".into(),
            "extract_metadata".into(),
            "image_metadata".into(),
            "get_image_metadata".into(),
            "read_image_metadata".into(),
        ],
        other => vec![other.to_string()],
    }
}
