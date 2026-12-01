import { Button, HStack } from "@chakra-ui/react"
import { FiMonitor, FiMoon, FiSun } from "react-icons/fi"
import { updateColorMode } from "../api/userMe"
import { useAuth } from "../auth/authContextValue"
import { useColorMode, type ColorModePreference } from "../color-mode-hooks"
import { useInvalidateMyProfile } from "../hooks/useMyProfile"
import { useTranslation } from "../i18n"

/* ──────────────────────────────────────────────────────────────────────────
   ThemeChoice — Sustav · Svijetla · Tamna (2026-10-14, design review,
   Faza 2 item 4). The one theme control, for the navbar menu and the
   profile's Postavke alike, used while `DESIGN.systemTheme` is on.

   Same write path both controls had: apply locally first, then — signed
   in — persist to the profile and invalidate `qk.profile`, so ThemeSync
   reads the new value back instead of the stale one on the next login.
   "system" is stored on the profile too (the backend accepts it since this
   date); an older client simply ignores it.
   ────────────────────────────────────────────────────────────────────── */

const OPTIONS: { value: ColorModePreference; key: string; icon: typeof FiSun }[] = [
    { value: "system", key: "common.nav.themeSystem", icon: FiMonitor },
    { value: "light", key: "common.nav.themeLight", icon: FiSun },
    { value: "dark", key: "common.nav.themeDark", icon: FiMoon },
]

export default function ThemeChoice({ size = "sm", iconOnly = false, fill = false }: {
    size?: "xs" | "sm"
    /** The three share the whole row (game settings sheet, 2026-11-03). */
    fill?: boolean
    /** Icons only, each with its name as the accessible label — for tight
     *  rows like the game's first-run flow. */
    iconOnly?: boolean
}) {
    const { t } = useTranslation()
    const { preference, setColorMode } = useColorMode()
    const { user } = useAuth()
    const invalidateMyProfile = useInvalidateMyProfile()

    async function apply(next: ColorModePreference) {
        setColorMode(next)
        if (!user) return
        try {
            await updateColorMode(next)
            await invalidateMyProfile()
        } catch {
            // Best-effort: the local theme is already right and the next
            // login resyncs via ThemeSync.
        }
    }

    return (
        <HStack gap="1.5" role="group" aria-label={t("common.nav.themeLabel")} wrap={fill ? "nowrap" : "wrap"} w={fill ? "full" : undefined}>
            {OPTIONS.map(({ value, key, icon: Icon }) => {
                const selected = preference === value
                return (
                    <Button
                        key={value}
                        size={size}
                        minH={fill ? "40px" : "32px"}
                        flex={fill ? "1" : undefined}
                        minW={fill ? "0" : iconOnly ? "36px" : undefined}
                        variant={selected ? "solid" : "outline"}
                        colorPalette={selected ? "brand" : "gray"}
                        aria-pressed={selected}
                        title={value === "system" ? t("common.nav.themeSystemHint") : iconOnly ? t(key) : undefined}
                        aria-label={iconOnly ? t(key) : undefined}
                        px={iconOnly ? "0" : undefined}
                        onClick={() => { void apply(value) }}
                    >
                        <Icon />{iconOnly ? null : <> {t(key)}</>}
                    </Button>
                )
            })}
        </HStack>
    )
}
