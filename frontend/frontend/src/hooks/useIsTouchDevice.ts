import { useEffect, useState } from 'react'

/**
 * Détecte un écran tactile quelle que soit sa taille (tablette, borne POS,
 * PC portable tactile…). `navigator.maxTouchPoints > 0` couvre les écrans
 * tactiles hybrides dont le pointeur principal reste la souris.
 */
export function useIsTouchDevice(): boolean {
  const [isTouch, setIsTouch] = useState(
    () => navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches
  )

  useEffect(() => {
    const update = () => {
      setIsTouch(
        navigator.maxTouchPoints > 0 ||
        window.matchMedia('(pointer: coarse)').matches
      )
    }
    update()
    const mq = window.matchMedia('(pointer: coarse)')
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  return isTouch
}
