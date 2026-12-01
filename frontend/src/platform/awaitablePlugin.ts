/**
 * Make a Capacitor plugin proxy safe to resolve a promise with.
 *
 * `registerPlugin()` returns a Proxy that answers EVERY property with a method
 * wrapper, `then` included. A promise that resolves to such a value adopts it
 * as a thenable: it calls `plugin.then(resolve, reject)`, the wrapper ignores
 * both callbacks, and the promise never settles. `await nativeX()` then hangs
 * forever without an error.
 *
 * It bites hardest on plugins registered from Swift with
 * `bridge.registerPluginInstance` (GuestKeychain, BelaLiveActivity), whose
 * header the WebView never receives: on 2026-10-28 it froze guest hydration,
 * so the game lobby in the iOS shell sat on its skeleton for good.
 *
 * Every `platform/` accessor that hands out a bare plugin wraps it here. An
 * accessor returning `{ Plugin, Enum }` is already safe (a plain object).
 */
export function awaitablePlugin<T extends object>(plugin: T): T {
    return new Proxy(plugin, {
        get: (target, prop) => (prop === "then" ? undefined : Reflect.get(target, prop)),
    })
}
