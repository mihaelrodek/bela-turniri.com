import { isNative } from "../../platform"
import { nativeHaptics } from "../../platform/native"
import { getGamePrefs } from "../hooks/useGamePrefs"
import { MOTION } from "./spring"

/* ──────────────────────────────────────────────────────────────────────────
   Haptics at the table — the native apps' counterpart of `sounds.ts`.

   Deliberately gated by the SAME `sound` preference as the sounds: one switch
   in the settings sheet silences the table, and a phone that stopped beeping
   but kept buzzing would read as the switch being broken. Web builds never
   load the plugin (`isNative` first, then a lazy import).

   TWO cues also reach the browser, through the Vibration API: `turnHurry`
   (2026-09-20, user request) and `keyTap` (2026-09-20, the dial pad's own key
   press — `JoinByCodeDialog`). Both are Android only in practice — Safari has
   never shipped `navigator.vibrate`, so an iOS PWA stays still and only the
   native iOS app buzzes — and a desktop simply has nothing to shake.

   2026-10-14, motion review (F3): `yourTurn`, `trickWon` and `bela` were
   defined here and never called; `GameRoomPage` now fires them on the frame
   the table shows the moment (turn marker lit, sweep starting, "Bela!"
   flash). Two new cues: `cardCommit` (light impact, the card left my hand)
   and `illegal` (error notification, with the tapped card's shake). All
   five sit behind `MOTION.haptics` — the older cues do not.

   Fire-and-forget: a vibration that fails is not worth anybody's attention.
   ────────────────────────────────────────────────────────────────────── */

export type HapticCue =
    /** It just became my turn to bid or play. */
    | "yourTurn"
    /** My team took the trick. */
    | "trickWon"
    /** Somebody called bela. */
    | "bela"
    /** My turn clock just entered its urgent quarter. */
    | "turnWarning"
    /** One light tick per second over the last seconds of MY turn. */
    | "turnHurry"
    | "gameOver"
    /** A dial-pad key was pressed (`JoinByCodeDialog`). Deliberately the
     *  lightest cue here — it fires on every tap while dialling a code. */
    | "keyTap"
    /** A legal card was tapped and sent: it is leaving my hand. */
    | "cardCommit"
    /** A card the rules do not allow was tapped. */
    | "illegal"

/** The motion review's cues, switchable as one (`MOTION.haptics`). */
const REVIEW_CUES: ReadonlySet<HapticCue> = new Set(["yourTurn", "trickWon", "bela", "cardCommit", "illegal"])

const BROWSER_VIBRATE_MS: Partial<Record<HapticCue, number>> = {
    turnHurry: 35,
    keyTap: 8,
}

export function playHaptic(cue: HapticCue): void {
    if (!MOTION.haptics && REVIEW_CUES.has(cue)) return
    if (!getGamePrefs().sound) return
    if (!isNative) {
        const ms = BROWSER_VIBRATE_MS[cue]
        if (ms === undefined) return
        try {
            // Needs a prior tap on the page (it has one: the player is
            // mid-game, or tapping the dial pad itself); returns false, never
            // throws, where unsupported.
            if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(ms)
        } catch {
            // A browser that blocks it — stay silent.
        }
        return
    }
    void (async () => {
        try {
            const { Haptics, ImpactStyle, NotificationType } = await nativeHaptics()
            switch (cue) {
                case "yourTurn": await Haptics.impact({ style: ImpactStyle.Light }); break
                case "trickWon":
                case "bela": await Haptics.notification({ type: NotificationType.Success }); break
                case "turnHurry": await Haptics.impact({ style: ImpactStyle.Light }); break
                case "turnWarning": await Haptics.notification({ type: NotificationType.Warning }); break
                case "gameOver": await Haptics.impact({ style: ImpactStyle.Heavy }); break
                case "keyTap": await Haptics.impact({ style: ImpactStyle.Light }); break
                case "cardCommit": await Haptics.impact({ style: ImpactStyle.Light }); break
                // Capacitor has no "rigid" impact; the error notification is
                // the platform's own "that did not work" pattern.
                case "illegal": await Haptics.notification({ type: NotificationType.Error }); break
            }
        } catch {
            // No haptics engine, or the plugin is missing — stay silent.
        }
    })()
}
