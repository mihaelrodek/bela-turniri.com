import { useEffect, useRef } from "react"
import { useNavigate } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import { usePushSubscription } from "../hooks/usePushSubscription"
import { isNative } from "../platform"
import { nativeApp, nativeHmsPush, nativeMessaging } from "../platform/native"
import { pickPushTransport, probeMobileServices, pushPlatformFor } from "../platform/mobileServices"
import { useAuth } from "../auth/authContextValue"
import { getLocale } from "../i18n"
import { registerPushDevice, unregisterPushDevice } from "../api/push"

/** Application id of the installed app, sent with every native registration.
 *  Cached; a failure just omits the field. */
let appIdPromise: Promise<string | undefined> | null = null
function getAppId(): Promise<string | undefined> {
    appIdPromise ??= nativeApp()
        .then((App) => App.getInfo())
        .then((info) => (typeof info?.id === "string" && info.id ? info.id : undefined))
        .catch(() => undefined)
    return appIdPromise
}

/** The one place the `PUT /push/device` body is built, for the first
 *  registration and for every later token refresh. */
async function registerToken(token: string): Promise<void> {
    const services = await probeMobileServices()
    await registerPushDevice({
        token,
        platform: pushPlatformFor(pickPushTransport(services)),
        locale: getLocale(),
        // No build-time version constant exists yet (see vite.config.ts) —
        // omit rather than send a made-up value.
        appVersion: undefined,
        appId: await getAppId(),
    })
}

/**
 * Mounted once at the app root. Multiple responsibilities:
 *
 *   1. Auto-subscribe the logged-in user to push — Web Push via the hook on
 *      the web build, FCM device registration below on native.
 *   2. Listen for {@code bela:navigate} postMessage events that the
 *      service worker dispatches when the user clicks a notification.
 *      The SW resolves to an existing open tab and asks it to route
 *      to the target URL — we honour that with a client-side navigate
 *      instead of a hard reload so the SPA state survives.
 *   3. Enable SW navigation preload for faster perceived navigation.
 *   4. Listen for {@code bela:api-refreshed} messages when the SW refreshes
 *      tournament lists in the background (stale-while-revalidate), and
 *      invalidate the relevant React Query caches so the UI updates.
 *
 * Notification TAP handling and the foreground toast live in
 * `platform/NativeShell.tsx` instead of here, next to the app's other native
 * listeners (back button, appUrlOpen) — this file stays about acquiring and
 * maintaining the token, not about what happens once a notification arrives.
 */
export default function PushBootstrap() {
    usePushSubscription()
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const { user, loading } = useAuth()
    // Only known in-memory: good enough for "unregister on sign-out within
    // this session", which is the case that matters (a shared/reset device
    // logging out). A token that outlives the JS runtime (app killed, then
    // relaunched already signed out) has nothing pushed to it anyway once
    // the backend's own token-invalid handling prunes a stale row.
    const lastTokenRef = useRef<string | null>(null)
    const attemptedRef = useRef(false)

    // Web-only: SW message bridge for notification taps and cache refreshes.
    // See sw.js's `notificationclick` handler, which posts bela:navigate;
    // and sw.js's apiStaleWhileRevalidate, which posts bela:api-refreshed when
    // a tournaments list is refreshed in the background.
    useEffect(() => {
        if (isNative) return
        if (!("serviceWorker" in navigator)) return
        function onMessage(e: MessageEvent) {
            const data = e?.data
            if (data && data.type === "bela:navigate" && typeof data.url === "string") {
                navigate(data.url)
            } else if (data && data.type === "bela:api-refreshed" && typeof data.url === "string") {
                // Invalidate tournament list queries to trigger a refetch
                // The URL is something like /api/tournaments?page=1
                // Same three shapes the SW refreshes: the list, its count and
                // one tournament's summary (`qk.tournaments*` / `qk.tournament`).
                const refreshed = new URL(data.url, location.origin).pathname
                if (/\/count$/.test(refreshed)) {
                    queryClient.invalidateQueries({ queryKey: ["tournamentsCount"] })
                } else if (/^\/api\/tournaments\/[^/]+$/.test(refreshed)) {
                    queryClient.invalidateQueries({ queryKey: ["tournamentDetails", refreshed.split("/").pop()] })
                } else {
                    queryClient.invalidateQueries({ queryKey: ["tournaments"] })
                }
            }
        }
        navigator.serviceWorker.addEventListener("message", onMessage)
        return () => navigator.serviceWorker.removeEventListener("message", onMessage)
    }, [navigate, queryClient])

    // Enable service worker navigation preload so the SW can start fetching
    // the next page's HTML before React even asks for it. Non-blocking and
    // safe if the registration doesn't exist or the browser doesn't support it.
    useEffect(() => {
        if (isNative) return
        if (!("serviceWorker" in navigator)) return
        navigator.serviceWorker.ready
            .then((reg) => {
                if (reg.navigationPreload && typeof reg.navigationPreload.enable === "function") {
                    reg.navigationPreload.enable().catch(() => {})
                }
            })
            .catch(() => {})
    }, [])

    // Native: request notification permission and register the FCM token,
    // at the same moment the web path does (right after a login resolves —
    // `usePushSubscription` gates on `user?.uid` too). Unlike iOS Safari's
    // Notification.requestPermission(), FirebaseMessaging.requestPermissions()
    // is a native OS prompt with no "must be inside a user gesture" rule, so
    // there is no gesture-listener dance to mirror here — just the same
    // "only after sign-in, only once" gate.
    useEffect(() => {
        if (!isNative) return
        if (loading) return
        if (!user?.uid) return
        if (attemptedRef.current) return
        attemptedRef.current = true

        let cancelled = false

        const register = async (token: string) => {
            lastTokenRef.current = token
            await registerToken(token)
        }

        const registerFcm = () =>
            nativeMessaging().then(async ({ FirebaseMessaging: Messaging }) => {
                let status = await Messaging.checkPermissions()
                if (status.receive === "prompt" || status.receive === "prompt-with-rationale") {
                    status = await Messaging.requestPermissions()
                }
                if (cancelled || status.receive !== "granted") return

                const { token } = await Messaging.getToken()
                if (cancelled || !token) return
                await register(token)
            })

        // Android without Google Play services: Huawei Push Kit instead.
        const registerHms = async () => {
            const hmsPush = await nativeHmsPush()
            let status = await hmsPush.checkPermissions()
            if (status.notifications === "prompt" || status.notifications === "prompt-with-rationale") {
                status = await hmsPush.requestPermissions()
            }
            if (cancelled || status.notifications !== "granted") return

            const { token } = await hmsPush.getToken()
            if (cancelled || !token) return
            await register(token)
        }

        probeMobileServices()
            .then((services) => {
                const plugin = pickPushTransport(services)
                if (plugin === "hms") return registerHms()
                return plugin === "fcm" ? registerFcm() : undefined
            })
            .catch(() => {
                // Best-effort, exactly like usePushSubscription's web flow —
                // permission denial, a missing GoogleService config before
                // the user drops it in, or a flaky first request are all
                // non-fatal: the app works without push.
            })

        return () => {
            cancelled = true
        }
    }, [user?.uid, loading])

    // Re-register whenever FCM rotates the token under us (app restore,
    // Play Services update, token expiry) — same "keep the backend's row
    // fresh" job usePushSubscription does for Web Push subscriptions.
    useEffect(() => {
        if (!isNative) return
        let handle: { remove: () => void } | undefined
        let cancelled = false
        const onToken = (token: string) => {
            lastTokenRef.current = token
            registerToken(token).catch(() => {
                /* best-effort */
            })
        }
        probeMobileServices()
            .then(async (services) => {
                const plugin = pickPushTransport(services)
                if (!plugin) return
                let h: { remove: () => void } | undefined
                if (plugin === "hms") {
                    const hmsPush = await nativeHmsPush()
                    h = await hmsPush.addListener("tokenReceived", ({ token }) => void onToken(token))
                } else {
                    const { FirebaseMessaging: Messaging } = await nativeMessaging()
                    h = await Messaging.addListener("tokenReceived", ({ token }) => void onToken(token))
                }
                if (cancelled) h.remove()
                else handle = h
            })
            .catch(() => {
                /* best-effort */
            })
        return () => {
            cancelled = true
            handle?.remove()
        }
    }, [])

    // Sign-out: drop the device row so this device stops receiving pushes
    // for an account it is no longer signed into. Only fires once we've
    // actually seen a signed-in user with a known token — a cold load that
    // was never signed in has nothing to unregister.
    useEffect(() => {
        if (!isNative) return
        if (loading) return
        if (user?.uid) return
        const token = lastTokenRef.current
        if (!token) return
        lastTokenRef.current = null
        attemptedRef.current = false
        unregisterPushDevice(token).catch(() => {
            /* best-effort — a stale row on the backend is harmless */
        })
    }, [user?.uid, loading])

    return null
}
