import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

type Theme = 'light' | 'dark';
const KEY = 'prism-theme';

function currentTheme(): Theme {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

/** Sun/moon button that switches light/dark mode and remembers the choice. */
export function ThemeToggle({ size = 40 }: { size?: number }) {
    const [theme, setTheme] = useState<Theme>(() => (typeof document === 'undefined' ? 'light' : currentTheme()));

    useEffect(() => {
        document.documentElement.setAttribute('data-theme', theme);
    }, [theme]);

    const toggle = () => {
        const next: Theme = theme === 'dark' ? 'light' : 'dark';
        setTheme(next);
        try {
            localStorage.setItem(KEY, next);
        } catch (_e) {
            /* storage unavailable: theme still applies for this page view */
        }
    };

    const Icon = theme === 'dark' ? Sun : Moon;
    return (
        <button
            type="button"
            onClick={toggle}
            aria-label="Toggle dark mode"
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            style={{
                width: size,
                height: size,
                borderRadius: 999,
                border: '1px solid var(--border)',
                background: 'var(--surface)',
                color: 'var(--text-2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0,
                boxShadow: 'var(--shadow-xs)',
            }}
        >
            <Icon style={{ width: 18, height: 18 }} />
        </button>
    );
}
