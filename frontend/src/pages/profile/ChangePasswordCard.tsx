import React, { useState } from "react"
import {
    Box,
    Button,
    Card,
    Field,
    Heading,
    HStack,
    IconButton,
    Input,
    InputGroup,
    Link as ChakraLink,
    Stack,
    Text,
    VisuallyHidden,
} from "@chakra-ui/react"
import { Link as RouterLink } from "react-router-dom"
import { FiEye, FiEyeOff } from "react-icons/fi"

import { loadFirebaseAuth } from "../../firebase"
import { useAuth } from "../../auth/authContextValue"
import { firebaseErrorCode } from "../../auth/authErrors"
import { validatePassword } from "../../auth/validation"
import { showSuccess } from "../../toaster"
import { useTranslation } from "../../i18n"

/* ──────────────────────────────────────────────────────────────────────────
   "Lozinka" on the owner's Postavke (2026-12-19).

   Only for an account that HAS an email password: someone who signs in with
   Google or Apple alone has nothing to change, so the card does not render
   for them (`hasPasswordProvider`).

   The current password is asked for and checked by re-authenticating, then
   the new one is set. Firebase would otherwise refuse an old session with
   `auth/requires-recent-login`, and a phone left unlocked on a bar table must
   not be enough to take the account over.

   Changing the password signs every OTHER device out (Firebase revokes their
   refresh tokens); this one stays signed in.
   ────────────────────────────────────────────────────────────────────── */

const PASSWORD_PROVIDER_ID = "password"

function PasswordField({
    label,
    value,
    onChange,
    autoComplete,
    error,
    helper,
}: {
    label: string
    value: string
    onChange: (v: string) => void
    autoComplete: "current-password" | "new-password"
    error?: string | null
    helper?: string
}) {
    const { t } = useTranslation()
    const [show, setShow] = useState(false)
    return (
        <Field.Root required invalid={!!error}>
            <Field.Label>{label}</Field.Label>
            <InputGroup
                endElement={
                    <IconButton
                        type="button"
                        aria-label={show ? t("forms.auth.password.hide") : t("forms.auth.password.show")}
                        aria-pressed={show}
                        variant="ghost"
                        size="sm"
                        onClick={() => setShow((v) => !v)}
                    >
                        {show ? <FiEyeOff /> : <FiEye />}
                    </IconButton>
                }
                endElementProps={{ pointerEvents: "auto" }}
            >
                <Input
                    type={show ? "text" : "password"}
                    autoComplete={autoComplete}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                />
            </InputGroup>
            {error
                ? <Field.ErrorText>{error}</Field.ErrorText>
                : helper && <Field.HelperText>{helper}</Field.HelperText>}
        </Field.Root>
    )
}

export function ChangePasswordCard() {
    const { t } = useTranslation()
    const { user } = useAuth()

    const [open, setOpen] = useState(false)
    const [current, setCurrent] = useState("")
    const [next, setNext] = useState("")
    const [confirm, setConfirm] = useState("")
    const [touched, setTouched] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState<string | null>(null)
    // Set by the server's answer, cleared as soon as the field is edited.
    const [wrongCurrent, setWrongCurrent] = useState(false)

    const hasPasswordProvider = !!user?.providerData.some((p) => p.providerId === PASSWORD_PROVIDER_ID)
    if (!user || !user.email || !hasPasswordProvider) return null
    const email = user.email

    const nextResult = validatePassword(next)
    const sameAsCurrent = next.length > 0 && next === current
    const matches = next === confirm

    function reset() {
        setOpen(false)
        setCurrent("")
        setNext("")
        setConfirm("")
        setTouched(false)
        setError(null)
        setWrongCurrent(false)
    }

    async function onSubmit(e: React.FormEvent) {
        e.preventDefault()
        setError(null)
        setTouched(true)
        if (current.length === 0 || !nextResult.ok || sameAsCurrent || !matches) return
        setBusy(true)
        try {
            const fb = await loadFirebaseAuth()
            const me = fb.auth.currentUser
            if (!me) throw new Error("signed out")
            await fb.reauthenticateWithCredential(me, fb.EmailAuthProvider.credential(email, current))
            await fb.updatePassword(me, next)
            reset()
            showSuccess(t("profile.changePassword.done"))
        } catch (err: unknown) {
            switch (firebaseErrorCode(err)) {
                case "auth/wrong-password":
                case "auth/invalid-credential":
                case "auth/invalid-login-credentials":
                    setWrongCurrent(true)
                    break
                case "auth/weak-password":
                    setError(t("forms.register.error.weakPassword"))
                    break
                case "auth/too-many-requests":
                    setError(t("forms.login.error.tooManyRequests"))
                    break
                case "auth/network-request-failed":
                    setError(t("forms.auth.error.network"))
                    break
                default:
                    setError(t("profile.changePassword.error.generic"))
            }
        } finally {
            setBusy(false)
        }
    }

    const currentError = wrongCurrent
        ? t("profile.changePassword.error.wrongCurrent")
        : touched && current.length === 0
            ? t("forms.auth.validation.passwordRequired")
            : null
    const nextError = !touched
        ? null
        : !nextResult.ok
            ? t(nextResult.key)
            : sameAsCurrent
                ? t("profile.changePassword.error.same")
                : null
    const confirmError = touched && !matches ? t("forms.register.validation.passwordMismatch") : null

    return (
        <Card.Root variant="outline" rounded="l3" shadow="sm">
            <Card.Body p={{ base: "3", md: "5" }}>
                <Stack gap="3">
                    <Heading textStyle="heading">{t("profile.changePassword.heading")}</Heading>
                    <Text fontSize="sm" color="fg.muted">
                        {t("profile.changePassword.intro")}
                    </Text>

                    {!open ? (
                        <Box>
                            <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
                                {t("profile.changePassword.button")}
                            </Button>
                        </Box>
                    ) : (
                        <form onSubmit={onSubmit} noValidate>
                            {/* For password managers only: they file the new
                                password under the nearest username field. */}
                            <VisuallyHidden>
                                <input
                                    type="text"
                                    name="username"
                                    autoComplete="username"
                                    value={email}
                                    readOnly
                                    tabIndex={-1}
                                    aria-hidden="true"
                                />
                            </VisuallyHidden>
                            <Stack gap="3" maxW="sm">
                                <PasswordField
                                    label={t("profile.changePassword.current")}
                                    value={current}
                                    onChange={(v) => { setCurrent(v); setWrongCurrent(false) }}
                                    autoComplete="current-password"
                                    error={currentError}
                                />
                                <PasswordField
                                    label={t("profile.changePassword.new")}
                                    value={next}
                                    onChange={setNext}
                                    autoComplete="new-password"
                                    error={nextError}
                                    helper={t("forms.register.passwordHelper")}
                                />
                                <PasswordField
                                    label={t("forms.register.confirmPasswordLabel")}
                                    value={confirm}
                                    onChange={setConfirm}
                                    autoComplete="new-password"
                                    error={confirmError}
                                />

                                {error && (
                                    <Box borderWidth="1px" borderColor="red.muted" bg="red.subtle" rounded="l2" p="2">
                                        <Text fontSize="sm" color="red.fg" role="alert">{error}</Text>
                                    </Box>
                                )}

                                <HStack gap="2" wrap="wrap">
                                    <Button type="submit" size="sm" colorPalette="brand" loading={busy} disabled={busy}>
                                        {t("profile.changePassword.save")}
                                    </Button>
                                    <Button type="button" size="sm" variant="ghost" onClick={reset} disabled={busy}>
                                        {t("common.cancel")}
                                    </Button>
                                </HStack>
                                {/* Someone who no longer knows the current
                                    password goes the email way instead. */}
                                <Text fontSize="sm">
                                    <ChakraLink asChild color="fg.muted" textDecoration="underline">
                                        <RouterLink to="/zaboravljena-lozinka" state={{ email }}>
                                            {t("forms.login.forgotPassword")}
                                        </RouterLink>
                                    </ChakraLink>
                                </Text>
                            </Stack>
                        </form>
                    )}
                </Stack>
            </Card.Body>
        </Card.Root>
    )
}

export default ChangePasswordCard
