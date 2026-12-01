// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, screen, waitFor } from "@testing-library/react"

/** CoverGlanceHost holds its lazy `CoverGlance` in a module-level constant, so
 *  every case imports a fresh copy with its own mock of the chunk. */
async function loadHost(glance: "ok" | "fails", offline = true) {
    vi.resetModules()
    vi.doMock("../platform/useNetworkStatus", () => ({ isOffline: async () => offline }))
    vi.doMock("./CoverGlance", () => {
        if (glance === "fails") throw new Error("chunk not precached")
        return { default: () => <p data-testid="glance">glance</p> }
    })
    const { renderWithProviders } = await import("../test/renderWithProviders")
    const { default: CoverGlanceHost } = await import("./CoverGlanceHost")
    return { renderWithProviders, CoverGlanceHost }
}

const container = () => document.body.querySelector("[data-cover-glance]")

afterEach(() => {
    cleanup()
    vi.doUnmock("../platform/useNetworkStatus")
    vi.doUnmock("./CoverGlance")
    sessionStorage.clear()
})

describe("CoverGlanceHost", () => {
    it("portals its container straight into <body>, outside the render root", async () => {
        const { renderWithProviders, CoverGlanceHost } = await loadHost("ok")
        const { container: root } = renderWithProviders(<CoverGlanceHost />)
        const host = container()
        expect(host).not.toBeNull()
        expect(host!.parentElement).toBe(document.body)
        expect(root.contains(host)).toBe(false)
        expect(await screen.findByTestId("glance")).toBeTruthy()
        expect(host!.contains(screen.getByTestId("glance"))).toBe(true)
    })

    it("shows the logo fallback inside the container when the glance chunk cannot load", async () => {
        const errors = vi.spyOn(console, "error").mockImplementation(() => {})
        const { renderWithProviders, CoverGlanceHost } = await loadHost("fails")
        renderWithProviders(<CoverGlanceHost />)
        await waitFor(() => expect(container()!.querySelector("img")).not.toBeNull())
        expect(screen.queryByTestId("glance")).toBeNull()
        // Offline chunk failure is expected: the boundary itself logs nothing.
        expect(errors.mock.calls.some((c) => c[0] === "[CoverGlance]")).toBe(false)
    })

    it("leaves nothing in <body> before mount or after unmount", async () => {
        const { renderWithProviders, CoverGlanceHost } = await loadHost("ok")
        expect(container()).toBeNull()
        const { unmount } = renderWithProviders(<CoverGlanceHost />)
        expect(container()).not.toBeNull()
        unmount()
        expect(container()).toBeNull()
    })
})
