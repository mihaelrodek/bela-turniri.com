import { Box, Button, HStack } from "@chakra-ui/react"
import { LOCALES, LOCALE_LABELS, setLocale, useLocale, type Locale } from "../i18n"

/* ──────────────────────────────────────────────────────────────────────────
   Language switcher — HR / SL / EN / SR. Picking one calls `setLocale()` (src/i18n),
   which re-renders every `useTranslation()` call site immediately and is also
   read by `api/http.ts`'s request interceptor (`X-Locale`), so server-produced
   strings (error envelopes, validation text) switch with it.

   Persisting to the signed-in user's profile is NOT done here — `LocaleSync`
   watches the locale and writes it, the same split ThemeSync uses for the
   colour mode. That keeps this component free of auth/query concerns.

   Shape: a plain inline row of flag+code toggles, the active one solid, built
   by mapping `LOCALES` — never a hard-coded pair, so registering a language in
   `src/i18n/index.ts` is all it takes to make it appear here. The row wraps,
   because the narrowest host (the guest hamburger on a small phone) runs out
   of width somewhere past three chips and a clipped language would be
   unreachable.
   Deliberately NOT a Menu any more — it now lives *inside* the navbar's user
   menu (and the guest menu), and nesting a portalled Menu inside another open
   overlay makes it render underneath and fight the parent's outside-click
   dismissal. Colours are semantic tokens only, so it follows the theme with
   no `useColorModeValue` round-trip.
   ────────────────────────────────────────────────────────────────────── */

/** `fill`: the chips share the whole row (the game's settings sheet,
 *  2026-11-03, owner: "šire"). */
export default function LanguagePicker({ fill = false }: { fill?: boolean } = {}) {
    const active = useLocale()

    function pick(locale: Locale) {
        setLocale(locale)
    }

    return (
        <HStack gap="1.5" flexWrap={fill ? "nowrap" : "wrap"} w={fill ? "full" : undefined}>
            {LOCALES.map((locale) => (
                <Button
                    key={locale}
                    type="button"
                    size={fill ? "sm" : "xs"}
                    px="2"
                    minH={fill ? "40px" : "32px"}
                    flex={fill ? "1" : undefined}
                    variant={locale === active ? "solid" : "outline"}
                    colorPalette={locale === active ? "brand" : undefined}
                    aria-label={LOCALE_LABELS[locale].name}
                    aria-pressed={locale === active}
                    title={LOCALE_LABELS[locale].name}
                    onClick={() => pick(locale)}
                >
                    <Box as="span" fontSize="14px" lineHeight="1" aria-hidden="true">
                        {LOCALE_LABELS[locale].flag}
                    </Box>
                    {LOCALE_LABELS[locale].code}
                </Button>
            ))}
        </HStack>
    )
}
