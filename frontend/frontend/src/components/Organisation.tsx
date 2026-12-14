import { useState } from 'react';
import { m } from 'framer-motion';
import { staggerContainer, fadeInUp } from '../lib/motion';
import { LayoutGrid, Tablets, FolderTree, Settings } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import CategoryManager from './common/CategoryManager';
import ConfigOptionManager from './common/ConfigOptionManager';

interface OrganisationProps {
  defaultTab?: 'rayons' | 'formes' | 'groupes';
}

export default function Organisation({ defaultTab = 'rayons' }: OrganisationProps) {
  const { t } = useTranslation('stock');
  const [activeTab, setActiveTab] = useState<'rayons' | 'formes' | 'groupes' | 'motifs'>(defaultTab);

  type CategoryConfig = {
    type: 'rayon' | 'forme' | 'groupe';
    title: string;
    icon: React.ReactNode;
    apiPath: string;
    hasHierarchy?: boolean;
    hasDescription?: boolean;
    isConfigOption?: false;
  };
  type ConfigOptionConfig = {
    type: string;
    title: string;
    subtitle?: string;
    icon?: React.ReactNode;
    isConfigOption: true;
  };
  const tabs: {
    id: 'rayons' | 'formes' | 'groupes' | 'motifs';
    label: string;
    icon: React.ReactNode;
    color: string;
    config: CategoryConfig | ConfigOptionConfig;
  }[] = [
    { 
      id: 'rayons', 
      label: t('organisation.tabs.rayons'), 
      icon: <FolderTree size={18} />, 
      color: 'primary',
      config: {
        type: 'rayon' as const,
        title: t('organisation.category_manager.name_label', { type: 'Rayon' }),
        icon: <FolderTree size={20} />,
        apiPath: '/api/rayons/',
        hasHierarchy: true,
        hasDescription: false
      }
    },
    { 
      id: 'formes', 
      label: t('organisation.tabs.formes'), 
      icon: <Tablets size={18} />, 
      color: 'secondary',
      config: {
        type: 'forme' as const,
        title: t('organisation.category_manager.name_label', { type: 'Forme' }),
        icon: <Tablets size={20} />,
        apiPath: '/api/formes/',
        hasHierarchy: false,
        hasDescription: true
      }
    },
    { 
      id: 'groupes', 
      label: t('organisation.tabs.groupes'), 
      icon: <LayoutGrid size={18} />, 
      color: 'accent',
      config: {
        type: 'groupe' as const,
        title: t('organisation.category_manager.name_label', { type: 'Groupe' }),
        icon: <LayoutGrid size={20} />,
        apiPath: '/api/groupes/',
        hasHierarchy: false,
        hasDescription: true
      }
    },
    { 
      id: 'motifs', 
      label: t('organisation.tabs.motifs'), 
      icon: <Settings size={18} />, 
      color: 'warning',
      config: {
        type: 'STOCK_ADJ',
        title: t('organisation.config_option_manager.title'),
        subtitle: t('organisation.config_option_manager.subtitle'),
        icon: <Settings size={20} />,
        isConfigOption: true
      }
    },
  ];

  const currentTab = tabs.find(t => t.id === activeTab)!;

  return (
    <m.div
      variants={staggerContainer}
      initial="hidden"
      animate="show"
      className="h-full flex flex-col bg-slate-50 p-2 sm:p-4 gap-4 font-sans overflow-hidden"
    >
      <m.div variants={fadeInUp} className="bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col">
        <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
           <div>
              <h1 className="text-xl font-normal text-slate-900 tracking-tight">{t('organisation.title')}</h1>
              <p className="text-slate-500 text-sm mt-1">{t('organisation.subtitle')}</p>
           </div>

           <div className="bg-slate-100 p-1 rounded-xl border border-slate-200 flex flex-wrap gap-1">
              {tabs.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-5 py-2 rounded-lg font-normal text-sm transition-all ${
                    activeTab === tab.id
                    ? 'bg-white text-slate-800 shadow-sm'
                    : 'text-slate-500 hover:bg-slate-200'
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              ))}
           </div>
        </div>
      </m.div>

      <m.div variants={fadeInUp} className="w-full flex-1 min-h-0">
         {currentTab.config.isConfigOption ? (
            <ConfigOptionManager
               key={activeTab}
               type={currentTab.config.type}
               title={currentTab.config.title}
               icon={currentTab.config.icon}
            />
         ) : (
            <CategoryManager
              key={activeTab} // Force remount on tab change to reset states
              {...currentTab.config}
            />
         )}
      </m.div>
    </m.div>
  );
}
