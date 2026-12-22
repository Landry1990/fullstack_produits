import React from 'react'
import { useTranslation } from 'react-i18next'
import { CornerDownLeft, Delete } from 'lucide-react'

interface NumpadProps {
  value: string
  onChange: (value: string) => void
  /** Entrée : ajoute le montant (comme la touche Entrée du clavier). Optionnel. */
  onEnter?: () => void
  allowDecimal?: boolean
  disabled?: boolean
  className?: string
}

/**
 * Pavé numérique tactile pour la saisie de montants (écrans sans clavier).
 * Grille 4 colonnes : chiffres, `00`, `.`, C, ⌫ et ⏎ (ajout).
 */
export const Numpad: React.FC<NumpadProps> = ({
  value,
  onChange,
  onEnter,
  allowDecimal = true,
  disabled = false,
  className = ''
}) => {
  const { t } = useTranslation('caisse')

  const append = (ch: string) => {
    if (ch === '.' && (!allowDecimal || value.includes('.'))) return
    if (value === '0' && ch !== '.') {
      onChange(ch)
      return
    }
    onChange(value + ch)
  }

  const base =
    'inline-flex items-center justify-center h-12 rounded-lg text-xl font-semibold ' +
    'bg-white border border-slate-200 text-slate-700 transition-colors ' +
    'active:bg-emerald-50 active:border-emerald-300 disabled:opacity-40 disabled:pointer-events-none'

  return (
    <div className={`grid grid-cols-4 gap-2 select-none ${className}`}>
      {['1', '2', '3'].map(k => (
        <button key={k} type="button" className={base} disabled={disabled} onClick={() => append(k)} aria-label={k}>{k}</button>
      ))}
      <button
        type="button"
        className={base}
        disabled={disabled || value === ''}
        onClick={() => onChange(value.slice(0, -1))}
        aria-label={t('numpad.backspace', 'Effacer')}
      >
        <Delete className="size-5" />
      </button>
      {['4', '5', '6'].map(k => (
        <button key={k} type="button" className={base} disabled={disabled} onClick={() => append(k)} aria-label={k}>{k}</button>
      ))}
      <button
        type="button"
        className={base}
        disabled={disabled || value === ''}
        onClick={() => onChange('')}
        aria-label={t('numpad.clear', 'Tout effacer')}
      >
        C
      </button>
      {['7', '8', '9'].map(k => (
        <button key={k} type="button" className={base} disabled={disabled} onClick={() => append(k)} aria-label={k}>{k}</button>
      ))}
      <button
        type="button"
        className={base}
        disabled={disabled || !allowDecimal || value.includes('.')}
        onClick={() => append('.')}
        aria-label="."
      >
        .
      </button>
      <button type="button" className={onEnter ? base : `${base} col-span-2`} disabled={disabled} onClick={() => append('0')} aria-label="0">0</button>
      <button type="button" className={onEnter ? base : `${base} col-span-2`} disabled={disabled} onClick={() => append('00')} aria-label="00">00</button>
      {onEnter && (
        <button
          type="button"
          className={`${base} col-span-2 bg-emerald-600 text-white border-emerald-600 active:bg-emerald-700 disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-100`}
          disabled={disabled || value === ''}
          onClick={onEnter}
          aria-label={t('numpad.enter', 'Ajouter')}
        >
          <CornerDownLeft className="size-5" />
        </button>
      )}
    </div>
  )
}
