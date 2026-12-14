import { useEffect } from 'react';
import { useRouteError, useNavigate, isRouteErrorResponse } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import { Button } from './shadcn/button';
import { logger } from '../utils/logger'

export default function RouteErrorBoundary() {
  const { t } = useTranslation('common');
  const error = useRouteError() as Record<string, unknown> | null;
  const navigate = useNavigate();

  const errorMessage = (error?.message as string) || (error?.error as { message?: string } | undefined)?.message || (error?.data as string) || '';
  const errorName = (error?.name as string) || (error?.error as { name?: string } | undefined)?.name || '';
  const isChunkError = String(errorMessage).includes('dynamically imported module')
    || String(errorMessage).includes('Failed to fetch dynamically imported module')
    || String(errorMessage).includes('error loading dynamically imported module')
    || String(errorMessage).includes('Importing a module script failed')
    || errorName === 'ChunkLoadError';

  const reloadCount = parseInt(sessionStorage.getItem('chunk_reload_count') || '0', 10);

  useEffect(() => {
    if (isChunkError) {
      console.warn('Chunk load error détecté par le routeur — rechargement automatique...');
      if (reloadCount < 3) {
        sessionStorage.setItem('chunk_reload_count', (reloadCount + 1).toString());
        window.location.reload();
      }
    } else {
      logger.error('Route error caught by RouteErrorBoundary:', error);
    }
  }, [isChunkError, error, reloadCount]);

  const showLoading = isChunkError && reloadCount < 3;

  if (showLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <div className="w-96 bg-white shadow-xl rounded-2xl border border-slate-200 p-6 items-center text-center">
            <Loader2 className="size-8 animate-spin text-emerald-600" />
            <h2 className="text-lg font-normal mt-4 text-slate-900">{t('error_boundary.update_detected')}</h2>
            <p className="py-2 text-sm text-slate-500">{t('error_boundary.reloading_app')}</p>
        </div>
      </div>
    );
  }

  let displayError = t('error_boundary.unknown_error');
  if (isRouteErrorResponse(error)) {
    displayError = `${error.status} ${error.statusText}: ${error.data}`;
  } else if (error instanceof Error) {
    displayError = error.message;
  } else if (typeof error === 'string') {
    displayError = error;
  } else if (error?.message) {
    displayError = String(error.message);
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md bg-white shadow-xl rounded-2xl border border-red-200 p-6 items-center text-center">
          <div className="size-16 rounded-full bg-red-50 flex items-center justify-center mb-2 text-red-500">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 className="text-lg font-normal text-red-500 mb-2">{t('error_boundary.oops')}</h2>
          <p className="text-sm text-slate-600 mb-4">
            {t('error_boundary.unexpected_page')}
          </p>
          <div className="bg-slate-100 p-3 rounded-lg w-full text-left overflow-x-auto mb-6">
            <code className="text-xs text-red-500 font-mono whitespace-pre-wrap">{displayError}</code>
          </div>
          <div className="flex w-full gap-3">
            <Button 
              variant="outline" className="flex-1"
              onClick={() => {
                navigate('/');
                window.location.reload();
              }}
            >
              {t('error_boundary.home')}
            </Button>
            <Button 
              variant="default" className="flex-1"
              onClick={() => {
                sessionStorage.removeItem('chunk_reload_count');
                window.location.reload();
              }}
            >
              {t('error_boundary.refresh')}
            </Button>
          </div>
      </div>
    </div>
  );
}
