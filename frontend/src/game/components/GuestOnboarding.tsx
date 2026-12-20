import { useEffect, useRef, useState } from "react"
import { Box, Button, Dialog, Field, Flex, Heading, HStack, IconButton, Input, InputGroup, Portal, Text, VStack, type SystemStyleObject } from "@chakra-ui/react"
import { keyframes } from "@emotion/react"
import { FiBookOpen, FiChevronLeft, FiEdit3, FiEye, FiEyeOff, FiMail, FiMonitor, FiMoon, FiSun, FiUsers, FiUserCheck } from "react-icons/fi"
import { Link, useLocation, useNavigate } from "react-router-dom"
import type { Card } from "@bela/protocol"
import { LIMITS, validatePlayerName } from "@bela/protocol"
import { LOCALE_LABELS, LOCALES, setLocale, useLocale, useTranslation } from "../../i18n"
import { useColorMode, type ColorModePreference } from "../../color-mode-hooks"
import { useAuth } from "../../auth/authContextValue"
import { signInErrorMessage, signUpErrorMessage, socialAuthErrorMessage } from "../../auth/authErrors"
import { normalizeEmail, validateEmail, validatePassword } from "../../auth/validation"
import { SocialAuthButtons } from "../../components/auth/SocialAuthButtons"
import { ConsentNotice } from "../../components/auth/ConsentGate"
import AvatarPicker from "../../components/avatars/AvatarPicker"
import BelaAvatar from "../../components/avatars/BelaAvatar"
import { BASE_AVATAR_IDS as AVATAR_IDS, type AvatarId } from "../../components/avatars/avatarArt"
import { isNative, platform } from "../../platform"
import { nativeStatusBar } from "../../platform/native"
import { nativeKeyboard } from "../../platform/nativeIo"
import { setStatusBarForcedLight } from "../../platform/statusBarOverride"
import { gameLearnPath, siteName } from "../../site"
import { TABLET, useTablet } from "../../utils/tablet"
import { FOLD_WIDE, useFoldWide } from "../../utils/formFactor"
import { saveGuest, type GuestIdentity } from "../hooks/guestIdentity"
import { learnIdentity, saveLearnAnswer, type LearnAnswer } from "../learn/learnStorage"
import { clearPendingOnboarding, savePendingOnboarding } from "../hooks/onboardingPending"
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion"
import { LANDSCAPE_FELT } from "./tableStyles"
import PlayingCard from "./PlayingCard"

/* ──────────────────────────────────────────────────────────────────────────
   GuestOnboarding — the first thing a new player sees (2026-10-28, owner:
   "napravi onboarding, nešto profesionalnije od ovog").

   Five screens on the felt, the game's own surface (game/DESIGN.md, landscape
   felt): a welcome with a fan of four aces and what the app does, then the
   name, the face, "do you know how to play?" and, last, the account.
   The learn question used to be a separate dialog over the lobby
   (`LearnPromptDialog`); answering it here stores the same answer
   (`learnStorage`), so the lobby never asks again.

   The account step (2026-10-28, owner): Apple / Google / e-mail sign-up
   lead, and "play as guest" is small print at the bottom that asks once
   more, because only an account keeps the stats. Before a sign-in leaves,
   the name, face and learn answer are parked (`onboardingPending`) and
   `GameIdentityGate` fills them into the new account once it appears.
   E-mail sign-up happens here too, in the same sheet (2026-10-28, owner:
   leaving for /registracija felt like skipping the onboarding): just the
   e-mail and a password, since the name is already known. /registracija
   stays for a guest who opens Profil later. The upper half is always the felt with something of
   the table on it (the fan, then YOUR seat filling in as you type); the lower
   half is a panel sheet that holds the words and the one action of the step.
   Form controls live on `bg.panel`, so they keep the theme's contrast and
   none of them has to be restyled for the green.

   In the native shell the flow covers the whole screen, tab bar included: a
   first-run flow with "Igraj · Blok · Profil" under it reads as a page you
   can wander off, not a door. On the web it is a felt card in the page, so
   the site's header stays and nobody is trapped in it.

   "I already have an account" on the welcome step skips all of it: a
   returning player has a name and a face already.

   Tablet, native only (2026-10-28, owner: "different / bigger" on an iPad):
   the felt stays full-screen, but the hero and the sheet become one 560 px
   card column, centred in the height under the top bar, with a 1.5× fan and
   a bigger face. Everything of it sits under `onTablet` / `tablet`, so a
   phone and the web card are untouched; the web shell is already a card.
   ────────────────────────────────────────────────────────────────────── */

/* The felt recipe without its `position: relative`: in Chakra v3 the `css`
   prop outranks style props, so it would beat the native shell's `fixed`. */
const FELT = Object.fromEntries(Object.entries(LANDSCAPE_FELT).filter(([key]) => key !== "position"))

/* Tablet styling, native only: `utils/tablet` also marks an iPad in Safari,
   where the web card must stay as it is. */
/* 2026-10-29, owner: an unfolded fold / iPad mini gets the tablet variant too. */
const onTablet = (styles: SystemStyleObject): SystemStyleObject => (isNative ? { [TABLET]: styles, [FOLD_WIDE]: styles } : {})

/* The felt plus the tablet tiers, by the height of the WebView: the fan's
   zoom, the gap under the hero and the foot under the sheet. The sheet
   alone is ~435 px on the welcome step, so an 11" iPad on its side (834 px)
   has no room for the 1.5× fan and a 10" Android tablet on its side (~728 px
   under its bars) for none of it. Should it still not fit, the felt scrolls
   rather than clipping the button; the hero's `mt: auto` and the sheet's
   `mb: auto` centre the pair under the top bar, which stays put. */
const SHELL = {
    ...FELT,
    ...onTablet({
        overflowY: "auto",
        pb: "var(--onb-foot)",
        "--onb-fan": "1.5",
        "--onb-gap": "24px",
        "--onb-foot": "32px",
        "@media (max-height: 900px)": { "--onb-fan": "1.15", "--onb-gap": "12px", "--onb-foot": "12px" },
        "@media (max-height: 760px)": { "--onb-fan": "1", "--onb-gap": "4px", "--onb-foot": "0px" },
    }),
}

/* Web card (2026-10-30, owner: "kompaktno da nije scrollabilno"): the site
   header above already names the site and a laptop window is ~730 px under
   its bars, so the card drops the brand line, shrinks the fan and tightens
   the sheet by the height of the window instead of scrolling the page.
   Budget: header 52 + page padding 24+24 + card. */
const SHORT_WEB = "@media (max-height: 900px)"
const onShortWeb = (styles: SystemStyleObject): SystemStyleObject => (isNative ? {} : { [SHORT_WEB]: styles })
const WEB_FAN = isNative
    ? {}
    : { "--onb-fan": "1", [SHORT_WEB]: { "--onb-fan": "0.8" }, "@media (max-height: 760px)": { "--onb-fan": "0.68" } }

/* Web, on a phone (2026-12-02, owner: "neka bude cijelom širinom", "na dnu
   previše praznog", "ne vidi se tekst"): the card is the screen. It runs
   edge to edge (the page container's 16 px gutter and 24 px padding are
   cancelled), has no radius or shadow, and is exactly as tall as the room
   between the site header and the bottom tab bar — so a short step has no
   empty band under it and a long one scrolls inside the card instead of
   sliding its last line under the tab bar. 599 px = just under `NAV_TOP`,
   from which there is no bottom bar. Listed LAST in each css object so it
   beats the `SHORT_WEB` tier, which a phone also matches. */
const PHONE_WEB = "@media (max-width: 599px)"
const PHONE_WEB_H = "calc(100dvh - var(--nav-h, 48px) - var(--safe-top, 0px) - 100px - var(--safe-bottom, 0px))"
const onPhoneWeb = (styles: SystemStyleObject): SystemStyleObject => (isNative ? {} : { [PHONE_WEB]: styles })

/** The welcome fan: four aces, one per suit, the way a hand is held. */
const FAN: { card: Card; deg: number; x: number; y: number }[] = [
    { card: "AHERC", deg: -18, x: -78, y: 14 },
    { card: "AKARA", deg: -6, x: -27, y: 2 },
    { card: "APIK", deg: 6, x: 27, y: 2 },
    { card: "ATREF", deg: 18, x: 78, y: 14 },
]

const FAN_IN = keyframes({
    from: { opacity: 0, transform: "translate(-50%, 24px) rotate(0deg)" },
    to: { opacity: 1, transform: "var(--fan-to)" },
})
const STEP_IN = keyframes({
    from: { opacity: 0, transform: "translateX(var(--step-from, 16px))" },
    to: { opacity: 1, transform: "translateX(0)" },
})
const FADE_IN = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })

/* Language and theme on the felt (2026-10-28, owner: "gore na vrhu"). Both
   apply at once and are remembered on this device; Postavke igre has the
   same two choices for later. Drawn for the dark felt in either colour mode:
   white on a smoky track, the chosen one a cream chip with green ink. The
   visitor here is never signed in (the gate shows this flow only then), so
   the theme needs no profile write. */
function FeltSegment<T extends string>({ items, value, onChange, label }: {
    items: { value: T; content: React.ReactNode; label: string }[]
    value: T
    onChange: (next: T) => void
    label: string
}) {
    return (
        <HStack role="group" aria-label={label} gap="0.5" p="0.5" rounded="full" bg="blackAlpha.400">
            {items.map((item) => {
                const selected = item.value === value
                return (
                    <Button
                        key={item.value}
                        type="button"
                        size="xs"
                        h="30px"
                        minW="32px"
                        px="1.5"
                        gap="1"
                        rounded="full"
                        fontWeight="semibold"
                        bg={selected ? "cardface" : "transparent"}
                        color={selected ? "brand.800" : "whiteAlpha.900"}
                        _hover={{ bg: selected ? "cardface" : "whiteAlpha.200" }}
                        aria-pressed={selected}
                        aria-label={item.label}
                        title={item.label}
                        onClick={() => onChange(item.value)}
                    >
                        {item.content}
                    </Button>
                )
            })}
        </HStack>
    )
}

type Step = 0 | 1 | 2 | 3 | 4
const STEPS = 4

function randomAvatar(): AvatarId {
    return AVATAR_IDS[Math.floor(Math.random() * AVATAR_IDS.length)] ?? AVATAR_IDS[0]
}

export default function GuestOnboarding({ onDone }: { onDone: (guest: GuestIdentity) => void }) {
    const { t } = useTranslation()
    const location = useLocation()
    const navigate = useNavigate()
    const locale = useLocale()
    const { preference, setColorMode } = useColorMode()
    const reducedMotion = usePrefersReducedMotion()
    const [step, setStep] = useState<Step>(0)
    // Which way the sheet's content slides in: forward from the right, back
    // from the left, so the motion agrees with the chevron.
    const [direction, setDirection] = useState<1 | -1>(1)
    const [name, setName] = useState("")
    // Pre-picked so the seat preview never shows an empty circle.
    const [avatar, setAvatar] = useState<AvatarId>(randomAvatar)
    const nameRef = useRef<HTMLInputElement>(null)
    const [learn, setLearn] = useState<LearnAnswer | null>(null)
    const { signInWithGoogle, signInWithApple, signUp, signIn } = useAuth()
    // Step 4 shows the sign-in choices, or, after "e-mail", the short form.
    const [emailMode, setEmailMode] = useState(false)
    // "Već imaš račun? Prijavi se" (2026-12-20, owner): signing in happens in
    // this same sheet instead of leaving for /prijava.
    const [signInMode, setSignInMode] = useState(false)
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [showPassword, setShowPassword] = useState(false)
    const [emailTouched, setEmailTouched] = useState(false)
    const [signingIn, setSigningIn] = useState(false)
    const [authError, setAuthError] = useState<string | null>(null)
    const [confirmGuest, setConfirmGuest] = useState(false)

    // Client-side hint only; the game server re-checks the name on `hello`.
    const validation = validatePlayerName(name)
    const offensive = validation.ok === false && validation.reason === "OFFENSIVE"

    const go = (next: Step) => {
        setDirection(next > step ? 1 : -1)
        setStep(next)
    }

    // The felt is dark in both colour modes, so the status bar needs light
    // text while the flow covers the screen. On the way out it goes back to
    // what the app's colour mode asks for (`NativeShell` sets it the same way).
    // iOS only: there the WebView runs under the status bar, so the felt IS
    // what the clock sits on. Android pads the WebView below the bar and
    // paints that strip with the window colour (values*/colors.xml
    // `app_window_bg`), so its icons must keep following that colour —
    // forcing them light left a white clock on mint (2026-10-28).
    useEffect(() => {
        if (!isNative || platform !== "ios") return
        setStatusBarForcedLight(true)
        nativeStatusBar().then(({ StatusBar, Style }) => StatusBar.setStyle({ style: Style.Dark })).catch(() => {})
        return () => {
            setStatusBarForcedLight(false)
            const dark = document.documentElement.classList.contains("dark")
            nativeStatusBar().then(({ StatusBar, Style }) => StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light })).catch(() => {})
        }
    }, [])

    // Focus the name field when its step opens. Not `autoFocus`: on iOS that
    // would raise the keyboard during the slide and jump the layout.
    useEffect(() => {
        if (step !== 1) return
        const id = window.setTimeout(() => {
            nameRef.current?.focus()
            // Android's WebView moves focus on a scripted `focus()` but does
            // not always raise the soft keyboard (iOS does, inside the tap's
            // activation window). Ask the OS for it explicitly (2026-10-28).
            if (platform === "android") {
                void nativeKeyboard().then((Keyboard) => Keyboard.show()).catch(() => {})
            }
        }, reducedMotion ? 0 : 260)
        return () => window.clearTimeout(id)
    }, [step, reducedMotion])

    const playAsGuest = () => {
        if (!validation.ok) return
        clearPendingOnboarding()
        const guest = saveGuest(validation.name, avatar)
        if (learn) saveLearnAnswer(learnIdentity(null), learn)
        onDone(guest)
        if (learn === "learn") navigate(gameLearnPath)
    }

    // Park the choices before leaving for a sign-in; the gate applies them
    // to the account that comes back (`applyPendingOnboarding`).
    const park = () => {
        if (validation.ok) savePendingOnboarding({ name: validation.name, avatar, learn })
    }

    const emailResult = validateEmail(email)
    const passwordResult = validatePassword(password)
    const signUpWithEmail = async () => {
        setAuthError(null)
        setEmailTouched(true)
        if (!emailResult.ok || !passwordResult.ok || !validation.ok) return
        park()
        setSigningIn(true)
        try {
            await signUp(normalizeEmail(email), password, validation.name)
        } catch (e: unknown) {
            const message = signUpErrorMessage(e)
            if (message) setAuthError(message)
        } finally {
            setSigningIn(false)
        }
    }

    const signInWithEmail = async () => {
        setAuthError(null)
        setEmailTouched(true)
        if (!emailResult.ok || password.length === 0) return
        park()
        setSigningIn(true)
        try {
            await signIn(normalizeEmail(email), password)
            // As with `social`: the gate takes over once the user appears.
        } catch (e: unknown) {
            const message = signInErrorMessage(e)
            if (message) setAuthError(message)
        } finally {
            setSigningIn(false)
        }
    }

    const back = () => {
        setAuthError(null)
        setEmailTouched(false)
        if (step === 4 && signInMode) setSignInMode(false)
        else if (step === 4 && emailMode) setEmailMode(false)
        else go((step - 1) as Step)
    }

    const social = async (run: () => Promise<void>) => {
        setAuthError(null)
        park()
        setSigningIn(true)
        try {
            await run()
            // Success: AuthContext now has a user, the gate renders the
            // lobby and applies what was parked. Nothing else to do here.
        } catch (e: unknown) {
            const message = socialAuthErrorMessage(e)
            if (message) setAuthError(message)
        } finally {
            setSigningIn(false)
        }
    }

    // The e-mail form brings up the keyboard: give the sheet the room.
    const compactHero = step === 4 && (emailMode || signInMode)
    // Tablet (native only): the bigger face below; the rest is CSS (`onTablet`).
    const isTablet = useTablet()
    const isFoldWide = useFoldWide()
    const tablet = (isTablet || isFoldWide) && isNative
    const stepAnimation = reducedMotion
        ? `${FADE_IN} 120ms ease-out both`
        : `${STEP_IN} 320ms cubic-bezier(0.22, 1, 0.36, 1) both`

    const shell = isNative
        ? { position: "fixed" as const, inset: 0, zIndex: 1100 }
        : {
            position: "relative" as const,
            maxW: "440px",
            mx: "auto",
            my: { base: "3", md: "8" },
            minH: "min(720px, calc(100dvh - 140px))",
            rounded: "l3",
            overflow: "hidden",
            shadow: "card",
            css: {
                ...SHELL,
                ...WEB_FAN,
                ...onShortWeb({ my: "0", minH: "min(640px, calc(100dvh - 100px))" }),
                ...onPhoneWeb({
                    mx: "-4",
                    my: "-6",
                    maxW: "none",
                    rounded: "0",
                    shadow: "none",
                    minH: PHONE_WEB_H,
                    h: PHONE_WEB_H,
                    overflowY: "auto",
                }),
            },
        }

    const flow = (
        <Flex direction="column" css={SHELL} {...shell}>
            {/* Top bar: the brand on the welcome step, then back + progress. */}
            <HStack
                h="56px"
                px="4"
                mt={isNative ? "env(safe-area-inset-top)" : "2"}
                gap="3"
                color="white"
                flexShrink={0}
                // Tablet: the pills and the progress stay near the card, not
                // in the far corners of a 1376 px screen.
                css={{ ...onTablet({ w: "100%", maxW: "720px", mx: "auto" }), ...onShortWeb({ h: "48px", mt: "1" }) }}
            >
                {step === 0 ? (
                    <HStack flex="1" justify="space-between" gap="2">
                        <FeltSegment
                            label={t("common.language.label")}
                            value={locale}
                            onChange={setLocale}
                            items={LOCALES.map((l) => ({
                                value: l,
                                content: (
                                    <>
                                        <Box as="span" fontSize="13px" lineHeight="1" aria-hidden="true">{LOCALE_LABELS[l].flag}</Box>
                                        {LOCALE_LABELS[l].code}
                                    </>
                                ),
                                label: LOCALE_LABELS[l].name,
                            }))}
                        />
                        <FeltSegment<ColorModePreference>
                            label={t("common.nav.themeLabel")}
                            value={preference}
                            onChange={setColorMode}
                            items={[
                                { value: "system", content: <FiMonitor />, label: t("common.nav.themeSystem") },
                                { value: "light", content: <FiSun />, label: t("common.nav.themeLight") },
                                { value: "dark", content: <FiMoon />, label: t("common.nav.themeDark") },
                            ]}
                        />
                    </HStack>
                ) : (
                    <>
                        <IconButton
                            aria-label={t("game.onboarding.back")}
                            variant="ghost"
                            size="md"
                            color="white"
                            rounded="full"
                            _hover={{ bg: "whiteAlpha.200" }}
                            _active={{ bg: "whiteAlpha.300" }}
                            onClick={back}
                        >
                            <FiChevronLeft />
                        </IconButton>
                        <HStack flex="1" gap="1.5" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS} aria-valuenow={step} aria-label={t("game.onboarding.progress", { n: step, total: STEPS })}>
                            {Array.from({ length: STEPS }, (_, i) => i + 1).map((n) => (
                                <Box
                                    key={n}
                                    flex="1"
                                    h="4px"
                                    rounded="full"
                                    bg={n <= step ? "white" : "whiteAlpha.300"}
                                    css={{ transition: reducedMotion ? "none" : "background-color 240ms ease" }}
                                />
                            ))}
                        </HStack>
                        {/* Balances the back button so the bar is centred. */}
                        <Box w="40px" flexShrink={0} />
                    </>
                )}
            </HStack>

            {/* The felt: the fan on the welcome step, your seat after it. */}
            <Flex
                flex="1"
                align="center"
                justify="center"
                minH={compactHero ? "96px" : "190px"}
                px="6"
                aria-hidden="true"
                css={{
                    ...onTablet({ flex: "0 0 auto", minH: "auto", mt: "auto", pb: "var(--onb-gap)" }),
                    ...onShortWeb({ minH: "auto", py: "2" }),
                    // The long steps (avatar grid, sign-in) need the room, so
                    // from step 2 on the felt never holds more than its own
                    // content when the sheet is long — but it still takes
                    // the spare room when the sheet is short (2026-12-20,
                    // owner: step 3 left a band of felt UNDER the sheet).
                    // The sheet always ends at the bottom of the card.
                    ...onPhoneWeb(step >= 2 ? { flex: "1 0 auto", minH: "auto", py: "2" } : { minH: "auto", py: "2" }),
                }}
            >
                {step === 0 ? (
                    <VStack gap="4">
                    {/* Web: the site header right above already says it. */}
                    {isNative && (
                        <Text color="white" textAlign="center" fontWeight="semibold" letterSpacing="0.08em" textTransform="uppercase" fontSize="sm" opacity={0.9}>
                            {siteName}
                        </Text>
                    )}
                    {/* Tablet: `zoom`, not `transform: scale`, so the cards are
                        laid out at the bigger size (crisp text and art, the
                        offsets, the rotate origin and the fly-in follow for
                        free) and the box takes that room in the column. */}
                    <Box position="relative" w="300px" h="190px" css={isNative ? onTablet({ zoom: "var(--onb-fan)" }) : { zoom: "var(--onb-fan)" }}>
                        {FAN.map(({ card, deg, x, y }, i) => {
                            const to = `translate(calc(-50% + ${x}px), ${y}px) rotate(${deg}deg)`
                            return (
                                <Box
                                    key={card}
                                    position="absolute"
                                    top="0"
                                    left="50%"
                                    style={{ transform: to, ["--fan-to" as string]: to }}
                                    css={{
                                        transformOrigin: "50% 120%",
                                        animation: reducedMotion
                                            ? `${FADE_IN} 120ms ease-out both`
                                            : `${FAN_IN} 620ms cubic-bezier(0.22, 1, 0.36, 1) ${120 + i * 70}ms both`,
                                    }}
                                >
                                    <PlayingCard card={card} size="lg" disabled />
                                </Box>
                            )
                        })}
                    </Box>
                    </VStack>
                ) : (
                    <VStack gap={compactHero ? "2" : "3"}>
                        <Box
                            key={avatar}
                            rounded="full"
                            borderWidth="4px"
                            borderColor="whiteAlpha.900"
                            bg="bg.panel"
                            shadow="0 12px 28px rgba(0,0,0,0.35)"
                            css={{ animation: reducedMotion ? undefined : `${FADE_IN} 180ms ease-out both`, ...onShortWeb({ zoom: step === 4 ? "0.6" : "0.85" }), ...onPhoneWeb(step === 2 || step === 4 ? { zoom: "0.6" } : {}) }}
                        >
                            <BelaAvatar id={avatar} size={compactHero ? "64px" : tablet ? "144px" : "112px"} />
                        </Box>
                        {/* The name plate, as it will sit under you at the table. */}
                        <Box
                            px="4"
                            py="1.5"
                            rounded="full"
                            bg="blackAlpha.500"
                            color="white"
                            fontWeight="semibold"
                            maxW="240px"
                            truncate
                            minW="120px"
                            textAlign="center"
                            css={onTablet({ maxW: "320px" })}
                        >
                            {name.trim() || t("game.onboarding.namePlaceholder")}
                        </Box>
                    </VStack>
                )}
            </Flex>

            {/* The sheet: words and the one action of this step. On a tablet
                a card floating on the felt (opaque, like every in-flow
                surface), off the home indicator by the shell's foot. */}
            <Box
                bg="bg.panel"
                roundedTop="l3"
                px={{ base: "5", md: "6" }}
                pt="6"
                pb={isNative ? "calc(env(safe-area-inset-bottom) + 20px)" : "6"}
                flexShrink={0}
                shadow="0 -8px 24px rgba(0,0,0,0.18)"
                css={{ ...onTablet({ rounded: "l3", shadow: "card", w: "100%", maxW: "560px", mx: "auto", mb: "auto", pb: "6" }), ...onShortWeb({ pt: "5", pb: "4" }) }}
            >
                <Box key={step} style={{ ["--step-from" as string]: direction === 1 ? "16px" : "-16px" }} css={{ animation: stepAnimation }}>
                    {step === 0 && (
                        <VStack align="stretch" gap="5" css={onShortWeb({ gap: "4" })}>
                            <VStack align="stretch" gap="1.5">
                                <Heading size="2xl" lineHeight="1.15" css={onTablet({ fontSize: "3xl" })}>{t("game.onboarding.welcomeTitle")}</Heading>
                                <Text color="fg.muted">{t("game.onboarding.welcomeText")}</Text>
                            </VStack>
                            <VStack align="stretch" gap="3.5" css={onShortWeb({ gap: "2.5" })}>
                                {([
                                    ["play", FiUsers],
                                    ["blok", FiEdit3],
                                    ["guest", FiUserCheck],
                                ] as const).map(([key, Icon]) => (
                                    <HStack key={key} gap="3" align="start">
                                        <Flex flexShrink={0} w="9" h="9" rounded="l2" bg="brand.subtle" color="brand.fg" align="center" justify="center" fontSize="lg">
                                            <Icon />
                                        </Flex>
                                        <Box>
                                            <Text fontWeight="semibold" lineHeight="1.3">{t(`game.onboarding.feature.${key}.title`)}</Text>
                                            <Text fontSize="sm" color="fg.muted">{t(`game.onboarding.feature.${key}.text`)}</Text>
                                        </Box>
                                    </HStack>
                                ))}
                            </VStack>
                            <VStack align="stretch" gap="2" pt="1">
                                <Button colorPalette="brand" size="xl" onClick={() => go(1)}>
                                    {t("game.onboarding.start")}
                                </Button>
                                {/* Asked up front, as a real button (2026-12-12,
                                    owner): a returning player must not walk the
                                    whole setup to find the sign-in at its end. */}
                                <Button asChild variant="outline" size="xl">
                                    <Link to="/prijava" state={{ from: location }}>{t("game.onboarding.haveAccount")}</Link>
                                </Button>
                            </VStack>
                        </VStack>
                    )}

                    {step === 1 && (
                        <form onSubmit={(e) => { e.preventDefault(); if (validation.ok) go(2) }}>
                            <VStack align="stretch" gap="4">
                                <VStack align="stretch" gap="1.5">
                                    <Text fontSize="xs" fontWeight="semibold" color="fg.muted" fontVariantNumeric="tabular-nums">
                                        {t("game.onboarding.progress", { n: 1, total: STEPS })}
                                    </Text>
                                    <Heading size="2xl" lineHeight="1.15">{t("game.onboarding.nameTitle")}</Heading>
                                    <Text color="fg.muted">{t("game.onboarding.nameHint")}</Text>
                                </VStack>
                                <Input
                                    ref={nameRef}
                                    size="xl"
                                    aria-label={t("game.guest.name")}
                                    placeholder={t("game.guest.name")}
                                    value={name}
                                    maxLength={LIMITS.playerNameMax}
                                    autoComplete="nickname"
                                    autoCapitalize="words"
                                    enterKeyHint="next"
                                    onChange={(e) => setName(e.target.value)}
                                />
                                {offensive && <Text fontSize="sm" color="fg.error">{t("game.guest.nameOffensive")}</Text>}
                                <Button type="submit" colorPalette="brand" size="xl" disabled={!validation.ok}>
                                    {t("game.onboarding.next")}
                                </Button>
                            </VStack>
                        </form>
                    )}

                    {step === 2 && (
                        <VStack align="stretch" gap="4">
                            <VStack align="stretch" gap="1.5">
                                <Text fontSize="xs" fontWeight="semibold" color="fg.muted" fontVariantNumeric="tabular-nums">
                                    {t("game.onboarding.progress", { n: 2, total: STEPS })}
                                </Text>
                                <Heading size="2xl" lineHeight="1.15">{t("game.onboarding.avatarTitle")}</Heading>
                                <Text color="fg.muted">{t("game.onboarding.avatarHint")}</Text>
                            </VStack>
                            <Box maxH="34vh" overflowY="auto" mx="-1" px="1" py="1" css={onPhoneWeb({ maxH: "none", overflowY: "visible" })}>
                                <AvatarPicker value={avatar} onChange={setAvatar} size="52px" label={t("game.guest.avatar")} />
                            </Box>
                            {/* Phone web (2026-12-20, owner: "Dalje" was only
                                reachable after scrolling past every face): the
                                grid runs its full length there, so the action
                                stays pinned to the bottom of the card and the
                                faces scroll under it. */}
                            <VStack
                                align="stretch"
                                gap="2"
                                css={onPhoneWeb({
                                    position: "sticky",
                                    bottom: "0",
                                    zIndex: 1,
                                    bg: "bg.panel",
                                    mx: "-5",
                                    px: "5",
                                    pt: "3",
                                    pb: "4",
                                    mb: "-4",
                                    borderTopWidth: "1px",
                                    borderColor: "border.subtle",
                                })}
                            >
                                <Button colorPalette="brand" size="xl" disabled={!validation.ok} onClick={() => go(3)}>
                                    {t("game.onboarding.next")}
                                </Button>
                                <Text fontSize="xs" color="fg.muted" textAlign="center">{t("game.onboarding.guestNote")}</Text>
                            </VStack>
                        </VStack>
                    )}

                    {step === 3 && (
                        <VStack align="stretch" gap="4">
                            <VStack align="stretch" gap="1.5">
                                <Text fontSize="xs" fontWeight="semibold" color="fg.muted" fontVariantNumeric="tabular-nums">
                                    {t("game.onboarding.progress", { n: 3, total: STEPS })}
                                </Text>
                                <Heading size="2xl" lineHeight="1.15">{t("game.learn.prompt.title")}</Heading>
                                <Text color="fg.muted">{t("game.learn.prompt.body")}</Text>
                            </VStack>
                            <VStack align="stretch" gap="2">
                                <Button colorPalette="brand" size="xl" onClick={() => { setLearn("knows"); go(4) }}>
                                    {t("game.learn.prompt.knows")}
                                </Button>
                                <Button variant="outline" size="lg" onClick={() => { setLearn("learn"); go(4) }}>
                                    <FiBookOpen /> {t("game.learn.prompt.learn")}
                                </Button>
                            </VStack>
                            <Text fontSize="xs" color="fg.muted" textAlign="center">{t("game.learn.prompt.later")}</Text>
                        </VStack>
                    )}

                    {step === 4 && !emailMode && !signInMode && (
                        <VStack align="stretch" gap="3.5" css={onShortWeb({ gap: "2.5" })}>
                            <VStack align="stretch" gap="1.5">
                                <Text fontSize="xs" fontWeight="semibold" color="fg.muted" fontVariantNumeric="tabular-nums">
                                    {t("game.onboarding.progress", { n: 4, total: STEPS })}
                                </Text>
                                <Heading size="2xl" lineHeight="1.15">{t("game.onboarding.accountTitle")}</Heading>
                                <Text color="fg.muted">{t("game.onboarding.accountText")}</Text>
                            </VStack>
                            <SocialAuthButtons
                                googleLabel={t("forms.login.googleButton")}
                                appleLabel={t("forms.login.appleButton")}
                                onGoogle={() => void social(signInWithGoogle)}
                                onApple={() => void social(signInWithApple)}
                                disabled={signingIn}
                            />
                            <Button variant="outline" size="lg" disabled={signingIn} onClick={() => { setAuthError(null); setEmailMode(true) }}>
                                <FiMail /> {t("game.onboarding.emailSignUp")}
                            </Button>
                            {authError && <Text fontSize="sm" color="fg.error" textAlign="center">{authError}</Text>}
                            <ConsentNotice />
                            <Text fontSize="sm" color="fg.muted" textAlign="center">
                                {t("game.onboarding.haveAccountPrompt")}{" "}
                                <Button
                                    variant="plain"
                                    size="sm"
                                    h="auto"
                                    minW="0"
                                    p="0"
                                    verticalAlign="baseline"
                                    textDecoration="underline"
                                    color="fg"
                                    disabled={signingIn}
                                    onClick={() => { setAuthError(null); setEmailTouched(false); setPassword(""); setSignInMode(true) }}
                                >
                                    {t("game.onboarding.signIn")}
                                </Button>
                            </Text>
                            {/* Guest play: an outlined box, below everything and
                                quieter than every sign-in option (2026-10-28,
                                owner), and it asks once more before it goes. */}
                            <Button
                                variant="outline"
                                size="md"
                                color="fg.muted"
                                borderColor="border.subtle"
                                fontWeight="normal"
                                disabled={signingIn}
                                onClick={() => setConfirmGuest(true)}
                            >
                                {t("game.onboarding.guest")}
                            </Button>
                        </VStack>
                    )}

                    {step === 4 && signInMode && (
                        <form noValidate onSubmit={(e) => { e.preventDefault(); void signInWithEmail() }}>
                            <VStack align="stretch" gap="3">
                                <Heading size="xl" lineHeight="1.2">{t("game.onboarding.signInTitle")}</Heading>
                                <SocialAuthButtons
                                    googleLabel={t("forms.login.googleButton")}
                                    appleLabel={t("forms.login.appleButton")}
                                    onGoogle={() => void social(signInWithGoogle)}
                                    onApple={() => void social(signInWithApple)}
                                    disabled={signingIn}
                                />
                                <Field.Root invalid={emailTouched && !emailResult.ok}>
                                    <Input
                                        size="lg"
                                        type="email"
                                        inputMode="email"
                                        autoCapitalize="none"
                                        autoComplete="email"
                                        spellCheck={false}
                                        enterKeyHint="next"
                                        aria-label={t("forms.auth.email")}
                                        placeholder={t("forms.auth.email")}
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                    />
                                    {emailTouched && !emailResult.ok && <Field.ErrorText>{t(emailResult.key)}</Field.ErrorText>}
                                </Field.Root>
                                <Field.Root invalid={emailTouched && password.length === 0}>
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
                                            autoComplete="current-password"
                                            enterKeyHint="go"
                                            aria-label={t("forms.auth.password")}
                                            placeholder={t("forms.auth.password")}
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                        />
                                    </InputGroup>
                                </Field.Root>
                                {authError && <Text fontSize="sm" color="fg.error" role="alert">{authError}</Text>}
                                <Button type="submit" colorPalette="brand" size="xl" loading={signingIn}>
                                    {t("forms.login.submit")}
                                </Button>
                                <HStack justify="space-between" gap="3" wrap="wrap" fontSize="sm" color="fg.muted">
                                    <Link to="/zaboravljena-lozinka" state={{ email }} onClick={park} style={{ textDecoration: "underline" }}>
                                        {t("forms.login.forgotPassword")}
                                    </Link>
                                    <Text>
                                        {t("forms.login.noAccount")}{" "}
                                        <Button
                                            variant="plain"
                                            size="sm"
                                            h="auto"
                                            minW="0"
                                            p="0"
                                            verticalAlign="baseline"
                                            textDecoration="underline"
                                            color="fg"
                                            disabled={signingIn}
                                            onClick={back}
                                        >
                                            {t("forms.login.registerLink")}
                                        </Button>
                                    </Text>
                                </HStack>
                            </VStack>
                        </form>
                    )}

                    {step === 4 && emailMode && !signInMode && (
                        <form noValidate onSubmit={(e) => { e.preventDefault(); void signUpWithEmail() }}>
                            <VStack align="stretch" gap="3">
                                <VStack align="stretch" gap="1">
                                    <Heading size="xl" lineHeight="1.2">{t("game.onboarding.emailTitle")}</Heading>
                                    <Text fontSize="sm" color="fg.muted">{t("game.onboarding.emailText", { name: validation.ok ? validation.name : "" })}</Text>
                                </VStack>
                                <Field.Root invalid={emailTouched && !emailResult.ok}>
                                    <Input
                                        size="lg"
                                        type="email"
                                        inputMode="email"
                                        autoCapitalize="none"
                                        autoComplete="email"
                                        spellCheck={false}
                                        enterKeyHint="next"
                                        aria-label={t("forms.auth.email")}
                                        placeholder={t("forms.auth.email")}
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                    />
                                    {emailTouched && !emailResult.ok && <Field.ErrorText>{t(emailResult.key)}</Field.ErrorText>}
                                </Field.Root>
                                <Field.Root invalid={emailTouched && !passwordResult.ok}>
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
                                            autoComplete="new-password"
                                            enterKeyHint="go"
                                            aria-label={t("forms.auth.password")}
                                            placeholder={t("forms.auth.password")}
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                        />
                                    </InputGroup>
                                    {emailTouched && !passwordResult.ok
                                        ? <Field.ErrorText>{t(passwordResult.key)}</Field.ErrorText>
                                        : <Field.HelperText>{t("game.onboarding.passwordHint")}</Field.HelperText>}
                                </Field.Root>
                                {authError && <Text fontSize="sm" color="fg.error">{authError}</Text>}
                                <Button type="submit" colorPalette="brand" size="xl" loading={signingIn}>
                                    {t("forms.register.submit")}
                                </Button>
                                <ConsentNotice />
                            </VStack>
                        </form>
                    )}
                </Box>
            </Box>
            {/* "Play as guest?" — not ConfirmDialog on purpose (2026-10-28,
                owner): here the highlighted answer is NOT the action that was
                asked for. Going back to sign-in is the solid button, guest
                play the quiet one under it, and Esc / a tap outside also
                mean "back", never "play as guest". */}
            <Dialog.Root
                open={confirmGuest}
                onOpenChange={(e) => { if (!e.open) setConfirmGuest(false) }}
                placement="center"
                role="alertdialog"
            >
                <Portal>
                    <Dialog.Backdrop />
                    <Dialog.Positioner>
                        <Dialog.Content maxW={{ base: "92%", md: "sm" }}>
                            <Dialog.Header>
                                <Dialog.Title>{t("game.onboarding.guestConfirmTitle")}</Dialog.Title>
                            </Dialog.Header>
                            <Dialog.Body>
                                <Dialog.Description color="fg.muted">{t("game.onboarding.guestConfirmText")}</Dialog.Description>
                            </Dialog.Body>
                            <Dialog.Footer flexDirection="column" alignItems="stretch" gap="2">
                                <Button colorPalette="brand" size="lg" onClick={() => setConfirmGuest(false)}>
                                    {t("game.onboarding.guestCancel")}
                                </Button>
                                <Button variant="ghost" size="lg" color="fg.muted" onClick={() => { setConfirmGuest(false); playAsGuest() }}>
                                    {t("game.onboarding.guestConfirm")}
                                </Button>
                            </Dialog.Footer>
                        </Dialog.Content>
                    </Dialog.Positioner>
                </Portal>
            </Dialog.Root>
        </Flex>
    )

    /* Native: portalled to <body> (2026-10-28, seen on Android). Somewhere up
       the app's tree a box creates a containing block (a transform, filter
       or `contain`), and inside it `position: fixed` covered that box
       instead of the screen: the felt was a strip under the status bar and
       the tab bar showed through. Out of that tree it covers the viewport on
       both platforms. The web keeps the in-page card. */
    return isNative ? <Portal>{flow}</Portal> : flow
}
