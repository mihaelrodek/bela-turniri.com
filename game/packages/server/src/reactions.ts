/* Quick reactions (README §3 "Reakcije", protocol `chat.react`/`chat.reaction`):
   a rate-limited broadcast of one of the fixed `REACTIONS` emoji — no free
   text, no history kept. It is a transient toast next to the sender's seat.

   Free-text room chat (`chat.send`/`chat.msg`) existed here and was removed
   2026-09-20 (app-store review: no user-to-user free text). The wire names
   `chat.react`/`chat.reaction` are kept as-is for protocol compatibility even
   though this module no longer handles anything called "chat". */

import type { Reaction } from "@bela/protocol"
import { ProtocolError } from "./errors.js"
import type { Room } from "./room.js"
import type { Connection } from "./ws.js"

/**
 * Broadcast a `chat.reaction`; the cooldown itself is enforced by the caller
 * (`Conn.takeReaction`).
 *
 * `hidden(recipientUid, senderUid)` withholds the frame from a recipient a
 * block stands between (README §3 "Prijava i blokiranje", 2026-10-12) — the
 * sender still sees their own bubble, nobody else is told anything.
 */
export function handleReaction(
    room: Room,
    conn: Connection,
    reaction: Reaction,
    hidden?: (recipientUid: string, senderUid: string) => boolean,
): void {
    const user = conn.user
    if (!user) throw new ProtocolError("UNAUTHENTICATED")
    const frame = {
        t: "chat.reaction" as const,
        from: user,
        seat: room.seatOfUid(user.uid),
        reaction,
        at: Date.now(),
    }
    if (!hidden) {
        room.broadcast(frame)
        return
    }
    for (const c of room.conns) {
        const to = c.user?.uid
        if (to !== undefined && hidden(to, user.uid)) continue
        c.send(frame)
    }
}
