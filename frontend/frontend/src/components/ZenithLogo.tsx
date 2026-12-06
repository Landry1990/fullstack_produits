import { useTranslation } from 'react-i18next';
import { useSeason } from '../hooks/useSeason';

interface ZenithLogoProps {
  variant?: 1 | 2 | 3;
  className?: string;
  size?: number;
}

export default function ZenithLogo({ className = '', size = 48 }: ZenithLogoProps) {
  const { t } = useTranslation('common');
  const season = useSeason();
  return (
    <span className="relative inline-block">
      <img
        src="/logo.png"
        alt={t('aria.zenith_logo')}
        className={className}
        style={{ width: size, height: size, objectFit: 'contain' }}
      />
      {season === 'christmas' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 96 80"
          className="absolute"
          style={{
            width: size * 0.75,
            height: size * 0.75 * (80 / 96),
            top: -size * 0.32,
            right: -size * 0.3,
            transform: 'rotate(14deg)',
          }}
        >
          {/* corps rouge, cône retombant à droite */}
          <path
            d="M12 70 C8 30 26 8 50 8 C64 8 74 16 81 34 C84 42 77 46 71 40 C62 32 52 40 54 52 L54 70 Z"
            fill="#dc2626"
            stroke="#0f172a"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          {/* pompon blanc moutonné */}
          <g fill="#f8fafc">
            <circle cx="73" cy="31" r="5" />
            <circle cx="87" cy="32" r="5" />
            <circle cx="90" cy="43" r="5" />
            <circle cx="78" cy="48" r="5" />
            <circle cx="81" cy="39" r="9" stroke="#0f172a" strokeWidth="3" />
          </g>
          {/* revers blanc festonné */}
          <path
            d="M14 66 Q10 66 10 60 Q6 56 11 53 Q7 47 13 45 Q13 39 20 40 Q21 34 28 36 Q31 30 38 33 Q43 28 49 32 Q55 28 60 33 Q66 30 70 35 Q77 34 79 40 Q85 42 84 48 Q88 52 83 56 Q86 61 80 62 Q82 66 76 66 Z"
            fill="#f8fafc"
            stroke="#0f172a"
            strokeWidth="3"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {season === 'easter' && (
        <span
          aria-hidden="true"
          className="absolute -top-2 -right-2"
          style={{ fontSize: size * 0.45 }}
        >
          🐰
        </span>
      )}
    </span>
  );
}
