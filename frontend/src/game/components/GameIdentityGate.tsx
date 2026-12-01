import { lazy, Suspense, useEffect, useState, useSyncExternalStore, type ReactNode } from "react"
import { useNavigate } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import { qk } from "../../queryClient"
import { gameLearnPath } from "../../site"
import { readPendingOnboarding } from "../hooks/onboardingPending"
import { useAuth } from "../../auth/authContextValue"
import { readGuest, subscribeGuestHydration, getGuestHydrationReady, type GuestIdentity } from "../hooks/guestIdentity"
import { PageLoading } from "../../components/SuitSpinner"

/* First-run flow in its own chunk (2026-10-28): every game route passes
   through this gate, but only a brand-new visitor ever sees the onboarding,
   so its card fan, avatar grid and copy are not part of what a returning
   player downloads. */
const GuestOnboarding = lazy(() => import("./GuestOnboarding"))

export default function GameIdentityGate({ children, fallback }: {
    children: ReactNode
    /** Rendered while auth resolves instead of the default spinner. */
    fallback?: ReactNode
}) {
    const { user, loading } = useAuth()
    // On web this is true from the first render (nothing to hydrate); natively
    // it flips once `NativeShell` finishes restoring the guest record from the
    // Preferences mirror, so a reinstalled/relaunched app doesn't flash the
    // onboarding before its old identity has had a chance to load.
    const hydrated = useSyncExternalStore(subscribeGuestHydration, getGuestHydrationReady)
    // Not `useState(readGuest)`: that initializer only runs once, at the
    // pre-hydration mount, and would freeze `guest` at null forever on
    // native. `savedGuest` only tracks the just-finished-onboarding case;
    // before that the record comes straight from `readGuest()`, re-evaluated
    // on every render — including the one hydration triggers.
    const [savedGuest, setSavedGuest] = useState<GuestIdentity | null>(null)
    const guest = savedGuest ?? (hydrated ? readGuest() : null)
    // A player who finished the first-run flow by signing in: give the new
    // account the name, face and learn answer they picked (an existing
    // account keeps its own — see applyPendingOnboarding), then open the lessons
    // if that is what they asked for. The helper is a dynamic import so the
    // profile API is not part of this gate's chunk for everyone else.
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const uid = user?.uid ?? null
    // The effect is the only writer of the parked choices, learn answer
    // included (2026-11-09, review: the old synchronous copy wrote to
    // localStorage during render and raced this effect). The lobby decides
    // whether to ask "do you know how to play?" in its first render, before
    // this effect runs, so it counts a parked answer as an answer itself
    // (`learnUnasked` in GameLobbyPage); applyPendingOnboarding saves the
    // answer in the same synchronous step that drops it from the record, so
    // there is no moment where neither exists.
    useEffect(() => {
        if (!uid || !readPendingOnboarding()) return
        void import("../hooks/applyPendingOnboarding")
            .then(({ applyPendingOnboarding }) => applyPendingOnboarding(uid))
            .then((learn) => {
                void queryClient.invalidateQueries({ queryKey: qk.profile })
                if (learn === "learn") navigate(gameLearnPath)
            })
            .catch(() => { /* best-effort */ })
    }, [uid, navigate, queryClient])
    const pending = fallback !== undefined ? fallback : <PageLoading />
    if (loading || !hydrated) return pending
    if (user || guest) return children
    return (
        <Suspense fallback={pending}>
            <GuestOnboarding onDone={setSavedGuest} />
        </Suspense>
    )
}
