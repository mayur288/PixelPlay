import AppLayout from '@/layouts/AppLayout';
import { OPERATIONS } from '@/lib/operations';
import { Link } from '@inertiajs/react';

export default function Playground() {
    return (
        <AppLayout title="Playground">
            <div className="mx-auto max-w-4xl">
                <p className="mb-8 max-w-2xl text-sm text-ink/70">
                    Choose an image operation. Next you will upload a file, set parameters, and see a before / after
                    summary with download links.
                </p>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {OPERATIONS.map(({ id, label, description, icon: Icon }) => (
                        <Link
                            key={id}
                            href={`/process/${id}`}
                            className="group flex flex-col rounded-xl border border-sage bg-card p-6 text-left shadow-sm transition hover:border-primary hover:shadow-md"
                        >
                            <span className="mb-4 flex size-12 items-center justify-center rounded-xl bg-sage text-primary transition group-hover:bg-primary group-hover:text-white">
                                <Icon className="size-6" aria-hidden />
                            </span>
                            <span className="text-base font-semibold text-ink">{label}</span>
                            <span className="mt-2 text-sm leading-relaxed text-ink/65">{description}</span>
                            <span className="mt-5 text-sm font-medium text-primary group-hover:text-deep">
                                Continue →
                            </span>
                        </Link>
                    ))}
                </div>
            </div>
        </AppLayout>
    );
}
