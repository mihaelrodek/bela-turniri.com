import { describe, expect, it } from "vitest"
import { CACHE_BUSTER } from "./queryClient"

describe("CACHE_BUSTER", () => {
    // Guards the bump: a persisted "v1" snapshot carries an older DTO shape
    // and must be discarded, not rendered.
    it("is past v1", () => {
        expect(CACHE_BUSTER).not.toBe("v1")
        expect(CACHE_BUSTER).toMatch(/^v\d+$/)
    })
})
