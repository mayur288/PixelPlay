//! Operation helpers.

use std::path::Path;

pub fn clean_filename(name: &str) -> String {
    let stem = Path::new(name)
        .file_stem()
        .and_then(|value| value.to_str())
        .unwrap_or("image");

    let mut cleaned = String::with_capacity(stem.len());
    let mut previous_dash = false;
    for ch in stem.chars() {
        let ok = ch.is_ascii_alphanumeric() || matches!(ch, '.' | '_' | '-');
        if ok {
            cleaned.push(ch.to_ascii_lowercase());
            previous_dash = ch == '-';
        } else if !previous_dash {
            cleaned.push('-');
            previous_dash = true;
        }
    }

    let trimmed = cleaned.trim_matches(|ch| matches!(ch, '-' | '_' | '.'));
    let truncated: String = trimmed.chars().take(48).collect();
    if truncated.is_empty() {
        "image".into()
    } else {
        truncated
    }
}

pub fn normalize_operation(operation: &str) -> String {
    match operation.to_ascii_lowercase().replace('-', "_").as_str() {
        "generate_thumbnail" => "thumbnail".into(),
        "extract_metadata" | "image_metadata" | "get_image_metadata" | "read_image_metadata" => {
            "metadata".into()
        }
        other => other.to_string(),
    }
}

pub fn is_metadata(operation: &str) -> bool {
    normalize_operation(operation) == "metadata"
}

pub fn download_name(original_filename: &str, operation: &str, output_path: &str) -> String {
    let stem = Path::new(original_filename)
        .file_stem()
        .and_then(|value| value.to_str())
        .unwrap_or("image");
    let extension = Path::new(output_path)
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or("bin");
    let op = normalize_operation(operation);
    format!("{stem}-{op}.{extension}")
}
