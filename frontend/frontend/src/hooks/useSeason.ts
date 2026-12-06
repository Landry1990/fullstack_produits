import { useLocation } from 'react-router-dom';
import { getSeason, type Season } from '../utils/season';

// Override dev : ?season=christmas|easter force la saison (ex. prévisualiser
// Pâques en décembre). Toute autre valeur est ignorée.
export function parseSeasonOverride(search: string): Season | null {
    const value = new URLSearchParams(search).get('season');
    return value === 'christmas' || value === 'easter' ? value : null;
}

export function useSeason(): Season | null {
    const { search } = useLocation();
    return parseSeasonOverride(search) ?? getSeason(new Date());
}
