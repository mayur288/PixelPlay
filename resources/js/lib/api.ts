export class ApiError extends Error {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
        this.name = 'ApiError';
    }
}

async function parseError(response: Response): Promise<string> {
    try {
        const body = (await response.json()) as {
            message?: string;
            detail?: string;
            error?: string;
        };
        return body.message ?? body.detail ?? body.error ?? response.statusText;
    } catch {
        return response.statusText;
    }
}

export async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
    const headers = new Headers(init?.headers);
    headers.set('Accept', 'application/json');

    const response = await fetch(path, {
        ...init,
        headers,
    });

    if (!response.ok) {
        throw new ApiError(await parseError(response), response.status);
    }

    return response.json() as Promise<T>;
}

export async function uploadImage(file: File) {
    const form = new FormData();
    form.append('image', file);
    return apiJson<import('@/types/api').UploadedImage>('/api/images', {
        method: 'POST',
        body: form,
    });
}

export function imageDownloadUrl(imageId: string) {
    return `/api/images/${imageId}/download`;
}

export function jobDownloadUrl(jobId: string) {
    return `/api/jobs/${jobId}/download`;
}
