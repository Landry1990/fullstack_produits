import { useEffect, useState } from 'react';

// Rend `true` pendant `durationMs` après `firstDelayMs`, puis toutes les
// `intervalMs` (re-montage à chaque cycle → les animations CSS rejouent).
export function useIntervalTrigger(intervalMs: number, firstDelayMs: number, durationMs: number): boolean {
    const [active, setActive] = useState(false);
    useEffect(() => {
        let hide: ReturnType<typeof setTimeout>;
        const show = () => {
            setActive(true);
            hide = setTimeout(() => setActive(false), durationMs);
        };
        const first = setTimeout(show, firstDelayMs);
        const loop = setInterval(show, intervalMs);
        return () => {
            clearTimeout(first);
            clearTimeout(hide);
            clearInterval(loop);
        };
    }, [intervalMs, firstDelayMs, durationMs]);
    return active;
}
