import { useTranslation } from 'react-i18next'
import PremiumModal from '../common/PremiumModal'

type ClientForm = {
  client_type: 'PARTICULIER' | 'PROFESSIONNEL'
  name: string
  phone: string
  email: string
  address: string
  plafond: string
  taux_couverture: string
  remise_automatique: string
  majoration_pro_pourcentage: string
  is_loyalty_member: boolean
}

interface ClientCreateModalProps {
  isOpen: boolean
  onClose: () => void
  newClientForm: ClientForm
  setNewClientForm: (val: ClientForm | ((prev: ClientForm) => ClientForm)) => void
  isCreatingClient: boolean
  handleCreateClient: (e: React.FormEvent) => void
}

export default function ClientCreateModal({
  isOpen,
  onClose,
  newClientForm,
  setNewClientForm,
  isCreatingClient,
  handleCreateClient
}: ClientCreateModalProps) {
  const { t } = useTranslation(['facturation', 'common'])

  return (
    <PremiumModal
      isOpen={isOpen}
      onClose={onClose}
      title={`➕ ${t('create_client.title')}`}
      subtitle={t('create_client.individual')}
      icon={
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      }
      maxWidth="max-w-lg"
      disableClose={isCreatingClient}
    >
      <form onSubmit={handleCreateClient} className="p-6 space-y-5">
        {/* Nom — seul champ obligatoire */}
        <div>
          <label htmlFor="ccm-name" className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">{t('create_client.name')} *</label>
          <input
            id="ccm-name"
            type="text"
            value={newClientForm.name}
            onChange={e => setNewClientForm((prev) => ({ ...prev, name: e.target.value }))}
            className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            placeholder={t('create_client.name')}
            required
            autoFocus
          />
        </div>

        {/* Téléphone — facultatif */}
        <div>
          <label htmlFor="ccm-phone" className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">{t('create_client.phone')}</label>
          <input
            id="ccm-phone"
            type="tel"
            value={newClientForm.phone}
            onChange={e => setNewClientForm((prev) => ({ ...prev, phone: e.target.value }))}
            className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            placeholder={t('create_client.phone')}
          />
        </div>

        {/* Email — facultatif */}
        <div>
          <label htmlFor="ccm-email" className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">{t('create_client.email')}</label>
          <input
            id="ccm-email"
            type="email"
            value={newClientForm.email}
            onChange={e => setNewClientForm((prev) => ({ ...prev, email: e.target.value }))}
            className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            placeholder={t('create_client.email')}
          />
        </div>

        {/* Adresse — facultative */}
        <div>
          <label htmlFor="ccm-address" className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">{t('create_client.address')}</label>
          <textarea
            id="ccm-address"
            value={newClientForm.address}
            onChange={e => setNewClientForm((prev) => ({ ...prev, address: e.target.value }))}
            className="w-full h-16 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 resize-none"
            placeholder={t('create_client.address')}
          />
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" className="inline-flex items-center justify-center h-9 px-6 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 transition-colors" onClick={onClose}>
            {t('create_client.cancel')}
          </button>
          <button type="submit" className="inline-flex items-center justify-center h-9 px-8 rounded-xl text-sm font-semibold bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 transition-colors" disabled={isCreatingClient}>
            {isCreatingClient ? (
              <div className="animate-spin rounded-full size-4 border-b-2 border-white"></div>
            ) : (
              <> {t('create_client.submit')}</>
            )}
          </button>
        </div>
      </form>
    </PremiumModal>
  )
}
