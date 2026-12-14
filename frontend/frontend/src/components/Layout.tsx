import { Suspense, useEffect } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { MotionConfig, m } from 'framer-motion'
import { pageFade } from '../lib/motion'
import { Loader2, Clock } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import Sidebar from './Sidebar'
import UserHeader from './common/UserHeader'
import Omnisearch from './common/Omnisearch'
import PageTitle from './common/PageTitle'
import GlobalSearchTrigger from './common/GlobalSearchTrigger'
import HeaderClock from './common/HeaderClock'
import { Button } from './shadcn/button'
import { Badge } from './shadcn/badge'
import TransformationAlertListener from './common/TransformationAlertListener'
import { ExpirationAlertToasts } from './ExpirationAlertToast'
import { TreatmentReminderNotifications } from './TreatmentReminderNotifications'
import { SalesGoalNotifications } from './SalesGoalNotifications'
import { MorningRecapPanel } from './MorningRecapPanel'
import { usePopupAlertsEnabled } from '../utils/popupPrefs'
import { SidebarProvider } from '../context/SidebarContext'
import { OmnisearchProvider } from '../context/OmnisearchContext'
import { useSidebar } from '../hooks/useSidebar'
import { useSidebarShortcut } from '../hooks/useSidebarShortcut'
import { usePosteCaisseMode } from '../context/PosteCaisseModeContext'
import { useLicence } from '../context/LicenceContext'
import LicenceExpirationBanner from './LicenceExpirationBanner'
import UpdateReminderModal from './UpdateReminderModal'
import SeasonalOverlay from './seasonal/SeasonalOverlay'

function PopupAlertsContainer() {
  const enabled = usePopupAlertsEnabled()
  if (!enabled) return null
  return (
    <div className="fixed bottom-4 right-4 z-[90] w-[380px] max-w-[calc(100vw-2rem)] flex flex-col gap-2 pointer-events-none">
      <MorningRecapPanel />
      <TreatmentReminderNotifications />
      <SalesGoalNotifications />
    </div>
  )
}

function LayoutContent() {
  const { isZenithMode, isMidnightTheme, toggleCollapse } = useSidebar()
  useSidebarShortcut(toggleCollapse)
  const { isPosMode, activePoste, closePoste, isLoading } = usePosteCaisseMode()
  const { daysRemaining } = useLicence()
  const { t } = useTranslation(['dashboard', 'common'])
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (isPosMode && location.pathname !== '/app/facturation') {
      navigate('/app/facturation', { replace: true })
    }
  }, [isPosMode, location.pathname, navigate])

  if (isPosMode) {
    return (
      <MotionConfig reducedMotion="user">
      <div className={`flex flex-col h-dvh bg-base-100 transition-colors duration-300 relative overflow-hidden`}>
        <div className="shrink-0 z-50 flex items-center justify-between bg-emerald-600 text-white px-4 py-2 shadow-md">
          <div className="flex items-center gap-3">
            <span className="font-normal text-sm uppercase tracking-wide">{t('common:pos_mode.title')}</span>
            {activePoste && (
              <span className="text-xs bg-emerald-700 px-2 py-0.5 rounded">
                {activePoste.nom}
              </span>
            )}
            {isLoading && <Loader2 className="size-3 animate-spin" />}
          </div>
          <HeaderClock className="text-emerald-50" />
          <Button
            type="button"
            onClick={() => closePoste()}
            variant="ghost" size="sm" className="text-white hover:bg-emerald-700 h-6 px-2 text-xs"
          >
            {t('common:pos_mode.close')}
          </Button>
        </div>
        <main className="flex-1 overflow-hidden">
          <Suspense fallback={
            <div className="flex-1 flex items-center justify-center">
              <Loader2 className="size-8 animate-spin text-primary" />
            </div>
          }>
            <m.div key={location.pathname} variants={pageFade} initial="hidden" animate="show" className="h-full">
              <Outlet />
            </m.div>
          </Suspense>
        </main>
      </div>
      </MotionConfig>
    )
  }

  return (
    <OmnisearchProvider>
      <MotionConfig reducedMotion="user">
      <div className={`flex flex-col h-dvh ${isZenithMode ? 'bg-base-100' : 'bg-base-200'} ${isMidnightTheme ? 'theme-midnight' : ''} transition-colors duration-300 relative overflow-hidden`}>
        <LicenceExpirationBanner />
        <div className="flex flex-1 relative overflow-hidden">
          <Omnisearch />
          {!isZenithMode && <Sidebar />}

          <main className={`flex-1 overflow-hidden flex flex-col transition-all duration-300 min-h-0`}>
            {!isZenithMode && (
              <div className="sticky top-0 z-40 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 bg-base-200/80 backdrop-blur-md border-b border-base-300/50 px-2 py-1.5 sm:gap-3 sm:px-3">
                <div className="min-w-0">
                  <PageTitle />
                </div>
                <div className="flex justify-center">
                  <GlobalSearchTrigger />
                </div>
                <div className="flex min-w-0 items-center justify-end gap-2">
                  <HeaderClock className="text-base-content/70" />
                  {/* Badge jours restants licence — toujours visible */}
                  {daysRemaining !== null && (
                    <Badge
                      variant={daysRemaining <= 7 ? 'destructive' : daysRemaining <= 30 ? 'default' : 'secondary'}
                      className={`text-caption shrink-0 gap-1 ${daysRemaining > 30 ? 'bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-200' : ''}`}
                    >
                      <Clock className="size-3" />
                      {t('dashboard:licence_days_remaining', { count: daysRemaining })}
                    </Badge>
                  )}
                  <UserHeader />
                </div>
              </div>
            )}
          <div className={`flex-1 flex flex-col max-size-full overflow-x-hidden overflow-y-auto ${!isZenithMode ? 'px-1 py-1 sm:px-2 sm:py-2 lg:px-3 lg:py-3 xl:px-4 xl:py-4' : ''}`}>
            {/* Outlet render direct - Suspense pour les composants lazy-loaded */}
            <Suspense fallback={
              <div className="flex-1 flex items-center justify-center">
                <Loader2 className="size-8 animate-spin text-primary" />
              </div>
            }>
              <m.div key={location.pathname} variants={pageFade} initial="hidden" animate="show" className="flex-1 flex flex-col min-h-0">
                <Outlet />
              </m.div>
            </Suspense>
          </div>
        </main>
      </div>
      </div>
      </MotionConfig>
    </OmnisearchProvider>
  )
}

export default function Layout() {
  return (
    <SidebarProvider>
      <TransformationAlertListener />
      <ExpirationAlertToasts />
      {/* Panneau d'alertes admin (bas-droite) : récap du matin, rappels
          traitement/promis + objectifs atteints. Désactivable par poste
          via le menu utilisateur (usePopupAlertsEnabled). */}
      <PopupAlertsContainer />
      <UpdateReminderModal />
      <SeasonalOverlay />
      <LayoutContent />
    </SidebarProvider>
  )
}