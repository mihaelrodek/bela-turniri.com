import { awaitablePlugin } from "./awaitablePlugin"
/**
 * Lazy loaders for Capacitor plugins.
 *
 * Every plugin package registers itself as a side effect of being imported
 * (`registerPlugin(...)`), which is exactly the code the web bundle must
 * never carry — `src/platform/index.ts` already explains why that file only
 * imports `@capacitor/core`. Each function below is a `import()` behind a
 * call, not a top-level `import`, so Vite's static analysis never pulls
 * these into the shared chunk; the plugin JS is only fetched the moment one
 * of these functions actually runs, which happens exclusively behind an
 * `isNative` check (see `NativeShell.tsx`). Never import from
 * "@capacitor/app", "@capacitor/status-bar" or "@capacitor/splash-screen"
 * at module scope anywhere else in the app.
 */

export async function nativeApp() {
    return awaitablePlugin((await import("@capacitor/app")).App)
}

/** Returns both the plugin and its Style enum — callers need Style.Dark /
 *  Style.Light to pick the status bar's icon colour. */
export async function nativeStatusBar() {
    const mod = await import("@capacitor/status-bar")
    return { StatusBar: mod.StatusBar, Style: mod.Style }
}

export async function nativeSplashScreen() {
    return awaitablePlugin((await import("@capacitor/splash-screen")).SplashScreen)
}

/** Backs the guest-identity mirror in `game/hooks/guestIdentity.ts` — see that
 *  file's header for why this is only a mirror, not the durable store. */
export async function nativePreferences() {
    return awaitablePlugin((await import("@capacitor/preferences")).Preferences)
}

/**
 * FCM on both platforms — `@capacitor-firebase/messaging`, not an APNs-only
 * plugin, because the backend's `FcmSender` sends through FCM v1 and an
 * APNs-native token would never match a device row it can look up. See
 * `PushBootstrap.tsx` for the request-permission / getToken / register flow
 * and `NativeShell.tsx` for the foreground/tap listeners and the Android
 * notification channel. Same "@capacitor-firebase/" scope carve-out as the
 * "@capacitor/" one above lives in vite.config.ts's manualChunks.
 *
 * Returns the plugin AND its `Importance` enum (same pattern as
 * `nativeStatusBar` returning `Style`) — `NativeShell.tsx` needs
 * `Importance.High` for `createChannel`, and importing the enum at module
 * scope anywhere else would pull the plugin's registerPlugin() side effect
 * into that module's static chunk, same as importing the plugin itself.
 */
export async function nativeMessaging() {
    const mod = await import("@capacitor-firebase/messaging")
    return { FirebaseMessaging: mod.FirebaseMessaging, Importance: mod.Importance }
}

/**
 * The app's own Live Activity (iOS) / Live Update (Android) plugin. Unlike the
 * loaders above there is no npm package: `registerPlugin` lives in
 * `liveActivityPlugin.ts`, and this `import()` is what keeps that file a lazy
 * chunk. See `game/hooks/useLiveActivity.ts` for when it is driven.
 */
export async function nativeLiveActivity() {
    return awaitablePlugin((await import("./liveActivityPlugin")).default)
}

/**
 * Huawei Push Kit (HMS) — Android only, for devices without Google Play
 * services. Like `nativeLiveActivity` there is no npm package: the plugin is
 * registered in `hmsPushPlugin.ts`, and this `import()` keeps that file a lazy
 * chunk so the web bundle never carries it. See `mobileServices.ts`.
 */
export async function nativeHmsPush() {
    return awaitablePlugin((await import("./hmsPushPlugin")).default)
}

/** Returns the plugin AND both enums (same pattern as `nativeStatusBar`):
 *  `ImpactStyle` / `NotificationType` are runtime enums, so importing them at
 *  module scope would drag the plugin's registerPlugin() into that chunk. */
export async function nativeHaptics() {
    const mod = await import("@capacitor/haptics")
    return { Haptics: mod.Haptics, ImpactStyle: mod.ImpactStyle, NotificationType: mod.NotificationType }
}

/**
 * Screen-on during an online game (`game/hooks/useKeepAwake.ts`). The WebView
 * cannot be trusted with the web Wake Lock API — Android WebView and
 * WKWebView expose it inconsistently — while this plugin is two lines of
 * platform code (`FLAG_KEEP_SCREEN_ON` / `isIdleTimerDisabled`) that always
 * works. Separate npm scope again (`@capacitor-community/`).
 */
export async function nativeKeepAwake() {
    return awaitablePlugin((await import("@capacitor-community/keep-awake")).KeepAwake)
}

/**
 * The OS's own "rate this app" sheet (2026-10-12) — SKStoreReviewController
 * on iOS, the Play In-App Review API on Android. Driven only by
 * `game/util/appReview.ts`, which decides when asking is reasonable; the OS
 * decides whether anything actually appears. Same `@capacitor-community/`
 * scope as keep-awake above.
 */
export async function nativeInAppReview() {
    return awaitablePlugin((await import("@capacitor-community/in-app-review")).InAppReview)
}
