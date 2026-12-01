import { useEffect, useId, useRef } from "react"

/* ──────────────────────────────────────────────────────────────────────────
   The modal semantics the hand-built table overlays ("Štihovi", "Pregled
   zvanja") were missing (2026-10-14, HIG review C5): they are portals with
   their own look, not Chakra Dialogs, so VoiceOver kept reading the table
   under them and Esc did nothing.

   Spread `dialogProps` on the PANEL (not the backdrop) and put `titleId` on
   the visible title. While mounted:
   - focus moves into the panel (the panel itself, so nothing is pre-selected),
   - Tab / Shift+Tab cycle inside it,
   - Esc calls `onDismiss` (when there is one),
   - on unmount focus goes back to whatever opened it.
   ────────────────────────────────────────────────────────────────────── */

const FOCUSABLE =
    "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])"

export function useOverlayDialog(onDismiss?: () => void) {
    const ref = useRef<HTMLDivElement | null>(null)
    const titleId = useId()
    // The latest handler without re-running the focus effect on every render.
    const dismissRef = useRef(onDismiss)
    useEffect(() => {
        dismissRef.current = onDismiss
    })

    useEffect(() => {
        const panel = ref.current
        if (!panel) return
        const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
        panel.focus({ preventScroll: true })

        const onKeyDown = (event: KeyboardEvent) => {
            // Another dialog or menu is open above this overlay (exit guard,
            // report dialog, the player menu): the key belongs to it. Without
            // this, Tab was pulled back into the panel underneath and Esc
            // closed the overlay instead of the dialog on top.
            const target = event.target instanceof Element ? event.target : null
            const layer = target && !panel.contains(target)
                ? target.closest("[role='dialog'], [role='alertdialog'], [role='menu']")
                : null
            if (layer && !layer.contains(panel)) return
            if (event.key === "Escape" && dismissRef.current) {
                event.stopPropagation()
                dismissRef.current()
                return
            }
            if (event.key !== "Tab") return
            const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE))
                .filter((el) => el.offsetParent !== null || el === document.activeElement)
            if (items.length === 0) {
                event.preventDefault()
                panel.focus({ preventScroll: true })
                return
            }
            const first = items[0]
            const last = items[items.length - 1]
            const active = document.activeElement
            if (event.shiftKey && (active === first || active === panel || !panel.contains(active))) {
                event.preventDefault()
                last.focus()
            } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
                event.preventDefault()
                first.focus()
            }
        }
        document.addEventListener("keydown", onKeyDown)
        return () => {
            document.removeEventListener("keydown", onKeyDown)
            if (opener && opener.isConnected) opener.focus({ preventScroll: true })
        }
    }, [])

    return {
        titleId,
        dialogProps: {
            ref,
            role: "dialog",
            "aria-modal": true,
            "aria-labelledby": titleId,
            tabIndex: -1,
            outline: "none",
        },
    } as const
}
