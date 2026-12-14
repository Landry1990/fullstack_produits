import React from 'react';
import { m } from 'framer-motion';
import { staggerContainer, fadeInUp } from '../lib/motion';
import { useTranslation } from 'react-i18next';
import { 
  BookOpen, 
  TrendingUp, 
  Users, 
  Package, 
  ShieldCheck, 
  AlertTriangle, 
  Lightbulb,
  ArrowRight,
  Info
} from 'lucide-react';

const GuideFinancier: React.FC = () => {
  const { t } = useTranslation(['finance', 'common']);

  return (
    <m.div
      variants={staggerContainer}
      initial="hidden"
      animate="show"
      className="p-6 max-w-5xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700"
    >
      {/* Hero Header */}
      <m.div variants={fadeInUp} className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl p-8 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-white/20 p-2 rounded-xl backdrop-blur-md">
              <BookOpen className="size-6" />
            </div>
            <span className="text-sm font-normal uppercase tracking-widest opacity-80">{t('guide.documentation')}</span>
          </div>
          <h1 className="text-4xl font-normal mb-2">{t('guide.title')}</h1>
          <p className="text-lg opacity-90 max-w-2xl">
            {t('guide.subtitle')}
          </p>
        </div>
        <div className="absolute right-[-10%] top-[-20%] opacity-10">
          <TrendingUp className="size-64" />
        </div>
      </m.div>

      <m.div variants={fadeInUp} className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Navigation Rapide */}
        <div className="md:col-span-1 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm sticky top-24 p-4">
            <h3 className="font-normal text-xs uppercase tracking-widest text-slate-400 mb-4">{t('guide.summary')}</h3>
            <nav className="space-y-1">
              <a href="#vendeurs" className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-100 transition-colors group">
                <div className="flex items-center gap-3">
                  <Users className="size-4 text-blue-500" />
                  <span className="text-sm font-normal text-slate-700">{t('guide.sections.seller_ranking.title')}</span>
                </div>
                <ArrowRight className="size-3 opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0 text-slate-400" />
              </a>
              <a href="#fournisseurs" className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-100 transition-colors group">
                <div className="flex items-center gap-3">
                  <Package className="size-4 text-indigo-500" />
                  <span className="text-sm font-normal text-slate-700">{t('guide.sections.supplier_purchases.title')}</span>
                </div>
                <ArrowRight className="size-3 opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0 text-slate-400" />
              </a>
              <a href="#scoring" className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-100 transition-colors group">
                <div className="flex items-center gap-3">
                  <ShieldCheck className="size-4 text-emerald-500" />
                  <span className="text-sm font-normal text-slate-700">{t('guide.sections.scoring_performance.title')}</span>
                </div>
                <ArrowRight className="size-3 opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0 text-slate-400" />
              </a>
              <a href="#opportunites" className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-100 transition-colors group">
                <div className="flex items-center gap-3">
                  <Lightbulb className="size-4 text-amber-500" />
                  <span className="text-sm font-normal text-slate-700">{t('guide.sections.advanced_analysis.title')}</span>
                </div>
                <ArrowRight className="size-3 opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0 text-slate-400" />
              </a>
            </nav>
          </div>
        </div>

        {/* Content Area */}
        <div className="md:col-span-2 space-y-12">
          
          {/* Section 1: Classement Vendeurs */}
          <section id="vendeurs" className="scroll-mt-24">
            <div className="flex items-center gap-3 mb-6">
              <div className="size-10 rounded-2xl bg-blue-100 flex items-center justify-center">
                <Users className="size-5 text-blue-600" />
              </div>
              <h2 className="text-2xl font-normal">{t('guide.sections.seller_ranking.title')}</h2>
            </div>
            <div className="prose prose-sm max-w-none text-slate-600 leading-relaxed">
              <p>
                {t('guide.sections.seller_ranking.desc')}
              </p>
              <div className="bg-slate-50 rounded-2xl p-6 my-6 border border-slate-200">
                <h4 className="flex items-center gap-2 text-blue-600 font-normal mb-3 uppercase tracking-tighter text-xs">
                  <Info className="size-4" /> {t('guide.sections.seller_ranking.methodology')}
                </h4>
                <ul className="list-disc list-inside space-y-2 text-sm">
                  <li>{t('guide.sections.seller_ranking.methodology_desc')}</li>
                  <li className="font-normal mt-2">{t('guide.sections.seller_ranking.calculation')}</li>
                  <li className="ml-4">{t('guide.sections.seller_ranking.basket_desc')}</li>
                  <li className="ml-4">{t('guide.sections.seller_ranking.evolution_desc')}</li>
                </ul>
              </div>
            </div>
          </section>

          {/* Section 2: Achats Fournisseurs */}
          <section id="fournisseurs" className="scroll-mt-24">
            <div className="flex items-center gap-3 mb-6">
              <div className="size-10 rounded-2xl bg-indigo-100 flex items-center justify-center">
                <Package className="size-5 text-indigo-600" />
              </div>
              <h2 className="text-2xl font-normal">{t('guide.sections.supplier_purchases.title')}</h2>
            </div>
            <div className="prose prose-sm max-w-none text-slate-600">
              <p>
                {t('guide.sections.supplier_purchases.desc')}
              </p>
              <div className="bg-slate-50 rounded-2xl p-6 my-6 border border-slate-200">
                <h4 className="flex items-center gap-2 text-indigo-600 font-normal mb-3 uppercase tracking-tighter text-xs">
                  <Info className="size-4" /> {t('guide.sections.supplier_purchases.methodology')}
                </h4>
                <p className="text-sm mb-4">
                  {t('guide.sections.supplier_purchases.methodology_desc')}
                </p>
                <h4 className="text-xs font-normal uppercase tracking-widest text-slate-400 mb-2">{t('guide.sections.supplier_purchases.calculation')}</h4>
                <div className="mb-4 font-mono p-4 bg-slate-100 rounded-xl text-center font-normal text-sm text-slate-700">
                  {t('guide.sections.supplier_purchases.formula')}
                </div>
              </div>
            </div>
          </section>

          {/* Section 3: Scoring Performance */}
          <section id="scoring" className="scroll-mt-24">
            <div className="flex items-center gap-3 mb-6">
              <div className="size-10 rounded-2xl bg-emerald-100 flex items-center justify-center">
                <ShieldCheck className="size-5 text-emerald-600" />
              </div>
              <h2 className="text-2xl font-normal">{t('guide.sections.scoring_performance.title')}</h2>
            </div>
            <div className="space-y-6">
              <p className="text-sm text-slate-600">
                {t('guide.sections.scoring_performance.desc')}
              </p>
              <h4 className="text-xs font-normal uppercase tracking-widest text-slate-400">{t('guide.sections.scoring_performance.criteria')}</h4>
              <div className="grid grid-cols-1 gap-4">
                <div className="flex gap-4 p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
                  <div className="font-normal text-2xl text-slate-200">30%</div>
                  <div>
                    <h4 className="font-normal text-slate-700">{t('guide.sections.scoring_performance.volume')}</h4>
                    <p className="text-xs text-slate-500">{t('guide.sections.scoring_performance.volume_desc')}</p>
                  </div>
                </div>
                <div className="flex gap-4 p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
                  <div className="font-normal text-2xl text-slate-200">30%</div>
                  <div>
                    <h4 className="font-normal text-slate-700">{t('guide.sections.scoring_performance.quality')}</h4>
                    <p className="text-xs text-slate-500">{t('guide.sections.scoring_performance.quality_desc')}</p>
                  </div>
                </div>
                <div className="flex gap-4 p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
                  <div className="font-normal text-2xl text-slate-200">40%</div>
                  <div>
                    <h4 className="font-normal text-slate-700">{t('guide.sections.scoring_performance.regularity')}</h4>
                    <p className="text-xs text-slate-500">{t('guide.sections.scoring_performance.regularity_desc')}</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Section 4: Analyse Avancée */}
          <section id="opportunites" className="scroll-mt-24 pb-12">
            <div className="flex items-center gap-3 mb-6">
              <div className="size-10 rounded-2xl bg-amber-100 flex items-center justify-center">
                <Lightbulb className="size-5 text-amber-600" />
              </div>
              <h2 className="text-2xl font-normal">{t('guide.sections.advanced_analysis.title')}</h2>
            </div>
            <div className="prose prose-sm max-w-none text-slate-600">
              <p>{t('guide.sections.advanced_analysis.desc')}</p>
              
              <div className="grid grid-cols-1 gap-4 mt-6">
                <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-2xl p-4 shadow-sm">
                  <AlertTriangle className="size-5 text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-normal text-amber-800">{t('guide.sections.advanced_analysis.low_margin')}</h4>
                    <p className="text-xs text-amber-700">{t('guide.sections.advanced_analysis.low_margin_desc')}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                  <Lightbulb className="size-5 text-emerald-500 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-normal text-slate-700">{t('guide.sections.advanced_analysis.price_optimization')}</h4>
                    <p className="text-xs text-slate-500">{t('guide.sections.advanced_analysis.price_optimization_desc')}</p>
                  </div>
                </div>
              </div>

              {/* Note sur les tableaux vides */}
              <div className="bg-blue-50 border border-blue-100 rounded-2xl p-6 mt-8">
                <h4 className="flex items-center gap-2 text-blue-600 font-normal mb-3 uppercase tracking-tighter text-xs">
                  <Info className="size-4" /> {t('guide.sections.advanced_analysis.empty_table_title')}
                </h4>
                <p className="text-sm text-blue-800/80 mb-4">
                  {t('guide.sections.advanced_analysis.empty_table_desc')}
                </p>
                <ul className="space-y-3 text-sm text-blue-900/70">
                  <li className="flex gap-2">
                    <span className="font-normal text-blue-600">01.</span>
                    <span>{t('guide.sections.advanced_analysis.reason_1')}</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="font-normal text-blue-600">02.</span>
                    <span>{t('guide.sections.advanced_analysis.reason_2')}</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="font-normal text-blue-600">03.</span>
                    <span>{t('guide.sections.advanced_analysis.reason_3')}</span>
                  </li>
                </ul>
              </div>
            </div>
          </section>
        </div>
      </m.div>
    </m.div>
  );
};

export default GuideFinancier;
