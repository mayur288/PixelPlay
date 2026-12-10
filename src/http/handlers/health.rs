use laravel::prelude::*;
use serde_json::json;

pub async fn show() -> Json<serde_json::Value> {
    Json(json!({
        "status": "ok",
        "service": "pixelplay-api",
    }))
}