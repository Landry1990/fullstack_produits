import { useState, useEffect, useRef } from 'react';
import { gooeyToast } from 'goey-toast';
import { useAuth } from '../../context/AuthContext';
import { useSidebar } from '../../hooks/useSidebar';
import { useTranslation } from 'react-i18next';
import MessagingModal from './MessagingModal';
import FeedbackModal from './FeedbackModal';
import { useUnreadMessageCount } from './messaging/useMessaging';
import { ChevronDown, LogOut, Moon, Sun, Monitor, MessageSquare, User as UserIcon, MessageCircle, Key, Bell, BellOff } from 'lucide-react';
import { usePopupAlertsEnabled, setPopupAlertsEnabled } from '../../utils/popupPrefs';
import { playNotificationSound } from '../../utils/audio';
import { AnimatePresence, m } from 'framer-motion';
import { popover } from '../../lib/motion';

export default function UserHeader() {
  const { t, i18n } = useTranslation(['messaging', 'sidebar', 'common']);
  const { user, logout } = useAuth();
  const { themePreference, setThemePreference } = useSidebar();
  const popupAlertsEnabled = usePopupAlertsEnabled();
  const [isMessagingOpen, setIsMessagingOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const prevUnreadCount = useRef<number | null>(null);
  const { data: unreadCount = 0, refetch: refetchUnread } = useUnreadMessageCount(!!user);

  // Notify when new messages arrive (skip the very first fetch)
  useEffect(() => {
    if (prevUnreadCount.current !== null && unreadCount > prevUnreadCount.current) {
      // Play an alert sound for the recipient
      playNotificationSound();

      if (!isMessagingOpen) {
        gooeyToast.success(t('new.new_notification'), {
          description: t('subtitle'),
          action: {
            label: t('new.view'),
            onClick: () => setIsMessagingOpen(true),
          },
          duration: 6000,
        });
      }
    }
    prevUnreadCount.current = unreadCount;
  }, [unreadCount, isMessagingOpen, t]);

  // Handle outside click to close menu
  useEffect(() => {
    if (isMenuOpen) {
      const handleClickOutside = () => setIsMenuOpen(false);
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [isMenuOpen]);

  const switchLanguage = (lng: string) => {
    i18n.changeLanguage(lng);
    localStorage.setItem('i18nextLng', lng);
  };

  if (!user) return null;

  return (
    <>
      <header className="flex items-center justify-end">
        <div className="flex items-center gap-2">
          {/* User Profile Area */}
          <div className="relative">
            <button
              className="flex items-center gap-2 px-1.5 py-0.5 rounded-lg hover:bg-slate-100 transition-all group"
              onClick={(e) => {
                e.stopPropagation();
                setIsMenuOpen(!isMenuOpen);
              }}
              aria-expanded={isMenuOpen}
              aria-haspopup="true"
            >
              <div className="relative">
                <div className="size-7 rounded-full bg-emerald-600 text-white flex items-center justify-center font-normal text-sm shadow-md ring-2 ring-gray-200 overflow-hidden">
                  {user.username.charAt(0).toUpperCase()}
                </div>
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-caption font-normal min-w-4 h-4 px-1 flex items-center justify-center rounded-full ring-2 ring-white">
                    {unreadCount}
                  </span>
                )}
              </div>
              <div className="hidden sm:block text-left mr-1">
                <p className="text-sm font-normal text-slate-700 leading-none mb-1">
                  {user.username}
                </p>
                <p className="text-caption uppercase tracking-wider text-slate-400 font-medium">
                  {user.is_superuser ? t('sidebar:roles.pharmacist') : t('sidebar:roles.user')}
                </p>
              </div>
              <ChevronDown size={14} className={`text-slate-400 transition-transform duration-300 ${isMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Dropdown Menu */}
            <AnimatePresence>
            {isMenuOpen && (
              <m.div
                variants={popover}
                initial="hidden"
                animate="show"
                exit="exit"
                className="absolute top-full right-0 mt-2 w-64 bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden z-50"
              >
                <div className="p-4 border-b border-slate-100 bg-slate-50">
                  <p className="text-xs font-normal text-slate-400 uppercase tracking-widest mb-2">{t('common:account')}</p>
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                      <UserIcon size={20} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-normal text-slate-700 truncate">{user.username}</p>
                      <p className="text-xs text-slate-400 truncate">{user.email || t('sidebar:roles.user')}</p>
                    </div>
                  </div>
                </div>

                <div className="p-2">
                  <button 
                    onClick={() => { setIsMenuOpen(false); setIsMessagingOpen(true); }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm hover:bg-emerald-50 hover:text-emerald-600 transition-colors text-left"
                  >
                    <MessageSquare size={18} />
                    <span className="flex-1">{t('common:messages_label')}</span>
                    {unreadCount > 0 && <span className="inline-flex items-center justify-center px-2 py-0.5 text-xs font-normal text-white bg-red-500 rounded-full">{unreadCount}</span>}
                  </button>

                  {/* Sélecteur de thème : Clair / Sombre / Système */}
                  <div className="px-3 py-2.5">
                    <div className="flex items-center gap-3 mb-2">
                      {themePreference === 'dark'
                        ? <Moon size={18} className="text-emerald-600" />
                        : themePreference === 'system'
                          ? <Monitor size={18} className="text-emerald-600" />
                          : <Sun size={18} className="text-amber-500" />}
                      <span className="text-sm">{t('common:theme.label')}</span>
                    </div>
                    <div className="flex items-center gap-1" role="group" aria-label={t('common:theme.label')}>
                      {([
                        { pref: 'light', icon: Sun, label: t('common:theme.light') },
                        { pref: 'dark', icon: Moon, label: t('common:theme.dark') },
                        { pref: 'system', icon: Monitor, label: t('common:theme.system') },
                      ] as const).map(({ pref, icon: Icon, label }) => (
                        <button
                          key={pref}
                          onClick={() => setThemePreference(pref)}
                          aria-pressed={themePreference === pref}
                          className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-normal transition-all ${themePreference === pref ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                        >
                          <Icon size={12} />
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={() => setPopupAlertsEnabled(!popupAlertsEnabled)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm hover:bg-slate-100 hover:text-slate-700 transition-colors text-left"
                    aria-pressed={popupAlertsEnabled}
                  >
                    {popupAlertsEnabled
                      ? <Bell size={18} className="text-emerald-600" />
                      : <BellOff size={18} className="text-slate-400" />}
                    <span className="flex-1">{t('common:popup_alerts')}</span>
                    <span className={`text-xs font-normal ${popupAlertsEnabled ? 'text-emerald-600' : 'text-slate-400'}`}>
                      {popupAlertsEnabled ? t('common:enabled') : t('common:disabled')}
                    </span>
                  </button>

                  {/* Feedback — réservé aux admins */}
                  {user?.is_superuser && (
                    <button
                      onClick={() => { setIsMenuOpen(false); setIsFeedbackOpen(true); }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm hover:bg-emerald-50 hover:text-emerald-600 transition-colors text-left"
                    >
                      <MessageCircle size={18} />
                      <span>{t('common:feedback.label')}</span>
                    </button>
                  )}

                  <div className="flex items-center gap-2 p-2 mt-1">
                    <button
                      onClick={() => switchLanguage('fr')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-normal transition-all ${i18n.language === 'fr' ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                    >
                      FR
                    </button>
                    <button
                      onClick={() => switchLanguage('en')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-normal transition-all ${i18n.language === 'en' ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                    >
                      EN
                    </button>
                  </div>
                </div>

                <div className="p-2 bg-slate-50 border-t border-slate-100">
                  {user.is_superuser && (
                    <button
                      onClick={() => window.location.href = '/licence?update=1'}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-600 hover:bg-amber-50 hover:text-amber-600 transition-colors text-left"
                    >
                      <Key size={18} />
                      <span className="font-normal">{t('common:update_license')}</span>
                    </button>
                  )}
                  <button 
                    onClick={logout}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-red-500 hover:bg-red-50 transition-colors text-left"
                  >
                    <LogOut size={18} />
                    <span className="font-normal">{t('common:logout')}</span>
                  </button>
                </div>
              </m.div>
            )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      <MessagingModal 
        isOpen={isMessagingOpen}
        onClose={() => {
          setIsMessagingOpen(false);
          // Refresh unread count when closing
          refetchUnread();
        }}
        onMessageRead={() => {
          refetchUnread();
        }}
        currentUser={user}
      />

      {user?.is_superuser && (
        <FeedbackModal
          isOpen={isFeedbackOpen}
          onClose={() => setIsFeedbackOpen(false)}
        />
      )}
    </>
  );
}
