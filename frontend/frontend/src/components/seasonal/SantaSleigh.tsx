import { useIntervalTrigger } from '../../hooks/useIntervalTrigger';

const SANTA_INTERVAL_MS = 15 * 60_000;
const SANTA_FIRST_DELAY_MS = 8_000;
const SANTA_PEEK_DURATION_MS = 10_000;

function SantaSleigh() {
    return (
        <svg viewBox="0 0 150 100" width="120" height="80">
            {/* curl avant du traîneau */}
            <path d="M126 56 C136 52 140 42 138 30" fill="none" stroke="#0f172a" strokeWidth="7" strokeLinecap="round" />
            <path d="M126 56 C136 52 140 42 138 30" fill="none" stroke="#b91c1c" strokeWidth="3.5" strokeLinecap="round" />
            {/* hotte de cadeaux */}
            <ellipse cx="36" cy="48" rx="16" ry="13" fill="#8b5a2b" stroke="#0f172a" strokeWidth="3" />
            <rect x="26" y="28" width="12" height="12" rx="2" fill="#10b981" stroke="#0f172a" strokeWidth="2" transform="rotate(-12 32 34)" />
            <rect x="40" y="26" width="10" height="10" rx="2" fill="#f43f5e" stroke="#0f172a" strokeWidth="2" transform="rotate(10 45 31)" />
            {/* père Noël */}
            <path d="M62 56 C60 36 68 26 78 26 C88 26 94 36 94 56 Z" fill="#dc2626" stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
            <rect x="62" y="42" width="32" height="6" fill="#0f172a" />
            <rect x="75" y="41" width="8" height="7" rx="1" fill="#fbbf24" stroke="#0f172a" strokeWidth="1.5" />
            <g className="santa-arm">
                <path d="M90 36 C100 33 104 28 106 22" fill="none" stroke="#0f172a" strokeWidth="7" strokeLinecap="round" />
                <path d="M90 36 C100 33 104 28 106 22" fill="none" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" />
                <circle cx="107" cy="18" r="5" fill="#dc2626" stroke="#0f172a" strokeWidth="2.5" />
            </g>
            <circle cx="76" cy="20" r="11" fill="#fcd9b6" stroke="#0f172a" strokeWidth="3" />
            <path d="M66 20 C63 30 68 36 76 36 C84 36 90 30 86 20 Q82 25 76 25 Q70 25 66 20 Z" fill="#f8fafc" stroke="#0f172a" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M66 14 C64 4 72 -2 80 0 C86 2 88 8 86 13 Q77 10 66 14 Z" fill="#dc2626" stroke="#0f172a" strokeWidth="2.5" strokeLinejoin="round" />
            <circle cx="86" cy="4" r="4.5" fill="#f8fafc" stroke="#0f172a" strokeWidth="2" />
            {/* caisse du traîneau */}
            <path d="M20 54 L126 54 C134 54 136 62 130 68 L28 68 C20 68 18 60 20 54 Z" fill="#b91c1c" stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
            {/* montants + patin */}
            <path d="M36 68 L36 78 M112 68 L112 78" stroke="#0f172a" strokeWidth="3" />
            <path d="M12 84 C40 94 100 94 130 84 C140 81 142 72 134 71 C137 77 130 80 120 79 L18 76 C12 78 10 82 12 84 Z" fill="#fbbf24" stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
        </svg>
    );
}

// Père Noël du coin bas-droite : monte toutes les 15 min, se balance, salue,
// redescend (keyframes santa-peek / santa-wave dans index.css).
// Désactivé pour l'instant : réactiver en rendant <SantaCorner /> dans
// SeasonalOverlay (branche christmas).
export function SantaCorner() {
    const visible = useIntervalTrigger(SANTA_INTERVAL_MS, SANTA_FIRST_DELAY_MS, SANTA_PEEK_DURATION_MS);
    if (!visible) return null;
    return (
        <div
            className="santa-corner"
            style={{
                position: 'absolute',
                bottom: 14,
                right: 14,
                filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.25))',
            }}
        >
            <SantaSleigh />
        </div>
    );
}
