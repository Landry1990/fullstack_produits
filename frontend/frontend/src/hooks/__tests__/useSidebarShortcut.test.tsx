import { renderHook } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { useSidebarShortcut } from '../useSidebarShortcut'

function pressKey(key: string, options: Partial<KeyboardEventInit> = {}, target?: EventTarget) {
    const event = new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true, cancelable: true, ...options })
    Object.defineProperty(event, 'target', { value: target ?? document.body, enumerable: true })
    window.dispatchEvent(event)
    return event
}

describe('useSidebarShortcut', () => {
    it('calls onToggle on Ctrl+B', () => {
        const onToggle = vi.fn()
        renderHook(() => useSidebarShortcut(onToggle))
        pressKey('b')
        expect(onToggle).toHaveBeenCalledTimes(1)
    })

    it('prevents the browser bookmark bar default action', () => {
        const onToggle = vi.fn()
        renderHook(() => useSidebarShortcut(onToggle))
        const event = pressKey('B')
        expect(event.defaultPrevented).toBe(true)
    })

    it('ignores the key when typing in an input', () => {
        const onToggle = vi.fn()
        renderHook(() => useSidebarShortcut(onToggle))
        const input = document.createElement('input')
        document.body.appendChild(input)
        pressKey('b', {}, input)
        expect(onToggle).not.toHaveBeenCalled()
        input.remove()
    })

    it('ignores B without ctrl, and ctrl+shift/alt+B', () => {
        const onToggle = vi.fn()
        renderHook(() => useSidebarShortcut(onToggle))
        pressKey('b', { ctrlKey: false })
        pressKey('b', { shiftKey: true })
        pressKey('b', { altKey: true })
        expect(onToggle).not.toHaveBeenCalled()
    })

    it('does nothing when disabled', () => {
        const onToggle = vi.fn()
        renderHook(() => useSidebarShortcut(onToggle, false))
        pressKey('b')
        expect(onToggle).not.toHaveBeenCalled()
    })

    it('removes the listener on unmount', () => {
        const onToggle = vi.fn()
        const { unmount } = renderHook(() => useSidebarShortcut(onToggle))
        unmount()
        pressKey('b')
        expect(onToggle).not.toHaveBeenCalled()
    })
})
