import { useEffect, useState } from "react"
import { Box, Button, Dialog, Field, Input, Portal, Text, Textarea, VStack } from "@chakra-ui/react"
import type { RoomState } from "@bela/protocol"
import { submitContactMessage } from "../../api/contact"
import { useAuth } from "../../auth/authContextValue"
import { BottomSheet, SheetBody, SheetFooter, SheetTitle } from "../../components/sheet/AdaptiveSheet"
import { usePhoneSheet } from "../../components/sheet/usePhoneSheet"
import { getLocale, useTranslation } from "../../i18n"
import { platform } from "../../platform"
import { OFFLINE_QUERY, siteName } from "../../site"
import { showError, showSuccess } from "../../toaster"
import { TABLET } from "../../utils/tablet"
import { useGameSocket } from "../hooks/useGameSocket"
import { readGuest } from "../hooks/guestIdentity"
import { buildProblemReport, REPORT_NAME_MAX } from "../util/problemReport"
import { DIALOG_SHORT_LANDSCAPE } from "./dialogFit"

/* "Prijavi problem": the description plus automatically collected
   diagnostics, sent through the public contact endpoint (there is no public
   e-mail address to mailto:). The helper in util/problemReport.ts builds the
   text; this sheet only gathers the values. Opened from the settings sheet, so
   it is a second layer: both frames stack by layer index and this one sits
   above. */

// Same pattern as ContactPage.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/
// The endpoint allows 4000 characters in all; the diagnostics take roughly 700
// of them, so the box stops well short and the helper still truncates safely.
const DESCRIPTION_MAX = 2500

function isOfflineTable(): boolean {
    const wanted = new URLSearchParams(OFFLINE_QUERY)
    const have = new URLSearchParams(window.location.search)
    for (const [k, v] of wanted) if (have.get(k) !== v) return false
    return true
}

export default function ReportProblemSheet({ open, onClose, room }: {
    open: boolean
    onClose: () => void
    room?: RoomState | null
}) {
    const { t } = useTranslation()
    const { user } = useAuth()
    // Passive: reads the identity the game already holds, never opens a socket.
    const { me, gameName } = useGameSocket({ passive: true })
    const phoneSheet = usePhoneSheet()
    const [description, setDescription] = useState("")
    const [email, setEmail] = useState("")
    const [touched, setTouched] = useState(false)
    const [sending, setSending] = useState(false)

    // Fill the e-mail from the account on each opening, only while still empty,
    // so what the player typed is never overwritten. Text is kept on failure.
    useEffect(() => {
        if (open && user?.email) setEmail((prev) => prev || user.email!)
    }, [open, user?.email])

    const trimmedEmail = email.trim()
    const trimmedDescription = description.trim()
    const emailOk = EMAIL_RE.test(trimmedEmail)
    const descriptionOk = trimmedDescription.length > 0
    const nickname = (gameName ?? me?.name ?? readGuest()?.name ?? user?.displayName ?? "").trim()

    async function send() {
        setTouched(true)
        if (!emailOk || !descriptionOk || sending) return
        const { subject, message } = buildProblemReport({
            description,
            subject: room ? t("game.report.subjectRoom", { room: room.name }) : t("game.report.subject"),
            nickname,
            userId: user?.uid ?? me?.uid ?? "guest",
            room: room ? {
                id: room.id,
                name: room.name,
                private: room.private,
                targetScore: room.targetScore,
                gameEndRule: room.gameEndRule,
                noDeclarations: room.noDeclarations,
                status: room.status,
            } : null,
            offlineTable: isOfflineTable(),
            site: siteName,
            platform,
            // No build-time version is exposed anywhere in the app: line omitted.
            appVersion: null,
            language: getLocale(),
            screenWidth: window.screen.width,
            screenHeight: window.screen.height,
            userAgent: navigator.userAgent,
            time: new Date().toISOString(),
        })
        setSending(true)
        try {
            await submitContactMessage({
                name: (nickname || t("game.report.nameFallback")).slice(0, REPORT_NAME_MAX),
                email: trimmedEmail,
                subject,
                message,
                website: "",
            })
            showSuccess(t("game.report.sent"))
            setDescription("")
            setTouched(false)
            onClose()
        } catch (err: unknown) {
            const status = (err as { response?: { status?: number } })?.response?.status
            showError(t(status === 429 ? "game.report.error.rateLimited" : "game.report.error.generic"))
        } finally {
            setSending(false)
        }
    }

    const parts = (
        <>
            <Box px="5" pt="4">
                <SheetTitle>{t("game.report.title")}</SheetTitle>
            </Box>
            <SheetBody pt="3">
                <VStack align="stretch" gap="4">
                    <Text fontSize="sm" color="fg.muted">{t("game.report.note")}</Text>
                    <Field.Root required invalid={touched && !descriptionOk}>
                        <Field.Label>{t("game.report.descLabel")} <Field.RequiredIndicator /></Field.Label>
                        <Textarea
                            value={description}
                            maxLength={DESCRIPTION_MAX}
                            minH="120px"
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder={t("game.report.descPlaceholder")}
                        />
                        {touched && !descriptionOk && <Field.ErrorText>{t("game.report.descRequired")}</Field.ErrorText>}
                    </Field.Root>
                    <Field.Root required invalid={touched && !emailOk}>
                        <Field.Label>{t("game.report.emailLabel")} <Field.RequiredIndicator /></Field.Label>
                        <Input
                            type="email"
                            value={email}
                            maxLength={200}
                            autoComplete="email"
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder={t("game.report.emailPlaceholder")}
                        />
                        {touched && !emailOk && <Field.ErrorText>{t("game.report.emailInvalid")}</Field.ErrorText>}
                    </Field.Root>
                </VStack>
            </SheetBody>
            <SheetFooter>
                <Button variant="ghost" onClick={onClose} disabled={sending}>{t("game.report.cancel")}</Button>
                <Button colorPalette="brand" onClick={send} loading={sending}>{t("game.report.send")}</Button>
            </SheetFooter>
        </>
    )

    if (phoneSheet) {
        return (
            <BottomSheet open={open} onOpenChange={(next) => { if (!next) onClose() }}>
                {parts}
            </BottomSheet>
        )
    }

    return (
        <Dialog.Root open={open} onOpenChange={(e) => { if (!e.open) onClose() }} placement="center" scrollBehavior="inside">
            <Portal>
                <Dialog.Backdrop backdropFilter="blur(6px)" />
                <Dialog.Positioner>
                    <Dialog.Content maxW={{ base: "94%", sm: "480px" }} rounded="2xl"
                        css={{ ...DIALOG_SHORT_LANDSCAPE, [TABLET]: { maxW: "600px" } }}>
                        {parts}
                    </Dialog.Content>
                </Dialog.Positioner>
            </Portal>
        </Dialog.Root>
    )
}
