use laravel::config::filesystems::{Filesystems, LocalDisk};
use laravel::config::{self, Env};

#[config::section]
fn filesystems(env: &Env) -> Filesystems {
    let mut filesystems = Filesystems::from_env(env);

    let root: String = env
        .get("IMAGE_STORAGE_ROOT")
        .unwrap_or_else(|| "storage/app/images".into());

    filesystems.add_disk("images", LocalDisk::new(root));

    filesystems
}