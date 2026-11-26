import { BRAND_LOGO, colors } from '../theme';

/**
 * ApexNeural logo on a small dark tile. Used in page headers instead of icon tiles.
 * `mark` (default) zooms into the triangle symbol so it stays legible at small sizes;
 * `full` shows the whole logo including the wordmark.
 */
export function BrandMark({ size = 40, radius = 10, variant = 'mark', className }: { size?: number; radius?: number; variant?: 'mark' | 'full'; className?: string }) {
    const zoom = variant === 'mark' ? 1.9 : 1;
    const w = size * zoom;
    return (
        <div
            className={className}
            style={{
                width: size,
                height: size,
                borderRadius: radius,
                background: colors.brandTile,
                overflow: 'hidden',
                flexShrink: 0,
                position: 'relative',
            }}
        >
            <img
                src={BRAND_LOGO}
                alt="ApexNeural"
                width={w}
                height={w}
                style={{
                    position: 'absolute',
                    width: w,
                    height: w,
                    maxWidth: 'none',
                    left: size / 2 - w * 0.5,
                    top: variant === 'mark' ? size / 2 - w * 0.375 : 0,
                    display: 'block',
                }}
            />
        </div>
    );
}
