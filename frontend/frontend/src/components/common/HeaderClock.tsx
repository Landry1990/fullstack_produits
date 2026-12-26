import { useEffect, useState } from 'react';
import { formatDate, formatTime, formatDateTime } from '../../utils/dateUtils';

/**
 * Horloge compacte affichée en permanence dans la barre du haut.
 * Tick aligné sur le changement de minute (pas de polling inutile).
 */
export default function HeaderClock({ className = '' }: { className?: string }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timeout: number;
    const tick = () => {
      const d = new Date();
      setNow(d);
      timeout = window.setTimeout(tick, (60 - d.getSeconds()) * 1000 - d.getMilliseconds() + 50);
    };
    tick();
    return () => window.clearTimeout(timeout);
  }, []);

  return (
    <span
      className={`whitespace-nowrap font-mono text-xs sm:text-sm font-medium tabular-nums ${className}`}
      title={formatDateTime(now)}
    >
      {/* Date masquée sous lg : la colonne droite (badge licence + user)
          débordait sur l'omnisearch en tablette (768–1024 px) */}
      <span className="hidden lg:inline">{formatDate(now)} · </span>
      {formatTime(now)}
    </span>
  );
}
