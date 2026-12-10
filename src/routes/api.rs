use laravel::http::middleware::LimitUploads;
use laravel::prelude::*;

use crate::http::handlers::{health, images, internal, jobs};

pub fn routes(route: &mut Router) {
    route.get("/health", health::show);

    route
        .post("/images", images::store)
        .middleware(LimitUploads::megabytes(12));

    route.get("/images/{image}", images::show);
    route.get("/images/{image}/download", images::download);
    route.post("/images/{image}/process", images::process);

    route.get("/jobs", jobs::index);
    route.get("/jobs/{processing_job}", jobs::show);
    route.get("/jobs/{processing_job}/download", jobs::download);

    route.post("/internal/processing-history", internal::processing_history);
}