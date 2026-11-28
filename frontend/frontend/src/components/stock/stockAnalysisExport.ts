import type { TFunction } from 'i18next';
import { formatDate } from '../../utils/dateUtils';
import type { StockAnalysisItem } from '../../hooks/useStockAnalysis';

export type StockAnalysisExportTab = 'pilotage' | 'unsold' | 'overstock' | 'shortage';

export const buildExportRecords = (
    items: StockAnalysisItem[],
    activeTab: StockAnalysisExportTab,
    t: TFunction,
    locale: string
): Record<string, string | number>[] => {
    if (activeTab === 'unsold') {
        return items.map(item => ({
            [t('stock:analyse.columns.product')]: item.name,
            CIP: item.cip || '-',
            [t('stock:analyse.columns.current_stock')]: item.stock,
            [t('stock:analyse.columns.last_purchase')]: formatDate(item.dernier_achat, locale),
            [t('stock:analyse.columns.last_sale')]: formatDate(item.derniere_vente, locale),
            [t('stock:analyse.columns.inactive_since')]: item.days_since_sale != null ? `${item.days_since_sale} ${t('stock:analyse.day_short')}` : '-',
            [t('stock:analyse.columns.cost_price')]: item.cost_price,
            [t('stock:analyse.columns.stock_value')]: item.value,
        }));
    }
    if (activeTab === 'overstock') {
        return items.map(item => ({
            [t('stock:analyse.columns.product')]: item.name,
            CIP: item.cip || '-',
            [t('stock:analyse.columns.current_stock')]: item.stock,
            [t('stock:analyse.columns.avg_rotation')]: item.rotation ?? '-',
            [t('stock:analyse.columns.threshold')]: item.threshold ?? '-',
            [t('stock:analyse.columns.excess_qty')]: item.excess_qty ?? '-',
            [t('stock:analyse.columns.excess_value')]: item.value,
        }));
    }
    return items.map(item => ({
        [t('stock:analyse.columns.product')]: item.name,
        CIP: item.cip || '-',
        [t('stock:analyse.columns.current_stock')]: item.stock,
        [t('stock:analyse.columns.avg_rotation')]: item.rotation_moyenne ?? '-',
        [t('stock:analyse.columns.days_until_stockout')]: item.days_until_stockout ?? '-',
        [t('stock:analyse.columns.urgency')]: item.urgency ?? '-',
        [t('stock:analyse.columns.value_at_risk')]: item.value,
    }));
};
