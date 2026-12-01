import type { RoomState } from "@bela/protocol"
import { isNative } from "../../platform"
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
 *  A custom scheme (viber://) in the native shells: a plain navigation —
 *  both WebViews route an unknown scheme to the OS rather than loading it.
 *
 *  A custom scheme in a browser: a hidden iframe, never the page itself.
 *  A browser with no handler for the scheme (Firefox without Viber) answers
 *  a top-level navigation with an error PAGE, which no `try/catch` can stop:
 *  the document is replaced, the game socket closes and a bot takes the
 *  seat. Inside the iframe the same failure is invisible and the table
 *  stays; where Viber is installed the browser still asks "open Viber?". */
export function openExternal(url: string): void {
    try {
        if (/^https?:/i.test(url)) {
            window.open(url, "_blank", "noopener")
        } else if (isNative) {
            window.location.href = url
        } else {
            const frame = document.createElement("iframe")
            frame.style.display = "none"
            frame.setAttribute("aria-hidden", "true")
            frame.tabIndex = -1
            frame.src = url
            document.body.appendChild(frame)
            window.setTimeout(() => frame.remove(), 2000)
        }
    } catch {
        /* no handler for this scheme — the copy button is the fallback */
    }
}
