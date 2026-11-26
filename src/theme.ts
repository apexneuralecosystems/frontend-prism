// PRISM design tokens. Inline styles across the app use these values so every page
// shares one restrained palette (charcoal primary, one teal accent, warm neutrals).
export const colors = {
    // Values mirror the CSS custom properties in index.css (light theme). Prefer
    // the var(--token) form in inline styles so dark mode works automatically.
    ink: 'var(--primary)', // #1c1f24 charcoal primary actions / headers
    inkHover: 'var(--primary-hover)',
    text: 'var(--text)',
    textMuted: 'var(--text-muted)',
    textSubtle: 'var(--text-subtle)',
    accent: 'var(--accent)', // teal #0d9488 (dark: #2dd4bf)
    accentHover: 'var(--accent-hover)',
    accentText: 'var(--accent-text)',
    accentSoft: 'var(--accent-soft)',
    page: 'var(--bg)',
    surface: 'var(--surface)',
    surfaceMuted: 'var(--surface-3)',
    border: 'var(--border)',
    borderStrong: 'var(--border-strong)',
    brandTile: '#282828',
    success: 'var(--success-text)',
    successSoft: 'var(--success-soft)',
    warning: 'var(--warning-text)',
    warningSoft: 'var(--warning-soft)',
    danger: 'var(--danger-text)',
    dangerSoft: 'var(--danger-soft)',
    info: 'var(--info-text)',
    infoSoft: 'var(--info-soft)',
} as const;

export const radius = { sm: 6, md: 8, lg: 12, pill: 999 } as const;

export const shadow = {
    xs: 'var(--shadow-xs)',
    sm: 'var(--shadow-sm)',
    md: 'var(--shadow-md)',
    lg: 'var(--shadow-lg)',
    focus: 'var(--focus-ring)',
} as const;

export const font = {
    family: "'Instrument Sans', Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
} as const;

export const BRAND_LOGO = '/brand/apexneural-logo.jpg';
