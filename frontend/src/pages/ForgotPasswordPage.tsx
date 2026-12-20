import React, { useEffect, useRef, useState } from "react"
import { Link as RouterLink, useLocation } from "react-router-dom"
import {
    Box,
    Button,
    Field,
    Heading,
    Input,
    Text,
    VStack,
    type SystemStyleObject,
} from "@chakra-ui/react"
import { loadFirebaseAuth } from "../firebase"
import { firebaseErrorCode } from "../auth/authErrors"
import { normalizeEmail, validateEmail } from "../auth/validation"
import { useTranslation } from "../i18n"
import { TABLET } from "../utils/tablet"
import { publicOrigin, siteName } from "../site"
import BrandMark from "../components/BrandMark"

/* Same short-window rule as LoginPage: the site header already shows the
   mark, so it goes and the gaps tighten. */
const shortDesktop = (styles: SystemStyleObject): SystemStyleObject => ({
    "@media (min-width: 48em) and (max-height: 900px)": { "html:not([data-tablet]) &": styles },
})

/** How long "send again" stays disabled after each send. */
const RESEND_LOCK_MS = 30_000

export default function ForgotPasswordPage() {
    const location = useLocation()
    const { t } = useTranslation()

    const stateEmail = (location.state as { email?: unknown } | null)?.email
    const [email, setEmail] = useState(typeof stateEmail === "string" ? stateEmail : "")
    const [touched, setTouched] = useState(false)
    const [sending, setSending] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [sentTo, setSentTo] = useState<string | null>(null)
    const [locked, setLocked] = useState(false)
    const lockTimer = useRef<number | undefined>(undefined)

    useEffect(() => () => window.clearTimeout(lockTimer.current), [])

    const emailResult = validateEmail(email)

    function errorMessage(err: unknown): string {
        switch (firebaseErrorCode(err)) {
            case "auth/invalid-email":
                return t("forms.auth.invalidEmail")
            case "auth/too-many-requests":
                return t("forms.login.error.tooManyRequests")
            case "auth/network-request-failed":
                return t("forms.auth.error.network")
            default:
                return t("forms.forgot.error.generic")
        }
    }

    /** Sends the reset mail; true on success (unknown account counts as success). */
    async function send(address: string): Promise<boolean> {
        setError(null)
        setSending(true)
        try {
            const fb = await loadFirebaseAuth()
            try {
                await fb.sendPasswordResetEmail(fb.auth, address, { url: `${publicOrigin}/prijava` })
            } catch (e: unknown) {
                const code = firebaseErrorCode(e)
                if (code === "auth/unauthorized-continue-uri" || code === "auth/invalid-continue-uri") {
                    await fb.sendPasswordResetEmail(fb.auth, address)
                } else {
                    throw e
                }
            }
        } catch (e: unknown) {
            if (firebaseErrorCode(e) !== "auth/user-not-found") {
                setError(errorMessage(e))
                setSending(false)
                return false
            }
        }
        setSending(false)
        setLocked(true)
        window.clearTimeout(lockTimer.current)
        lockTimer.current = window.setTimeout(() => setLocked(false), RESEND_LOCK_MS)
        return true
    }

    async function onSubmit(e: React.FormEvent) {
        e.preventDefault()
        setTouched(true)
        if (!emailResult.ok) return
        const address = normalizeEmail(email)
        if (await send(address)) setSentTo(address)
    }

    const errorBox = error && (
        <Box borderWidth="1px" borderColor="red.muted" bg="red.subtle" rounded="md" p="2">
            <Text fontSize="sm" color="red.fg">{error}</Text>
        </Box>
    )

    const backLink = (
        <Box as="span" color="brand.fg" fontWeight="medium" fontSize="sm" textAlign="center">
            <RouterLink to="/prijava">{t("forms.forgot.backToLogin")}</RouterLink>
        </Box>
    )

    return (
        <Box maxW="440px" mx="auto" px={{ base: "4", md: "0" }} py={{ base: "4", md: "10" }} css={{ [TABLET]: { maxW: "520px", p: "8" }, ...shortDesktop({ py: "2" }) }}>
            <VStack
                align="stretch"
                gap={{ base: "4", md: "5" }}
                p={{ base: "0", md: "6" }}
                rounded="2xl"
                bg={{ base: "transparent", md: "bg.panel" }}
                borderWidth={{ base: "0", md: "1px" }}
                borderColor="border.subtle"
                shadow={{ base: "none", md: "card" }}
                css={shortDesktop({ gap: "3", px: "6", py: "5" })}
            >
                {sentTo === null ? (
                    <>
                        <VStack gap="2" textAlign="center" css={shortDesktop({ gap: "1" })}>
                            <BrandMark alt={siteName} boxSize="44px" mx="auto" css={shortDesktop({ display: "none" })} />
                            <Heading size="xl">{t("forms.forgot.heading")}</Heading>
                            <Text color="fg.muted" fontSize="sm">{t("forms.forgot.subtitle")}</Text>
                        </VStack>

                        <form onSubmit={onSubmit} noValidate>
                            <VStack align="stretch" gap="4" css={shortDesktop({ gap: "3" })}>
                                <Field.Root required invalid={touched && !emailResult.ok}>
                                    <Field.Label>{t("forms.auth.email")}</Field.Label>
                                    <Input
                                        size="lg"
                                        type="email"
                                        inputMode="email"
                                        autoCapitalize="none"
                                        spellCheck={false}
                                        autoComplete="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                    />
                                    {touched && !emailResult.ok && (
                                        <Field.ErrorText>{t(emailResult.key)}</Field.ErrorText>
                                    )}
                                </Field.Root>

                                {errorBox}

                                <Button
                                    type="submit"
                                    size="lg"
                                    w="full"
                                    colorPalette="brand"
                                    loading={sending}
                                    disabled={sending}
                                >
                                    {t("forms.forgot.submit")}
                                </Button>
                            </VStack>
                        </form>

                        <Text fontSize="sm" color="fg.muted" textAlign="center">
                            {t("forms.forgot.socialHint")}
                        </Text>
                        <VStack>{backLink}</VStack>
                    </>
                ) : (
                    <VStack align="stretch" gap="4" role="status" aria-live="polite" css={shortDesktop({ gap: "3" })}>
                        <VStack gap="2" textAlign="center" css={shortDesktop({ gap: "1" })}>
                            <BrandMark alt={siteName} boxSize="44px" mx="auto" css={shortDesktop({ display: "none" })} />
                            <Heading size="xl">{t("forms.forgot.sent.heading")}</Heading>
                            <Text color="fg.muted" fontSize="sm">{t("forms.forgot.sent.body", { email: sentTo })}</Text>
                        </VStack>
                        <Text fontSize="sm" color="fg.muted" textAlign="center">
                            {t("forms.forgot.sent.hint")}
                        </Text>

                        {errorBox}

                        <Button
                            type="button"
                            variant="outline"
                            size="lg"
                            w="full"
                            loading={sending}
                            disabled={sending || locked}
                            onClick={() => void send(sentTo)}
                        >
                            {t("forms.forgot.sent.again")}
                        </Button>
                        <VStack>{backLink}</VStack>
                    </VStack>
                )}
            </VStack>
        </Box>
    )
}
