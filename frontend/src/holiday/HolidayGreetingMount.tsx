import { lazy, Suspense, useCallback, useEffect, useState, type ComponentType } from "react"
import { useIsWhatsNewOpen } from "../whatsNew/store"
import { isChakraDialogOpen, isGreetingRoute, markHolidaySeen, pendingHoliday, type PendingHoliday } from "./holidayGreeting"
import type { HolidayOverlayProps } from "./HolidayOverlay"

// Own chunk, same failure rule as WinterSnow: the overlay and both scenes are
// fetched only when a greeting is actually about to show (25 Dec, 1 Jan or
// the force flag). The chunk is NOT in the service worker's precache, so an
// installed PWA opened offline may fail to load it — that costs the
// greeting, never the app: a rejected `lazy` import would otherwise throw
// into the root ErrorBoundary.
const NoGreeting: ComponentType<HolidayOverlayProps> = () => null
const HolidayOverlay = lazy<ComponentType<HolidayOverlayProps>>(() =>
    import("./HolidayOverlay").catch(() => ({ default: NoGreeting })),
)

/** Wait this long after mount, so the greeting never beats the first paint. */
const FIRST_DELAY_MS = 1500
/** How often a waiting greeting re-checks route / dialogs / tab visibility. */
const RECHECK_MS = 1000

/**
 * Mount point (main.tsx, next to WinterSnow). Decides ONCE per page load
 * whether a greeting is due; when none is, it renders nothing and attaches
 * nothing — the gate below, with its timers, exists only on those days.
 */
export default function HolidayGreetingMount() {
    const [pending] = useState(() => pendingHoliday(new Date()))
    if (!pending) return null
    return <HolidayGate pending={pending} />
}

/**
 * Holds the greeting until the moment is right, then shows it.
 *
 * The mount sits above the router (like the snow canvas), so the route is
 * read from `window.location` on a slow re-check instead of a router hook.
 *
 * ORDER vs "Novosti" (2026-12-02): the greeting goes FIRST. It never opens
 * while the Novosti dialog — or any other Chakra dialog / sheet, e.g. the
 * first-run install prompt — is open; it waits for it to close. While the
 * greeting is open its backdrop covers the Novosti FAB and the nav menu, so
 * the news cannot open on top of it; the FAB's unseen dot is still there
 * afterwards. (Novosti does not auto-open today; if it ever does, it must
 * wait for this gate the same way.)
 */
function HolidayGate({ pending }: { pending: PendingHoliday }) {
    const whatsNewOpen = useIsWhatsNewOpen()
    const [phase, setPhase] = useState<"waiting" | "open" | "done">("waiting")

    useEffect(() => {
        if (phase !== "waiting") return
        let timer = 0
        const check = () => {
            const ready = !document.hidden
                && isGreetingRoute(window.location.pathname)
                && !whatsNewOpen
                && !isChakraDialogOpen()
            if (ready) setPhase("open")
            else timer = window.setTimeout(check, RECHECK_MS)
        }
        timer = window.setTimeout(check, FIRST_DELAY_MS)
        return () => window.clearTimeout(timer)
    }, [phase, whatsNewOpen])

    const onClose = useCallback(() => {
        markHolidaySeen(pending.holiday, pending.year)
        setPhase("done")
    }, [pending])

    if (phase !== "open") return null
    return (
        <Suspense fallback={null}>
            <HolidayOverlay holiday={pending.holiday} year={pending.year} onClose={onClose} />
        </Suspense>
    )
}
