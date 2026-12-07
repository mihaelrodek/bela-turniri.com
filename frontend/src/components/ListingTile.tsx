import { useState, type ReactNode } from "react"
import { Box, Flex, HStack, Image, Text, VStack } from "@chakra-ui/react"
import { Link as RouterLink } from "react-router-dom"
import { FaBookmark } from "react-icons/fa"
import { FiClock, FiMapPin, FiUsers } from "react-icons/fi"
import { useTranslation } from "../i18n"
import { posterSrcSet } from "../utils/imageUrl"
import {
    fillRatio,
    positiveAmount,
    shortLocation,
    useDateParts,
    useListingStatus,
    useTournamentPrefetch,
    type ListingTournament,
    type ListingVariant,
} from "./listingShared"
import ListingWinnerOverlay, { FINISHED_POSTER_FILTER, FINISHED_POSTER_TRANSFORM } from "./ListingWinnerOverlay"
import SuitMark from "./SuitMark"

/* ──────────────────────────────────────────────────────────────────────────
   ListingTile — one tournament in the "Pločice" (compact grid) view
   (2026-12-01, owner: with thirty announced tournaments the big cards are a
   long scroll; six small ones to a row on a desktop, two on a phone).

   A third of a `ListingCard`: the poster, a small date chip on it, then the
   name, "day · time", place, a thin capacity bar and the kotizacija. No
   rules line, no distance — the tile is for finding a tournament by
   its poster and date; everything else is one tap away.

   The chip sits on a photograph, so its colours are the same fixed literals
   `ListingCard` uses for its overlays, not theme tokens.
   ────────────────────────────────────────────────────────────────────── */

/** What the browser needs to pick the 480 px variant: the tile is at most
 *  half a phone's width and a sixth of a desktop's. */
const TILE_POSTER_SIZES = "(min-width: 80em) 17vw, (min-width: 62em) 20vw, (min-width: 48em) 25vw, (min-width: 30em) 34vw, 50vw"

/** One icon + one line of muted text, truncated. */
function TileFact({ icon, numeric = false, children }: { icon: ReactNode; numeric?: boolean; children: ReactNode }) {
    return (
        <HStack gap="1" minW="0" color="fg.muted" fontSize="2xs">
            <Box flexShrink="0" display="inline-flex">{icon}</Box>
            <Text truncate fontVariantNumeric={numeric ? "tabular-nums" : undefined}>{children}</Text>
        </HStack>
    )
}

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
    mine = false,
    followed = false,
}: {
    item: ListingTournament
    variant: ListingVariant
    /** Above the fold: load the poster eagerly. */
    priority?: boolean
    /** The viewer organised this tournament. */
    mine?: boolean
    /** The viewer follows this tournament ("Pratim"). */
    followed?: boolean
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
    const repassage = positiveAmount(item.repassagePrice)
    const when = [parts?.weekday, parts?.time].filter(Boolean).join(" · ")
    // Same rule as the list row: "0 / ∞" says nothing, so the count shows
    // once somebody has signed up or the organiser has set a cap.
    const pairs = !finished && typeof item.registeredPairs === "number"
        && (item.registeredPairs > 0 || typeof item.maxPairs === "number")
        ? `${item.registeredPairs} / ${typeof item.maxPairs === "number" ? item.maxPairs : "∞"}`
        : null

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
                // The viewer's own tournament: gold frame, as on the big card.
                // Being played right now: red pulsing frame, see `.bela-live` in index.css.
                className={status.kind === "live" ? "bela-live" : undefined}
                borderWidth={mine || status.kind === "live" ? "2px" : "1px"}
                borderColor={mine ? "gold" : "border.subtle"}
                bg="bg.panel"
                transition="border-color .15s ease, box-shadow .15s ease"
                _hover={{ borderColor: mine ? "gold" : "brand.emphasized", shadow: "card" }}
            >
                <Box position="relative" aspectRatio="1 / 1" bg="bg.subtle" overflow="hidden">
                    {/* Finished: the poster alone is muted and slightly out
                        of focus (2026-12-07, owner) — the date chip and the
                        winner's name on top of it stay sharp. */}
                    <Box
                        h="100%"
                        filter={finished ? (item.bannerUrl ? FINISHED_POSTER_FILTER : "grayscale(0.6)") : undefined}
                        transform={finished && item.bannerUrl ? FINISHED_POSTER_TRANSFORM : undefined}
                    >
                        <TilePoster item={item} priority={priority} />
                    </Box>
                    {finished && winner && <ListingWinnerOverlay winner={winner} size="tile" />}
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
                    {mine && (
                        <Text
                            position="absolute"
                            top="1.5"
                            right="1.5"
                            px="1.5"
                            py="0.5"
                            rounded="l1"
                            fontSize="2xs"
                            fontWeight="bold"
                            bg="brand.solid"
                            color="brand.contrast"
                            boxShadow="0 1px 4px rgba(42,33,26,0.28)"
                        >
                            {t("pages.tournaments.mine.badge")}
                        </Text>
                    )}
                    {followed && !mine && (
                        <Box
                            role="img"
                            aria-label={t("pages.tournaments.follow.badge")}
                            title={t("pages.tournaments.follow.badge")}
                            position="absolute"
                            top="1.5"
                            right="1.5"
                            p="1.5"
                            rounded="full"
                            bg="bg.panel"
                            color="brand.fg"
                            display="inline-flex"
                            boxShadow="0 1px 4px rgba(42,33,26,0.28)"
                        >
                            <FaBookmark size={11} />
                        </Box>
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
                    {/* A square poster (was 4:5) pays for three lines of facts
                        (2026-12-01, owner: "vidi se premalo detalja"): when,
                        where, how many pairs — then the fees. */}
                    <TileFact icon={<FiClock size={11} />} numeric>{when || "—"}</TileFact>
                    {place && <TileFact icon={<FiMapPin size={11} />}>{place}</TileFact>}
                    {/* Capacity bar, as on the big card (2026-12-05, owner).
                        Every upcoming tile draws it, an empty track included,
                        so the price lines stay level across a row. */}
                    {!finished && (
                        <HStack gap="1.5" align="center" minW="0" pt="0.5">
                            <Box flex="1" minW="0" h="4px" bg="bg.muted" rounded="full" overflow="hidden">
                                <Box
                                    h="100%"
                                    w={`${Math.round(fillRatio(item) * 100)}%`}
                                    rounded="full"
                                    bg={status.kind === "full" ? "live" : "brand.solid"}
                                    transition="width .2s ease"
                                />
                            </Box>
                            {pairs && (
                                <HStack
                                    gap="1"
                                    flexShrink="0"
                                    color="fg.muted"
                                    fontSize="2xs"
                                    fontFamily="mono"
                                    fontVariantNumeric="tabular-nums"
                                    aria-label={t("pages.tournaments.card.fillLabel")}
                                >
                                    <FiUsers size={11} />
                                    <Text>{pairs}</Text>
                                </HStack>
                            )}
                        </HStack>
                    )}
                    {/* The winner is written on the poster, not here (2026-12-07). */}
                    {finished ? null : (
                        <HStack gap="1.5" align="baseline" minW="0" mt="auto" pt="1">
                            <Text
                                fontSize="sm"
                                fontWeight="bold"
                                color={price ? "brand.fg" : "fg.muted"}
                                fontFamily={price ? "mono" : undefined}
                                fontVariantNumeric={price ? "tabular-nums" : undefined}
                                flexShrink="0"
                            >
                                {price ?? t("pages.tournaments.card.freeEntry")}
                            </Text>
                            {price && repassage && (
                                <Text fontSize="2xs" color="fg.muted" truncate>
                                    + {repassage} {t("pages.tournaments.card.repassageLabel")}
                                </Text>
                            )}
                        </HStack>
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
            <Box aspectRatio="1 / 1" />
            <Box h="104px" />
        </Box>
    )
}
