use laravel::config::Section;

#[derive(Debug, Clone, Section)]
pub struct Sentry {
    #[env("SENTRY_DSN")]
    pub dsn: Option<String>,
}

#[derive(Debug, Clone, Section)]
pub struct ImageWorker {
    #[env("IMAGE_WORKER_URL", default = "http://127.0.0.1:8090")]
    pub url: String,
}
