import { registerPlugin, type PermissionState, type PluginListenerHandle } from "@capacitor/core"

/**
 * The app's own `BelaHmsPush` plugin — Huawei Push Kit (HMS) for Android
 * devices without Google Play services (see docs/HUAWEI.md).
 *
 * `registerPlugin` runs at module scope here, which is exactly why this file
 * is only ever reached through `nativeHmsPush()` in `native.ts`: the dynamic
 * import makes it a lazy chunk of its own, so the web bundle never carries
 * the proxy. There is no npm package behind it — the native half lives in the
 * Android project. On iOS and the web every call rejects with UNIMPLEMENTED;
 * callers treat any rejection as "not available".
 */
export interface BelaHmsPushPlugin {
    /** Which push stacks the device has. Never rejects on Android. */
    isAvailable(): Promise<{ gms: boolean; hms: boolean }>
    checkPermissions(): Promise<{ notifications: PermissionState }>
    requestPermissions(): Promise<{ notifications: PermissionState }>
    /** Rejects when HMS is unavailable or the app is not configured for it. */
    getToken(): Promise<{ token: string | null }>
    deleteToken(): Promise<void>
    addListener(eventName: "tokenReceived", listener: (e: { token: string }) => void): Promise<PluginListenerHandle>
    addListener(
        eventName: "notificationReceived",
        listener: (e: { title?: string; body?: string; data: Record<string, string> }) => void,
    ): Promise<PluginListenerHandle>
}

export default registerPlugin<BelaHmsPushPlugin>("BelaHmsPush")
