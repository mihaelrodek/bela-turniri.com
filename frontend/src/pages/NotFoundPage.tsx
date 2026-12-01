import { lazy, Suspense } from "react"
import { Box, Button, Flex, Heading, HStack, Text, VStack } from "@chakra-ui/react"
import { Link as RouterLink } from "react-router-dom"
import { FiArrowLeft, FiPlay } from "react-icons/fi"
import { useTranslation } from "../i18n"
import { useGameEnabled } from "../game/hooks/useGameEnabled"
import { gameLobbyPath, homePath, isGamesSite } from "../site"
import { TABLET } from "../utils/tablet"

/* ──────────────────────────────────────────────────────────────────────────
   NotFoundPage — "this card is not in the deck" (2026-10-28, owner: an
   interactive card instead of a plain 404, offering a game below).

   Two real mađarice on the felt with an empty place between them — the
   card that is not in the deck (owner, the same day: no poker cards, no
   tap-to-flip). The way out is under them: start a game
   (primary) or go home. Pure CSS cards, on purpose — this page is in the
   main bundle, so it must not pull the game's card art in.
   ────────────────────────────────────────────────────────────────────── */

const FELT = {
    background:
        "radial-gradient(ellipse at 50% 40%, var(--chakra-colors-brand-600) 0%, var(--chakra-colors-brand-700) 50%, var(--chakra-colors-brand-900) 100%)",
    boxShadow: "inset 0 0 80px rgba(0,0,0,0.35)",
} as const

// Lazy: the cards pull in the game's card art (see NotFoundCards).
const NotFoundCards = lazy(() => import("./NotFoundCards"))

export default function NotFoundPage() {
    const { t } = useTranslation()
    // Game ships off behind a kill switch on bela-turniri.com (2026-11-09): with it off the play button would lead
    // to a dead page, so the home link becomes the one primary way out. Same gate as NavBar; games sites always on.
    const gameEnabled = useGameEnabled()
    const showPlay = isGamesSite || gameEnabled === true

    return (
        // Tablet (2026-10-29, owner): use the width.
        <VStack align="stretch" gap="4" maxW="560px" mx="auto" px={{ base: "4", md: "0" }} py={{ base: "6", md: "12" }} css={{ [TABLET]: { maxW: "720px" } }}>
            <Box rounded="2xl" overflow="hidden" shadow="lg" borderWidth="1px" borderColor="border.subtle" bg="bg.panel">
                <Flex css={{ ...FELT, [TABLET]: { minH: "420px", transform: "scale(1.35)", transformOrigin: "center" } }} justify="center" align="center" gap={{ base: "3", sm: "5" }} py={{ base: "10", sm: "12" }} px="4" aria-hidden="true">
                    <Suspense fallback={<Box h={{ base: "122px", sm: "150px" }} />}>
                        <NotFoundCards />
                    </Suspense>
                </Flex>
                <VStack gap="2" p={{ base: "5", md: "7" }} textAlign="center">
                    <Heading size="xl">{t("forms.notFound.heading")}</Heading>
                    <Text color="fg.muted">{t("forms.notFound.message")}</Text>
                    <VStack align="stretch" gap="2" w="full" maxW="320px" mt="3">
                        {showPlay && (
                            <Button asChild colorPalette="brand" size="lg">
                                <RouterLink to={gameLobbyPath}><FiPlay /> {t("forms.notFound.play")}</RouterLink>
                            </Button>
                        )}
                        <HStack justify="center">
                            <Button asChild colorPalette={showPlay ? undefined : "brand"} variant={showPlay ? "ghost" : "solid"} size={showPlay ? "sm" : "lg"} color={showPlay ? "fg.muted" : undefined}>
                                <RouterLink to={homePath}>
                                    <FiArrowLeft /> {isGamesSite ? t("forms.shared.backHome") : t("forms.shared.backToTournaments")}
                                </RouterLink>
                            </Button>
                        </HStack>
                    </VStack>
                </VStack>
            </Box>
        </VStack>
    )
}
