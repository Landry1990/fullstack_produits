import { Suspense, useState, useEffect } from 'react'
import { RouterProvider } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useLicenceShortcut } from './hooks/useLicenceShortcut'
import { useLogoutShortcut } from './hooks/useLogoutShortcut'
import { useVersionCheck } from './hooks/useVersionCheck'
import { useStockRealtime } from './hooks/useStockRealtime'
import { AuthProvider } from './context/AuthContext'
import { ConfirmProvider } from './hooks/useConfirm'
import { PharmacySettingsProvider } from './context/PharmacySettingsContext'
import { PosteCaisseModeProvider } from './context/PosteCaisseModeContext'
import { LicenceProvider } from './context/LicenceContext'
import { GooeyToaster } from 'goey-toast'
import 'goey-toast/styles.css'
import ErrorBoundary from './components/ErrorBoundary'
import { LicenceNotifications } from './components/LicenceNotifications'
import { ClockSyncAlert } from './components/ClockSyncAlert'
import ForcePasswordChangeGuard from './components/auth/ForcePasswordChangeGuard'
import { useAuth } from './context/AuthContext'
import { router } from './routes'
import { Loader2, TriangleAlert } from 'lucide-react'
import { LoadingScreen } from './components/common/LoadingScreen'

const MAX_ATTEMPTS = 10; // ~50 secondes d'attente max

function BackendHealthCheck({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation('common');
  const [attempts, setAttempts] = useState(0);

  const { data, errorUpdatedAt } = useQuery({
    queryKey: ['backendHealthCheck'],
    queryFn: async ({ signal }) => {
      const res = await fetch('/api/health/', { cache: 'no-store', signal });
      if (!res.ok) {
        throw new Error('Backend not ready');
      }
      return res.json();
    },
    // Poll every 5s while still waiting and under the attempt limit
    refetchInterval: (query) => {
      const data = query.state.data;
      if (data?.code_erreur === 'LICENCE_INVALIDE') return false;
      if (data && !data.code_erreur) return false;
      if (attempts >= MAX_ATTEMPTS) return false;
      return 5000;
    },
    retry: false,
    refetchOnWindowFocus: false,
  });

  // Increment attempt count on each failed health-check fetch
  useEffect(() => {
    if (errorUpdatedAt) {
      setAttempts(a => a + 1);
    }
  }, [errorUpdatedAt]);

  const ready = !!data && data.code_erreur !== 'LICENCE_INVALIDE';
  const licenceError = data?.code_erreur === 'LICENCE_INVALIDE';
  // failed is always derivable from attempts — no separate useState needed
  const failed = attempts >= MAX_ATTEMPTS;

  // Redirection vers la page de licence si erreur de licence
  if (licenceError) {
    window.location.href = '/licence';
    return (
      <div className="h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="size-8 animate-spin text-emerald-600" />
          <p className="text-caption font-normal uppercase tracking-[0.2em] text-slate-400">
            {t('common:startup.redirect_licence')}
          </p>
        </div>
      </div>
    );
  }

  if (ready) return <>{children}</>;

  // Afficher message d'erreur après épuisement des tentatives
  if (failed) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-4 max-w-md px-4">
          <TriangleAlert className="size-10 text-red-500" />
          <p className="text-caption font-normal uppercase tracking-[0.2em] text-red-500 animate-pulse">
            {t('common:startup.title')}
          </p>
          <p className="text-caption text-slate-500 text-center">
            {t('common:startup.subtitle', { max: MAX_ATTEMPTS })}
          </p>
          <div className="flex flex-col gap-2 text-center">
            <p className="text-caption text-slate-400">
              {t('common:startup.checklist.intro')}
            </p>
            <ul className="text-caption text-slate-400 list-disc list-inside text-left">
              <li>{t('common:startup.checklist.backend')}</li>
              <li>{t('common:startup.checklist.licence')}</li>
              <li>{t('common:startup.checklist.db')}</li>
            </ul>
          </div>
          <button 
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 h-9 px-4 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition-colors"
          >
            {t('common:startup.retry')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <LoadingScreen
      message={attempts > 0 ? t('common:startup.attempt', { attempts, max: MAX_ATTEMPTS }) : t('common:startup.loading')}
      size="lg"
    />
  );
}

/**
 * Monté uniquement en zone authentifiée : ouvre le WebSocket ws/stock/
 * qui propage les changements de stock vers l'index de recherche et React Query.
 * Jamais monté sur l'écran de login → pas de boucle de reconnexion 4001.
 */
function StockRealtime() {
  useStockRealtime();
  return null;
}

function GlobalAlerts() {
  const { isAuthenticated, loading } = useAuth();
  if (loading || !isAuthenticated) return null;
  return <StockRealtime />;
}

function LogoutShortcut() {
  const { isAuthenticated, logout } = useAuth();
  useLogoutShortcut(logout, isAuthenticated);
  return null;
}

/**
 * App Component
 * 
 * Main entry point of the application.
 * Responsibilities:
 * 1. Global Context Providers (Auth, Settings, Confirmation)
 * 2. Global UI elements (Toaster, Suspense fallback)
 * 3. Router injection
 * 
 * Route definitions are now managed in src/routes.tsx for better maintainability.
 */
export default function App() {
  useLicenceShortcut();
  useVersionCheck();

  return (
    <ErrorBoundary>
      <AuthProvider>
        <LicenceProvider>
          <PharmacySettingsProvider>
            <ConfirmProvider>
              <GooeyToaster position="top-center" />
              <LicenceNotifications />
              <ClockSyncAlert />
              <GlobalAlerts />
              <LogoutShortcut />
              <ForcePasswordChangeGuard />
              <BackendHealthCheck>
                <Suspense fallback={<LoadingScreen size="lg" overlay />}>
                  <PosteCaisseModeProvider>
                    <RouterProvider router={router} />
                  </PosteCaisseModeProvider>
                </Suspense>
              </BackendHealthCheck>
            </ConfirmProvider>
          </PharmacySettingsProvider>
        </LicenceProvider>
      </AuthProvider>
    </ErrorBoundary>
  )
}