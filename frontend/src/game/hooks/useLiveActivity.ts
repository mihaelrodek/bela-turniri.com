import { useEffect, useMemo, useRef } from "react"
import type { PluginListenerHandle } from "@capacitor/core"
import type { ClientMessage, LiveActivityState, RoomState, Seat } from "@bela/protocol"
import type { PlayerView } from "@bela/engine"
import { isNative } from "../../platform"
import { nativeLiveActivity } from "../../platform/native"
import type { BelaLiveActivityPlugin, LiveActivityLabels } from "../../platform/liveActivityPlugin"
import { useTranslation } from "../../i18n"
import { teamOf } from "../util/seats"

/* ──────────────────────────────────────────────────────────────────────────
   useLiveActivity — the running game on the lock screen (iOS Live Activity,
   Android Live Update).

   The table page derives one small `LiveActivityState` for the LOCAL player
   and hands it to the native `BelaLiveActivity` plugin: `start` when a seated
   game begins, `update` only when a field actually changed (every call wakes
   the OS widget renderer, and a view refresh that moved nothing the widget
   shows must not cost that), `end` on game over, on leaving the room and on
   unmount.

   Everything here is best effort and SILENT. On the web nothing runs at all;
   on iOS the plugin currently rejects every call (no widget target yet), and
   a lock-screen nicety failing is never worth a toast at the table.
   ────────────────────────────────────────────────────────────────────── */

/* The shape itself is `LiveActivityState` in `@bela/protocol`: the server,
   the backend's FCM relay and both native widgets decode exactly it, so it is
   imported, never restated here. Re-exported for the plugin's typing. */
export type { LiveActivityState }

const PHASES: Record<PlayerView["phase"], LiveActivityState["phase"]> = {
    BIDDING: "bidding",
    // The opt-out window has no lock-screen word of its own: trump is set,
    // the hand is complete, nobody is on turn — "playing", as on the server.
    DECLARING: "playing",
    PLAYING: "playing",
    DEAL_DONE: "dealDone",
    GAME_OVER: "gameOver",
}

/* One availability probe per app run, shared by every mount: the answer is a
   property of the device and the build, not of the room. Resolves to the
   plugin when usable, null otherwise — a rejection (UNIMPLEMENTED on iOS)
   reads as null too. */
let availability: Promise<BelaLiveActivityPlugin | null> | null = null

function availablePlugin(): Promise<BelaLiveActivityPlugin | null> {
    if (!isNative) return Promise.resolve(null)
    if (availability === null) {
        availability = (async () => {
            try {
                const plugin = await nativeLiveActivity()
                const { available } = await plugin.isAvailable()
                return available ? plugin : null
            } catch {
                return null
            }
        })()
    }
    return availability
}

function sameState(a: LiveActivityState, b: LiveActivityState): boolean {
    return (Object.keys(a) as (keyof LiveActivityState)[]).every((key) => a[key] === b[key])
}

export interface UseLiveActivityArgs {
    room: RoomState | null
    view: PlayerView | null
    yourSeat: Seat | null
    turnDeadline: number | null
    send: (msg: ClientMessage) => void
}

export function useLiveActivity({ room, view, yourSeat, turnDeadline, send }: UseLiveActivityArgs): void {
    const mySeat: Seat | null = view?.seat ?? yourSeat
    const { t } = useTranslation()
    // The widget's strings in the app's language, read at `start` (the
    // activity keeps them for its lifetime). "ONI", not the old "VI", for the
    // other pair — the table's own word (2026-10-14, HIG review).
    const labelsRef = useRef<LiveActivityLabels | null>(null)
    labelsRef.current = {
        us: t("game.score.us").toUpperCase(),
        them: t("game.score.them").toUpperCase(),
        yourTurn: t("game.liveActivity.yourTurn"),
        bidding: t("game.liveActivity.bidding"),
        dealDone: t("game.liveActivity.dealDone"),
        victory: t("game.liveActivity.victory"),
        defeat: t("game.liveActivity.defeat"),
        gameOver: t("game.liveActivity.gameOver"),
        waiting: t("game.liveActivity.waiting"),
        turnOf: t("game.liveActivity.turnOf"),
        target: t("game.liveActivity.target"),
    }

    const roomId = room?.id ?? null
    const roomPlaying = room?.status === "PLAYING"
    const target = room?.targetScore ?? 0
    const phase = view?.phase ?? null
    const myTeam = mySeat === null ? null : teamOf(mySeat)
    const scoreUs = view && myTeam ? view.score[myTeam] : 0
    const scoreThem = view && myTeam ? view.score[myTeam === "A" ? "B" : "A"] : 0
    const turnSeat = view?.turn ?? null
    const trump = view?.bidding.trump ?? null
    const winnerTeam = view?.winner ?? null

    // Memoised on the primitives, so its identity only moves when a field
    // the widget shows does.
    const state = useMemo<LiveActivityState | null>(() => {
        if (roomId === null || phase === null || mySeat === null || myTeam === null) return null
        return {
            roomId,
            phase: PHASES[phase],
            scoreUs,
            scoreThem,
            target,
            yourTurn: turnSeat !== null && turnSeat === mySeat,
            turnSeat,
            turnDeadline: turnSeat === null ? null : turnDeadline,
            trump,
            winner: phase === "GAME_OVER" && winnerTeam !== null ? (winnerTeam === myTeam ? "us" : "them") : null,
        }
    }, [roomId, phase, mySeat, myTeam, scoreUs, scoreThem, target, turnSeat, turnDeadline, trump, winnerTeam])

    /* Decisions are taken synchronously in the effects; the native calls run
       on one promise chain so a `start` is always settled before the
       `update` that follows it, however fast the view moves. */
    /* `room` is the id of the room the activity was STARTED for. It has to be
       remembered rather than read off `room?.id` at teardown time, because by
       then the room is usually already null — and Android cancels its ongoing
       notification by room id (see liveActivityPlugin.ts `end`). */
    const session = useRef<{ running: boolean; room: string | null; last: LiveActivityState | null; chain: Promise<void> }>({
        running: false,
        room: null,
        last: null,
        chain: Promise.resolve(),
    })

    useEffect(() => {
        const s = session.current
        const run = (op: (plugin: BelaLiveActivityPlugin) => Promise<void>) => {
            s.chain = s.chain
                .then(async () => {
                    const plugin = await availablePlugin()
                    if (plugin) await op(plugin)
                })
                .catch(() => undefined)
        }
        if (!isNative) return

        const live = state !== null && roomPlaying && state.phase !== "gameOver"
        if (live) {
            if (!s.running) {
                s.running = true
                s.room = state.roomId
                s.last = state
                const labels = labelsRef.current ?? undefined
                run((plugin) => plugin.start({ state, labels }))
            } else if (s.last === null || !sameState(s.last, state)) {
                s.room = state.roomId
                s.last = state
                run((plugin) => plugin.update({ state }))
            }
            return
        }
        if (!s.running) return
        s.running = false
        s.last = null
        const ended = s.room
        s.room = null
        // A finished game leaves its final score on the lock screen; leaving
        // the room (or standing up) just removes the activity — and that
        // removal needs the room id, or Android has nothing to cancel.
        if (state !== null && state.phase === "gameOver") run((plugin) => plugin.end({ state }))
        else run((plugin) => plugin.end(ended === null ? {} : { roomId: ended }))
    }, [state, roomPlaying])

    // Unmount — navigating away from the table ends the activity too.
    useEffect(() => {
        const s = session.current
        return () => {
            if (!s.running) return
            s.running = false
            s.last = null
            const ended = s.room
            s.room = null
            s.chain = s.chain
                .then(async () => {
                    const plugin = await availablePlugin()
                    if (plugin) await plugin.end(ended === null ? {} : { roomId: ended })
                })
                .catch(() => undefined)
        }
    }, [])

    /* iOS hands out APNs tokens asynchronously; the server needs them to push
       updates while the app is suspended. Android emits neither event, so the
       listeners simply never fire there. */
    useEffect(() => {
        if (!isNative) return
        let cancelled = false
        const handles: PluginListenerHandle[] = []
        const forward = (msg: ClientMessage) => {
            try {
                send(msg)
            } catch {
                // Silent by design — see the header.
            }
        }
        void (async () => {
            try {
                const plugin = await availablePlugin()
                if (!plugin || cancelled) return
                handles.push(await plugin.addListener("activityToken", ({ token }) => {
                    forward({ t: "liveActivity.tokens", activityToken: token })
                }))
                handles.push(await plugin.addListener("pushToStartToken", ({ token }) => {
                    forward({ t: "liveActivity.tokens", pushToStartToken: token })
                }))
                // Unmounted while the listeners were being registered.
                if (cancelled) handles.forEach((handle) => void handle.remove().catch(() => undefined))
            } catch {
                // Not available — nothing to listen to.
            }
        })()
        return () => {
            cancelled = true
            handles.forEach((handle) => void handle.remove().catch(() => undefined))
        }
    }, [send])
}
