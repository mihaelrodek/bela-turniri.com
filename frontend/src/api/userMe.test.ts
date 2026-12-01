import { beforeEach, describe, expect, it, vi } from "vitest"

const put = vi.hoisted(() => vi.fn())

vi.mock("./http", () => ({ http: { put } }))
vi.mock("../i18n", () => ({ t: (key: string) => `t:${key}` }))

import { updateProfile } from "./userMe"

const payload = { phoneCountry: "HR", phone: "911234567" }

beforeEach(() => {
    put.mockReset()
    put.mockResolvedValue({ data: { phonePublic: false, phoneCountry: "HR", phone: "911234567" } })
})

describe("updateProfile", () => {
    it("PUTs the payload and returns the saved profile", async () => {
        const saved = await updateProfile(payload)
        expect(put).toHaveBeenCalledWith("/user/me/profile", payload, expect.anything())
        expect(saved).toEqual({ phonePublic: false, phoneCountry: "HR", phone: "911234567" })
    })

    it("non-silent: sends the default success toast", async () => {
        await updateProfile(payload)
        expect(put.mock.calls[0][2]).toEqual({ successMessage: "t:common.toast.profileSaved" })
    })

    it("non-silent: passes the caller's options alongside the success toast", async () => {
        await updateProfile(payload, { silentErrorStatuses: [409] })
        expect(put.mock.calls[0][2]).toEqual({
            successMessage: "t:common.toast.profileSaved",
            silentErrorStatuses: [409],
        })
    })

    it("silent: sends silent + silentErrorStatuses and no successMessage", async () => {
        await updateProfile(payload, { silent: true, silentErrorStatuses: true })
        const config = put.mock.calls[0][2]
        expect(config).toEqual({ silent: true, silentErrorStatuses: true })
        expect(config).not.toHaveProperty("successMessage")
    })

    it("silent: false behaves like no option", async () => {
        await updateProfile(payload, { silent: false })
        expect(put.mock.calls[0][2]).toMatchObject({ successMessage: "t:common.toast.profileSaved" })
    })
})
