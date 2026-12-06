import { useMemo } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useSeason } from '../../hooks/useSeason';
import { useIntervalTrigger } from '../../hooks/useIntervalTrigger';

const SNOWFLAKE_COUNT = 12;
const EGG_COUNT = 8;
const BUNNY_INTERVAL_MS = 60_000;
const BUNNY_FIRST_DELAY_MS = 5_000;
const BUNNY_DURATION_S = 8;
const EGG_COLORS = ['#fbcfe8', '#fde68a', '#bbf7d0', '#bfdbfe', '#ddd6fe'];

const rand = () => Math.random();

function Snowfall() {
    const flakes = useMemo(
        () => Array.from({ length: SNOWFLAKE_COUNT }, (_, i) => ({
            key: i,
            left: rand() * 100,
            duration: 8 + rand() * 10,
            delay: -rand() * 10,
            size: 10 + rand() * 14,
            opacity: 0.25 + rand() * 0.4,
        })),
        [],
    );
    return (
        <>
            {flakes.map((f) => (
                <span
                    key={f.key}
                    style={{
                        position: 'absolute',
                        top: 0,
                        left: `${f.left}%`,
                        fontSize: f.size,
                        opacity: f.opacity,
                        animation: `snowfall ${f.duration}s linear ${f.delay}s infinite`,
                    }}
                >
                    ❄
                </span>
            ))}
        </>
    );
}

function EasterEggs() {
    const eggs = useMemo(
        () => Array.from({ length: EGG_COUNT }, (_, i) => ({
            key: i,
            left: 4 + rand() * 92,
            bottom: 12 + rand() * 30,
            color: EGG_COLORS[i % EGG_COLORS.length],
            delay: -rand() * 1.6,
        })),
        [],
    );
    return (
        <>
            {eggs.map((e) => (
                <div
                    key={e.key}
                    className="seasonal-egg"
                    style={{
                        position: 'absolute',
                        left: `${e.left}%`,
                        bottom: e.bottom,
                        background: e.color,
                        animation: `egg-bounce 1.6s ease-in-out ${e.delay}s infinite`,
                    }}
                />
            ))}
        </>
    );
}

function BunnyHop() {
    const visible = useIntervalTrigger(BUNNY_INTERVAL_MS, BUNNY_FIRST_DELAY_MS, BUNNY_DURATION_S * 1000);
    if (!visible) return null;
    return (
        <span
            style={{
                position: 'absolute',
                bottom: 40,
                fontSize: 32,
                animation: `bunny-hop ${BUNNY_DURATION_S}s ease-in-out forwards`,
            }}
        >
            🐰
        </span>
    );
}

export default function SeasonalOverlay() {
    const season = useSeason();
    const reducedMotion = useReducedMotion();
    if (!season || reducedMotion) return null;
    return (
        <div className="seasonal-overlay" aria-hidden="true">
            {season === 'christmas' ? (
                <>
                    <Snowfall />
                    {/* Père Noël désactivé pour l'instant — réactiver
                        <SantaCorner /> depuis ./SantaSleigh ici */}
                </>
            ) : (
                <>
                    <EasterEggs />
                    <BunnyHop />
                </>
            )}
        </div>
    );
}
