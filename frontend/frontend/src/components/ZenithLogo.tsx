import { useTranslation } from 'react-i18next';
import { useSeason } from '../hooks/useSeason';

interface ZenithLogoProps {
  variant?: 1 | 2 | 3;
  className?: string;
  size?: number;
}

const SEASON_LOGOS = {
  christmas: '/logo-christmas.png',
  easter: '/logo-easter.png',
} as const;

export default function ZenithLogo({ className = '', size = 48 }: ZenithLogoProps) {
  const { t } = useTranslation('common');
  const season = useSeason();
  const src = season ? SEASON_LOGOS[season] : '/logo.png';
  return (
    <img
      src={src}
      alt={t('aria.zenith_logo')}
      className={className}
      style={{ width: size, height: size, objectFit: 'contain' }}
    />
  );
}
