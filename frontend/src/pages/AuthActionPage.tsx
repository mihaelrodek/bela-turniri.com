import React, { useEffect, useRef, useState } from "react"
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom"
import {
    Box,
    Button,
    Field,
    Heading,
    IconButton,
    Input,
    InputGroup,
    Text,
    VStack,
    VisuallyHidden,
    type SystemStyleObject,
} from "@chakra-ui/react"
import { FiEye, FiEyeOff } from "react-icons/fi"
import { loadFirebaseAuth } from "../firebase"
import { firebaseErrorCode } from "../auth/authErrors"
import { validatePassword } from "../auth/validation"
import { actionRedirectFor, parseActionLink } from "../auth/actionLink"
import { useTranslation } from "../i18n"
import { TABLET } from "../utils/tablet"
import { siteName } from "../site"
import BrandMark from "../components/BrandMark"

/*
 * `/racun/akcija` — Firebase's custom action URL (2026-12-19).
 *
 * The password-reset e-mail lands here with `?mode=resetPassword&oobCode=…`.
 * Every other mode is handed on to Firebase's own handler, and a reset begun
 * on a games site is re-opened there (`auth/actionLink.ts` decides both).
 *
 * The code is read ONCE from the URL, kept in state, and the address bar is
 * then replaced with the bare path so the code does not linger in history.
 * Success does not sign the user in: they go to /prijava with the new
 * password, which is also the moment a password manager offers to save it.
 */

/* Same helper as LoginPage: a desktop card in a short window drops the mark
   and tightens the gaps. Never on a tablet or a phone. */
const shortDesktop = (styles: SystemStyleObject): SystemStyleObject => ({
    "@media (min-width: 48em) and (max-height: 900px)": { "html:not([data-tablet]) &": styles },
})

type Phase =
    | { kind: "forwarding" }
    | { kind: "checking" }
    | { kind: "network"; reason: "network" | "tooMany" | "other" }
    | { kind: "invalid" }
    | { kind: "form"; email: string }
    | { kind: "done" }

/** Codes that mean "this link is spent", whatever the exact reason. */
function isDeadLinkCode(code: string): boolean {
    return code === "auth/expired-action-code"
        || code === "auth/invalid-action-code"
        || code === "auth/user-disabled"
        || code === "auth/user-not-found"
}

type Start = {
    oobCode: string | null
    redirect: string | null
    pathname: string
    hadQuery: boolean
}

/*
 * The code outlives a reload (2026-12-19, review): the address bar is cleaned
 * once the code is verified, so F5, a chunk reload after a deploy or a phone
 * discarding the tab while the reader is in the password manager would
 * otherwise land on "link no longer works" with a perfectly good link.
 * sessionStorage: this tab only, gone when it closes; removed as soon as the
 * password is saved or the code turns out to be dead.
 */
const CODE_KEY = "bela:resetCode:v1"

function storedCode(): string | null {
    try {
        return window.sessionStorage.getItem(CODE_KEY)
    } catch {
        return null
    }
}

function storeCode(code: string | null) {
    try {
        if (code) window.sessionStorage.setItem(CODE_KEY, code)
        else window.sessionStorage.removeItem(CODE_KEY)
    } catch {
        /* private mode / storage off: a reload then needs the mail link again */
    }
}

/**
 * Was this document loaded by a reload? The stored code is honoured only
 * then (2026-12-19, review): a hard navigation away from the form runs no
 * React cleanup, so the code stays in the tab, and the next person to type
 * the bare address there must not get the form for someone else's account.
 */
function loadedByReload(): boolean {
    try {
        const nav = window.performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined
        return nav?.type === "reload"
    } catch {
        return false
    }
}

function readStart(search: string, pathname: string): Start {
    const link = parseActionLink(search)
    const redirect = typeof window === "undefined"
        ? null
        : actionRedirectFor(link, {
            origin: window.location.origin,
            hostname: window.location.hostname,
            authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
            search,
        })
    // A link in the address bar always wins; the stored code only serves a
    // reload of the bare path.
    const fromLink = link.mode === "resetPassword" ? link.oobCode : null
    let oobCode = fromLink
    if (!oobCode && link.mode === null && link.oobCode === null && typeof window !== "undefined") {
        if (loadedByReload()) oobCode = storedCode()
        else storeCode(null)
    }
    return { oobCode, redirect, pathname, hadQuery: search.length > 0 }
}

function initialPhase(start: Start): Phase {
    if (start.redirect) return { kind: "forwarding" }
    if (start.oobCode) return { kind: "checking" }
    return { kind: "invalid" }
}

export default function AuthActionPage() {
    const location = useLocation()
    const navigate = useNavigate()
    const { t } = useTranslation()

    // Read once: the URL is cleaned after verification, and nothing later
    // may re-derive the code from it.
    const [start] = useState(() => readStart(location.search, location.pathname))
    const [phase, setPhase] = useState<Phase>(() => initialPhase(start))
    // Bumped by "retry" after a network failure to run the check again.
    const [attempt, setAttempt] = useState(0)

    const [password, setPassword] = useState("")
    const [confirm, setConfirm] = useState("")
    const [showPassword, setShowPassword] = useState(false)
    const [showConfirm, setShowConfirm] = useState(false)
    const [touched, setTouched] = useState(false)
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState<string | null>(null)

    // Read through a ref so the verify effect depends on `attempt` alone: a
    // re-run after the code was spent would turn "done" into "invalid".
    const navigateRef = useRef(navigate)
    navigateRef.current = navigate

    const mountedRef = useRef(true)
    useEffect(() => {
        mountedRef.current = true
        return () => {
            mountedRef.current = false
            // Leaving the page inside the app ends this reset: the stored
            // code is only for a RELOAD (which runs no cleanup), never for
            // whoever opens the bare address in this tab later.
            storeCode(null)
        }
    }, [])

    // Another mode, or a reset that belongs on a games host: leave.
    useEffect(() => {
        if (start.redirect) window.location.replace(start.redirect)
    }, [start.redirect])

    // Verify the code. `cancelled` drops the answer of a superseded run
    // (StrictMode's double mount, a retry, unmount); the check itself is
    // idempotent, so running it twice is harmless.
    useEffect(() => {
        if (start.redirect || !start.oobCode) return
        const oobCode = start.oobCode
        let cancelled = false
        void (async () => {
            try {
                const fb = await loadFirebaseAuth()
                const email = await fb.verifyPasswordResetCode(fb.auth, oobCode)
                if (cancelled) return
                storeCode(oobCode)
                setPhase({ kind: "form", email })
                if (start.hadQuery) navigateRef.current(start.pathname, { replace: true })
            } catch (e: unknown) {
                if (cancelled) return
                // Only Firebase saying the code is dead ends the link. A
                // chunk that failed to load, a rate limit or a server error
                // leaves a good link good: offer the retry instead.
                const code = firebaseErrorCode(e)
                if (isDeadLinkCode(code)) {
                    storeCode(null)
                    setPhase({ kind: "invalid" })
                } else {
                    // The retry screen says what actually went wrong.
                    const reason = code === "auth/too-many-requests" ? "tooMany"
                        : code === "auth/network-request-failed" ? "network"
                        : "other"
                    setPhase({ kind: "network", reason })
                }
            }
        })()
        return () => {
            cancelled = true
        }
    }, [attempt, start])

    const passwordResult = validatePassword(password)
    const passwordsMatch = password === confirm

    async function onSubmit(e: React.FormEvent) {
        e.preventDefault()
        setError(null)
        setTouched(true)
        if (!passwordResult.ok || !passwordsMatch || !start.oobCode) return
        try {
            setSubmitting(true)
            const fb = await loadFirebaseAuth()
            await fb.confirmPasswordReset(fb.auth, start.oobCode, password)
            storeCode(null)
            if (!mountedRef.current) return
            setPhase({ kind: "done" })
        } catch (e: unknown) {
            if (!mountedRef.current) return
            const code = firebaseErrorCode(e)
            if (isDeadLinkCode(code)) {
                storeCode(null)
                setPhase({ kind: "invalid" })
            } else if (code === "auth/weak-password") {
                setError(t("forms.register.error.weakPassword"))
            } else if (code === "auth/too-many-requests") {
                setError(t("forms.login.error.tooManyRequests"))
            } else if (code === "auth/network-request-failed") {
                setError(t("forms.auth.error.network"))
            } else {
                setError(t("forms.newPassword.error.generic"))
            }
        } finally {
            if (mountedRef.current) setSubmitting(false)
        }
    }

    function onRetry() {
        setPhase({ kind: "checking" })
        setAttempt((n) => n + 1)
    }

    let body: React.ReactNode
    switch (phase.kind) {
        case "forwarding":
        case "checking":
            body = (
                <VStack gap="2" textAlign="center" css={shortDesktop({ gap: "1" })}>
                    <BrandMark alt={siteName} boxSize="44px" mx="auto" css={shortDesktop({ display: "none" })} />
                    <Text color="fg.muted" fontSize="sm" role="status">
                        {phase.kind === "forwarding" ? t("forms.newPassword.forwarding") : t("forms.newPassword.checking")}
                    </Text>
                </VStack>
            )
            break
        case "network":
            body = (
                <>
                    <VStack gap="2" textAlign="center" css={shortDesktop({ gap: "1" })}>
                        <BrandMark alt={siteName} boxSize="44px" mx="auto" css={shortDesktop({ display: "none" })} />
                        <Heading size="xl">{t("forms.newPassword.heading")}</Heading>
                        <Text color="fg.muted" fontSize="sm" role="alert">
                            {phase.reason === "tooMany" ? t("forms.login.error.tooManyRequests")
                                : phase.reason === "network" ? t("forms.auth.error.network")
                                : t("forms.newPassword.error.check")}
                        </Text>
                    </VStack>
                    <Button type="button" size="lg" w="full" colorPalette="brand" onClick={onRetry}>
                        {t("common.offline.retry")}
                    </Button>
                </>
            )
            break
        case "invalid":
            body = (
                <>
                    <VStack gap="2" textAlign="center" css={shortDesktop({ gap: "1" })}>
                        <BrandMark alt={siteName} boxSize="44px" mx="auto" css={shortDesktop({ display: "none" })} />
                        <Heading size="xl">{t("forms.newPassword.invalid.heading")}</Heading>
                        <Text color="fg.muted" fontSize="sm">{t("forms.newPassword.invalid.body")}</Text>
                    </VStack>
                    <Button asChild size="lg" w="full" colorPalette="brand">
                        <RouterLink to="/zaboravljena-lozinka">{t("forms.newPassword.invalid.again")}</RouterLink>
                    </Button>
                    <Text fontSize="sm" textAlign="center">
                        <Box as="span" color="brand.fg" fontWeight="medium">
                            <RouterLink to="/prijava">{t("forms.forgot.backToLogin")}</RouterLink>
                        </Box>
                    </Text>
                </>
            )
            break
        case "done":
            body = (
                <>
                    <VStack gap="2" textAlign="center" css={shortDesktop({ gap: "1" })}>
                        <BrandMark alt={siteName} boxSize="44px" mx="auto" css={shortDesktop({ display: "none" })} />
                        <Heading size="xl">{t("forms.newPassword.done.heading")}</Heading>
                        <Text color="fg.muted" fontSize="sm" role="status">{t("forms.newPassword.done.body")}</Text>
                    </VStack>
                    <Button asChild size="lg" w="full" colorPalette="brand">
                        <RouterLink to="/prijava" replace>{t("forms.newPassword.done.login")}</RouterLink>
                    </Button>
                </>
            )
            break
        case "form":
            body = (
                <>
                    <VStack gap="2" textAlign="center" css={shortDesktop({ gap: "1" })}>
                        <BrandMark alt={siteName} boxSize="44px" mx="auto" css={shortDesktop({ display: "none" })} />
                        <Heading size="xl">{t("forms.newPassword.heading")}</Heading>
                        <Text color="fg.muted" fontSize="sm">{t("forms.newPassword.subtitle", { email: phase.email })}</Text>
                    </VStack>

                    <form onSubmit={onSubmit} noValidate>
                        {/* The account this password belongs to, for password
                            managers only: they pair a new-password field with
                            the nearest username field. Hidden from sight and
                            from assistive tech, never in the tab order. */}
                        <VisuallyHidden>
                            <input
                                type="text"
                                name="username"
                                autoComplete="username"
                                value={phase.email}
                                readOnly
                                tabIndex={-1}
                                aria-hidden="true"
                            />
                        </VisuallyHidden>
                        <VStack align="stretch" gap="4" css={shortDesktop({ gap: "3" })}>
                            <Field.Root required invalid={touched && !passwordResult.ok}>
                                <Field.Label>{t("forms.newPassword.label")}</Field.Label>
                                <InputGroup
                                    endElement={
                                        <IconButton
                                            type="button"
                                            aria-label={showPassword ? t("forms.auth.password.hide") : t("forms.auth.password.show")}
                                            aria-pressed={showPassword}
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => setShowPassword((v) => !v)}
                                        >
                                            {showPassword ? <FiEyeOff /> : <FiEye />}
                                        </IconButton>
                                    }
                                    endElementProps={{ pointerEvents: "auto" }}
                                >
                                    <Input
                                        size="lg"
                                        type={showPassword ? "text" : "password"}
                                        name="new-password"
                                        autoComplete="new-password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                    />
                                </InputGroup>
                                {touched && !passwordResult.ok ? (
                                    <Field.ErrorText>{t(passwordResult.key)}</Field.ErrorText>
                                ) : (
                                    <Field.HelperText>{t("forms.register.passwordHelper")}</Field.HelperText>
                                )}
                            </Field.Root>
                            <Field.Root required invalid={touched && !passwordsMatch}>
                                <Field.Label>{t("forms.register.confirmPasswordLabel")}</Field.Label>
                                <InputGroup
                                    endElement={
                                        <IconButton
                                            type="button"
                                            aria-label={showConfirm ? t("forms.auth.password.hide") : t("forms.auth.password.show")}
                                            aria-pressed={showConfirm}
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => setShowConfirm((v) => !v)}
                                        >
                                            {showConfirm ? <FiEyeOff /> : <FiEye />}
                                        </IconButton>
                                    }
                                    endElementProps={{ pointerEvents: "auto" }}
                                >
                                    <Input
                                        size="lg"
                                        type={showConfirm ? "text" : "password"}
                                        name="confirm-password"
                                        autoComplete="new-password"
                                        value={confirm}
                                        onChange={(e) => setConfirm(e.target.value)}
                                    />
                                </InputGroup>
                                {touched && !passwordsMatch && (
                                    <Field.ErrorText>{t("forms.register.validation.passwordMismatch")}</Field.ErrorText>
                                )}
                            </Field.Root>

                            {error && (
                                <Box borderWidth="1px" borderColor="red.muted" bg="red.subtle" rounded="md" p="2">
                                    <Text fontSize="sm" color="red.fg" role="alert">{error}</Text>
                                </Box>
                            )}

                            <Button
                                type="submit"
                                size="lg"
                                w="full"
                                colorPalette="brand"
                                loading={submitting}
                                disabled={submitting}
                            >
                                {t("forms.newPassword.submit")}
                            </Button>
                        </VStack>
                    </form>
                </>
            )
            break
    }

    return (
        // The outer shell is LoginPage's, so the auth pages read as one family.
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
                {body}
            </VStack>
        </Box>
    )
}
