/* ──────────────────────────────────────────────────────────────────────────
   Which push / sign-in stack this Android device has (docs/HUAWEI.md D2).

   Google Play services present  → FCM (`@capacitor-firebase/messaging`) and
                                   Google sign-in, exactly as before.
   Only Huawei Mobile Services   → Huawei Push Kit through the app's own
                                   `BelaHmsPush` plugin; Google sign-in is
                                   hidden because it cannot work there.

   Web and iOS keep the initial `{ gms: true, hms: false }` ("Google-style
   services assumed"): nothing is probed and nothing changes. On Android the
   probe runs once from NativeShell; any failure keeps the defaults, so a
   broken probe degrades to today's behaviour.

   A tiny external store (same style as `utils/tablet.ts`) so React reads it
   through `useMobileServices()` and non-React code through `hasGoogleServices()`.
   ────────────────────────────────────────────────────────────────────── */

import { useSyncExternalStore } from "react"
import { isNative, platform } from "./index"
import { nativeHmsPush } from "./native"

export type MobileServices = { gms: boolean; hms: boolean }

let current: MobileServices = { gms: true, hms: false }
const listeners = new Set<() => void>()
let probing: Promise<MobileServices> | null = null

function subscribe(cb: () => void) {
    listeners.add(cb)
    return () => {
        listeners.delete(cb)
    }
}

/** Resolves with the (possibly default) services; memoised, never rejects. */
export function probeMobileServices(): Promise<MobileServices> {
    if (probing) return probing
    if (!(isNative && platform === "android")) return Promise.resolve(current)
    probing = nativeHmsPush()
        .then((p) => p.isAvailable())
        .then((r) => {
            if (typeof r?.gms === "boolean" && typeof r?.hms === "boolean") {
                if (r.gms !== current.gms || r.hms !== current.hms) {
                    current = { gms: r.gms, hms: r.hms }
                    listeners.forEach((l) => l())
                }
            }
            return current
        })
        .catch(() => current)
    return probing
}

export function getMobileServices(): MobileServices {
    return current
}

export function useMobileServices(): MobileServices {
    return useSyncExternalStore(subscribe, getMobileServices, getMobileServices)
}

export function hasGoogleServices(): boolean {
    return current.gms
}

export type PushTransport = "fcm" | "hms" | null
export type PushPlatform = "ios" | "android" | "huawei"

/** The one decision: which push plugin serves this device. Huawei Push Kit on
 *  Android without Google services (null when it has neither), FCM elsewhere. */
export function pickPushTransport(services: MobileServices): PushTransport {
    if (platform === "android" && !services.gms) return services.hms ? "hms" : null
    return "fcm"
}

/** Platform name sent to `PUT /push/device`, derived from the same transport
 *  choice so a token is never registered under the wrong sender's name. */
export function pushPlatformFor(transport: PushTransport): PushPlatform {
    if (transport === "hms") return "huawei"
    return platform as "ios" | "android"
}
