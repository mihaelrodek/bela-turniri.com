import { loadFirebaseAuth } from "../../firebase"
import { getProfile, syncProfile, updateProfile } from "../../api/userMe"
import { learnIdentity, saveLearnAnswer, type LearnAnswer } from "../learn/learnStorage"
import { clearPendingOnboarding, readPendingOnboarding, savePendingOnboarding } from "./onboardingPending"
import { send as sendToGame } from "../gameConnection"

/**
 * How far apart Firebase may stamp an account's creation and its latest
 * sign-in and still count it as created BY this sign-in. For a sign-up both
 * come from the same server call and are normally identical; the slack only
 * absorbs provider round-trips. An account created on another device minutes
 * earlier would also pass, which is harmless: it has had no time to choose.
 */
const NEW_ACCOUNT_WINDOW_MS = 2 * 60 * 1000

/**
 * True when the Firebase account was created by the sign-in it is currently
 * on. `lastSignInTime` only moves on a real sign-in (not on a reload or a
 * token refresh), so a brand-new account stays "new" across reloads until it
 * next signs in, while an existing account signing in here always has a
 * creation time far older than its latest sign-in. Missing or unparsable
 * metadata counts as NOT new: the conservative answer keeps the face.
 */
function isFreshAccount(meta: { creationTime?: string; lastSignInTime?: string } | undefined): boolean {
    const created = Date.parse(meta?.creationTime ?? "")
    const lastSignIn = Date.parse(meta?.lastSignInTime ?? "")
    if (Number.isNaN(created) || Number.isNaN(lastSignIn)) return false
    return Math.abs(lastSignIn - created) <= NEW_ACCOUNT_WINDOW_MS
}

/** A 4xx from our API: the same request will fail again, so do not retry it. */
function isPermanentFailure(err: unknown): boolean {
    const status = (err as { response?: { status?: number } } | null)?.response?.status
    return typeof status === "number" && status >= 400 && status < 500
}

/* One run at a time: the gate's effect can fire twice (StrictMode, a remount
   while the first run is still awaiting the network) and the record now
   outlives the run, so a second caller joins the first instead of racing it. */
let inFlight: Promise<LearnAnswer | null> | null = null

/**
 * Carry the first-run choices over to the account that just signed in
 * (2026-10-28).
 *
 * The name becomes the account's display name only where the provider gave
 * none (Apple's "hide my name", a bare e-mail sign-up); where it did, a NEW
 * account still gets the typed name as its game name (see below). The face is applied when the
 * account has neither a photo nor a preset, OR when the account was created
 * by this very sign-in (2026-11-10, review). The second case is the common
 * one: the backend hands every new profile row a default face
 * (`AvatarPresetService.assignDefaultIfMissing`, via `/user/me/sync`), so a
 * "no preset" check alone skipped every new account and silently dropped the
 * face picked in onboarding. An EXISTING account that signs in on a device
 * with a parked record keeps the face it already has — told apart by the
 * Firebase account metadata (`isFreshAccount`), not by the profile row.
 *
 * The "do you know how to play?" answer is stored for this account first and
 * consumed exactly once (so the lobby does not ask again and the lessons are
 * not reopened on a retry). The record itself is cleared only once the
 * profile writes succeeded, or failed in a way a retry cannot fix; a network
 * failure keeps it for the gate's next run.
 *
 * Resolves to that answer so the caller can open the lessons.
 */
export function applyPendingOnboarding(uid: string): Promise<LearnAnswer | null> {
    if (!inFlight) {
        inFlight = run(uid).finally(() => { inFlight = null })
    }
    return inFlight
}

async function run(uid: string): Promise<LearnAnswer | null> {
    const pending = readPendingOnboarding()
    if (!pending) return null
    if (pending.learn) {
        saveLearnAnswer(learnIdentity(uid), pending.learn)
        // The answer now lives with the account; a retry must not hand it
        // back to the caller and reopen the lessons a second time.
        savePendingOnboarding({ ...pending, learn: null })
    }
    try {
        const fb = await loadFirebaseAuth()
        const current = fb.auth.currentUser
        if (!current || current.uid !== uid) {
            // Signed out or switched while this was loading: the record
            // belongs to nobody we can see, keep it for the next sign-in.
            return pending.learn
        }
        const typed = pending.name.trim()
        if (!current.displayName?.trim() && typed) {
            await fb.updateProfile(current, { displayName: typed })
            await syncProfile(typed)
        } else if (typed && typed !== current.displayName?.trim() && isFreshAccount(current.metadata)) {
            /* The provider DID give a name (Google's "Ime Prezime"), but the
               player typed a nickname for the table a minute ago (2026-12-12,
               owner: they sat down under their full Google name instead). An
               account created by this sign-in gets the typed one as its game
               name — the same `profile.setName` the settings sheet sends; the
               account's own display name stays the provider's. An existing
               account keeps whatever it already plays under. Queued until the
               socket has greeted as this user (`send`). */
            sendToGame({ t: "profile.setName", name: typed })
        }
        const profile = await getProfile()
        const unset = !profile.avatarUrl && !profile.avatarPreset
        const fresh = !profile.avatarUrl && isFreshAccount(current.metadata)
        if (pending.avatar && (unset || fresh) && profile.avatarPreset !== pending.avatar) {
            await updateProfile(
                { phoneCountry: profile.phoneCountry, phone: profile.phone, avatarPreset: pending.avatar },
                { silent: true },
            )
        }
        clearPendingOnboarding()
    } catch (err) {
        /* Best-effort: the player is signed in either way. A 4xx will not get
           better by retrying, so drop the record; anything else (offline, a
           5xx, Firebase) keeps it for the next time the gate runs. */
        if (isPermanentFailure(err)) clearPendingOnboarding()
    }
    return pending.learn
}
