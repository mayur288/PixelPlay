import AppLayout from '@/layouts/AppLayout';
import { apiJson } from '@/lib/api';
import { OPERATIONS, formatBytes, operationLabel } from '@/lib/operations';
import type { JobStatus, Paginated, ProcessingJob } from '@/types/api';
import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';

const PER_PAGE_OPTIONS = [10, 25, 50] as const;
const STATUS_OPTIONS: Array<{ value: '' | JobStatus; label: string }> = [
    { value: '', label: 'All statuses' },
    { value: 'completed', label: 'Completed' },
    { value: 'failed', label: 'Failed' },
    { value: 'processing', label: 'Processing' },
    { value: 'pending', label: 'Pending' },
];

function statusClass(status: ProcessingJob['status']) {
    switch (status) {
        case 'completed':
            return 'bg-sage text-deep';
        case 'failed':
            return 'bg-red-100 text-red-800';
        case 'processing':
            return 'bg-amber-100 text-amber-900';
        default:
            return 'bg-white text-ink ring-1 ring-sage';
    }
}

const selectClass =
    'rounded-lg border border-sage bg-card px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary';

export default function History() {
    const [jobs, setJobs] = useState<ProcessingJob[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [operation, setOperation] = useState('');
    const [status, setStatus] = useState<'' | JobStatus>('');
    const [perPage, setPerPage] = useState<(typeof PER_PAGE_OPTIONS)[number]>(10);
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [lastPage, setLastPage] = useState(1);
    const [from, setFrom] = useState<number | null>(null);
    const [to, setTo] = useState<number | null>(null);

    useEffect(() => {
        let cancelled = false;

        async function load() {
            setLoading(true);
            setError(null);

            const params = new URLSearchParams();
            params.set('page', String(page));
            params.set('per_page', String(perPage));
            if (operation) params.set('operation', operation);
            if (status) params.set('status', status);

            try {
                const data = await apiJson<Paginated<ProcessingJob>>(`/api/jobs?${params.toString()}`);
                if (cancelled) return;
                setJobs(data.data);
                setTotal(data.total);
                setLastPage(data.last_page);
                setFrom(data.from);
                setTo(data.to);
            } catch (err) {
                if (!cancelled) {
                    setError(err instanceof Error ? err.message : 'Could not load history');
                    setJobs([]);
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        void load();
        return () => {
            cancelled = true;
        };
    }, [page, perPage, operation, status]);

    const onOperationChange = (value: string) => {
        setPage(1);
        setOperation(value);
    };

    const onStatusChange = (value: '' | JobStatus) => {
        setPage(1);
        setStatus(value);
    };

    const onPerPageChange = (value: (typeof PER_PAGE_OPTIONS)[number]) => {
        setPage(1);
        setPerPage(value);
    };

    return (
        <AppLayout title="History">
            <div className="mb-5 flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-ink/60">Operation</span>
                    <select
                        className={selectClass}
                        value={operation}
                        onChange={(e) => onOperationChange(e.target.value)}
                    >
                        <option value="">All operations</option>
                        {OPERATIONS.map((item) => (
                            <option key={item.id} value={item.id}>
                                {item.label}
                            </option>
                        ))}
                    </select>
                </label>

                <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-ink/60">Status</span>
                    <select
                        className={selectClass}
                        value={status}
                        onChange={(e) => onStatusChange(e.target.value as '' | JobStatus)}
                    >
                        {STATUS_OPTIONS.map((item) => (
                            <option key={item.value || 'all'} value={item.value}>
                                {item.label}
                            </option>
                        ))}
                    </select>
                </label>

                <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-ink/60">Per page</span>
                    <select
                        className={selectClass}
                        value={perPage}
                        onChange={(e) => onPerPageChange(Number(e.target.value) as (typeof PER_PAGE_OPTIONS)[number])}
                    >
                        {PER_PAGE_OPTIONS.map((value) => (
                            <option key={value} value={value}>
                                {value}
                            </option>
                        ))}
                    </select>
                </label>
            </div>

            {loading && <p className="text-sm text-ink/70">Loading jobs…</p>}
            {error && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>
            )}
            {!loading && !error && jobs.length === 0 && (
                <p className="text-sm text-ink/70">
                    No processing jobs match these filters. Try another operation or clear filters.
                </p>
            )}
            {!loading && !error && jobs.length > 0 && (
                <>
                    <div className="overflow-hidden rounded-xl border border-sage bg-card shadow-sm">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-sage bg-sage/40 text-ink/80">
                                <tr>
                                    <th className="px-4 py-3 font-medium">Operation</th>
                                    <th className="px-4 py-3 font-medium">Status</th>
                                    <th className="px-4 py-3 font-medium">Image</th>
                                    <th className="px-4 py-3 font-medium">Output</th>
                                    <th className="px-4 py-3 font-medium">Created</th>
                                    <th className="px-4 py-3 font-medium">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-sage">
                                {jobs.map((job) => (
                                    <tr key={job.id} className="hover:bg-cream/80">
                                        <td className="px-4 py-3 font-medium">
                                            <Link href={`/result/${job.id}`} className="hover:text-primary">
                                                {operationLabel(job.operation)}
                                            </Link>
                                        </td>
                                        <td className="px-4 py-3">
                                            <span
                                                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${statusClass(job.status)}`}
                                            >
                                                {job.status}
                                            </span>
                                        </td>
                                        <td className="max-w-[8rem] truncate px-4 py-3 font-mono text-xs text-ink/70">
                                            {job.image_id}
                                        </td>
                                        <td className="px-4 py-3 text-ink/80">
                                            {job.output_width && job.output_height
                                                ? `${job.output_width}×${job.output_height}`
                                                : '—'}
                                            {job.output_size !== null && (
                                                <span className="ml-2 text-ink/50">
                                                    {formatBytes(job.output_size)}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-ink/70">
                                            {new Date(job.created_at).toLocaleString()}
                                        </td>
                                        <td className="px-4 py-3">
                                            <Link
                                                href={`/result/${job.id}`}
                                                className="font-medium text-primary hover:text-deep"
                                            >
                                                View
                                            </Link>
                                            {job.status === 'completed' && job.output_path && (
                                                <>
                                                    <span className="mx-2 text-ink/30">·</span>
                                                    <a
                                                        href={`/api/jobs/${job.id}/download`}
                                                        className="font-medium text-primary hover:text-deep"
                                                    >
                                                        Download
                                                    </a>
                                                </>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm text-ink/60">
                            {from != null && to != null
                                ? `Showing ${from}–${to} of ${total}`
                                : `${total} total`}
                        </p>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                disabled={page <= 1 || loading}
                                onClick={() => setPage((current) => Math.max(1, current - 1))}
                                className="inline-flex items-center gap-1 rounded-lg border border-sage bg-card px-3 py-2 text-sm font-medium text-ink hover:bg-sage disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                <ChevronLeft className="size-4" aria-hidden />
                                Previous
                            </button>
                            <span className="min-w-24 text-center text-sm text-ink/70">
                                Page {page} of {lastPage}
                            </span>
                            <button
                                type="button"
                                disabled={page >= lastPage || loading}
                                onClick={() => setPage((current) => Math.min(lastPage, current + 1))}
                                className="inline-flex items-center gap-1 rounded-lg border border-sage bg-card px-3 py-2 text-sm font-medium text-ink hover:bg-sage disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                Next
                                <ChevronRight className="size-4" aria-hidden />
                            </button>
                        </div>
                    </div>
                </>
            )}
        </AppLayout>
    );
}
