import AppLayout from '@/layouts/AppLayout';
import { apiJson, imageDownloadUrl, jobDownloadUrl } from '@/lib/api';
import {
    formatBytes,
    formatDuration,
    normalizeOperation,
    operationLabel,
    processUrl,
} from '@/lib/operations';
import type { ProcessingJob, UploadedImage } from '@/types/api';
import { Link } from '@inertiajs/react';
import { ArrowLeft, CheckCircle2, Download, Loader2, RotateCcw, XCircle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

type Props = {
    job_id: string;
};

function SummaryRow({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex items-start justify-between gap-4 border-b border-sage py-3 text-sm last:border-0">
            <span className="text-ink/60">{label}</span>
            <span className="text-right font-medium text-ink">{value}</span>
        </div>
    );
}

function DetailRow({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-ink/55">{label}</span>
            <span className="font-medium text-ink">{value}</span>
        </div>
    );
}

type PreviewPanelProps = {
    title: string;
    src: string | null;
    downloadHref: string | null;
    downloadLabel: string;
    filename: string;
    size: string;
    dimensions: string;
    format: string;
};

function PreviewPanel({
    title,
    src,
    downloadHref,
    downloadLabel,
    filename,
    size,
    dimensions,
    format,
}: PreviewPanelProps) {
    return (
        <div className="flex flex-col rounded-xl border border-sage bg-card">
            <div className="flex items-center justify-between gap-2 border-b border-sage px-4 py-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink/50">{title}</p>
                <p className="truncate text-xs text-ink/55">{filename}</p>
            </div>

            <div className="flex min-h-64 items-center justify-center bg-cream p-5">
                {src ? (
                    <img src={src} alt={`${title} preview`} className="max-h-80 max-w-full object-contain" />
                ) : (
                    <span className="text-sm text-ink/40">No preview</span>
                )}
            </div>

            <div className="flex flex-col gap-2.5 border-t border-sage px-4 py-4">
                <DetailRow label="Dimensions" value={dimensions} />
                <DetailRow label="File size" value={size} />
                <DetailRow label="Format" value={format} />
            </div>

            <div className="border-t border-sage px-4 py-3">
                {downloadHref ? (
                    <a
                        href={downloadHref}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-deep"
                    >
                        <Download className="size-4" aria-hidden />
                        {downloadLabel}
                    </a>
                ) : (
                    <p className="rounded-lg bg-cream px-3 py-2 text-center text-sm text-ink/45">
                        Download unavailable
                    </p>
                )}
            </div>
        </div>
    );
}

function sizeDelta(before: number, after: number | null) {
    if (after == null) return '—';
    const delta = after - before;
    if (delta === 0) return 'No change';
    const sign = delta < 0 ? '−' : '+';
    const pct = before > 0 ? ` (${sign}${((Math.abs(delta) / before) * 100).toFixed(1)}%)` : '';
    return `${sign}${formatBytes(Math.abs(delta))}${pct}`;
}

export default function Result({ job_id }: Props) {
    const [job, setJob] = useState<ProcessingJob | null>(null);
    const [image, setImage] = useState<UploadedImage | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;

        async function load() {
            setLoading(true);
            setError(null);
            try {
                const loadedJob = await apiJson<ProcessingJob>(`/api/jobs/${job_id}`);
                if (cancelled) return;
                setJob(loadedJob);
                const loadedImage = await apiJson<UploadedImage>(`/api/images/${loadedJob.image_id}`);
                if (cancelled) return;
                setImage(loadedImage);
            } catch (err) {
                if (!cancelled) {
                    setError(err instanceof Error ? err.message : 'Could not load result');
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        void load();
        return () => {
            cancelled = true;
        };
    }, [job_id]);

    const isMetadata = useMemo(() => normalizeOperation(job?.operation ?? '') === 'metadata', [job]);

    const originalUrl = image ? imageDownloadUrl(image.id) : null;
    const processedUrl =
        job && job.status === 'completed' && job.output_path && !isMetadata ? jobDownloadUrl(job.id) : null;

    const metadata = useMemo(() => {
        const value = job?.parameters?.metadata;
        return value && typeof value === 'object' ? value : null;
    }, [job]);

    const parameterSummary = useMemo(() => {
        if (!job) return [];
        return Object.entries(job.parameters)
            .filter(([key]) => key !== 'metadata' && key !== 'source')
            .map(([key, value]) => `${key}: ${String(value)}`);
    }, [job]);

    if (loading) {
        return (
            <AppLayout title="Result">
                <p className="flex items-center gap-2 text-sm text-ink/70">
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    Loading result…
                </p>
            </AppLayout>
        );
    }

    if (error || !job || !image) {
        return (
            <AppLayout title="Result">
                <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                    {error ?? 'Result not found'}
                </p>
                <Link href="/" className="mt-4 inline-flex text-sm font-medium text-primary hover:text-deep">
                    Back to playground
                </Link>
            </AppLayout>
        );
    }

    const succeeded = job.status === 'completed';
    const originalFormat = image.mime_type.split('/').pop()?.toUpperCase() ?? image.mime_type;
    const originalDimensions =
        image.width && image.height ? `${image.width}×${image.height}` : '—';
    const outputDimensions =
        job.output_width && job.output_height ? `${job.output_width}×${job.output_height}` : '—';

    return (
        <AppLayout title="Result">
            <div className="mx-auto flex max-w-6xl flex-col gap-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link
                        href={processUrl(job.operation)}
                        className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:text-deep"
                    >
                        <ArrowLeft className="size-4" aria-hidden />
                        Run again
                    </Link>
                    <Link href="/" className="text-sm font-medium text-ink/70 hover:text-ink">
                        All operations
                    </Link>
                </div>

                <div className="rounded-xl border border-sage bg-card p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-ink/50">What we did</p>
                            <h2 className="mt-1 text-xl font-semibold text-ink">{operationLabel(job.operation)}</h2>
                            <p className="mt-1 text-sm text-ink/65">{image.original_filename}</p>
                        </div>
                        <span
                            className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${
                                succeeded ? 'bg-sage text-deep' : 'bg-red-50 text-red-700'
                            }`}
                        >
                            {succeeded ? (
                                <CheckCircle2 className="size-3.5" aria-hidden />
                            ) : (
                                <XCircle className="size-3.5" aria-hidden />
                            )}
                            {job.status}
                        </span>
                    </div>

                    <div className="mt-4 grid gap-x-8 sm:grid-cols-2">
                        <SummaryRow label="Original size" value={formatBytes(image.file_size)} />
                        <SummaryRow label="Original dimensions" value={originalDimensions} />
                        <SummaryRow
                            label="Output size"
                            value={job.output_size != null ? formatBytes(job.output_size) : '—'}
                        />
                        <SummaryRow label="Output dimensions" value={outputDimensions} />
                        <SummaryRow label="Size change" value={sizeDelta(image.file_size, job.output_size)} />
                        <SummaryRow label="Processing time" value={formatDuration(job.processing_time_ms)} />
                    </div>

                    {parameterSummary.length > 0 && (
                        <div className="mt-4 rounded-lg bg-cream px-4 py-3 text-sm text-ink/75">
                            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink/50">Parameters</p>
                            <p>{parameterSummary.join(' · ')}</p>
                        </div>
                    )}

                    {job.error_message && (
                        <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                            {job.error_message}
                        </p>
                    )}
                </div>

                {isMetadata ? (
                    <div className="rounded-xl border border-sage bg-card p-5">
                        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-ink/50">
                            Extracted metadata
                        </p>
                        <pre className="overflow-auto rounded-lg bg-cream p-4 font-mono text-xs text-ink">
                            {JSON.stringify(metadata ?? job.parameters, null, 2)}
                        </pre>
                        {originalUrl && (
                            <a
                                href={originalUrl}
                                className="mt-4 inline-flex items-center gap-2 rounded-lg border border-sage bg-card px-4 py-2.5 text-sm font-medium text-ink hover:bg-sage"
                            >
                                <Download className="size-4" aria-hidden />
                                Download original
                            </a>
                        )}
                    </div>
                ) : (
                    <div className="grid gap-4 lg:grid-cols-2">
                        <PreviewPanel
                            title="Before"
                            src={originalUrl}
                            downloadHref={originalUrl}
                            downloadLabel="Download original"
                            filename={image.original_filename}
                            size={formatBytes(image.file_size)}
                            dimensions={originalDimensions}
                            format={originalFormat}
                        />
                        <PreviewPanel
                            title="After"
                            src={processedUrl}
                            downloadHref={processedUrl}
                            downloadLabel="Download processed"
                            filename={
                                job.output_path?.split('/').pop() ??
                                `${operationLabel(job.operation).toLowerCase()}-output`
                            }
                            size={job.output_size != null ? formatBytes(job.output_size) : '—'}
                            dimensions={outputDimensions}
                            format={(job.output_format ?? '—').toUpperCase()}
                        />
                    </div>
                )}

                <div className="flex flex-wrap gap-3">
                    <Link
                        href={processUrl(job.operation)}
                        className="inline-flex items-center gap-2 rounded-lg border border-sage bg-card px-4 py-2.5 text-sm font-medium text-ink hover:bg-sage"
                    >
                        <RotateCcw className="size-4" aria-hidden />
                        Process another
                    </Link>
                    <Link href="/history" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:text-deep">
                        View history
                    </Link>
                </div>
            </div>
        </AppLayout>
    );
}
