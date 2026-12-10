import { Link, usePage } from '@inertiajs/react';
import { Clock, ImageIcon } from 'lucide-react';
import type { ReactNode } from 'react';

type SharedProps = {
    name: string;
};

const nav = [
    { href: '/', label: 'Playground', icon: ImageIcon },
    { href: '/history', label: 'History', icon: Clock },
] as const;

function isActive(current: string, href: string) {
    if (href === '/') {
        return current === '/' || current === '' || current.startsWith('/process') || current.startsWith('/result');
    }
    return current === href || current.startsWith(`${href}/`) || current.startsWith(`${href}?`);
}

type AppLayoutProps = {
    title: string;
    children: ReactNode;
};

export default function AppLayout({ title, children }: AppLayoutProps) {
    const { name } = usePage<SharedProps>().props;
    const path = usePage().url.split('?')[0] ?? '/';

    return (
        <div className="flex min-h-screen bg-cream text-ink">
            <aside className="flex w-56 shrink-0 flex-col bg-sidebar text-white">
                <div className="border-b border-white/10 px-5 py-6">
                    <p className="text-lg font-semibold tracking-tight">{name}</p>
                    <p className="mt-1 text-xs text-white/60">Image processing</p>
                </div>
                <nav className="flex flex-1 flex-col gap-1 p-3">
                    {nav.map(({ href, label, icon: Icon }) => {
                        const active = isActive(path, href);
                        return (
                            <Link
                                key={href}
                                href={href}
                                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
                                    active
                                        ? 'bg-primary text-white'
                                        : 'text-white/75 hover:bg-white/10 hover:text-white'
                                }`}
                            >
                                <Icon className="size-4 shrink-0" aria-hidden />
                                {label}
                            </Link>
                        );
                    })}
                </nav>
            </aside>
            <div className="flex min-w-0 flex-1 flex-col">
                <header className="border-b border-sage bg-card px-8 py-5">
                    <h1 className="text-xl font-semibold text-ink">{title}</h1>
                </header>
                <main className="flex-1 px-8 py-6">{children}</main>
            </div>
        </div>
    );
}
