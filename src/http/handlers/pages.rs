//! Inertia pages.

use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

pub async fn playground() -> Page {
    inertia::render("Playground", props! {})
}

pub async fn process(Params(operation): Params<String>) -> Page {
    inertia::render("Process", props! { operation })
}

pub async fn result(Params(job_id): Params<String>) -> Page {
    inertia::render("Result", props! { job_id })
}

pub async fn history() -> Page {
    inertia::render("History", props! {})
}
