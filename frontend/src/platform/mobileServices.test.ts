import { afterEach, describe, expect, it, vi } from "vitest"

type Platform = "web" | "ios" | "android"

/** `platform` is a module-level constant read from Capacitor at import time,
 *  so each case imports a fresh copy of the module with `./index` mocked. */
async function load(platform: Platform) {
    vi.resetModules()
    vi.doMock("./index", () => ({ isNative: platform !== "web", platform }))
    vi.doMock("./native", () => ({ nativeHmsPush: vi.fn() }))
    return import("./mobileServices")
}

afterEach(() => {
    vi.doUnmock("./index")
    vi.doUnmock("./native")
})

describe("pickPushTransport / pushPlatformFor", () => {
    it("android with Google services: FCM, registered as android", async () => {
        const m = await load("android")
        const transport = m.pickPushTransport({ gms: true, hms: false })
        expect(transport).toBe("fcm")
        expect(m.pushPlatformFor(transport)).toBe("android")
    })

    it("android with both stacks: FCM wins", async () => {
        const m = await load("android")
        expect(m.pickPushTransport({ gms: true, hms: true })).toBe("fcm")
    })

    it("android with HMS only: Push Kit, registered as huawei", async () => {
        const m = await load("android")
        const transport = m.pickPushTransport({ gms: false, hms: true })
        expect(transport).toBe("hms")
        expect(m.pushPlatformFor(transport)).toBe("huawei")
    })

    it("android with neither: no transport, nothing to register", async () => {
        const m = await load("android")
        expect(m.pickPushTransport({ gms: false, hms: false })).toBeNull()
    })

    it("iOS: FCM, registered as ios, whatever the services say", async () => {
        const m = await load("ios")
        expect(m.pickPushTransport({ gms: true, hms: false })).toBe("fcm")
        expect(m.pickPushTransport({ gms: false, hms: false })).toBe("fcm")
        expect(m.pushPlatformFor("fcm")).toBe("ios")
    })

    it("web: FCM", async () => {
        const m = await load("web")
        expect(m.pickPushTransport(m.getMobileServices())).toBe("fcm")
    })

    it("defaults to Google-style services and never probes off Android", async () => {
        const m = await load("ios")
        expect(m.getMobileServices()).toEqual({ gms: true, hms: false })
        await expect(m.probeMobileServices()).resolves.toEqual({ gms: true, hms: false })
        const native = await import("./native")
        expect(native.nativeHmsPush).not.toHaveBeenCalled()
    })
})
