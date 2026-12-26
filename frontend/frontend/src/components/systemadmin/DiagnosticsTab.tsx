import { useState, useEffect, useCallback, useRef } from 'react';
import {
  RefreshCw, Play, CheckCircle2, XCircle, AlertTriangle, Info, Clock,
  CalendarClock, Printer, Tag, Archive,
} from 'lucide-react';
import type { TFunction, i18n as I18nInstance } from 'i18next';
import { gooeyToast } from 'goey-toast';
import api from '../../services/api';
import { getApiErrorDetail } from '../../utils/errorHandling';
import { Skeleton } from '../shadcn/skeleton';
import type {
  ScheduledTasksData, ScheduledTask, DiagnosticsData, DiagnosticCheckStatus,
} from './types';
import { taskStatusColor } from './types';
import {
  listPrinters,
  getSavedPrinterName,
  getSavedLabelPrinterName,
  shouldOpenDrawer,
  printTestTicket,
  printTestLabel,
  openCashDrawer,
} from '../../services/qzPrinter';

interface DiagnosticsTabProps {
  t: TFunction;
  i18n: I18nInstance;
  /** Remonte le nombre de tâches en retard pour le badge de l'onglet. */
  onLateCount?: (count: number) => void;
}

interface HardwareCheck {
  status: DiagnosticCheckStatus;
  message: string;
  detail: string;
}

const STATUS_ICONS: Record<DiagnosticCheckStatus, typeof CheckCircle2> = {
  ok: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
  info: Info,
};

export function DiagnosticsTab({ t, i18n, onLateCount }: DiagnosticsTabProps) {
  const [tasksData, setTasksData] = useState<ScheduledTasksData | null>(null);
  const [diagData, setDiagData] = useState<DiagnosticsData | null>(null);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [loadingDiag, setLoadingDiag] = useState(true);
  const [runningTask, setRunningTask] = useState<string | null>(null);

  const [hwChecks, setHwChecks] = useState<HardwareCheck[]>([]);
  const [loadingHw, setLoadingHw] = useState(true);
  const [hwBusy, setHwBusy] = useState<'ticket' | 'label' | 'drawer' | null>(null);

  const fetchTasks = useCallback(async () => {
    setLoadingTasks(true);
    try {
      const res = await api.get('/system-admin/scheduled_tasks/');
      setTasksData(res.data);
      onLateCount?.(res.data.late_count || 0);
    } catch {
      setTasksData(null);
    } finally {
      setLoadingTasks(false);
    }
  }, [onLateCount]);

  const fetchDiagnostics = useCallback(async () => {
    setLoadingDiag(true);
    try {
      const res = await api.get('/system-admin/diagnostics/');
      setDiagData(res.data);
    } catch {
      setDiagData(null);
    } finally {
      setLoadingDiag(false);
    }
  }, []);

  const checkHardware = useCallback(async () => {
    setLoadingHw(true);
    const results: HardwareCheck[] = [];
    try {
      const printers = await listPrinters();
      results.push({
        status: printers.length > 0 ? 'ok' : 'warning',
        message: t('diagnostics.hw.qz_connected'),
        detail: t('diagnostics.hw.printers_found', { count: printers.length }),
      });

      const ticket = getSavedPrinterName();
      if (!ticket) {
        results.push({ status: 'info', message: t('diagnostics.hw.ticket_auto'), detail: '' });
      } else if (printers.includes(ticket)) {
        results.push({ status: 'ok', message: t('diagnostics.hw.ticket_found'), detail: ticket });
      } else {
        results.push({
          status: 'error', message: t('diagnostics.hw.ticket_missing'), detail: ticket,
        });
      }

      const label = getSavedLabelPrinterName();
      if (!label) {
        results.push({ status: 'info', message: t('diagnostics.hw.label_not_set'), detail: '' });
      } else if (printers.includes(label)) {
        results.push({ status: 'ok', message: t('diagnostics.hw.label_found'), detail: label });
      } else {
        results.push({
          status: 'error', message: t('diagnostics.hw.label_missing'), detail: label,
        });
      }

      results.push({
        status: 'info',
        message: shouldOpenDrawer()
          ? t('diagnostics.hw.drawer_enabled')
          : t('diagnostics.hw.drawer_disabled'),
        detail: '',
      });
    } catch (e) {
      results.push({
        status: 'error',
        message: t('diagnostics.hw.qz_unreachable'),
        detail: e instanceof Error ? e.message : String(e),
      });
    }
    setHwChecks(results);
    setLoadingHw(false);
  }, [t]);

  useEffect(() => {
    fetchTasks();
    fetchDiagnostics();
    checkHardware();
  }, [fetchTasks, fetchDiagnostics, checkHardware]);

  // Polling des tâches lourdes lancées en arrière-plan (backup, base_backup)
  const pollTimer = useRef<number | null>(null);

  useEffect(() => () => {
    if (pollTimer.current) window.clearTimeout(pollTimer.current);
  }, []);

  const pollTask = useCallback((taskId: string) => {
    const tick = async () => {
      try {
        const res = await api.get('/system-admin/scheduled_task_status/', {
          params: { task: taskId },
        });
        if (res.data?.status === 'running') {
          pollTimer.current = window.setTimeout(tick, 2500);
          return;
        }
        if (res.data?.status === 'done') {
          gooeyToast.success(t('diagnostics.task_done'));
        } else {
          gooeyToast.error(res.data?.error || t('diagnostics.task_failed'));
        }
      } catch {
        gooeyToast.error(t('diagnostics.task_failed'));
      }
      setRunningTask(null);
      fetchTasks();
    };
    pollTimer.current = window.setTimeout(tick, 1500);
  }, [t, fetchTasks]);

  const runTask = async (task: ScheduledTask) => {
    setRunningTask(task.id);
    try {
      if (task.id === 'stock_levels') {
        await api.post('/maintenance/stock_levels_recalc/');
        gooeyToast.success(t('diagnostics.task_started'));
      } else {
        const res = await api.post('/system-admin/run_scheduled_task/', { task: task.id });
        if (res.status === 202) {
          // Tâche lourde démarrée en fond : le polling libère runningTask
          // et rafraîchit la liste à la fin du run.
          gooeyToast.success(t('diagnostics.task_started'));
          pollTask(task.id);
          return;
        }
        if (res.data.success) {
          gooeyToast.success(t('diagnostics.task_done'));
        } else {
          gooeyToast.error(res.data.error || t('diagnostics.task_failed'));
        }
      }
    } catch (e) {
      const err = e as { response?: { status?: number } };
      gooeyToast.error(
        err?.response?.status === 409
          ? t('diagnostics.task_already_running')
          : getApiErrorDetail(e, t('diagnostics.task_failed'))
      );
    }
    setRunningTask(null);
    fetchTasks();
  };

  const runHardwareTest = async (kind: 'ticket' | 'label' | 'drawer') => {
    setHwBusy(kind);
    try {
      const ok =
        kind === 'ticket' ? await printTestTicket()
          : kind === 'label' ? await printTestLabel()
          : await openCashDrawer();
      if (ok) {
        gooeyToast.success(t('diagnostics.hw.test_sent'));
      } else {
        gooeyToast.error(t('diagnostics.hw.test_failed'));
      }
    } catch (e) {
      gooeyToast.error(getApiErrorDetail(e, t('diagnostics.hw.test_failed')));
    } finally {
      setHwBusy(null);
    }
  };

  const formatDate = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString(i18n.language, { dateStyle: 'short', timeStyle: 'short' }) : '—';

  const CheckRow = ({ status, message, detail }: HardwareCheck) => {
    const Icon = STATUS_ICONS[status] || Info;
    return (
      <div className="px-5 py-3 flex items-start gap-3">
        <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${
          status === 'ok' ? 'text-emerald-500'
            : status === 'warning' ? 'text-amber-500'
            : status === 'error' ? 'text-red-500' : 'text-sky-500'
        }`} />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-700">{message}</p>
          {detail && <p className="text-xs text-gray-400 mt-0.5 break-all">{detail}</p>}
        </div>
      </div>
    );
  };

  const hasAlerts =
    (tasksData?.late_count ?? 0) > 0 || (diagData?.errors ?? 0) > 0;

  return (
    <div className="space-y-4">

      {/* Refresh global */}
      <div className="flex justify-end">
        <button
          onClick={() => { fetchTasks(); fetchDiagnostics(); checkHardware(); }}
          disabled={loadingTasks || loadingDiag || loadingHw}
          className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-all"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${(loadingTasks || loadingDiag || loadingHw) ? 'animate-spin' : ''}`} />
          {t('refresh')}
        </button>
      </div>

      {/* Bandeau d'alerte */}
      {hasAlerts && (
        <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
          <p className="text-sm text-amber-800">
            {t('diagnostics.alert_banner', {
              tasks: tasksData?.late_count ?? 0,
              errors: diagData?.errors ?? 0,
            })}
          </p>
        </div>
      )}

      {/* ── Tâches automatiques ── */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-400">
            {t('diagnostics.tasks_title')}
          </h2>
        </div>
        {loadingTasks ? (
          <div className="p-5 space-y-3" aria-busy="true" aria-label={t('loading')}>
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        ) : !tasksData ? (
          <div className="p-8 text-center text-red-500">
            <XCircle className="w-6 h-6 mx-auto mb-2" />
            {t('server_unreachable')}
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {tasksData.tasks.map(task => (
              <div key={task.id} className="px-5 py-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-700">
                    {t(`diagnostics.tasks.${task.id}`, { defaultValue: task.id })}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1.5">
                    <CalendarClock className="w-3 h-3" />
                    {task.schedule}
                    {task.next_run && (
                      <span className="text-gray-300">
                        • {t('diagnostics.next_run')} {formatDate(task.next_run)}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1.5">
                    <Clock className="w-3 h-3" />
                    {t('diagnostics.last_run')} {formatDate(task.last_run)}
                    {task.detail && <span className="text-gray-300">• {task.detail}</span>}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${taskStatusColor(task.status)}`}>
                    {t(`diagnostics.status.${task.status}`)}
                  </span>
                  {task.can_run && (
                    <button
                      onClick={() => runTask(task)}
                      disabled={runningTask !== null}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-all disabled:opacity-50"
                    >
                      <Play className={`w-3 h-3 ${runningTask === task.id ? 'animate-pulse' : ''}`} />
                      {runningTask === task.id ? t('diagnostics.running') : t('diagnostics.run_now')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Vérifications système ── */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-400">
            {t('diagnostics.checks_title')}
          </h2>
        </div>
        {loadingDiag ? (
          <div className="p-5 space-y-3" aria-busy="true" aria-label={t('loading')}>
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}
          </div>
        ) : !diagData ? (
          <div className="p-8 text-center text-red-500">
            <XCircle className="w-6 h-6 mx-auto mb-2" />
            {t('server_unreachable')}
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {diagData.checks.map(check => (
              <CheckRow
                key={check.id}
                status={check.status}
                message={check.message}
                detail={check.detail}
              />
            ))}
          </div>
        )}
      </div>

      {/* ── Périphériques d'impression (ce poste) ── */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-400">
            {t('diagnostics.hw.title')}
          </h2>
          <span className="text-xs text-gray-400">{t('diagnostics.hw.this_machine')}</span>
        </div>
        {loadingHw ? (
          <div className="p-5 space-y-3" aria-busy="true" aria-label={t('loading')}>
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}
          </div>
        ) : (
          <>
            <div className="divide-y divide-gray-50">
              {hwChecks.map((check, i) => (
                <CheckRow key={i} status={check.status} message={check.message} detail={check.detail} />
              ))}
            </div>
            <div className="px-5 py-4 border-t border-gray-100 flex flex-wrap gap-2">
              <button
                onClick={() => runHardwareTest('ticket')}
                disabled={hwBusy !== null}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-all disabled:opacity-50"
              >
                <Printer className="w-3.5 h-3.5" />
                {hwBusy === 'ticket' ? t('diagnostics.hw.sending') : t('diagnostics.hw.test_ticket')}
              </button>
              <button
                onClick={() => runHardwareTest('label')}
                disabled={hwBusy !== null}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-all disabled:opacity-50"
              >
                <Tag className="w-3.5 h-3.5" />
                {hwBusy === 'label' ? t('diagnostics.hw.sending') : t('diagnostics.hw.test_label')}
              </button>
              <button
                onClick={() => runHardwareTest('drawer')}
                disabled={hwBusy !== null}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-all disabled:opacity-50"
              >
                <Archive className="w-3.5 h-3.5" />
                {hwBusy === 'drawer' ? t('diagnostics.hw.sending') : t('diagnostics.hw.test_drawer')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
