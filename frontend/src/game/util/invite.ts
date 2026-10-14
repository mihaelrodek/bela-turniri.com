import type { RoomState } from "@bela/protocol"
import { publicOrigin } from "../../site"

/* ──────────────────────────────────────────────────────────────────────────
   Room invites (2026-10-12) — the link a player sends a friend.

   ONE link for every channel: https://<this product's host>/igra/soba/<id>,
   plus `?kod=<code>` when the room is private. `GameRoomPage` reads that
   parameter when the server answers the join with ROOM_CODE_REQUIRED and
   sends the code itself, so the friend lands at the table instead of in
   front of a dial pad. A wrong or stale code falls back to the dial pad.

   `publicOrigin`, never `window.location.origin`: in the native shell that
   is `capacitor://localhost`, which nobody can open. The `/igra/*` paths are
   claimed by the games app's Universal Links / App Links, so the same link
   opens the installed app (NativeShell's `appUrlOpen`) or the website.
   ────────────────────────────────────────────────────────────────────── */

/** Query parameter carrying a private room's code in an invite link. */
export const INVITE_CODE_PARAM = "kod"

/** Four digits, exactly what `room.joinByCode` accepts. */
export function isInviteCode(value: string | null | undefined): value is string {
    return typeof value === "string" && /^\d{4}$/.test(value)
}

export function inviteUrl(room: Pick<RoomState, "id" | "private" | "code">): string {
    const base = `${publicOrigin}/igra/soba/${encodeURIComponent(room.id)}`
    return room.private && isInviteCode(room.code)
        ? `${base}?${INVITE_CODE_PARAM}=${room.code}`
        : base
}

/** WhatsApp's universal share link: the app on a phone, WhatsApp Web on a
 *  desktop. The text carries the URL itself — there is no separate field. */
export function whatsappShareUrl(text: string): string {
    return `https://wa.me/?text=${encodeURIComponent(text)}`
}

/** Viber's forward screen (contact picker with the text prefilled). A custom
 *  scheme: it only does something where Viber (or Viber Desktop) is
 *  installed, which is why the dialog also offers the plain link copy. */
export function viberShareUrl(text: string): string {
    return `viber://forward?text=${encodeURIComponent(text)}`
}

/** Opens an external app/page.
 *
 *  https (wa.me): `window.open(…, "_blank")` — a new tab on the web, and in
 *  the Capacitor shells the documented way out of the WebView (iOS answers
 *  it with `UIApplication.open`, Android with an ACTION_VIEW intent, both of
 *  which hand wa.me to WhatsApp when it is installed).
 *
 *  A custom scheme (viber://): a plain navigation instead. A `_blank` window
 *  for it leaves an empty tab behind in a desktop browser; navigating the
 *  page itself only asks "open Viber?" and stays put, and both native
 *  WebViews route an unknown scheme to the OS rather than loading it. */
export function openExternal(url: string): void {
    try {
        if (/^https?:/i.test(url)) window.open(url, "_blank", "noopener")
        else window.location.href = url
    } catch {
        /* no handler for this scheme — the copy button is the fallback */
    }
}
