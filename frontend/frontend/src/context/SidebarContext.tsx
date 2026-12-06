import { useState, useEffect, useMemo, useRef, createContext, type ReactNode } from 'react'

export type ThemePreference = 'light' | 'dark' | 'system'

export interface SidebarContextType {
  isOpen: boolean
  isCollapsed: boolean
  isZenithMode: boolean
  isMidnightTheme: boolean
  themePreference: ThemePreference
  toggleSidebar: () => void
  closeSidebar: () => void
  openSidebar: () => void
  toggleCollapse: () => void
  toggleZenithMode: () => void
  toggleMidnightTheme: () => void
  setThemePreference: (pref: ThemePreference) => void
}

export const SidebarContext = createContext<SidebarContextType | undefined>(undefined)

const THEME_PREF_KEY = 'theme-preference'
const LEGACY_THEME_KEY = 'theme-midnight'

// Lit la préférence persistée, avec migration depuis l'ancienne clé booléenne
// 'theme-midnight' : 'true' → 'dark', 'false'/absent → 'light'.
// Choix : absent → 'light' (et non 'system') pour conserver le comportement
// historique par défaut (l'app démarrait en clair) et éviter un basculement
// visuel inattendu pour les utilisateurs existants.
function readInitialThemePreference(): ThemePreference {
  const saved = localStorage.getItem(THEME_PREF_KEY)
  if (saved === 'light' || saved === 'dark' || saved === 'system') return saved
  const legacy = localStorage.getItem(LEGACY_THEME_KEY)
  if (legacy === 'true') return 'dark'
  return 'light'
}

function systemPrefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

// Résolution effective du thème au chargement (utilisé aussi par la page login,
// qui est montée hors du SidebarProvider mais doit respecter la même préférence).
export function getResolvedThemeIsDark(): boolean {
  const pref = readInitialThemePreference()
  return pref === 'dark' || (pref === 'system' && systemPrefersDark())
}

// Applique le thème à la racine du document (classe + data-theme lus par le
// CSS, les Modals et les SweetAlerts).
export function applyThemeToDocument(dark: boolean): void {
  document.documentElement.classList.toggle('theme-midnight', dark)
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light')
}

// Persiste une préférence depuis hors du provider (ex: toggle de la page
// login) — même canal que setThemePreference : 'light'/'dark' explicite
// quitte le mode 'system'.
export function persistThemePreference(pref: ThemePreference): void {
  localStorage.setItem(THEME_PREF_KEY, pref)
  // Nettoyer l'ancienne clé booléenne après migration
  localStorage.removeItem(LEGACY_THEME_KEY)
}

export function SidebarProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  // Lire l'état sauvegardé depuis localStorage
  const [isCollapsed, setIsCollapsed] = useState(() => {
    const saved = localStorage.getItem('sidebar-collapsed')
    return saved === 'true'
  })
  const hasUserCollapsePreference = useRef(localStorage.getItem('sidebar-collapsed') !== null)
  const [isZenithMode, setIsZenithMode] = useState(false)
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>(readInitialThemePreference)
  const [systemDark, setSystemDark] = useState(systemPrefersDark)
  // isMidnightTheme = résolution effective : 'dark' explicite, ou 'system' + OS en sombre
  const isMidnightTheme = themePreference === 'dark' || (themePreference === 'system' && systemDark)

  // Suivre prefers-color-scheme en direct (utile en mode 'system')
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // Appliquer le thème à la racine du document (pour affecter aussi les Modals et SweetAlerts)
  useEffect(() => {
    applyThemeToDocument(isMidnightTheme)
  }, [isMidnightTheme])

  // Auto-collapse on small desktop screens (1024px-1439px), sauf préférence utilisateur.
  // Sur mobile (< 1024px), ne pas collapser — la sidebar s'affiche en overlay
  // et doit montrer les labels complets + sous-menus cliquables.
  useEffect(() => {
    const checkScreenWidth = () => {
      const isSmallDesktop = window.innerWidth >= 1024 && window.innerWidth < 1440
      if (isSmallDesktop && !hasUserCollapsePreference.current) {
        setIsCollapsed(true)
      }
    }
    checkScreenWidth()
    window.addEventListener('resize', checkScreenWidth)
    return () => window.removeEventListener('resize', checkScreenWidth)
  }, [])

  useEffect(() => {
    persistThemePreference(themePreference)
  }, [themePreference])

  const toggleSidebar = () => setIsOpen(prev => !prev)
  const closeSidebar = () => setIsOpen(false)
  const openSidebar = () => setIsOpen(true)
  const toggleCollapse = () => {
    hasUserCollapsePreference.current = true
    setIsCollapsed(prev => {
      const next = !prev
      localStorage.setItem('sidebar-collapsed', String(next))
      return next
    })
  }
  const toggleZenithMode = () => setIsZenithMode(prev => !prev)
  // Conservé pour compatibilité : bascule clair/sombre explicite (quitte le mode 'system')
  const toggleMidnightTheme = () => setThemePreferenceState(isMidnightTheme ? 'light' : 'dark')
  const setThemePreference = (pref: ThemePreference) => setThemePreferenceState(pref)

  // Mémoriser l'objet value pour éviter les re-renders inutiles
  const contextValue = useMemo(() => ({
    isOpen,
    isCollapsed,
    isZenithMode,
    isMidnightTheme,
    themePreference,
    toggleSidebar,
    closeSidebar,
    openSidebar,
    toggleCollapse,
    toggleZenithMode,
    toggleMidnightTheme,
    setThemePreference
    // eslint-disable-next-line react-hooks/exhaustive-deps -- les fonctions sont recréées à chaque render comme les autres handlers du contexte
  }), [isOpen, isCollapsed, isZenithMode, isMidnightTheme, themePreference]);

  return (
    <SidebarContext.Provider value={contextValue}>
      {children}
    </SidebarContext.Provider>
  )
}

