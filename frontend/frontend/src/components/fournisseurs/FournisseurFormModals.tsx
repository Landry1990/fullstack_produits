import { useEffect, useId, isValidElement, cloneElement } from 'react';
import type { ReactElement, ReactNode, FormEvent } from 'react';
import { X, Plus, Save, Building2, Loader2 } from 'lucide-react';
import type { useFournisseurs } from '../../hooks/useFournisseurs';
import type { Fournisseur } from '../../types';

interface Props {
  hook: ReturnType<typeof useFournisseurs>;
}

// Composants Field et Section déplacés hors du composant parent pour éviter recréation à chaque render
const Field = ({
  label, children, required
}: {
  label: string;
  children: ReactNode;
  required?: boolean;
}) => {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-medium text-base-content/60">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {isValidElement(children) ? cloneElement(children as ReactElement<{ id?: string }>, { id }) : children}
    </div>
  );
};

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="bg-base-100 p-5 rounded-xl border border-base-200 shadow-sm space-y-4">
    <h4 className="text-xs font-semibold uppercase tracking-wider text-base-content/50">
      {title}
    </h4>
    {children}
  </div>
);

export default function FournisseurFormModals({ hook }: Props) {
  const { state, actions } = hook;
  const {
    t,
    isAddModalOpen,
    isEditModalOpen,
    newFournisseur,
    editingFournisseur,
    isSubmitting
  } = state;

  // Fermeture des modals via la touche Échap
  useEffect(() => {
    if (!isAddModalOpen && !isEditModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isEditModalOpen) actions.closeEditModal();
        else actions.closeAddModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAddModalOpen, isEditModalOpen, actions]);

  const renderForm = (isEdit: boolean) => {
    const data = (isEdit ? editingFournisseur : newFournisseur) as Fournisseur | null;
    if (!data) return null;

    const setData = (updater: (prev: Fournisseur) => Fournisseur) => {
      if (isEdit) {
        state.setEditingFournisseur(prev => prev ? updater(prev) : prev);
      } else {
        state.setNewFournisseur(prev => updater(prev as Fournisseur));
      }
    };

    const handleSubmit = isEdit ? actions.handleEditFournisseur : actions.handleAddFournisseur;
    const close = isEdit ? actions.closeEditModal : actions.closeAddModal;
    const btnLabel = isEdit ? t('providers:form.save_btn') : t('providers:form.add_btn');
    const title = isEdit ? t('providers:form.edit_title') : t('providers:form.add_title');

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        <div className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm" onClick={close} aria-hidden="true" />
        <div className="relative z-10 w-full max-w-2xl max-h-[92vh] flex flex-col bg-base-100 rounded-xl shadow-2xl border border-base-200 m-4" role="dialog" aria-modal="true" aria-label={title}>
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-base-200">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 text-primary rounded-lg">
                <Building2 className="size-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-base-content leading-tight">{title}</h2>
                {isEdit && editingFournisseur && (
                  <span className="text-caption text-base-content/50 font-medium">{editingFournisseur.name}</span>
                )}
              </div>
            </div>
            <button onClick={close} aria-label={t('common:close')} className="p-2 hover:bg-base-200 rounded-lg transition-colors">
              <X className="size-5 text-base-content/50" />
            </button>
          </div>

          {/* Body */}
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
            <Section title={t('providers:form.company_info')}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label={t('providers:form.name')} required>
                  <input
                    type="text"
                    placeholder={t('providers:form.name_placeholder')}
                    value={data.name}
                    onChange={e => setData(f => ({...f, name: e.target.value}))}
                    className="w-full h-10 rounded-lg border border-base-300 bg-base-100 px-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all"
                    required
                    disabled={isSubmitting}
                    autoFocus={!isEdit}
                  />
                </Field>
                <Field label={t('providers:form.phone')}>
                  <input
                    type="tel"
                    placeholder={t('providers:form.phone_placeholder')}
                    value={data.phone}
                    onChange={e => setData(f => ({...f, phone: e.target.value}))}
                    className="w-full h-10 rounded-lg border border-base-300 bg-base-100 px-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all"
                    disabled={isSubmitting}
                  />
                </Field>
              </div>
              <Field label={t('providers:form.email')}>
                <input
                  type="email"
                  placeholder={t('providers:form.email_placeholder')}
                  value={data.email}
                  onChange={e => setData((f) => ({...f, email: e.target.value}))}
                  className="w-full h-10 rounded-lg border border-base-300 bg-base-100 px-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all"
                  disabled={isSubmitting}
                />
              </Field>
              <label className="flex items-center gap-3 p-3 rounded-lg border border-base-200 bg-base-200 cursor-pointer hover:border-base-300 transition-colors">
                <input
                  type="checkbox"
                  checked={data.is_divers || false}
                  onChange={e => setData(f => ({...f, is_divers: e.target.checked}))}
                  className="size-4 rounded border-base-300 text-primary focus:ring-primary cursor-pointer"
                  disabled={isSubmitting}
                />
                <div className="flex flex-col">
                  <span className="text-sm font-medium text-base-content">{t('suppliers:form.misc_name')}</span>
                  <span className="text-label text-base-content/60">{t('suppliers:form.misc_desc')}</span>
                </div>
              </label>
            </Section>

            <Section title={t('providers:form.payment_conditions')}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label={t('providers:form.payment_type')}>
                  <select
                    value={data.type_reglement}
                    onChange={e => setData((f) => ({...f, type_reglement: e.target.value as 'FACTURE'|'RELEVE'}))}
                    className="w-full h-10 rounded-lg border border-base-300 bg-base-100 text-sm px-4 outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all"
                    disabled={isSubmitting}
                  >
                    <option value="FACTURE">{t('providers:form.payment_type_invoice')}</option>
                    <option value="RELEVE">{t('providers:form.payment_type_statement')}</option>
                  </select>
                </Field>
                <Field label={t('providers:form.delay')}>
                  <input
                    type="number"
                    min="0"
                    placeholder={t('providers:form.delay_hint')}
                    value={data.delai_paiement_jours}
                    onChange={e => setData((f) => ({...f, delai_paiement_jours: parseInt(e.target.value) || 0}))}
                    className="w-full h-10 rounded-lg border border-base-300 bg-base-100 px-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all"
                    disabled={isSubmitting}
                  />
                </Field>
                <Field label={t('providers:form.taux_precompte')}>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    placeholder="2"
                    value={data.taux_precompte ?? 2}
                    onChange={e => setData((f) => ({...f, taux_precompte: e.target.value}))}
                    className="w-full h-10 rounded-lg border border-base-300 bg-base-100 px-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all"
                    disabled={isSubmitting}
                  />
                  <p className="text-label text-base-content/50 mt-1">{t('providers:form.taux_precompte_hint')}</p>
                </Field>
              </div>
              {data.type_reglement === 'RELEVE' && (
                <div className="p-4 bg-warning/10 border border-orange-100 rounded-lg">
                  <label className="block text-xs font-normal uppercase tracking-wider text-warning mb-2">
                    {t('suppliers:form.releve_duration_label')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    aria-label={t('suppliers:form.releve_duration_label')}
                    placeholder={t('suppliers:form.releve_duration_placeholder')}
                    value={data.periode_releve_jours ?? 10}
                    onChange={e => setData((f) => ({...f, periode_releve_jours: parseInt(e.target.value) || 10}))}
                    className="w-full h-10 rounded-lg border border-base-300 bg-base-100 px-3 text-sm outline-none focus:border-orange-400 focus:ring-1 focus:ring-orange-200 transition-all"
                    disabled={isSubmitting}
                  />
                  <p className="text-label text-orange-500 mt-1">{t('suppliers:form.releve_month_start')}</p>
                </div>
              )}
            </Section>

            <Section title={t('suppliers:logistics_params')}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label={t('suppliers:delivery_delay_days')}>
                  <input
                    type="number"
                    min="0"
                    max="30"
                    placeholder="2"
                    value={data.delai_livraison_jours ?? 2}
                    onChange={e => setData((f) => ({...f, delai_livraison_jours: parseInt(e.target.value) || 2}))}
                    className="w-full rounded-lg border border-base-300 bg-base-100 h-9 text-xs px-3 outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all"
                    disabled={isSubmitting}
                  />
                </Field>
              </div>
              <p className="text-label text-base-content/50 mt-1">{t('suppliers:form.delivery_delay_hint')}</p>
            </Section>

            <Section title={t('providers:form.address_section')}>
              <Field label={t('providers:form.address')}>
                <input
                  type="text"
                  placeholder={t('providers:form.address_placeholder')}
                  value={data.address}
                  onChange={e => setData((f) => ({...f, address: e.target.value}))}
                  className="w-full rounded-lg border border-base-300 bg-base-100 h-9 text-xs px-3 outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all"
                  disabled={isSubmitting}
                />
              </Field>
            </Section>
          </form>

          {/* Footer */}
          <div className="flex justify-end items-center gap-3 px-6 py-4 border-t border-base-200 bg-base-200/50 rounded-b-xl">
            <button
              type="button"
              onClick={close}
              disabled={isSubmitting}
              className="inline-flex items-center px-5 py-2 text-sm font-medium rounded-lg border border-base-300 bg-base-100 text-base-content hover:bg-base-200 transition-colors"
            >
              {t('providers:form.cancel')}
            </button>
            <button
              type="submit"
              onClick={(e) => { e.preventDefault(); handleSubmit(e as unknown as FormEvent<HTMLFormElement>); }}
              disabled={isSubmitting}
              className="inline-flex items-center px-6 py-2 text-sm font-medium rounded-lg text-white bg-primary hover:bg-primary-focus disabled:opacity-60 transition-colors gap-2"
            >
              {isSubmitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                isEdit ? <Save className="size-4" /> : <Plus className="size-4" />
              )}
              {btnLabel}
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      {isAddModalOpen && renderForm(false)}
      {isEditModalOpen && renderForm(true)}
    </>
  );
}
