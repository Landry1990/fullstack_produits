import { useEffect, useRef, useState } from 'react'
import type { Facture, PosteVente } from '../../types'
import { useTranslation } from 'react-i18next'
import { Wallet, AlertTriangle, User, Info, X, Check, Lock, ShieldCheck } from 'lucide-react'
import { formatCurrency } from '../../utils/formatters'
import PremiumModal from '../common/PremiumModal'
import { getPaymentModeLabel } from '../../config/paymentModes'
import api from '../../services/api'

type PaymentItem = {
    mode: string
    montant: number
    part_patient?: number | null
    part_assurance?: number | null
}

type PaymentModalProps = {
    isOpen: boolean
    onClose: () => void
    loading: boolean
    facturePourPaiement: Facture | null
    isNewSale: boolean
    totals: {
        totalTtc: number
        tauxCouverture: number
        partPatient: number
        partAssurance: number
        couponMontant?: number
        loyaltyDeduction?: number
    }
    montantPaye: string
    setMontantPaye: (val: string) => void
    modePaiement: string
    setModePaiement: (val: string) => void
    paiements: PaymentItem[]
    setPaiements: (items: PaymentItem[] | ((prev: PaymentItem[]) => PaymentItem[])) => void
    onCompleteSale: (sudoCredentials?: { validatorId: number, password: string }) => void
    onRegisterPayment: () => void
    selectedClient: number | null
    useManualClient: boolean
    paymentInputRef: React.RefObject<HTMLInputElement | null>
    clientSoldeDepot?: string | number
    isMultiCaisse?: boolean
    centralizedCashRegister?: boolean
    postesVenteActifs?: PosteVente[]
    selectedPosteVenteId?: number | null
    setSelectedPosteVenteId?: (id: number | null) => void
    selectedPosteCaisseId?: number | null
    /** Mot de passe validateur saisi en ligne (évite la modale sudo séparée) */
    requireValidatorPassword?: boolean
    validatorPermission?: string
    validatorHint?: string
}

export default function PaymentModal({
    isOpen,
    onClose,
    loading,
    facturePourPaiement,
    isNewSale,
    totals,
    montantPaye,
    setMontantPaye,
    modePaiement: _modePaiement,
    setModePaiement: _setModePaiement, // Keeping it if parent requires it but it's not used here
    paiements,
    setPaiements,
    onCompleteSale,
    onRegisterPayment,
    selectedClient: _selectedClient,
    useManualClient: _useManualClient, // Keeping it if parent requires it but it's not used here
    paymentInputRef,
    clientSoldeDepot,
    isMultiCaisse,
    centralizedCashRegister,
    postesVenteActifs,
    selectedPosteVenteId,
    setSelectedPosteVenteId,
    selectedPosteCaisseId,
    requireValidatorPassword,
    validatorPermission,
    validatorHint
}: PaymentModalProps) {
    const { t } = useTranslation(['facturation', 'common'])
    // Refs for keyboard-driven flow
    const submitBtnRef = useRef<HTMLButtonElement>(null);

    // Sudo en ligne : mot de passe validateur saisi dans la modale même
    const [sudoPassword, setSudoPassword] = useState('')
    const [sudoError, setSudoError] = useState<string | null>(null)
    const [verifying, setVerifying] = useState(false)
    const sudoInputRef = useRef<HTMLInputElement>(null)
    // Verrou synchrone : deux Enter rapides lançaient deux verify_password
    const sudoInFlightRef = useRef(false)
    const inlineSudo = isNewSale && !!requireValidatorPassword

    // Reset du mot de passe + focus : champ sudo si requis, sinon le bouton
    useEffect(() => {
        if (isOpen) {
            setSudoPassword('');
            setSudoError(null);
            setVerifying(false);
            const timeoutId = setTimeout(() => {
                if (isNewSale && requireValidatorPassword) {
                    sudoInputRef.current?.focus();
                } else {
                    submitBtnRef.current?.focus();
                }
            }, 150);
            return () => clearTimeout(timeoutId);
        }
    }, [isOpen, isNewSale, requireValidatorPassword]);

    const handleSubmit = async () => {
        if (loading || verifying || sudoInFlightRef.current) return;
        if (!isNewSale) {
            onRegisterPayment();
            return;
        }
        if (inlineSudo) {
            if (!sudoPassword) {
                setSudoError(t('facturation:validation.sudo_password_required'));
                sudoInputRef.current?.focus();
                return;
            }
            sudoInFlightRef.current = true;
            setVerifying(true);
            setSudoError(null);
            try {
                const payload = validatorPermission
                    ? { password: sudoPassword, permission: validatorPermission }
                    : { password: sudoPassword };
                const { data } = await api.post('users/verify_password/', payload);
                if (!data?.valid || !data?.user?.id) {
                    setSudoPassword('');
                    setSudoError(t('common:sudo.invalid_password'));
                    setTimeout(() => sudoInputRef.current?.focus(), 50);
                    return;
                }
                onCompleteSale({ validatorId: data.user.id, password: sudoPassword });
            } catch (error: unknown) {
                setSudoPassword('');
                const errObj = error as { response?: { data?: { detail?: string } } };
                setSudoError(errObj?.response?.data?.detail || t('common:sudo.invalid_password'));
                setTimeout(() => sudoInputRef.current?.focus(), 50);
            } finally {
                sudoInFlightRef.current = false;
                setVerifying(false);
            }
            return;
        }
        onCompleteSale();
    }

    return (
        <PremiumModal
          isOpen={isOpen}
          onClose={onClose}
          title={t('facturation:payment.modal_title')}
          icon={<Wallet className="text-emerald-600 size-6" />}
          maxWidth="max-w-md"
        >
          {(facturePourPaiement || isNewSale) ? (
            <form onSubmit={(e) => {
              e.preventDefault();
              void handleSubmit();
            }} className="p-6 space-y-5">

              <div className="text-center mb-6">
                <div className="text-sm text-slate-500 uppercase tracking-wide mb-1">
                    {isNewSale && totals.tauxCouverture > 0 ? t('facturation:totals.part_patient') : t('facturation:payment.amount_due')}
                </div>
                <div className="text-4xl font-light text-emerald-600">
                    {formatCurrency(Math.round(isNewSale
                        ? (totals.tauxCouverture > 0
                            ? totals.partPatient
                            : (totals.totalTtc - (totals.couponMontant || 0) - (totals.loyaltyDeduction || 0)))
                        : Number(facturePourPaiement?.total_ttc)))}
                </div>
                {(totals.couponMontant && totals.couponMontant > 0) && (
                    <div className="text-sm text-emerald-600 font-medium mt-1">
                        {t('common:coupon')} : -{formatCurrency(Math.round(totals.couponMontant))}
                    </div>
                )}
                {(() => {
                    const amountToPay = Math.round(isNewSale
                        ? (totals.tauxCouverture > 0
                            ? totals.partPatient
                            : (totals.totalTtc - (totals.couponMontant || 0) - (totals.loyaltyDeduction || 0)))
                        : Number(facturePourPaiement?.total_ttc));

                    if (facturePourPaiement?.client_solde_depot || clientSoldeDepot) {
                        const soldeVal = parseFloat(String(facturePourPaiement?.client_solde_depot || clientSoldeDepot || '0'));

                        if (soldeVal > 0 && amountToPay > soldeVal) {
                             return (
                                <div className="mt-2 p-2 bg-amber-50 border border-amber-200 rounded text-amber-600 text-caption font-normal uppercase text-center flex items-center justify-center gap-1">
                                    <AlertTriangle className="size-4" />
                                    {t('facturation:client.insufficient_deposit_warning', { solde: soldeVal })}
                                </div>
                             )
                        }
                    }
                    return null;
                })()}

                {/* Sélection de poste : affiché dès qu'il y a 2+ caisses ouvertes, quel que soit le mode */}
                {isNewSale && postesVenteActifs && (() => {
                    const displayedPostes = centralizedCashRegister
                        ? postesVenteActifs.filter((p) => !!p.caisse)
                        : postesVenteActifs
                    return displayedPostes.length > 1 ? displayedPostes : null
                })() && (() => {
                    const displayedPostes = centralizedCashRegister
                        ? postesVenteActifs.filter((p) => !!p.caisse)
                        : postesVenteActifs
                    // En mode centralisé la sélection vit dans selectedPosteCaisseId :
                    // on répercute le même fallback que handleCompleteSale (1er poste
                    // avec caisse) pour que la carte affichée = la caisse réellement
                    // utilisée à la validation.
                    const effectiveSelectedPosteId = centralizedCashRegister
                        ? (displayedPostes.find((p) => p.caisse === selectedPosteCaisseId)?.id
                            ?? displayedPostes[0]?.id ?? null)
                        : selectedPosteVenteId
                    return (
                    <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 mt-2 mb-4 text-left">
                        <div className="mb-3">
                            <span className="uppercase font-normal text-emerald-600 flex items-center gap-1 text-xs">
                                <Wallet className="size-3" />
                                {t('facturation:payment.send_to_cash_register')}
                            </span>
                            <p className="text-caption text-slate-500 mt-1">
                                {t('facturation:payment.send_to_cash_register_hint')}
                            </p>
                        </div>
                        <div className="grid grid-cols-1 gap-2" role="radiogroup" aria-label={t('facturation:payment.send_to_cash_register')}>
                            {displayedPostes.map((poste: PosteVente) => {
                                const isSelected = effectiveSelectedPosteId === poste.id;
                                const caissierName = poste.vendeur_name || t('facturation:payment.unknown_cashier');

                                return (
                                    <button
                                        key={poste.id}
                                        type="button"
                                        role="radio"
                                        aria-checked={isSelected}
                                        onClick={() => setSelectedPosteVenteId?.(poste.id)}
                                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border-2 text-left transition-all duration-150 ${isSelected ? 'bg-white border-emerald-500 shadow-sm ring-2 ring-emerald-500/20' : 'bg-white/60 border-slate-200 text-slate-700 hover:border-emerald-300 hover:bg-white'}`}
                                    >
                                        <span className={`inline-flex items-center justify-center size-5 rounded-full border-2 shrink-0 transition-colors ${isSelected ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 text-transparent'}`}>
                                            <Check className="size-3" strokeWidth={3} />
                                        </span>
                                        <span className="flex-1 min-w-0">
                                            <span className={`block font-normal text-xs uppercase ${isSelected ? 'text-emerald-700' : 'text-slate-700'}`}>{poste.nom}</span>
                                            <span className="text-caption text-slate-400 flex items-center gap-1">
                                                <User className="size-2.5" />
                                                {caissierName}
                                            </span>
                                        </span>
                                        {isSelected && (
                                            <span className="inline-flex items-center px-2 h-5 rounded-full bg-emerald-100 text-emerald-700 text-caption font-normal uppercase shrink-0">
                                                {t('facturation:payment.selected_badge')}
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                        {!effectiveSelectedPosteId && (
                            <p className="text-caption text-red-600 font-medium mt-2 italic flex items-center gap-1">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                                </svg>
                                {t('facturation:payment.select_active_cash_register')}
                            </p>
                        )}
                    </div>
                    )
                })()}
              </div>

              {/* Tiers Payant Display - Show breakdown if applicable */}
              {isNewSale && totals.tauxCouverture > 0 && totals.partAssurance > 0 ? (
                <div className="space-y-4">
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 flex items-center gap-2">
                    <Info className="shrink-0 size-5 text-blue-600" />
                    <span className="text-sm text-blue-700">{t('facturation:payment.tiers_payant_active', { rate: totals.tauxCouverture })}</span>
                  </div>
                  
                  <div className="bg-slate-50 rounded-lg p-4 space-y-3">
                    <h4 className="text-xs uppercase font-semibold text-slate-500 mb-3">{t('facturation:payment.detail_title')}</h4>

                    {/* Part Patient */}
                    <div className="bg-white rounded-lg p-3 border border-emerald-100">
                      <div className="grid grid-cols-[1fr,auto] items-center mb-2">
                        <span className="text-sm font-medium text-emerald-600">{t('facturation:totals.part_patient')} ({100 - totals.tauxCouverture}%)</span>
                        <span className="text-lg font-semibold text-emerald-600">{formatCurrency(Math.round(totals.partPatient))}</span>
                      </div>
                      <div className="w-full space-y-2">
                            {/* Liste des paiements déjà ajoutés pour la part patient */}
                            {paiements.length > 0 && (
                                <div className="bg-slate-50 rounded p-2 space-y-1 mb-2">
                                    {paiements.map((p, idx) => (
                                        <div key={`${p.mode}-${p.montant}`} className="flex justify-between items-center text-xs p-1 px-2 bg-white rounded border border-slate-200">
                                            <span>{getPaymentModeLabel(p.mode, t)}</span>
                                            <div className="flex items-center gap-2">
                                                <span className="font-mono font-semibold">{formatCurrency(p.montant)}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => setPaiements(paiements.filter((_, i) => i !== idx))}
                                                    className="inline-flex items-center justify-center h-5 w-5 rounded text-red-600 hover:bg-red-50 transition-colors text-xs"
                                                    aria-label={t('common:remove')}
                                                >
                                                    <X className="size-3" />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                    <div className="text-right text-xs text-slate-500 pt-1 border-t border-slate-200">
                                        {t('facturation:payment.remaining_to_allocate')} <span className="font-semibold text-red-600">{formatCurrency(totals.partPatient - paiements.reduce((acc, p) => acc + p.montant, 0) - (Number(montantPaye) || 0))}</span>
                                    </div>
                                </div>
                            )}

                        <div className="w-full">
                            <label htmlFor="facturation-payment-amount-patient" className="block py-1 text-xs uppercase font-normal text-slate-500">{t('facturation:payment.amount_label')}</label>
                            <input
                                id="facturation-payment-amount-patient"
                                type="number"
                                readOnly
                                title={t('facturation:payment.part_patient_locked')}
                                className="w-full h-12 px-3 rounded-lg border border-slate-200 bg-slate-50 font-light text-2xl text-center text-slate-500 cursor-not-allowed outline-none"
                                value={montantPaye}
                            />
                        </div>
                      </div>
                    </div>

                    <div className="bg-white rounded-lg p-3 border border-blue-100">
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium text-blue-600">{t('facturation:totals.part_assurance')} ({totals.tauxCouverture}%)</span>
                        <span className="text-lg font-semibold text-blue-600">{formatCurrency(Math.round(totals.partAssurance))}</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        <span className="inline-flex items-center px-2 h-5 text-caption rounded bg-slate-100 text-slate-600 font-medium">{t('facturation:payment.en_compte_auto')}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="w-full">
                    {(() => {
                          const caissePostes = postesVenteActifs?.filter((p) => !!p.caisse) ?? []
                          const selectedPoste = centralizedCashRegister
                            ? (selectedPosteCaisseId
                                ? caissePostes.find((p) => p.caisse === selectedPosteCaisseId)
                                : caissePostes[0])
                            : (postesVenteActifs?.find((p: PosteVente) => p.id === selectedPosteVenteId) ?? postesVenteActifs?.[0])
                          const caissierName = selectedPoste?.vendeur_name || null
                          const posteName = selectedPoste?.nom || t('facturation:payment.caisse_centrale')
                          const isPointDeCaisse = !!selectedPoste?.caisse
                          const label = centralizedCashRegister || isPointDeCaisse
                            ? t('facturation:payment.payment_mode_label')
                            : t('facturation:payment.point_de_vente_label')
                          const noCaisseOpen = centralizedCashRegister && caissePostes.length === 0
                          return (
                            <>
                              {noCaisseOpen && (
                                <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-center gap-2">
                                  <AlertTriangle className="size-4 shrink-0" />
                                  {t('facturation:messages.no_cash_register_open')}
                                </div>
                              )}
                              <label className="block py-1 text-xs uppercase font-normal text-slate-500">{label}</label>
                              <div className="p-3 bg-white border border-slate-200 rounded-lg text-sm font-medium flex items-center gap-2">
                                <span className="inline-flex items-center px-2 h-5 text-caption rounded bg-emerald-100 text-emerald-700 font-medium"></span>
                                <span>{posteName}</span>
                                {caissierName && (
                                  <span className="text-caption text-slate-400 ml-auto font-normal flex items-center gap-1">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                                      <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                                    </svg>
                                    {caissierName}
                                  </span>
                                )}
                              </div>
                            </>
                          )
                        })()}
                    {/* Hidden input to maintain logic if needed, but we just use state 'especes' */}
                  </div>

                  {/* Liste des paiements multiples */}
                  {paiements.length > 0 && (
                    <div className="bg-slate-50 rounded-lg p-2 space-y-1">
                        {paiements.map((p, idx) => (
                            <div key={`${p.mode}-${p.montant}`} className="flex justify-between items-center text-sm p-1 px-2 bg-white rounded border border-slate-200">
                                <span>{t('facturation:payment.caisse_centrale')}</span>
                                <div className="flex items-center gap-2">
                                    <span className="font-mono">{formatCurrency(p.montant)}</span>
                                    <button
                                        type="button"
                                        onClick={() => setPaiements(paiements.filter((_, i) => i !== idx))}
                                        className="inline-flex items-center justify-center h-6 w-6 rounded text-red-600 hover:bg-red-50 transition-colors text-xs"
                                        aria-label={t('common:remove')}
                                    >
                                        <X className="size-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                  )}

                  <div className="w-full">
                    <label htmlFor="facturation-payment-amount" className="block py-1 text-xs uppercase font-normal text-slate-500">{t('facturation:payment.amount_label')}</label>
                    <input
                      id="facturation-payment-amount"
                      ref={paymentInputRef}
                      type="number"
                      step="0.01"
                      min={0}
                      value={montantPaye}
                      onChange={(e) => setMontantPaye(e.target.value)}
                      readOnly={centralizedCashRegister}
                      title={centralizedCashRegister ? t('facturation:payment.amount_locked_caisse') : undefined}
                      className={`w-full h-12 px-3 rounded-lg border border-slate-200 font-light text-2xl text-center outline-none ${centralizedCashRegister ? 'bg-slate-50 text-slate-500 cursor-not-allowed' : 'bg-white text-slate-700 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'}`}
                      placeholder={t('facturation:payment.amount_label')}
                    />
                  </div>
                </>
              )}

              {/* Sudo en ligne : le mot de passe validateur se saisit ici,
                  évitant l'ouverture d'une seconde modale à la validation */}
              {inlineSudo && (
                <div className={`w-full rounded-xl border p-3.5 space-y-2.5 transition-colors ${sudoError ? 'bg-red-50/70 border-red-200' : 'bg-emerald-50/70 border-emerald-100'}`}>
                  <div className="flex items-center gap-2.5">
                    <span className={`inline-flex items-center justify-center size-8 rounded-lg shrink-0 border ${sudoError ? 'bg-red-100 text-red-600 border-red-200' : 'bg-white text-emerald-600 border-emerald-200'}`}>
                      <ShieldCheck className="size-4" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <label htmlFor="facturation-payment-sudo" className={`block text-xs font-normal uppercase tracking-wide ${sudoError ? 'text-red-700' : 'text-emerald-700'}`}>
                        {t('common:sudo.validate_password')}
                      </label>
                      {validatorHint && (
                        <p className="text-caption text-slate-500 leading-snug mt-0.5">{validatorHint}</p>
                      )}
                    </div>
                    <span className={`inline-flex items-center h-5 px-2 rounded-full text-caption font-normal uppercase shrink-0 ${sudoError ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-700'}`}>
                      {t('common:sudo.validate_required')}
                    </span>
                  </div>
                  <div className={`flex items-center gap-2 h-10 px-3 rounded-lg border bg-white transition-all ${sudoError ? 'border-red-300' : 'border-slate-200 focus-within:border-slate-400'}`}>
                    <Lock className={`size-4 shrink-0 ${sudoError ? 'text-red-400' : 'text-slate-400'}`} />
                    <input
                      id="facturation-payment-sudo"
                      ref={sudoInputRef}
                      type="password"
                      autoComplete="off"
                      value={sudoPassword}
                      onChange={(e) => { setSudoPassword(e.target.value); setSudoError(null); }}
                      className="w-full bg-transparent text-sm text-slate-700 outline-none"
                      placeholder={t('common:sudo.validate_password')}
                    />
                  </div>
                  {sudoError && (
                    <p className="text-red-600 text-xs flex items-center gap-1">
                      <AlertTriangle className="size-3.5 shrink-0" />
                      {sudoError}
                    </p>
                  )}
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 mt-2">
                <button
                    ref={submitBtnRef}
                    type="submit"
                    disabled={loading || verifying || (isNewSale && (!montantPaye || Number(montantPaye) < 0)) || (inlineSudo && !sudoPassword) || (isMultiCaisse && !centralizedCashRegister && isNewSale && !selectedPosteVenteId) || (centralizedCashRegister && isNewSale && !postesVenteActifs?.some((p) => !!p.caisse))}
                    className="inline-flex items-center justify-center w-full h-10 rounded-lg text-sm font-normal bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {loading || verifying ? (
                      <div className="flex items-center gap-2">
                        <div className="animate-spin rounded-full size-4 border-b-2 border-white"></div>
                        {t('facturation:payment.status.processing')}
                      </div>
                    ) : isNewSale ? t('facturation:payment.validate_sale') : t('facturation:payment.register_payment')}
                </button>
              </div>
            </form>
          ) : (
            <div className="p-8 text-center text-slate-400">
                {t('facturation:payment.no_invoice')}
            </div>
          )}
        </PremiumModal>
    )
}
