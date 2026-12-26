import { useState, useEffect, useRef } from 'react'
import { m } from 'framer-motion'
import { staggerContainer, fadeInUp } from '../../lib/motion'
import { useTranslation } from 'react-i18next'
import { usePharmacySettings, type PharmacySettings } from '../../hooks/usePharmacySettings'
import { useTVA } from '../../hooks/useTVA'
import { useInvoiceSettings } from '../../hooks/useInvoiceSettings'
import { getApiErrorDetail } from '../../utils/errorHandling'
import PosteVenteSettingsSection from './PosteVenteSettingsSection'
import {
  Info,
  Printer,
  Package,
  Percent,
  Bell,
  Save,
  Settings,
  FileText,
  DollarSign,
  Store
} from 'lucide-react'
import { Button } from '../shadcn/button'
import { Skeleton } from '../shadcn/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../shadcn/tabs'
import type { TabId } from './types'
import SettingsSearch from './SettingsSearch'
import type { SettingSearchEntry } from './searchIndex'
import { GeneralTab } from './GeneralTab'
import { PrintingTab } from './PrintingTab'
import { StocksTab } from './StocksTab'
import { TVATab } from './TVATab'
import { FiscalTab } from './FiscalTab'
import { NotificationsTab } from './NotificationsTab'
import { ReportsTab } from './ReportsTab'

export default function PharmacySettingsForm() {
  const { t } = useTranslation('pharmacy_settings')
  const { settings, loading, updateSettings, uploadLogo, removeLogo } = usePharmacySettings()
  const { tvaList, loading: loadingTVA, addTVA, deleteTVA } = useTVA()
  const { settings: invSettings, updateSettings: updateInvSettings } = useInvoiceSettings()
  const [formData, setFormData] = useState<Partial<PharmacySettings>>({})
  const isMargeAdministree = formData.mode_imposition === 'MARGE_ADMINISTREE'
  const isReel = formData.regime_fiscal === 'REEL'
  const [saving, setSaving] = useState(false)
  const [testingWhatsapp, setTestingWhatsapp] = useState(false)
  const [testingTelegram, setTestingTelegram] = useState(false)
  const [gettingChatId, setGettingChatId] = useState(false)
  const [newTvaRate, setNewTvaRate] = useState('')
  const [newTvaLabel, setNewTvaLabel] = useState('')
  const [addingTva, setAddingTva] = useState(false)
  const [activeTab, setActiveTab] = useState<TabId>('general')
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [removingLogo, setRemovingLogo] = useState(false)
  const [flashTarget, setFlashTarget] = useState<{ anchor: string; n: number } | null>(null)
  const logoInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (settings) {
      setFormData(settings)
    }
  }, [settings])

  // Recherche de paramètre : bascule l'onglet, scrolle la section visée
  // et la fait flasher (classes Tailwind — littéraux compilés ci-dessous).
  const FLASH_CLASSES = ['ring-4', 'ring-emerald-400/60', 'shadow-xl', 'transition-shadow', 'duration-300']

  const handleSearchNavigate = (entry: SettingSearchEntry) => {
    setActiveTab(entry.tab)
    setFlashTarget({ anchor: `${entry.tab}:${entry.section}`, n: Date.now() })
  }

  useEffect(() => {
    if (!flashTarget) return
    // Scroll manuel du SEUL conteneur interne : scrollIntoView agirait sur
    // chaque ancêtre scrollable et pousserait l'en-tête (titre + champ de
    // recherche) hors de l'écran.
    const scrollToAnchor = () => {
      const el = document.querySelector(`[data-settings-section="${flashTarget.anchor}"]`)
      const scroller = document.querySelector('[data-settings-scroll]')
      if (!el || !scroller) return
      const delta = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 12
      if (Math.abs(delta) > 4) {
        scroller.scrollTo({ top: scroller.scrollTop + delta, behavior: 'smooth' })
      }
    }
    const timers = [
      // Laisser le nouvel onglet se monter avant de chercher l'ancre.
      window.setTimeout(() => {
        scrollToAnchor()
        const el = document.querySelector(`[data-settings-section="${flashTarget.anchor}"]`)
        if (el) {
          el.classList.add(...FLASH_CLASSES)
          window.setTimeout(() => el.classList.remove(...FLASH_CLASSES), 2200)
        }
      }, 80),
      // Passe de correction : les animations de montage (zoom-in des cartes)
      // décalent la section après la 1re mesure — on recale une fois stabilisé.
      window.setTimeout(scrollToAnchor, 800),
    ]
    return () => timers.forEach(window.clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flashTarget])

  const handleChange = (field: keyof PharmacySettings, value: unknown) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }
  
  const handleAddTva = async () => {
    if (!newTvaRate) return;
    setAddingTva(true);
    const result = await addTVA(newTvaRate, newTvaLabel);
    if (result.success) {
        setNewTvaRate('');
        setNewTvaLabel('');
        import('goey-toast').then(({ gooeyToast }) => gooeyToast.success(t('tva.success_add')));
    } else {
        import('goey-toast').then(({ gooeyToast }) => gooeyToast.error(result.message || t('tva.error_add')));
    }
    setAddingTva(false);
  }

  const handleGetChatId = async () => {
    const bot_token = formData.telegram_bot_token
    if (!bot_token) {
      import('goey-toast').then(({ gooeyToast }) => gooeyToast.error(t('pharmacy_settings:messages.telegram_token_required')))
      return
    }
    setGettingChatId(true)
    try {
      const { default: api } = await import('../../services/api')
      const res = await api.post('telegram/get-chat-id/', { bot_token })
      if (res.data.status === 'ok') {
        handleChange('telegram_chat_id', res.data.chat_id)
        import('goey-toast').then(({ gooeyToast }) => gooeyToast.success(t('pharmacy_settings:messages.telegram_chat_retrieved', { id: res.data.chat_id, name: res.data.chat_name || t('common:unknown') })))
      } else {
        import('goey-toast').then(({ gooeyToast }) => gooeyToast.error(res.data.message, { duration: 8000 }))
      }
    } catch (err) {
      const msg = getApiErrorDetail(err, t('pharmacy_settings:messages.unknown_error'))
      import('goey-toast').then(({ gooeyToast }) => gooeyToast.error(msg, { duration: 8000 }))
    } finally {
      setGettingChatId(false)
    }
  }

  const handleTestTelegram = async () => {
    if (!formData.telegram_bot_token) {
      import('goey-toast').then(({ gooeyToast }) => gooeyToast.error(t('pharmacy_settings:messages.telegram_token_required')))
      return
    }
    if (!formData.telegram_chat_id) {
      import('goey-toast').then(({ gooeyToast }) => gooeyToast.error(t('pharmacy_settings:messages.telegram_chat_id_missing')))
      return
    }
    setTestingTelegram(true)
    try {
      const { default: api } = await import('../../services/api')
      const res = await api.post('telegram/test/', {
        bot_token: formData.telegram_bot_token,
        chat_id: formData.telegram_chat_id,
      })
      import('goey-toast').then(({ gooeyToast }) => gooeyToast.success(res.data.message || t('pharmacy_settings:messages.test_sent')))
    } catch (err) {
      const msg = getApiErrorDetail(err, t('pharmacy_settings:messages.unknown_error'))
      import('goey-toast').then(({ gooeyToast }) => gooeyToast.error(msg, { duration: 8000 }))
    } finally {
      setTestingTelegram(false)
    }
  }

  const handleTestWhatsapp = async () => {
    const numero = formData.pharmacist_whatsapp_number
    if (!numero) {
      import('goey-toast').then(({ gooeyToast }) => gooeyToast.error(t('pharmacy_settings:messages.whatsapp_number_required')))
      return
    }
    setTestingWhatsapp(true)
    try {
      const { default: api } = await import('../../services/api')
      const res = await api.post('whatsapp/test/', { numero: numero.replace('+', '') })
      import('goey-toast').then(({ gooeyToast }) => gooeyToast.success(res.data.message || t('pharmacy_settings:messages.test_sent')))
    } catch (err) {
      const msg = getApiErrorDetail(err, t('pharmacy_settings:messages.unknown_error'))
      import('goey-toast').then(({ gooeyToast }) => gooeyToast.error(msg, { duration: 8000 }))
    } finally {
      setTestingWhatsapp(false)
    }
  }

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 2 * 1024 * 1024) {
      import('goey-toast').then(({ gooeyToast }) => gooeyToast.error(t('pharmacy_settings:messages.logo_size')))
      return
    }
    setUploadingLogo(true)
    try {
      await uploadLogo(file)
    } catch {
      /* error already toasted in context */
    } finally {
      setUploadingLogo(false)
      if (logoInputRef.current) logoInputRef.current.value = ''
    }
  }

  const handleLogoRemove = async () => {
    setRemovingLogo(true)
    try {
      await removeLogo()
    } catch {
      /* error already toasted in context */
    } finally {
      setRemovingLogo(false)
    }
  }

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    setSaving(true)
    try {
      await updateSettings(formData)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="p-6 space-y-6" aria-busy="true">
        <div className="space-y-2">
          <Skeleton className="h-8 w-72" />
          <Skeleton className="h-4 w-96" />
        </div>
        <Skeleton className="h-10 w-full rounded-xl" />
        <div className="space-y-4">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-2/3 rounded-xl" />
        </div>
      </div>
    )
  }

  const tabs = [
    { id: 'general', label: t('pharmacy_settings:tabs.general'), icon: Info },
    { id: 'printing', label: t('pharmacy_settings:tabs.printing'), icon: Printer },
    { id: 'stocks', label: t('pharmacy_settings:tabs.stocks'), icon: Package },
    { id: 'tva', label: t('pharmacy_settings:tabs.tva'), icon: Percent },
    { id: 'fiscal', label: t('pharmacy_settings:tabs.fiscal'), icon: DollarSign },
    { id: 'notifications', label: t('pharmacy_settings:tabs.notifications'), icon: Bell },
    { id: 'reports', label: t('pharmacy_settings:tabs.reports'), icon: FileText },
    { id: 'postes_vente', label: t('pharmacy_settings:tabs.sales_points'), icon: Store },
  ] as const

  return (
    <m.div
      variants={staggerContainer}
      initial="hidden"
      animate="show"
      className="h-full flex flex-col overflow-hidden relative"
    >
      {/* Header */}
      <m.div variants={fadeInUp} className="px-6 py-4 border-b shrink-0 flex items-center gap-3">
        <div className="bg-emerald-100 text-emerald-600 rounded-xl p-2.5 shrink-0">
          <Settings className="size-6" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-normal text-slate-900 tracking-tight truncate">
            {t('pharmacy_settings:title')}
          </h1>
          <p className="text-sm text-slate-500">{t('subtitle')}</p>
        </div>
        <SettingsSearch onNavigate={handleSearchNavigate} />
      </m.div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as TabId)} className="flex-1 flex flex-col min-h-0">
        <TabsList className="mx-6 mt-4 self-start">
          {tabs.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id} className="gap-2">
              <tab.icon className="h-4 w-4" />
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* Content Area */}
        <div className="flex-1 overflow-auto bg-muted/30" data-settings-scroll>
          <div className="max-w-4xl mx-auto p-6 pb-32">
            <form onSubmit={handleSubmit} className="space-y-8">
            
            {/* --- TAB: GENERAL --- */}
            <TabsContent value="general" className="mt-0 data-[state=inactive]:hidden space-y-8">
              <GeneralTab
                formData={formData}
                handleChange={handleChange}
                t={t}
                logo={settings.logo}
                logoInputRef={logoInputRef}
                handleLogoUpload={handleLogoUpload}
                handleLogoRemove={handleLogoRemove}
                uploadingLogo={uploadingLogo}
                removingLogo={removingLogo}
              />
            </TabsContent>

            {/* --- TAB: PRINTING --- */}
            <TabsContent value="printing" className="mt-0 data-[state=inactive]:hidden space-y-8">
              <PrintingTab
                formData={formData}
                handleChange={handleChange}
                t={t}
                invSettings={invSettings}
                updateInvSettings={updateInvSettings}
              />
            </TabsContent>

            {/* --- TAB: STOCKS & ORDERS --- */}
            <TabsContent value="stocks" className="mt-0 data-[state=inactive]:hidden space-y-8">
              <StocksTab
                formData={formData}
                handleChange={handleChange}
                t={t}
              />
            </TabsContent>

            {/* --- TAB: TVA --- */}
            <TabsContent value="tva" className="mt-0 data-[state=inactive]:hidden space-y-8">
              <TVATab
                formData={formData}
                handleChange={handleChange}
                t={t}
                tvaList={tvaList}
                loadingTVA={loadingTVA}
                deleteTVA={deleteTVA}
                newTvaRate={newTvaRate}
                setNewTvaRate={setNewTvaRate}
                newTvaLabel={newTvaLabel}
                setNewTvaLabel={setNewTvaLabel}
                addingTva={addingTva}
                handleAddTva={handleAddTva}
              />
            </TabsContent>

            {/* --- TAB: FISCALITÉ --- */}
            <TabsContent value="fiscal" className="mt-0 data-[state=inactive]:hidden space-y-8">
              <FiscalTab
                formData={formData}
                handleChange={handleChange}
                t={t}
                isMargeAdministree={isMargeAdministree}
                isReel={isReel}
              />
            </TabsContent>

            {/* --- TAB: NOTIFICATIONS --- */}
            <TabsContent value="notifications" className="mt-0 data-[state=inactive]:hidden space-y-8">
              <NotificationsTab
                formData={formData}
                handleChange={handleChange}
                t={t}
                testingWhatsapp={testingWhatsapp}
                testingTelegram={testingTelegram}
                gettingChatId={gettingChatId}
                handleTestWhatsapp={handleTestWhatsapp}
                handleTestTelegram={handleTestTelegram}
                handleGetChatId={handleGetChatId}
              />
            </TabsContent>

            {/* --- TAB: RAPPORTS AUTOMATIQUES --- */}
            <TabsContent value="reports" className="mt-0 data-[state=inactive]:hidden space-y-8">
              <ReportsTab
                formData={formData}
                handleChange={handleChange}
                t={t}
              />
            </TabsContent>

            {/* --- TAB: POINTS DE VENTE --- */}
            <TabsContent value="postes_vente" className="mt-0 data-[state=inactive]:hidden space-y-8">
              <PosteVenteSettingsSection />
            </TabsContent>
          </form>
        </div>
      </div>
      </Tabs>

      {/* STICKY BOTTOM ACTION BAR */}
      <m.div variants={fadeInUp} className="absolute bottom-0 left-0 right-0 p-6 bg-white/90 backdrop-blur-xl border-t z-50 flex justify-center items-center">
        <Button
          onClick={() => handleSubmit()}
          disabled={saving}
          size="lg"
          className="gap-3 min-w-[240px] text-lg shadow-lg"
        >
          {saving ? (
            t('saving')
          ) : (
            <>
              <Save className="h-5 w-5" />
              {t('save_btn')}
            </>
          )}
        </Button>
      </m.div>
    </m.div>
  )
}
