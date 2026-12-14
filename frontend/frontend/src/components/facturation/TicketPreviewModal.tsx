import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { X, MessageCircle, Send } from 'lucide-react'
import { TicketTemplate } from '../printing/TicketTemplate'
import { buildTicketPrintHtml } from '../../utils/print/printHelpers'
import { printTicketSmart } from '../../utils/print/printTicketSmart'
import { gooeyToast } from 'goey-toast'
import { useInvoiceSettings } from '../../hooks/useInvoiceSettings'
import type { TicketCaisse, PharmacySettings } from '../../types'

interface TicketPreviewModalProps {
  isOpen: boolean
  onClose: () => void
  ticket: TicketCaisse | null
  settings: PharmacySettings | null
  onSendWhatsApp?: () => void
  onSendTelegram?: () => void
}

export default function TicketPreviewModal({
  isOpen,
  onClose,
  ticket,
  settings,
  onSendWhatsApp,
  onSendTelegram
}: TicketPreviewModalProps) {
  const { t } = useTranslation(['facturation', 'common'])
  const [printing, setPrinting] = useState(false)
  const { settings: invoiceSettings } = useInvoiceSettings()

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || !ticket || !settings) return null

  const handlePrint = async () => {
    if (!ticket || !settings || printing) return;
    setPrinting(true)

    const htmlFallback = () => {
      const ticketElement = document.getElementById('ticket-preview');
      if (!ticketElement) return;

      const ticketWidth = settings.ticket_paper_width || 80;

      // Get all stylesheets and styles from the parent document to properly apply Tailwind classes
      const styleTags = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
        .map(node => node.outerHTML)
        .join('\n');

      const printWindow = window.open('', '_blank', '')
      if (!printWindow) {
        gooeyToast.error(t('common:popup_blocked'))
        return
      }

      const content = invoiceSettings?.ticket_copies === 2
        ? `${ticketElement.outerHTML}<div style="break-before:page;page-break-before:always">${ticketElement.outerHTML}</div>`
        : ticketElement.outerHTML
      const html = buildTicketPrintHtml(ticketWidth, content, styleTags)
      printWindow.document.open()
      printWindow.document.write(html)
      printWindow.document.close()
      printWindow.focus()
    };

    try {
      await printTicketSmart(ticket, settings, htmlFallback, invoiceSettings?.ticket_copies);
    } finally {
      setPrinting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">
      <div
        className="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden flex flex-col max-h-[90vh]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ticket-preview-modal-title"
      >
        <div className="bg-slate-50 p-3 flex justify-between items-center border-b border-slate-200">
          <h3 id="ticket-preview-modal-title" className="font-semibold text-lg text-slate-800">{t('common:receipt')}</h3>
          <button className="inline-flex items-center justify-center size-8 rounded-full text-slate-400 hover:bg-slate-100 transition-colors" onClick={onClose} aria-label={t('common:close')}>
            <X className="size-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-slate-900/90 flex justify-center py-8 px-4" id="ticket-preview-container">
          <div id="ticket-preview" className="shadow-2xl ring-1 ring-white/10">
            <TicketTemplate ticket={ticket} settings={settings} />
          </div>
        </div>

        <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
          <button className="inline-flex items-center justify-center h-9 px-4 rounded-lg text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 transition-colors" onClick={onClose}>{t('common:close')} (Esc)</button>

          {settings?.whatsapp_enabled && onSendWhatsApp && (
             <button
               className="inline-flex items-center justify-center h-9 px-4 rounded-lg text-sm font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 transition-colors gap-2"
               onClick={onSendWhatsApp}
             >
               <MessageCircle className="size-4" />
               WhatsApp
             </button>
          )}

          {settings?.telegram_enabled && onSendTelegram && (
             <button
               className="inline-flex items-center justify-center h-9 px-4 rounded-lg text-sm font-medium text-sky-700 bg-sky-50 border border-sky-200 hover:bg-sky-100 transition-colors gap-2"
               onClick={onSendTelegram}
               title={t('common:telegram.send_invoice')}
             >
               <Send className="size-4" />
               Telegram
             </button>
          )}

          <button
            className="inline-flex items-center justify-center h-9 px-4 rounded-lg text-sm font-medium bg-emerald-600 text-white hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            onClick={handlePrint}
            disabled={printing}
          >
            {printing ? t('common:sending') : t('common:print')}
          </button>
        </div>
      </div>
    </div>
  )
}
