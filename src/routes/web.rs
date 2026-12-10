use laravel::prelude::*;

use crate::http::handlers::pages;

pub fn routes(route: &mut Router) {
    route.get("/", pages::playground);
    route.get("/process/{operation}", pages::process);
    route.get("/result/{job_id}", pages::result);
    route.get("/history", pages::history);

    route.fallback(async || laravel::abort(404));
}
