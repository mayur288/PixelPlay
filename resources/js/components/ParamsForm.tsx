import type { ImageOperation, OperationParams } from '@/types/api';

type ParamProps = {
    operation: ImageOperation;
    params: OperationParams;
    onChange: <K extends keyof OperationParams>(key: K, value: OperationParams[K]) => void;
};

const fieldClass =
    'mt-1 w-full rounded-lg border border-sage bg-cream px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary';
const labelClass = 'text-xs font-medium text-ink/70';

export default function ParamsForm({ operation, params, onChange }: ParamProps) {
    switch (operation) {
        case 'compress':
            return (
                <label className="block max-w-xs">
                    <span className={labelClass}>Quality (10–100)</span>
                    <input
                        type="number"
                        min={10}
                        max={100}
                        className={fieldClass}
                        value={params.quality ?? 85}
                        onChange={(e) => onChange('quality', Number(e.target.value))}
                    />
                </label>
            );
        case 'convert':
            return (
                <label className="block max-w-xs">
                    <span className={labelClass}>Target format</span>
                    <select
                        className={fieldClass}
                        value={params.format ?? 'webp'}
                        onChange={(e) => onChange('format', e.target.value)}
                    >
                        <option value="webp">WebP</option>
                        <option value="jpeg">JPEG</option>
                        <option value="png">PNG</option>
                    </select>
                </label>
            );
        case 'crop':
            return (
                <div className="grid max-w-lg grid-cols-2 gap-4">
                    {(['x', 'y', 'width', 'height'] as const).map((key) => (
                        <label key={key}>
                            <span className={labelClass}>{key}</span>
                            <input
                                type="number"
                                min={0}
                                className={fieldClass}
                                value={params[key] ?? 0}
                                onChange={(e) => onChange(key, Number(e.target.value))}
                            />
                        </label>
                    ))}
                </div>
            );
        case 'resize':
            return (
                <div className="flex max-w-lg flex-col gap-4">
                    <div className="grid grid-cols-2 gap-4">
                        <label>
                            <span className={labelClass}>Width (px)</span>
                            <input
                                type="number"
                                min={1}
                                className={fieldClass}
                                value={params.width ?? ''}
                                onChange={(e) => onChange('width', e.target.value ? Number(e.target.value) : undefined)}
                            />
                        </label>
                        <label>
                            <span className={labelClass}>Height (px)</span>
                            <input
                                type="number"
                                min={1}
                                className={fieldClass}
                                value={params.height ?? ''}
                                onChange={(e) =>
                                    onChange('height', e.target.value ? Number(e.target.value) : undefined)
                                }
                            />
                        </label>
                    </div>
                    <label className="flex items-center gap-2 text-sm text-ink/80">
                        <input
                            type="checkbox"
                            checked={params.preserve_aspect ?? true}
                            onChange={(e) => onChange('preserve_aspect', e.target.checked)}
                            className="rounded border-sage text-primary focus:ring-primary"
                        />
                        Preserve aspect ratio
                    </label>
                </div>
            );
        case 'thumbnail':
            return (
                <label className="block max-w-xs">
                    <span className={labelClass}>Max size (px)</span>
                    <input
                        type="number"
                        min={16}
                        className={fieldClass}
                        value={params.max_size ?? 256}
                        onChange={(e) => onChange('max_size', Number(e.target.value))}
                    />
                </label>
            );
        case 'metadata':
            return <p className="text-sm text-ink/70">No parameters — reads dimensions and format from the file.</p>;
        default:
            return null;
    }
}
