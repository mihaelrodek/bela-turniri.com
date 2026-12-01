/**
 * A screen that owns the status bar style for as long as it is up
 * (2026-10-28): the game's first-run flow sits on the dark felt in both
 * colour modes, so it needs light status-bar text even when the player picks
 * the light theme on that very screen. While this is set, `NativeShell`'s
 * colour-mode effect leaves the status bar alone.
 */
let forcedLight = false

export function setStatusBarForcedLight(value: boolean): void {
    forcedLight = value
}

export function statusBarForcedLight(): boolean {
    return forcedLight
}
