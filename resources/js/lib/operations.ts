import type { ImageOperation, OperationParams } from '@/types/api';
import { Crop, Info, Maximize2, Minimize2, RefreshCw, Shrink } from 'lucide-react';

export type OperationOption = {
    id: ImageOperation;
    label: string;
    description: string;
    icon: typeof Minimize2;
};

export const OPERATIONS: OperationOption[] = [
    { id: 'compress', label: 'Compress', description: 'Reduce file size with quality control', icon: Minimize2 },
    { id: 'convert', label: 'Convert', description: 'Change format to JPEG, PNG, or WebP', icon: RefreshCw },
    { id: 'crop', label: 'Crop', description: 'Crop to a rectangle', icon: Crop },
    { id: 'resize', label: 'Resize', description: 'Change width and height', icon: Maximize2 },
    { id: 'thumbnail', label: 'Thumbnail', description: 'Create a smaller preview image', icon: Shrink },
    { id: 'metadata', label: 'Metadata', description: 'Read width, height, format, and size', icon: Info },
];

export const defaultParams: Record<ImageOperation, OperationParams> = {
    compress: { quality: 85 },
    convert: { format: 'webp' },
    crop: { x: 0, y: 0, width: 200, height: 200 },
    resize: { width: 800, preserve_aspect: true },
    thumbnail: { max_size: 256 },
    metadata: {},
};

const aliases: Record<string, ImageOperation> = {
    generate_thumbnail: 'thumbnail',
    extract_metadata: 'metadata',
    image_metadata: 'metadata',
    get_image_metadata: 'metadata',
    read_image_metadata: 'metadata',
};

export function normalizeOperation(id: string): string {
    return aliases[id] ?? id;
}

export function operationLabel(id: string) {
    const normalized = normalizeOperation(id);
    return OPERATIONS.find((item) => item.id === normalized)?.label ?? id.replaceAll('_', ' ');
}

export function processUrl(id: string) {
    return `/process/${normalizeOperation(id)}`;
}

export function isImageOperation(value: string): value is ImageOperation {
    return OPERATIONS.some((item) => item.id === value);
}

export function formatBytes(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDuration(ms: number | null) {
    if (ms == null) return '—';
    if (ms < 1000) return `${ms} ms`;
    return `${(ms / 1000).toFixed(2)} s`;
}
