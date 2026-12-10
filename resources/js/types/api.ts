export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export type UploadedImage = {
    id: string;
    original_filename: string;
    storage_path: string;
    mime_type: string;
    file_size: number;
    width: number | null;
    height: number | null;
    created_at: string;
    updated_at: string;
};

export type ProcessingJob = {
    id: string;
    image_id: string;
    operation: string;
    parameters: Record<string, unknown>;
    status: JobStatus;
    output_path: string | null;
    output_size: number | null;
    output_format: string | null;
    output_width: number | null;
    output_height: number | null;
    processing_time_ms: number | null;
    error_message: string | null;
    completed_at: string | null;
    created_at: string;
    updated_at: string;
};

export type ImageOperation = 'compress' | 'convert' | 'crop' | 'resize' | 'thumbnail' | 'metadata';

export type OperationParams = {
    quality?: number;
    format?: string;
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    preserve_aspect?: boolean;
    max_size?: number;
};

export type Paginated<T> = {
    current_page: number;
    data: T[];
    first_page_url: string | null;
    from: number | null;
    last_page: number;
    last_page_url: string | null;
    next_page_url: string | null;
    path: string;
    per_page: number;
    prev_page_url: string | null;
    to: number | null;
    total: number;
};
