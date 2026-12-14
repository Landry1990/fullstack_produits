import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { 
  Plus, Pencil, Trash2, 
  Settings, Search, Hash, 
  Type, CheckCircle2, XCircle, Loader2
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { gooeyToast } from 'goey-toast';
import { useConfirm } from '../../hooks/useConfirm';
import PremiumModal from './PremiumModal';
import { EmptyState } from '../ui/EmptyState';
import { Skeleton } from '../shadcn/skeleton';
import { logger } from '../../utils/logger'

interface ConfigOption {
  id: number;
  code: string;
  label: string;
  type: string;
  value?: string;
  is_active: boolean;
  order: number;
}

interface ConfigOptionManagerProps {
  type: string;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
}

export default function ConfigOptionManager({ 
  type, 
  title, 
  subtitle,
  icon = <Settings size={20} />
}: ConfigOptionManagerProps) {
  const { t } = useTranslation(['common', 'stock']);
  const confirm = useConfirm();
  const [options, setOptions] = useState<ConfigOption[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOption, setEditingOption] = useState<ConfigOption | null>(null);
  const [formData, setFormData] = useState({ 
    code: '', 
    label: '', 
    value: '', 
    order: 0,
    is_active: true 
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchOptions = async () => {
    try {
      setLoading(true);
      const res = await api.get(`configuration-options/?type=${type}`);
      const data = res.data.results || res.data;
      setOptions(Array.isArray(data) ? data : []);
    } catch (err) {
      logger.error(`Error fetching config options:`, err);
      gooeyToast.error(t('common:messages.load_error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOptions();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...formData,
      type: type,
      code: formData.code.toUpperCase().replace(/\s+/g, '_')
    };

    setSaving(true);
    try {
      if (editingOption) {
        const { data: updated } = await api.put(`configuration-options/${editingOption.id}/`, payload);
        setOptions(prev => prev.map(o => o.id === updated.id ? updated : o));
        gooeyToast.success(t('common:messages.success_save'));
      } else {
        const { data: created } = await api.post('configuration-options/', payload);
        setOptions(prev => [...prev, created].slice().sort((a, b) => a.order - b.order || a.label.localeCompare(b.label)));
        gooeyToast.success(t('common:messages.success_save'));
      }
      setIsModalOpen(false);
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { non_field_errors?: string[]; detail?: string } } };
      const errorMsg = apiErr?.response?.data?.non_field_errors?.[0] || apiErr?.response?.data?.detail || t('common:messages.error_saving');
      gooeyToast.error(errorMsg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    const confirmed = await confirm({
      title: t('common:actions.delete'),
      message: t('common:messages.confirm_delete'),
      variant: 'danger'
    });
    if (!confirmed) return;

    const originalOptions = options;
    setOptions(prev => prev.filter(o => o.id !== id));
    try {
      await api.delete(`configuration-options/${id}/`);
      gooeyToast.success(t('common:messages.success_delete'));
    } catch {
      setOptions(originalOptions);
      gooeyToast.error(t('common:messages.error_deleting'));
    }
  };

  const filteredOptions = options.filter(o => 
    o.label.toLowerCase().includes(searchTerm.toLowerCase()) || 
    o.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full gap-6 animate-in fade-in duration-500">
      
      {/* Header Controls */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
         <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-4 w-full md:w-auto">
               <div className="p-3 bg-slate-100 rounded-2xl text-slate-600">
                  {icon}
               </div>
               <div>
                  <h2 className="text-2xl font-normal tracking-tight text-slate-800">{title}</h2>
                  {subtitle && <p className="text-sm text-slate-400 font-medium">{subtitle}</p>}
               </div>
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto">
               <div className="relative flex-1 md:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-300" />
                  <input
                    type="text"
                    placeholder={t('common:actions.search')}
                    aria-label={t('common:actions.search')}
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 h-11 text-sm font-medium text-slate-700 focus:outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                  />
               </div>
               <button
                 className="inline-flex items-center gap-2 px-6 h-11 bg-emerald-600 text-white rounded-xl text-sm font-normal hover:bg-emerald-700 transition-colors shadow-sm"
                 aria-label={t('common:actions.add')}
                 onClick={() => {
                   setEditingOption(null);
                   setFormData({ code: '', label: '', value: '', order: 0, is_active: true });
                   setIsModalOpen(true);
                 }}
               >
                 <Plus size={18} aria-hidden="true" />
                 <span className="hidden sm:inline">{t('common:actions.add')}</span>
               </button>
            </div>
         </div>
      </div>

      {/* Grid View */}
      <div className="flex-1 overflow-y-auto">
         {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
               {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-36 rounded-2xl" />
               ))}
            </div>
         ) : filteredOptions.length === 0 ? (
            <EmptyState
               className="h-64 bg-white rounded-2xl border-2 border-dashed border-slate-200"
               icon={<Settings className="size-8" />}
               title={<span className="text-xl font-normal">{searchTerm ? t('common:no_results_found') : t('common:messages.no_data')}</span>}
            />
         ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
               {filteredOptions.map(option => (
                  <div key={option.id} className={`group bg-white p-5 rounded-2xl shadow-sm border border-slate-200 hover:shadow-md hover:border-slate-300 transition-all duration-300 relative overflow-hidden ${!option.is_active ? 'opacity-60' : ''}`}>
                     <div className={`absolute top-0 right-0 w-24 h-24 -mr-8 -mt-8 rounded-full blur-3xl opacity-10 ${option.is_active ? 'bg-emerald-500' : 'bg-red-500'}`}></div>

                     <div className="flex justify-between items-start mb-4 relative z-10">
                        <div className="flex items-center gap-3">
                           <div className={`p-2 rounded-xl ${option.is_active ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'}`}>
                              {option.is_active ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                           </div>
                           <div className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 font-mono text-caption uppercase tracking-wider">{option.code}</div>
                        </div>
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                           <button
                             className="inline-flex items-center justify-center size-7 rounded-md text-slate-400 hover:bg-emerald-50 hover:text-emerald-600 transition-colors"
                             aria-label={`${t('common:actions.edit')} ${option.label}`}
                             onClick={() => {
                               setEditingOption(option);
                               setFormData({
                                 code: option.code,
                                 label: option.label,
                                 value: option.value || '',
                                 order: option.order,
                                 is_active: option.is_active
                               });
                               setIsModalOpen(true);
                             }}
                           >
                             <Pencil size={14} />
                           </button>
                           <button
                             className="inline-flex items-center justify-center size-7 rounded-md text-slate-400 hover:bg-red-50 hover:text-red-500 transition-colors"
                             aria-label={`${t('common:actions.delete')} ${option.label}`}
                             onClick={() => handleDelete(option.id)}
                           >
                             <Trash2 size={14} aria-hidden="true" />
                           </button>
                        </div>
                     </div>

                     <h3 className="text-lg font-normal mb-1 text-slate-800 group-hover:text-emerald-700 transition-colors">{option.label}</h3>

                     <div className="flex items-center gap-4 text-xs font-medium text-slate-400">
                        <div className="flex items-center gap-1">
                           <Hash size={12} />
                           {t('stock:organisation.category_manager.order_label')}: {option.order}
                        </div>
                        {option.value && (
                           <div className="flex items-center gap-1">
                              <Type size={12} />
                              {option.value}
                           </div>
                        )}
                     </div>
                  </div>
               ))}
            </div>
         )}
      </div>

      {/* MODAL: CREATE/EDIT */}
      <PremiumModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingOption ? t('common:actions.edit') : t('common:actions.add')}
        subtitle={title}
        icon={editingOption ? <Pencil className="size-5" /> : <Plus className="size-5" />}
      >
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
           <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="col-span-2 sm:col-span-1">
                 <label htmlFor="config-option-code" className="block text-xs font-normal uppercase tracking-wider text-slate-400 mb-2">{t('stock:organisation.config_option_manager.code_label')}</label>
                 <input
                   id="config-option-code"
                   type="text"
                   className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 h-12 text-sm font-mono uppercase text-slate-700 focus:outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all disabled:opacity-60"
                   value={formData.code}
                   onChange={e => setFormData({...formData, code: e.target.value.toUpperCase()})}
                   required
                   placeholder={t('stock:organisation.config_option_manager.code_placeholder')}
                   disabled={!!editingOption}
                 />
              </div>
              <div className="col-span-2 sm:col-span-1">
                 <label htmlFor="config-option-order" className="block text-xs font-normal uppercase tracking-wider text-slate-400 mb-2">{t('stock:organisation.category_manager.order_label')}</label>
                 <input
                   id="config-option-order"
                   type="number"
                   className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 h-12 text-sm font-medium text-slate-700 focus:outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                   value={formData.order}
                   onChange={e => {
                     const parsed = e.target.value ? parseInt(e.target.value, 10) : undefined;
                     setFormData({...formData, order: parsed !== undefined && !Number.isNaN(parsed) ? parsed : 0});
                   }}
                   required
                 />
              </div>
           </div>

           <div>
              <label htmlFor="config-option-label" className="block text-xs font-normal uppercase tracking-wider text-slate-400 mb-2">{t('stock:organisation.config_option_manager.label_label')}</label>
              <input
                id="config-option-label"
                type="text"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 h-12 text-sm font-medium text-slate-700 focus:outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                value={formData.label}
                onChange={e => setFormData({...formData, label: e.target.value})}
                required
                placeholder={t('stock:organisation.config_option_manager.label_placeholder')}
              />
           </div>

           <div>
              <label htmlFor="config-option-value" className="block text-xs font-normal uppercase tracking-wider text-slate-400 mb-2">{t('stock:organisation.config_option_manager.value_label')}</label>
              <input
                id="config-option-value"
                type="text"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 h-12 text-sm font-medium text-slate-700 focus:outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                value={formData.value}
                onChange={e => setFormData({...formData, value: e.target.value})}
                placeholder={t('stock:organisation.config_option_manager.value_placeholder')}
              />
           </div>

           <div className="space-y-1.5">
              <label className="flex items-center gap-3 cursor-pointer">
                 <input
                   type="checkbox"
                   className="size-4 rounded border-slate-300 accent-emerald-600 cursor-pointer"
                   checked={formData.is_active}
                   onChange={e => setFormData({...formData, is_active: e.target.checked})}
                 />
                 <span className="text-sm font-normal text-slate-500">{t('stock:organisation.config_option_manager.is_active_label')}</span>
              </label>
           </div>

           <div className="flex justify-end gap-3 pt-6 border-t border-slate-100">
              <button type="button" className="inline-flex items-center h-9 px-5 text-slate-600 hover:bg-slate-100 rounded-xl text-sm font-medium transition-colors" onClick={() => setIsModalOpen(false)}>{t('common:actions.cancel')}</button>
              <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 h-9 px-8 bg-emerald-600 text-white rounded-xl text-sm font-normal hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed">
                 {saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                 {editingOption ? t('stock:organisation.config_option_manager.update_btn') : t('stock:organisation.config_option_manager.save_btn')}
              </button>
           </div>
        </form>
      </PremiumModal>
    </div>
  );
}
