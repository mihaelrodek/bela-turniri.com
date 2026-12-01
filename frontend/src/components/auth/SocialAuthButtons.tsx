import { Button, VStack } from "@chakra-ui/react"
import { FcGoogle } from "react-icons/fc"
import { isNative, platform } from "../../platform"
import { useMobileServices } from "../../platform/mobileServices"

/*
 * The Google + Apple sign-in pair, shared by LoginPage and RegisterPage so the
 * two can never drift in wording, size or order.
 *
 * Apple is not optional: App Store Review guideline 4.8 requires Sign in with
 * Apple in any app that offers another third-party social login, and reviewers
 * check that it is *visible* — hence the reordering below.
 */

/** Apple's logo glyph (2026-10-14, HIG review — replaces react-icons'
 *  `FaApple`). The shape of the mark Apple ships in its Sign in with Apple
 *  resources, drawn in `currentColor` so it follows the button's own
 *  white-on-black / black-on-white inversion. Sized to the HIG's logo-and-text
 *  button: a 44 pt button carries a ~17 pt tall logo. */
function AppleLogo() {
    return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
            <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
        </svg>
    )
}

type Props = {
    googleLabel: string
    appleLabel: string
    onGoogle: () => void
    onApple: () => void
    /** Set while a form submit is in flight, or while the consent gate is unmet. */
    disabled?: boolean
}

export function SocialAuthButtons({ googleLabel, appleLabel, onGoogle, onApple, disabled }: Props) {
    // On iOS the reviewer opens the sign-in screen and looks for the Apple
    // button first; putting it on top is the cheapest way to avoid a 4.8
    // rejection. Everywhere else Google stays where users already expect it.
    const appleFirst = isNative && platform === "ios"
    // Android without Google Play services (Huawei): Google sign-in cannot work.
    const { gms } = useMobileServices()
    const noGoogle = isNative && platform === "android" && !gms

    const google = (
        <Button
            key="google"
            variant="outline"
            size="lg" // was md (40 px) — 2026-10-14, HIG review: 44 pt, same as Apple's
            onClick={onGoogle}
            disabled={disabled}
        >
            <FcGoogle size={18} /> {googleLabel}
        </Button>
    )

    const apple = (
        <Button
            key="apple"
            variant="solid"
            size="lg" // was md (40 px) — 2026-10-14, HIG review: Apple's button is 44 pt
            // The system font for the title, as the Sign in with Apple
            // guidelines ask (was the app's Instrument Sans).
            fontFamily="-apple-system, BlinkMacSystemFont, system-ui, sans-serif"
            fontWeight="semibold"
            onClick={onApple}
            disabled={disabled}
            // Apple's Human Interface Guidelines pin the button's look: black
            // with a white glyph and label, or the inverse on dark surfaces.
            // These are brand constants, not theme colours — the one place in
            // the app where a raw black/white is the correct answer.
            bg="black"
            color="white"
            _hover={{ bg: "blackAlpha.800" }}
            _dark={{ bg: "white", color: "black", _hover: { bg: "whiteAlpha.800" } }}
        >
            <AppleLogo /> {appleLabel}
        </Button>
    )

    return (
        <VStack align="stretch" gap="2">
            {noGoogle ? [apple] : appleFirst ? [apple, google] : [google, apple]}
        </VStack>
    )
}
