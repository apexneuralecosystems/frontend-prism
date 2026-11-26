import { useNavigate } from 'react-router-dom';
import { BrandMark } from './BrandMark';

/** Shown for any address that is not a PRISM page. */
export function NotFound() {
    const navigate = useNavigate();
    return (
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '48px 16px', background: 'var(--bg, #f6f6f3)', color: 'var(--text, #15171a)', fontFamily: 'inherit' }}>
            <div style={{ width: '100%', maxWidth: 440, textAlign: 'center' }}>
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 28 }}>
                    <BrandMark size={40} radius={10} />
                </div>
                <p style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 600, color: 'var(--accent-text)', fontVariantNumeric: 'tabular-nums' }}>Error 404</p>
                <h1 style={{ fontSize: 30, lineHeight: 1.2, fontWeight: 600, letterSpacing: '-0.025em', margin: '0 0 12px' }}>Page not found</h1>
                <p style={{ fontSize: 16, color: 'var(--text-muted, #5f6670)', margin: '0 0 28px', lineHeight: 1.6 }}>
                    This link doesn't point to a PRISM page. Check the address, or go back to the home page.
                </p>
                <button type="button" onClick={() => navigate('/')}
                    style={{ height: 40, padding: '0 18px', borderRadius: 10, border: 'none', background: 'var(--primary, #1c1f24)', color: 'var(--primary-contrast, #ffffff)', fontWeight: 600, fontSize: 14, cursor: 'pointer' }}>
                    Go to home page
                </button>
            </div>
        </div>
    );
}
