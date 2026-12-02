import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { gooeyToast } from 'goey-toast'
import api from '../services/api'
import type { Facture } from '../types'
import { getProduitId } from '../types/inventory'
import { getApiErrorDetail } from '../utils/errorHandling'
import { stableContentHash } from '../utils/uuid'
import { logger } from '../utils/logger'
import { useConfirm } from './useConfirm'

interface ModificationState {
  setLoading: (loading: boolean) => void
  fetchFacturesEnAttente: () => Promise<void>
}

export const useInvoiceModification = ({
  setLoading,
  fetchFacturesEnAttente
}: ModificationState) => {
  const navigate = useNavigate()
  const { t } = useTranslation('caisse')
  const confirm = useConfirm()

  /**
   * Modifier une facture complète (redirection vers Facturation)
   * Charge tous les produits, annule la facture originale, puis navigue
   */
  const handleFullModification = useCallback(async (facture: Facture) => {
    if (!(await confirm({ title: t('common:confirmation'), message: t('confirm_modify_invoice'), confirmText: t('common:confirm'), variant: 'danger' }))) return

    try {
      setLoading(true)

      // 1. Récupérer la facture complète avec tous les détails
      const { data: fullFacture } = await api.get<Facture>(`factures/${facture.id}/`)

      if (!fullFacture.produits || fullFacture.produits.length === 0) {
        gooeyToast.error(t('messages.empty_invoice_error'))
        setLoading(false)
        return
      }

      // 2. Récupérer les détails complets de tous les produits (1 seule requête bulk)
      const productIds = fullFacture.produits.map((p) => getProduitId(p.produit))
      let productMap = new Map<number, { id: number; name: string; stock: number; cip?: string; tva?: string }>()
      try {
        const { data: fullProducts } = await api.post<{ id: number; name: string; stock: number; cip?: string; tva?: string }[]>('produits/bulk-detail/', { ids: productIds })
        productMap = new Map(fullProducts.map((prod) => [prod.id, prod]))
      } catch (err) {
        logger.error('Failed to bulk-fetch products:', err)
      }

      const cartItems = fullFacture.produits.map((p) => {
        const produitId = getProduitId(p.produit)
        const prod = productMap.get(produitId)
        if (prod) {
          return {
            id: prod.id,
            name: prod.name,
            price: p.selling_price,
            quantity: p.quantity,
            stock: prod.stock,
            discount: p.discount || 0,
            cip: prod.cip,
            tva: prod.tva
          }
        }
        // Fallback avec données minimales
        return {
          id: produitId,
          name: p.produit_nom || 'Produit',
          price: p.selling_price,
          quantity: p.quantity,
          stock: 9999,
          discount: p.discount || 0
        }
      })

      // 3. Annuler la facture originale
      // Clé déterministe : un retry après échec réseau récupère le résultat
      // d'origine au lieu d'échouer sur un 400 "déjà annulée".
      await api.post(`factures/${facture.id}/annuler/`, {
        motif: 'Modification (Reload)',
        idempotency_key: `cancel-reload-${facture.id}`
      })

      // 4. Naviguer vers la page de facturation avec les données
      navigate('/app/facturation', {
        state: {
          cartData: cartItems,
          client: fullFacture.client ? { id: fullFacture.client, name: fullFacture.client_name } : null,
          remise: fullFacture.remise,
          mode: 'edit_reload'
        }
      })

    } catch (err) {
      logger.error('Erreur modification:', err)
      gooeyToast.error(t('messages.load_invoice_error'))
    } finally {
      setLoading(false)
    }
  }, [navigate, setLoading, t, confirm])

  /**
   * Modification partielle - met à jour la quantité d'un produit
   */
  const handleUpdateQuantity = useCallback(async (
    factureId: number,
    produitId: number,
    newQty: number,
    facturesEnAttente: Facture[]
  ) => {
    try {
      setLoading(true)
      const facture = facturesEnAttente.find(f => f.id === factureId)
      if (!facture) return

      const updatedProducts = (facture.produits || []).map((p) => {
        if (getProduitId(p.produit) === produitId) {
          return { ...p, quantity: newQty }
        }
        return p
      })

const modifyPayload = {
        produits: updatedProducts,
        remise: facture.remise,
        client: facture.client,
        client_name_override: facture.client_name_override
      }
      const _response = await api.post(`factures/${factureId}/modifier/`, {
        ...modifyPayload,
        // Clé déterministe par contenu : un retry du MÊME envoi est
        // dédupliqué, une modification différente a une clé différente
        // (fingerprint backend : même clé + payload différent → 409).
        idempotency_key: `modify-${factureId}-${stableContentHash(JSON.stringify(modifyPayload))}`
      })

      gooeyToast.success(t('messages.modification_success'))
      await fetchFacturesEnAttente()

    } catch (err) {
      logger.error('Erreur modification produit:', err)
      gooeyToast.error(getApiErrorDetail(err, t('messages.modification_error')))
    } finally {
      setLoading(false)
    }
  }, [fetchFacturesEnAttente, setLoading, t])

  /**
   * Suppression partielle - retire un produit de la facture
   */
  const handleRemoveProduct = useCallback(async (
    factureId: number,
    produitId: number,
    facturesEnAttente: Facture[],
    handleAnnuler: (facture: Facture) => Promise<void>
  ) => {
    try {
      setLoading(true)
      const facture = facturesEnAttente.find(f => f.id === factureId)
      if (!facture) return

      const updatedProducts = (facture.produits || []).filter((p) => getProduitId(p.produit) !== produitId)

      // Si plus de produits, proposer d'annuler la facture
      if (updatedProducts.length === 0) {
        if (await confirm({ title: t('common:confirmation'), message: t('messages.confirm_cancel_empty'), confirmText: t('common:confirm'), variant: 'danger' })) {
          await handleAnnuler(facture)
        }
        setLoading(false)
        return
      }

const modifyPayload = {
        produits: updatedProducts,
        remise: facture.remise,
        client: facture.client,
        client_name_override: facture.client_name_override
      }
      const _response = await api.post(`factures/${factureId}/modifier/`, {
        ...modifyPayload,
        // Clé déterministe par contenu : un retry du MÊME envoi est
        // dédupliqué, une modification différente a une clé différente
        // (fingerprint backend : même clé + payload différent → 409).
        idempotency_key: `modify-${factureId}-${stableContentHash(JSON.stringify(modifyPayload))}`
      })

      gooeyToast.success(t('messages.product_removed'))
      await fetchFacturesEnAttente()

    } catch (err) {
      logger.error('Erreur suppression produit:', err)
      gooeyToast.error(getApiErrorDetail(err, t('messages.modification_error')))
    } finally {
      setLoading(false)
    }
  }, [fetchFacturesEnAttente, setLoading, t, confirm])

  return {
    handleFullModification,
    handleUpdateQuantity,
    handleRemoveProduct
  }
}
