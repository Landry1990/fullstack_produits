/**
 * Thème visuel partagé pour les graphiques Recharts.
 *
 * Usage :
 *   <Tooltip {...chartTooltipProps} formatter={...} />
 *   <XAxis {...chartXAxisProps} />
 *   <YAxis {...chartYAxisProps} tickFormatter={...} />
 *   <Bar {...chartBarProps} />
 *   <Pie {...chartPieProps} />
 *   <defs>…</defs> ou <ChartGradients id="ca" from="#10b981" to="#059669" />
 */

import { createElement, type CSSProperties, type ReactNode } from 'react'

/** Variables résolues par SVG/CSS : suivent le thème sans état ni observer JS. */
export const chartColors = {
  surface: 'var(--color-base-100)',
  grid: 'var(--color-base-300)',
  text: 'var(--color-base-content)',
  muted: 'color-mix(in srgb, var(--color-base-content) 75%, var(--color-base-100))',
  cursor: 'var(--color-base-200)',
} as const

/** contentStyle commun (carte thématisée arrondie + ombre). */
export const chartTooltipContentStyle: CSSProperties = {
  backgroundColor: chartColors.surface,
  border: `1px solid ${chartColors.grid}`,
  borderRadius: '12px',
  boxShadow: '0 10px 25px -5px rgba(0,0,0,.2)',
  padding: '10px 14px',
}

export const chartTooltipItemStyle: CSSProperties = {
  fontSize: 12,
  fontWeight: 700,
  color: chartColors.text,
}

export const chartTooltipLabelStyle: CSSProperties = {
  fontSize: 10,
  fontWeight: 900,
  color: chartColors.muted,
  marginBottom: 4,
}

/** Props prêtes à l'emploi pour <Tooltip> (formatter séparé). */
export const chartTooltipProps = {
  contentStyle: chartTooltipContentStyle,
  itemStyle: chartTooltipItemStyle,
  labelStyle: chartTooltipLabelStyle,
} as const

/** Curseur de survol pour les graphiques en barres (bande discrète). */
export const chartBarCursor = { fill: chartColors.cursor } as const

/** Curseur de survol pour les graphiques en lignes/aires (filet vertical). */
export const chartLineCursor = { stroke: chartColors.grid, strokeWidth: 1 } as const

/** Props axes épurés (pas de ligne d'axe ni de tick). */
export const chartXAxisProps = {
  axisLine: false,
  tickLine: false,
  tick: { fontSize: 11, fontWeight: 700, fill: chartColors.muted },
  dy: 8,
} as const

export const chartYAxisProps = {
  axisLine: false,
  tickLine: false,
  tick: { fontSize: 10, fontWeight: 700, fill: chartColors.muted },
} as const

/** Grille horizontale seule, discrète. */
export const chartGridProps = {
  strokeDasharray: '3 3',
  vertical: false,
  stroke: chartColors.grid,
} as const

/** Barres arrondies + taille max + animation. */
export const chartBarProps = {
  radius: [6, 6, 0, 0] as [number, number, number, number],
  maxBarSize: 42,
  animationDuration: 900,
} as const

/** Donut moderne : coins arrondis + séparation thématisée. */
export const chartPieProps = {
  paddingAngle: 2,
  cornerRadius: 6,
  stroke: chartColors.surface,
  strokeWidth: 2,
  animationDuration: 900,
} as const

/** Légende discrète uppercase (les couleurs des séries sont conservées). */
export const chartLegendProps = {
  formatter: (value: ReactNode) => createElement('span', { style: { color: chartColors.text } }, value),
  wrapperStyle: { color: chartColors.text, fontSize: 10, fontWeight: 800, textTransform: 'uppercase' as const, paddingTop: 8 },
} as const
