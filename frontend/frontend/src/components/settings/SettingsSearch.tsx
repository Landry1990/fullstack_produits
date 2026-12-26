import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Search } from 'lucide-react'
import {
  filterSettingsEntries,
  TAB_LABEL_KEY,
  type SettingSearchEntry,
} from './searchIndex'

interface SettingsSearchProps {
  onNavigate: (entry: SettingSearchEntry) => void
}

export default function SettingsSearch({ onNavigate }: SettingsSearchProps) {
  const { t } = useTranslation('pharmacy_settings')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const results = useMemo(
    () => filterSettingsEntries(query, (k) => t(k)),
    [query, t],
  )

  const pick = (entry: SettingSearchEntry) => {
    onNavigate(entry)
    setQuery('')
    setOpen(false)
    inputRef.current?.blur()
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setQuery('')
      setOpen(false)
      inputRef.current?.blur()
    } else if (e.key === 'ArrowDown' && results.length) {
      e.preventDefault()
      setActiveIndex((i) => (i + 1) % results.length)
    } else if (e.key === 'ArrowUp' && results.length) {
      e.preventDefault()
      setActiveIndex((i) => (i - 1 + results.length) % results.length)
    } else if (e.key === 'Enter' && results.length) {
      e.preventDefault()
      pick(results[Math.min(activeIndex, results.length - 1)])
    }
  }

  const showDropdown = open && query.trim().length >= 2

  return (
    <div className="relative w-72 shrink-0">
      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showDropdown}
        aria-controls="settings-search-results"
        aria-activedescendant={
          showDropdown && results.length ? `settings-search-option-${activeIndex}` : undefined
        }
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setActiveIndex(0)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onKeyDown={handleKeyDown}
        placeholder={t('search.placeholder')}
        className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:bg-white transition-all"
      />

      {showDropdown && (
        <div className="absolute top-full mt-2 left-0 right-0 z-50 bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden">
          {results.length === 0 ? (
            <p className="px-4 py-3 text-sm text-slate-400">{t('search.no_results')}</p>
          ) : (
            <ul id="settings-search-results" role="listbox" className="max-h-80 overflow-auto py-1">
              {results.map((entry, i) => (
                <li key={entry.field} role="presentation">
                  <button
                    type="button"
                    role="option"
                    id={`settings-search-option-${i}`}
                    aria-selected={i === activeIndex}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      pick(entry)
                    }}
                    onMouseEnter={() => setActiveIndex(i)}
                    className={`w-full text-left px-4 py-2.5 transition-colors ${
                      i === activeIndex ? 'bg-emerald-50' : ''
                    }`}
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 truncate">
                        {t(entry.labelKey)}
                      </span>
                      <code className="text-[11px] text-slate-400 font-mono shrink-0">
                        {entry.field}
                      </code>
                    </span>
                    <span className="block text-xs text-slate-400 mt-0.5">
                      {t(TAB_LABEL_KEY[entry.tab])} · {t(entry.sectionKey)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
