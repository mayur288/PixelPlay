use app::models::{Image, JobStatus, ProcessingJob};
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_api_health_endpoint_is_available(app: Application) {
    app.get("/api/health")
        .await
        .assert_ok()
        .assert_json(json!({
            "status": "ok",
            "service": "pixelplay-api",
        }));
}

#[laravel::test]
async fn jobs_index_supports_pagination_and_filters(app: Application) -> laravel::Result<()> {
    let image = create!(Image {
        original_filename: "demo.png",
        storage_path: "uploads/demo.png",
        mime_type: "image/png",
        file_size: 128,
        width: Some(64),
        height: Some(64),
    })
    .await?;

    create!(ProcessingJob {
        image: &image,
        operation: "compress",
        parameters: json!({ "quality": 80 }),
        status: JobStatus::Completed,
    })
    .await?;

    create!(ProcessingJob {
        image: &image,
        operation: "resize",
        parameters: json!({ "width": 32 }),
        status: JobStatus::Failed,
    })
    .await?;

    create!(ProcessingJob {
        image: &image,
        operation: "metadata",
        parameters: json!({}),
        status: JobStatus::Completed,
    })
    .await?;

    app.get("/api/jobs?per_page=2&page=1")
        .await
        .assert_ok()
        .assert_json_path("per_page", 2)
        .assert_json_path("total", 3)
        .assert_json_path("last_page", 2)
        .assert_json_count_at("data", 2);

    app.get("/api/jobs?operation=compress")
        .await
        .assert_ok()
        .assert_json_path("total", 1)
        .assert_json_path("data.0.operation", "compress");

    app.get("/api/jobs?operation=metadata&status=completed")
        .await
        .assert_ok()
        .assert_json_path("total", 1)
        .assert_json_path("data.0.operation", "metadata");

    Ok(())
}