import { useState } from "react"
import { Box, Flex, HStack, Image, Text, VStack } from "@chakra-ui/react"
import { Link as RouterLink } from "react-router-dom"
import { FiAward } from "react-icons/fi"
import { useTranslation } from "../i18n"
import { posterSrcSet } from "../utils/imageUrl"
import {
    positiveAmount,
    shortLocation,
    useDateParts,
    useListingStatus,
    useTournamentPrefetch,
    type ListingTournament,
    type ListingVariant,
} from "./listingShared"
import SuitMark from "./SuitMark"

/* ──────────────────────────────────────────────────────────────────────────
   ListingTile — one tournament in the "Pločice" (compact grid) view
   (2026-12-01, owner: with thirty announced tournaments the big cards are a
   long scroll; six small ones to a row on a desktop, two on a phone).

   A third of a `ListingCard`: the poster, a small date chip on it, then the
   name, one line of "day · time · place" and the kotizacija. No capacity
   bar, no rules line, no distance — the tile is for finding a tournament by
   its poster and date; everything else is one tap away.

   The chip sits on a photograph, so its colours are the same fixed literals
   `ListingCard` uses for its overlays, not theme tokens.
   ────────────────────────────────────────────────────────────────────── */

/** What the browser needs to pick the 480 px variant: the tile is at most
 *  half a phone's width and a sixth of a desktop's. */
const TILE_POSTER_SIZES = "(min-width: 80em) 17vw, (min-width: 62em) 20vw, (min-width: 48em) 25vw, (min-width: 30em) 34vw, 50vw"

function TilePoster({ item, priority }: { item: ListingTournament; priority: boolean }) {
    const [loaded, setLoaded] = useState(false)
    if (!item.bannerUrl) {
        return (
            <Flex w="100%" h="100%" align="center" justify="center" bg="brand.solid" color="brand.contrast">
                <SuitMark suit="leaf" tone="current" size={36} opacity={0.4} />
            </Flex>
        )
    }
    const poster = posterSrcSet(item.bannerUrl, TILE_POSTER_SIZES)
    return (
        <Image
            ref={(el: HTMLImageElement | null) => {
                if (el?.complete) setLoaded(true)
            }}
            onLoad={() => setLoaded(true)}
            onError={() => setLoaded(true)}
            opacity={loaded ? 1 : 0}
            transition="opacity 0.2s ease-out"
            src={poster?.src ?? item.bannerUrl}
            srcSet={poster?.srcSet}
            sizes={poster?.srcSet ? poster.sizes : undefined}
            alt={item.name}
            w="100%"
            h="100%"
            objectFit="cover"
            objectPosition="top center"
            draggable={false}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
        />
    )
}

export default function ListingTile({
    item,
    variant,
    priority = false,
}: {
    item: ListingTournament
    variant: ListingVariant
    /** Above the fold: load the poster eagerly. */
    priority?: boolean
}) {
    const { t } = useTranslation()
    const dateParts = useDateParts()
    const listingStatus = useListingStatus()
    const prefetch = useTournamentPrefetch()

    const parts = dateParts(item.startAt)
    const status = listingStatus(item, variant)
    const finished = variant === "finished"
    const price = positiveAmount(item.entryPrice)
    const winner = (item.winnerName ?? "").trim()
    const place = shortLocation(item.location)
    const idOrSlug = item.slug ?? item.uuid
    const warm = () => prefetch(idOrSlug)
    // Only the two states a date cannot tell you.
    const flagged = status.kind === "live" || status.kind === "full"
    const meta = [parts?.weekday, parts?.time, place].filter(Boolean).join(" · ")

    return (
        <RouterLink
            to={`/turniri/${idOrSlug}`}
            onMouseEnter={warm}
            onPointerDown={warm}
            style={{ display: "block", height: "100%", textDecoration: "none", color: "inherit" }}
        >
            <VStack
                align="stretch"
                gap="0"
                h="100%"
                rounded="l2"
                overflow="hidden"
                borderWidth="1px"
                borderColor="border.subtle"
                bg="bg.panel"
                transition="border-color .15s ease, box-shadow .15s ease"
                _hover={{ borderColor: "brand.emphasized", shadow: "card" }}
            >
                <Box position="relative" aspectRatio="4 / 5" bg="bg.subtle" overflow="hidden"
                    filter={finished ? "grayscale(0.6)" : undefined}>
                    <TilePoster item={item} priority={priority} />
                    {parts && (
                        <VStack
                            position="absolute"
                            top="1.5"
                            left="1.5"
                            gap="0"
                            px="1.5"
                            py="1"
                            minW="34px"
                            rounded="l1"
                            bg="#FDFBF7"
                            color="#2A211A"
                            boxShadow="0 1px 4px rgba(42,33,26,0.28)"
                            lineHeight="1"
                        >
                            <Text fontSize="sm" fontWeight="bold" fontFamily="mono" fontVariantNumeric="tabular-nums">
                                {parts.day}
                            </Text>
                            {parts.month && (
                                <Text fontSize="2xs" fontWeight="bold" letterSpacing="0.06em" color="#6E6152" mt="0.5">
                                    {parts.month}
                                </Text>
                            )}
                        </VStack>
                    )}
                    {flagged && (
                        <Text
                            position="absolute"
                            bottom="1.5"
                            left="1.5"
                            px="1.5"
                            py="0.5"
                            rounded="l1"
                            fontSize="2xs"
                            fontWeight="bold"
                            bg="rgba(42,33,26,0.86)"
                            color="#FFFCF7"
                        >
                            {status.label}
                        </Text>
                    )}
                </Box>

                <VStack align="stretch" gap="0.5" px="2" py="1.5" flex="1" minW="0">
                    <Text
                        fontFamily="heading"
                        fontWeight="semibold"
                        fontSize="xs"
                        lineHeight="1.25"
                        letterSpacing="-0.01em"
                        lineClamp={2}
                        // Two lines reserved, so the meta and price lines sit
                        // at the same height across a row of tiles.
                        minH="2.5em"
                    >
                        {item.name}
                    </Text>
                    <Text fontSize="2xs" color="fg.muted" truncate>
                        {meta || "—"}
                    </Text>
                    {finished ? (
                        winner && (
                            <HStack gap="1" color="yellow.fg" fontSize="2xs" fontWeight="semibold" minW="0">
                                <FiAward size={11} />
                                <Text truncate>{winner}</Text>
                            </HStack>
                        )
                    ) : (
                        <Text
                            fontSize="xs"
                            fontWeight="bold"
                            color={price ? "brand.fg" : "fg.muted"}
                            fontFamily={price ? "mono" : undefined}
                            fontVariantNumeric={price ? "tabular-nums" : undefined}
                        >
                            {price ?? t("pages.tournaments.card.freeEntry")}
                        </Text>
                    )}
                </VStack>
            </VStack>
        </RouterLink>
    )
}

/** Skeleton with the tile's silhouette. */
export function ListingTileSkeleton() {
    return (
        <Box rounded="l2" borderWidth="1px" borderColor="border.subtle" bg="bg.subtle" overflow="hidden">
            <Box aspectRatio="4 / 5" />
            <Box h="62px" />
        </Box>
    )
}
