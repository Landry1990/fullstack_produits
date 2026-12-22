import { useState, useEffect, useMemo, useCallback } from 'react';
import api from '../services/api';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '../utils/formatters';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from './shadcn/dialog';
import { Input } from './shadcn/input';
import { Select } from './shadcn/select';
import { Button } from './shadcn/button';
import { Badge } from './shadcn/badge';
import { Card } from './shadcn/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from './shadcn/table';
import SkeletonTable from './ui/SkeletonTable';
import { EmptyState } from './ui/EmptyState';
import {
  Search,
  CalendarDays,
  Wallet,
  CheckSquare,
  AlertCircle,
  TrendingDown,
  Clock,
  CheckCircle2,
} from 'lucide-react';

interface Echeance {
  fournisseur_id: number;
  fournisseur_nom: string;
  type_reglement: 'FACTURE' | 'RELEVE';
  commande_id: number | null;
  numero_facture: string;
  montant_du: number;
  date_echeance: string;
  jours_restants: number;
  status: 'EN RETARD' | "AUJOURD'HUI" | 'À VENIR';
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onPointer?: (fournisseurId: number, fournisseurNom: string) => void;
}

const statusBadgeVariant = (status: Echeance['status']): 'destructive' | 'warning' | 'success' | 'ghost' => {
  switch (status) {
    case 'EN RETARD': return 'destructive';
    case "AUJOURD'HUI": return 'warning';
    case 'À VENIR': return 'success';
    default: return 'ghost';
  }
};

export default function EcheancierFournisseursModal({ isOpen, onClose, onPointer }: Props) {
  const { t, i18n } = useTranslation(['providers', 'common', 'suppliers']);
  const [echeances, setEcheances] = useState<Echeance[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('TOUS');

  const fetchEcheances = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get('fournisseurs/echeancier/');
      setEcheances(data);
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } }; message?: string };
      setError(apiErr?.response?.data?.message || apiErr?.message || t('suppliers:errors.load'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (isOpen) {
      fetchEcheances();
      setSearchTerm('');
      setStatusFilter('TOUS');
    }
  }, [isOpen, fetchEcheances]);

  const filteredEcheances = useMemo(() => {
    return echeances.filter(e => {
      const term = searchTerm.toLowerCase();
      const matchSearch = e.fournisseur_nom.toLowerCase().includes(term) ||
                          e.numero_facture.toLowerCase().includes(term);
      const matchStatus = statusFilter === 'TOUS' || e.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [echeances, searchTerm, statusFilter]);

  const summary = useMemo(() => {
    return filteredEcheances.reduce((acc, e) => {
      acc.total += e.montant_du;
      if (e.status === 'EN RETARD') acc.late += e.montant_du;
      else if (e.status === "AUJOURD'HUI") acc.today += e.montant_du;
      else acc.upcoming += e.montant_du;
      return acc;
    }, { total: 0, late: 0, today: 0, upcoming: 0 });
  }, [filteredEcheances]);

  const statusLabel = (status: Echeance['status']) => {
    switch (status) {
      case 'EN RETARD': return t('providers:schedule.status_late');
      case "AUJOURD'HUI": return t('providers:schedule.status_today');
      case 'À VENIR': return t('providers:schedule.status_upcoming');
      default: return status;
    }
  };

  const summaryCards = [
    { label: t('providers:schedule.summary.total'), amount: summary.total, icon: Wallet, variant: 'primary' as const },
    { label: t('providers:schedule.summary.late'), amount: summary.late, icon: TrendingDown, variant: 'error' as const },
    { label: t('providers:schedule.summary.today'), amount: summary.today, icon: Clock, variant: 'warning' as const },
    { label: t('providers:schedule.summary.upcoming'), amount: summary.upcoming, icon: CalendarDays, variant: 'success' as const },
  ];

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-6xl max-h-[90vh] p-0 overflow-hidden flex flex-col">
        <DialogHeader className="p-6 pb-2 border-b border-base-200">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-50 rounded-xl">
              <CalendarDays className="h-6 w-6 text-indigo-600" />
            </div>
            <div>
              <DialogTitle>{t('providers:schedule.title')}</DialogTitle>
              <DialogDescription>{t('providers:schedule.subtitle')}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="p-6 flex flex-col gap-5 overflow-hidden">
          {error && (
            <div className="flex items-center gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm shrink-0">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Summary cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 shrink-0">
            {summaryCards.map((card) => (
              <Card key={card.label} className="p-4 bg-transparent border-2 shadow-none flex items-center gap-3">
                <div className={`p-2 rounded-lg ${
                  card.variant === 'error' ? 'bg-red-50 text-red-600' :
                  card.variant === 'warning' ? 'bg-amber-50 text-amber-600' :
                  card.variant === 'success' ? 'bg-emerald-50 text-emerald-600' :
                  'bg-indigo-50 text-indigo-600'
                }`}>
                  <card.icon className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-caption font-bold uppercase tracking-wider text-base-content/50">{card.label}</div>
                  <div className="text-base font-black text-base-content tabular-nums">{formatCurrency(card.amount)}</div>
                </div>
              </Card>
            ))}
          </div>

          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <div className="w-full flex-1">
              <div className="relative group">
                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 group-focus-within:text-emerald-500 transition-colors" />
                <Input
                  type="text"
                  placeholder={t('providers:schedule.search_placeholder')}
                  className="h-9 text-xs pl-10"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  aria-label={t('providers:schedule.search_placeholder')}
                />
              </div>
            </div>
            <div className="w-full sm:w-48">
              <Select
                className="h-9 text-xs"
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                aria-label={t('providers:schedule.status_all')}
              >
              <option value="TOUS">{t('providers:schedule.status_all')}</option>
              <option value="EN RETARD">{t('providers:schedule.status_late')}</option>
              <option value="AUJOURD'HUI">{t('providers:schedule.status_today')}</option>
              <option value="À VENIR">{t('providers:schedule.status_upcoming')}</option>
              </Select>
            </div>
          </div>

          {loading ? (
            <div className="flex-1 overflow-hidden">
              <SkeletonTable rows={6} columns={6} />
            </div>
          ) : filteredEcheances.length === 0 ? (
            <EmptyState
              variant="base"
              className="flex-1 rounded-xl border border-base-200 bg-base-200/30"
              icon={<CheckCircle2 className="h-8 w-8" />}
              title={t('providers:schedule.empty')}
              description={t('providers:schedule.empty_subtitle')}
            />
          ) : (
            <div className="flex-1 overflow-auto rounded-xl border border-base-200 shadow-sm">
              <Table className="border-0">
                <TableHeader className="bg-base-200/50 sticky top-0 z-10">
                  <TableRow>
                    <TableHead>{t('providers:schedule.table.provider')}</TableHead>
                    <TableHead>{t('providers:schedule.table.ref_type')}</TableHead>
                    <TableHead className="text-right">{t('providers:schedule.table.amount')}</TableHead>
                    <TableHead className="text-center">{t('providers:schedule.table.due_date')}</TableHead>
                    <TableHead className="text-center">{t('providers:schedule.table.status')}</TableHead>
                    <TableHead className="text-center">{t('providers:schedule.table.action')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredEcheances.map((e) => (
                    <TableRow key={`${e.fournisseur_id}-${e.commande_id || 'releve'}`}>
                      <TableCell>
                        <div className="font-bold text-base-content">{e.fournisseur_nom}</div>
                      </TableCell>
                      <TableCell>
                        <div className="font-mono text-xs font-medium bg-base-200 px-2 py-0.5 rounded inline-block text-base-content/80">
                          {e.numero_facture}
                        </div>
                        <div className="text-caption text-base-content/40 mt-0.5 uppercase tracking-wide">
                          {e.type_reglement === 'RELEVE' ? t('providers:schedule.type_statement') : t('providers:schedule.type_invoice')}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className={`font-black tracking-tight tabular-nums ${e.status === 'EN RETARD' ? 'text-red-600' : 'text-base-content'}`}>
                          {formatCurrency(e.montant_du)}
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="font-semibold text-sm text-base-content">
                          {new Date(e.date_echeance).toLocaleDateString(i18n.language.startsWith('en') ? 'en-GB' : 'fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant={statusBadgeVariant(e.status)} className="px-2 py-0 text-[10px]">
                          {statusLabel(e.status)}
                          {e.jours_restants < 0 ? ` ${t('providers:schedule.late_suffix', { count: Math.abs(e.jours_restants) })}` : e.jours_restants > 0 ? ` ${t('providers:schedule.in_days', { count: e.jours_restants })}` : ''}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-2">
                          <Button
                            variant="default"
                            size="sm"
                            onClick={() => onPointer && onPointer(e.fournisseur_id, e.fournisseur_nom)}
                          >
                            <CheckSquare className="h-3.5 w-3.5" />
                            {t('providers:schedule.table.pointage_btn')}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
