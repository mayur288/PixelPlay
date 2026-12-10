import ParamsForm from '@/components/ParamsForm';
import AppLayout from '@/layouts/AppLayout';
import { apiJson, uploadImage } from '@/lib/api';
import { defaultParams, formatBytes, isImageOperation, operationLabel } from '@/lib/operations';
import type { ImageOperation, OperationParams, ProcessingJob, UploadedImage } from '@/types/api';
import { Link, router } from '@inertiajs/react';
import { ArrowLeft, FileImage, Loader2, Upload } from 'lucide-react';
import type { ChangeEvent, DragEvent } from 'react';
import { useCallback, useEffect, useState } from 'react';

type Props = {
    operation: string;
};

function isTerminal(status: ProcessingJob['status']) {
    return status === 'completed' || status === 'failed';
}

export default function Process({ operation: requestedOperation }: Props) {
    const operation: ImageOperation = isImageOperation(requestedOperation)
        ? requestedOperation
        : 'compress';
    const [dragOver, setDragOver] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [image, setImage] = useState<UploadedImage | null>(null);
    const [localPreview, setLocalPreview] = useState<string | null>(null);
    const [params, setParams] = useState<OperationParams>({ ...defaultParams[operation] });
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        setParams({ ...defaultParams[operation] });
    }, [operation]);

    useEffect(() => {
        return () => {
            if (localPreview) URL.revokeObjectURL(localPreview);
        };
    }, [localPreview]);

    const handleFile = useCallback(async (file: File) => {
        if (!file.type.startsWith('image/')) {
            setError('Please choose an image file.');
            return;
        }

        setError(null);
        setUploading(true);
        setLocalPreview((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return URL.createObjectURL(file);
        });

        try {
            const uploaded = await uploadImage(file);
            setImage(uploaded);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Upload failed');
            setImage(null);
        } finally {
            setUploading(false);
        }
    }, []);

    const onDrop = (event: DragEvent) => {
        event.preventDefault();
        setDragOver(false);
        const file = event.dataTransfer.files.item(0);
        if (file) void handleFile(file);
    };

    const onFileInput = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.item(0);
        if (file) void handleFile(file);
        event.target.value = '';
    };

    const updateParam = <K extends keyof OperationParams>(key: K, value: OperationParams[K]) => {
        setParams((prev) => ({ ...prev, [key]: value }));
    };

    const pollJob = async (jobId: string): Promise<ProcessingJob> => {
        for (;;) {
            const current = await apiJson<ProcessingJob>(`/api/jobs/${jobId}`);
            if (isTerminal(current.status)) return current;
            await new Promise((resolve) => setTimeout(resolve, 800));
        }
    };

    const runProcess = async () => {
        if (!image) return;
        setProcessing(true);
        setError(null);

        try {
            const started = await apiJson<ProcessingJob>(`/api/images/${image.id}/process`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ operation, parameters: params }),
            });
            const finished = await pollJob(started.id);
            if (finished.status === 'failed') {
                setError(finished.error_message ?? 'Processing failed');
                return;
            }
            router.visit(`/result/${finished.id}`);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Processing failed');
        } finally {
            setProcessing(false);
        }
    };

    const busy = uploading || processing;

    return (
        <AppLayout title={operationLabel(operation)}>
            <div className="mx-auto flex max-w-3xl flex-col gap-6">
                <Link href="/" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:text-deep">
                    <ArrowLeft className="size-4" aria-hidden />
                    All operations
                </Link>

                {error && (
                    <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>
                )}

                {!image && (
                    <div
                        onDragOver={(e) => {
                            e.preventDefault();
                            setDragOver(true);
                        }}
                        onDragLeave={() => setDragOver(false)}
                        onDrop={onDrop}
                        className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-16 text-center transition ${
                            dragOver ? 'border-primary bg-sage/60' : 'border-sage bg-card'
                        }`}
                    >
                        <Upload className="mb-4 size-10 text-primary" aria-hidden />
                        <p className="text-sm font-medium text-ink">Upload an image for {operationLabel(operation)}</p>
                        <p className="mt-1 text-xs text-ink/60">PNG, JPEG, WebP, GIF — up to 10 MB</p>
                        <label className="mt-6 cursor-pointer rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-deep">
                            Choose file
                            <input type="file" accept="image/*" className="sr-only" onChange={onFileInput} />
                        </label>
                        {uploading && (
                            <p className="mt-4 flex items-center gap-2 text-sm text-ink/70">
                                <Loader2 className="size-4 animate-spin" aria-hidden />
                                Uploading…
                            </p>
                        )}
                    </div>
                )}

                {image && (
                    <>
                        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-sage bg-card p-4">
                            {localPreview && (
                                <img
                                    src={localPreview}
                                    alt={image.original_filename}
                                    className="size-20 rounded-lg border border-sage object-cover"
                                />
                            )}
                            <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                    <FileImage className="size-4 text-primary" aria-hidden />
                                    <p className="truncate font-medium text-ink">{image.original_filename}</p>
                                </div>
                                <p className="mt-1 text-xs text-ink/60">
                                    {formatBytes(image.file_size)}
                                    {image.width && image.height ? ` · ${image.width}×${image.height}` : ''}
                                </p>
                            </div>
                            <label className="cursor-pointer rounded-lg border border-sage px-3 py-2 text-sm font-medium text-ink hover:bg-sage">
                                Replace
                                <input type="file" accept="image/*" className="sr-only" onChange={onFileInput} />
                            </label>
                        </div>

                        <div className="rounded-xl border border-sage bg-card p-5">
                            <h2 className="mb-4 text-sm font-semibold text-ink">Parameters</h2>
                            <ParamsForm operation={operation} params={params} onChange={updateParam} />
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => void runProcess()}
                                className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-medium text-white hover:bg-deep disabled:opacity-60 sm:w-auto"
                            >
                                {processing ? (
                                    <>
                                        <Loader2 className="size-4 animate-spin" aria-hidden />
                                        Processing…
                                    </>
                                ) : (
                                    `Run ${operationLabel(operation)}`
                                )}
                            </button>
                        </div>
                    </>
                )}
            </div>
        </AppLayout>
    );
}
