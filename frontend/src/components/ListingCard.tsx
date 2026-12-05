import { useState } from "react"
import { Box, Flex, HStack, Image, Skeleton, Text, VStack } from "@chakra-ui/react"
import { Link as RouterLink } from "react-router-dom"
import { FaBookmark } from "react-icons/fa"
import { FiClock, FiMapPin, FiNavigation, FiTarget } from "react-icons/fi"
import { useTranslation } from "../i18n"
import BrandMark from "./BrandMark"
import { formatDistanceKm } from "../utils/distance"
import { LISTING_CARD_POSTER_SIZES, posterSrcSet } from "../utils/imageUrl"
import {
    fillRatio,
    positiveAmount,
    shortLocation,
    useDateParts,
    useListingStatus,
    useRulesLine,
    useTournamentPrefetch,
    type ListingTournament,
    type ListingVariant,
    type RulesLine,
    type StatusKind,
} from "./listingShared"
import { SHORT_LANDSCAPE } from "../utils/shortLandscape"
import { SITE_DESIGN } from "../designFlagsSite"
import SuitMark from "./SuitMark"

/* ──────────────────────────────────────────────────────────────────────────
   ListingCard — one tournament in the "Mreža" (grid) view.

   Shape, top to bottom:
     · the poster fills the head of the card, with three overlays on it —
       a paper-white date tile top-left (PON / 03 / KOL), a status pill top-right,
       a start-time pill bottom-right;
     · the body carries the name and a single location line;
     · then EITHER the capacity bar (upcoming) OR the winner chip (finished);
     · and a footer rule with the kotizacija large and in the brand colour.

   The three overlays sit on a photograph, not on a themed surface, so their
   colours are fixed literals rather than semantic tokens — the same
   deliberate exception `MapPage`'s pin colours make. Everything below the
   poster is tokens only and flips with the colour mode.

   2026-10-14, art-director pass (critique P2/P3/C4/C5, `SITE_DESIGN.leanCards`):
   subtraction. The start time moves INTO the date tile as its fourth line,
   so the time pill goes; the status pill shows only for live / full ("soon"
   and "upcoming" are read off the date); none of the overlays blurs the
   poster any more (3 `backdrop-filter`s per card → 0); "Popunjenost" loses
   its label and the count sits beside the bar; the poster-less placeholder
   is flat felt with one suit mark instead of gradient + spotlight + rotated
   logo + text shadow; a finished card greys only its poster, never its text.
   Poster overlays 3 → 1 (2 while live / full). Flag off = the old card.
   ────────────────────────────────────────────────────────────────────── */

/** Scrim palette for the poster overlays. Re-valued 2026-09-21 (THEME.md
 *  rollout) to the warm THEME neutrals — still literals, still fixed in both
 *  themes. Fixed in BOTH themes on purpose:
 *  these are painted over an arbitrary photo, where `fg.muted` would go pale
 *  in dark mode and vanish against a white date tile. */
const SCRIM = {
    tile: "rgba(253,251,247,0.94)", // THEME --panel (light)
    tileShadow: "0 1px 4px rgba(42,33,26,0.28)", // THEME --ink at low alpha
    tileMuted: "#6E6152", // THEME --muted (light)
    tileInk: "#2A211A", // THEME --ink (light)
    pill: "rgba(42,33,26,0.72)", // THEME --ink (light) as a scrim
    // Lean card (2026-10-14): no blur behind the overlays any more, so the
    // tile is the opaque THEME --panel and the pill a denser ink scrim.
    tileSolid: "#FDFBF7", // THEME --panel (light)
    pillSolid: "rgba(42,33,26,0.86)", // THEME --ink (light)
    pillFg: "#FFFCF7", // THEME --on-brand
} as const

/** Dot colour inside the status pill, per status. Same fixed-literal reason
 *  as SCRIM above — the pill floats over the poster. */
const STATUS_DOT: Record<StatusKind, string> = {
    finished: "#A79E90", // THEME --muted (dark)
    live: "#E58A45", // THEME --live (dark) — a running tournament wears the live colour
    full: "#E58A45", // THEME --live (dark)
    soon: "#79C08F", // THEME --brand (dark)
    upcoming: "#DDE9DC", // THEME --brand-subtle (light) — paler than `soon` so the two stay distinguishable now both are green
}

/** Poster, or a branded name placeholder when the tournament has none. */
function Poster({ item, priority }: { item: ListingTournament; priority: boolean }) {
    const { t } = useTranslation()
    const [loaded, setLoaded] = useState(false)

    if (item.bannerUrl) {
        const poster = posterSrcSet(item.bannerUrl, LISTING_CARD_POSTER_SIZES)
        return (
            <Image
                // Fades in over the tinted box behind it (see the poster
                // container) instead of popping onto a white card. A poster
                // that is already decoded when this mounts skips the fade.
                ref={(el: HTMLImageElement | null) => { if (el?.complete) setLoaded(true) }}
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
                // The first card is the likely LCP element; everything below
                // the fold waits until it is scrolled towards.
                loading={priority ? "eager" : "lazy"}
                fetchPriority={priority ? "high" : undefined}
                decoding="async"
            />
        )
    }
    // No poster, lean card (2026-10-14, art-director pass, critique P3): flat
    // felt, the name in the heading face, one suit mark in the corner (motif
    // 2) — no gradient, spotlight, rotated logo or text shadow.
    if (SITE_DESIGN.leanCards) {
        return (
            <Flex
                position="relative"
                w="100%"
                h="100%"
                align="center"
                justify="center"
                overflow="hidden"
                bg="brand.solid"
                color="brand.contrast"
                title={t("pages.tournaments.noPoster")}
                aria-label={t("pages.tournaments.noPoster")}
            >
                <SuitMark
                    suit="leaf"
                    tone="current"
                    size={28}
                    position="absolute"
                    right="3"
                    bottom="3"
                    opacity={0.35}
                />
                <Text
                    px={{ base: "72px", md: "88px" }}
                    textAlign="center"
                    fontFamily="heading"
                    fontSize={{ base: "md", md: "lg" }}
                    fontWeight="semibold"
                    lineHeight="1.15"
                    letterSpacing="-0.015em"
                    lineClamp={3}
                    userSelect="none"
                >
                    {item.name}
                </Text>
            </Flex>
        )
    }
    // No poster: a felt-green "table" with the brand mark as a watermark and
    // the tournament name set large, so the card still reads at a glance.
    return (
        <Flex
            position="relative"
            w="100%"
            h="100%"
            align="center"
            justify="center"
            overflow="hidden"
            bg="linear-gradient(135deg, var(--chakra-colors-brand-solid), var(--chakra-colors-brand-800))"
            title={t("pages.tournaments.noPoster")}
            aria-label={t("pages.tournaments.noPoster")}
        >
            {/* Soft spotlight so the felt is not a flat fill. */}
            <Box
                position="absolute"
                inset="0"
                bg="radial-gradient(ellipse at 30% 20%, rgba(255,255,255,0.14), transparent 60%)"
                pointerEvents="none"
            />
            <BrandMark
                position="absolute"
                right={{ base: "-18px", md: "-28px" }}
                bottom={{ base: "-22px", md: "-34px" }}
                h={{ base: "120px", md: "180px" }}
                w="auto"
                opacity={0.14}
                filter="brightness(0) invert(1)"
                transform="rotate(-12deg)"
                pointerEvents="none"
            />
            <Text
                position="relative"
                // The side padding only has to clear the date chip (and its
                // mirror, to stay centred). At 120 px a 400 px card left the
                // name 160 px, and "Memorijalni turnir "Din…" was all that
                // fitted (2026-12-01, owner) — so: less padding, one size
                // down from md, and a third line before the ellipsis.
                px={{ base: "72px", md: "88px" }}
                textAlign="center"
                fontSize={{ base: "md", md: "lg" }}
                fontWeight="bold"
                lineHeight="1.15"
                letterSpacing="-0.01em"
                color="brand.contrast"
                textShadow="0 1px 2px rgba(0,0,0,0.25)"
                lineClamp={3}
                userSelect="none"
            >
                {item.name}
            </Text>
        </Flex>
    )
}

/**
 * Compact rules chip line — "1001 · Prolaz · Zvanja · Bez bele · Desno".
 * Renders `useRulesLine()`'s parts as one non-wrapping row: the target score
 * gets a small target icon and the mono/bold treatment ("prominent"), every
 * other chip is plain `fg.soft` text, and `·` separators sit between them.
 * Only the LAST chip is allowed to truncate — the row is a fixed-width slot
 * in both the card and the row, so a long trailing chip (unlikely, since
 * every label here is one short word) shrinks rather than pushing the row's
 * own overflow:hidden into clipping something in the middle instead.
 *
 * Returns null (renders nothing) when `rules` is null — see
 * `useRulesLine()` in `listingShared.ts` for when that happens (a
 * tournament with none of the four/five fields set, e.g. an older row).
 */
function RulesChipLine({ rules }: { rules: RulesLine }) {
    const chips: { text: string; mono?: boolean }[] = []
    if (rules.targetScore != null) chips.push({ text: String(rules.targetScore), mono: true })
    if (rules.endRule) chips.push({ text: rules.endRule })
    if (rules.declarations) chips.push({ text: rules.declarations })
    if (rules.bela) chips.push({ text: rules.bela })
    if (rules.direction) chips.push({ text: rules.direction })
    if (chips.length === 0) return null

    return (
        <HStack gap="1" fontSize={SITE_DESIGN.typeScale ? "11px" : "2xs"} fontWeight="medium" color="fg.soft" minW="0" overflow="hidden" wrap="nowrap">
            {rules.targetScore != null && (
                <Box flexShrink="0" display="inline-flex" color="fg.soft">
                    <FiTarget size={11} />
                </Box>
            )}
            {chips.map((chip, idx) => (
                <HStack key={idx} gap="1" minW="0" flexShrink={idx === chips.length - 1 ? "1" : "0"}>
                    {idx > 0 && (
                        <Text as="span" color="fg.subtle" flexShrink="0">
                            ·
                        </Text>
                    )}
                    <Text
                        as="span"
                        fontFamily={chip.mono ? "mono" : undefined}
                        fontVariantNumeric={chip.mono ? "tabular-nums" : undefined}
                        fontWeight={chip.mono ? "bold" : "medium"}
                        truncate={idx === chips.length - 1}
                    >
                        {chip.text}
                    </Text>
                </HStack>
            ))}
        </HStack>
    )
}

export default function ListingCard({
    item,
    variant,
    priority = false,
    mine = false,
    followed = false,
}: {
    item: ListingTournament
    variant: ListingVariant
    /** True for the first, above-the-fold card — its poster loads eagerly. */
    priority?: boolean
    /** The viewer organised this tournament: it wears a "Moj turnir" pill. */
    mine?: boolean
    /** The viewer follows this tournament ("Pratim"). */
    followed?: boolean
}) {
    const { t } = useTranslation()
    const dateParts = useDateParts()
    const listingStatus = useListingStatus()
    const rulesLine = useRulesLine()

    const parts = dateParts(item.startAt)
    const status = listingStatus(item, variant)
    const finished = variant === "finished"

    const price = positiveAmount(item.entryPrice)
    const repassage = positiveAmount(item.repassagePrice)
    const winner = (item.winnerName ?? "").trim()
    const place = shortLocation(item.location)
    const fill = fillRatio(item)
    const rules = rulesLine(item)

    // Warm the detail cache on intent, not on click: onMouseEnter covers
    // desktop hover, onPointerDown fires on the touch-down of a tap — both
    // land a few hundred ms before the navigation actually happens.
    const prefetch = useTournamentPrefetch()
    const idOrSlug = item.slug ?? item.uuid
    const warm = () => prefetch(idOrSlug, item.bannerUrl)

    return (
        <RouterLink
            to={`/turniri/${idOrSlug}`}
            onMouseEnter={warm}
            onPointerDown={warm}
            // display:flex + height:100% so the link stretches to fill its grid
            // cell. CSS Grid already stretches each cell to the tallest row
            // height, but a `display: block` <a> sizes to its own content and
            // breaks the chain — the inner Box's `h="full"` would then resolve
            // against the short link rather than the tall cell.
            style={{
                display: "flex",
                flexDirection: "column",
                height: "100%",
                textDecoration: "none",
                color: "inherit",
            }}
        >
            <Box
                // The viewer's own tournament wears a gold frame (2026-12-01,
                // owner), on top of the "Moj turnir" pill — the pill names
                // it, the frame is what the eye catches while scrolling.
                // Being played right now: red pulsing frame, see `.bela-live` in index.css.
                className={status.kind === "live" ? "group bela-live" : "group"}
                borderWidth={mine || status.kind === "live" ? "2px" : "1px"}
                borderColor={mine ? "gold" : "border.subtle"}
                rounded="l3" /* was xl */
                overflow="hidden"
                bg="bg.panel"
                shadow="card"
                h="full"
                display="flex"
                flexDirection="column"
                transition="transform .15s ease, box-shadow .15s ease, border-color .15s ease, filter .15s ease, opacity .15s ease"
                // A finished tournament is desaturated so a spectator reads
                // "this is over" before reading a single word of it. Hovering
                // restores full colour — the card is still a link worth
                // opening, and the mute must never fight legibility once the
                // user has aimed at it.
                css={finished && !SITE_DESIGN.leanCards ? { filter: "grayscale(0.55)", opacity: 0.86 } : undefined}
                _hover={{
                    shadow: "raised",
                    transform: "translateY(-2px)",
                    borderColor: mine ? "gold" : "brand.emphasized",
                    filter: "none",
                    opacity: 1,
                }}
            >
                {/* ── Poster + overlays ─────────────────────────────────── */}
                {/* SHORTER ON A PHONE (2026-09-09, user request): at 150px the
                    list showed one card and a slice of the next, so the second
                    tournament was never a thing you could read — you had to
                    scroll to find out it existed. 118px still carries the date
                    chip, the status pill, the initials and the time, which is
                    everything this band is for. Desktop keeps its height: there
                    the poster is doing real work in a grid of three. */}
                {/* Phone held sideways (2026-10-12, owner): 360–430 px of
                    height and a desktop-wide grid, so the band drops below
                    even the portrait 118 px and the title comes into view. */}
                <Box position="relative" h={{ base: "118px", md: "170px" }} overflow="hidden" bg="bg.muted"
                    css={{ [SHORT_LANDSCAPE]: { h: "96px" } }}>
                    {/* Lean card: a finished tournament greys only its
                        poster (critique C5) — the winner's name below stays
                        at full ink. Hover restores the colour as before. */}
                    {finished && SITE_DESIGN.leanCards ? (
                        <Box h="100%" filter="grayscale(0.55)" transition="filter .15s ease" _groupHover={{ filter: "none" }}>
                            <Poster item={item} priority={priority} />
                        </Box>
                    ) : (
                        <Poster item={item} priority={priority} />
                    )}

                    {mine && (
                        <Text
                            position="absolute"
                            bottom="3"
                            left="3"
                            px="2.5"
                            py="1"
                            rounded="l2"
                            fontSize="xs"
                            fontWeight="bold"
                            bg="brand.solid"
                            color="brand.contrast"
                            boxShadow={SCRIM.tileShadow}
                        >
                            {t("pages.tournaments.mine.badge")}
                        </Text>
                    )}
                    {followed && !mine && (
                        <HStack
                            position="absolute"
                            bottom="3"
                            left="3"
                            gap="1.5"
                            px="2.5"
                            py="1"
                            rounded="l2"
                            fontSize="xs"
                            fontWeight="bold"
                            bg="bg.panel"
                            color="brand.fg"
                            boxShadow={SCRIM.tileShadow}
                        >
                            <FaBookmark size={11} />
                            <Text>{t("pages.tournaments.follow.badge")}</Text>
                        </HStack>
                    )}

                    {parts && (
                        <VStack
                            position="absolute"
                            top="3"
                            left="3"
                            gap="0"
                            minW="52px"
                            px="2.5"
                            py="1.5"
                            rounded="l2" /* was lg */
                            bg={SITE_DESIGN.leanCards ? SCRIM.tileSolid : SCRIM.tile}
                            textAlign="center"
                            // A white tile needs an edge of its own: over the
                            // poster-less placeholder (a pale `bg.subtle` box)
                            // it would otherwise have no visible boundary.
                            boxShadow={SCRIM.tileShadow}
                            css={SITE_DESIGN.leanCards ? undefined : { backdropFilter: "blur(6px)" }}
                        >
                            <Text
                                fontSize={SITE_DESIGN.typeScale ? "11px" : "2xs"}
                                fontWeight="bold"
                                letterSpacing="0.12em"
                                lineHeight="1.3"
                                color={SCRIM.tileMuted}
                            >
                                {parts.weekday}
                            </Text>
                            <Text
                                fontSize="xl"
                                fontWeight="bold"
                                fontFamily="mono"
                                fontVariantNumeric="tabular-nums"
                                lineHeight="1.05"
                                letterSpacing="-0.03em"
                                color={SCRIM.tileInk}
                            >
                                {parts.day}
                            </Text>
                            <Text
                                fontSize={SITE_DESIGN.typeScale ? "11px" : "2xs"}
                                fontWeight="bold"
                                letterSpacing="0.12em"
                                lineHeight="1.3"
                                color="brand.solid"
                            >
                                {parts.month}
                            </Text>
                            {/* Lean card: the start time is the tile's fourth
                                line — the pill that carried it is gone. */}
                            {SITE_DESIGN.leanCards && parts.time && (
                                <Text
                                    mt="1"
                                    pt="1"
                                    w="full"
                                    borderTopWidth="1px"
                                    borderColor="rgba(42,33,26,0.14)" // THEME --ink at low alpha, fixed like SCRIM
                                    fontSize="11px"
                                    fontWeight="semibold"
                                    fontFamily="mono"
                                    fontVariantNumeric="tabular-nums"
                                    lineHeight="1.2"
                                    color={SCRIM.tileInk}
                                >
                                    {parts.time}
                                </Text>
                            )}
                        </VStack>
                    )}

                    {SITE_DESIGN.leanCards ? (
                        /* Lean card: status only when it adds something the
                           date cannot say — running, or full. One dot, for
                           live only (critique C4). */
                        (status.kind === "live" || status.kind === "full") && (
                            <HStack
                                position="absolute"
                                top="3"
                                right="3"
                                gap="1.5"
                                px="2.5"
                                py="1"
                                rounded="full"
                                bg={SCRIM.pillSolid}
                                color={SCRIM.pillFg}
                            >
                                {status.kind === "live" && (
                                    <Box w="6px" h="6px" rounded="full" bg={STATUS_DOT.live} flexShrink="0" />
                                )}
                                <Text fontSize="11px" fontWeight="bold" letterSpacing="0.04em" whiteSpace="nowrap">
                                    {status.label}
                                </Text>
                            </HStack>
                        )
                    ) : (
                        <HStack
                            position="absolute"
                            top="3"
                            right="3"
                            gap="1.5"
                            px="2.5"
                            py="1"
                            rounded="full"
                            bg={SCRIM.pill}
                            color={SCRIM.pillFg}
                            css={{ backdropFilter: "blur(6px)" }}
                        >
                            <Box w="6px" h="6px" rounded="full" bg={STATUS_DOT[status.kind]} flexShrink="0" />
                            <Text fontSize="11px" /* was 2xs */ fontWeight="bold" letterSpacing="0.04em" whiteSpace="nowrap">
                                {status.label}
                            </Text>
                        </HStack>
                    )}

                    {!SITE_DESIGN.leanCards && parts?.time && (
                        <HStack
                            position="absolute"
                            bottom="3"
                            right="3"
                            gap="1.5"
                            px="2.5"
                            py="1"
                            rounded="l2" /* was md */
                            bg={SCRIM.pill}
                            color={SCRIM.pillFg}
                            css={{ backdropFilter: "blur(6px)" }}
                        >
                            <FiClock size={12} />
                            <Text
                                fontSize="sm"
                                fontWeight="bold"
                                fontFamily="mono"
                                fontVariantNumeric="tabular-nums"
                                letterSpacing="-0.02em"
                            >
                                {parts.time}
                            </Text>
                        </HStack>
                    )}
                </Box>

                {/* ── Body ──────────────────────────────────────────────── */}
                {/* Same trim below the band: `gap="3" p="4"` is 28px of air
                    per card on a screen that wants to show two of them. */}
                <VStack align="stretch" gap={{ base: "2", md: "3" }} p={{ base: "3", md: "4" }} flex="1" minW="0"
                    css={{ [SHORT_LANDSCAPE]: { gap: "2", p: "3" } }}>
                    {/* Title and location get fixed heights so a one-line and a
                        two-line name occupy the same space and every card in a
                        row lines its footer up with its neighbours. */}
                    <Box minW="0">
                        <Text
                            fontFamily="heading"
                            fontWeight="semibold"
                            fontSize={{ base: "15px", md: "md" }}
                            lineHeight="1.3"
                            letterSpacing="-0.015em"
                            css={{
                                display: "-webkit-box",
                                WebkitBoxOrient: "vertical",
                                WebkitLineClamp: 2,
                                overflow: "hidden",
                                wordBreak: "break-word",
                                height: "calc(2 * 1.3em)",
                            }}
                        >
                            {item.name}
                        </Text>
                        <HStack
                            mt="1.5"
                            h="18px"
                            gap="1.5"
                            color="fg.muted"
                            fontSize="xs"
                            minW="0"
                            overflow="hidden"
                        >
                            {place && (
                                <>
                                    <Box flexShrink="0" display="inline-flex">
                                        <FiMapPin size={12} />
                                    </Box>
                                    <Text truncate title={item.location ?? undefined}>{place}</Text>
                                </>
                            )}
                            {/* Distance belongs beside the place, not down in the
                                money row: both answer "where is this", and reading
                                them together is what decides whether to go. */}
                            {typeof item.distanceKm === "number" && (
                                <HStack gap="1" flexShrink="0" ml={place ? "auto" : undefined}>
                                    <Box flexShrink="0" display="inline-flex">
                                        <FiNavigation size={12} />
                                    </Box>
                                    <Text fontFamily="mono" fontVariantNumeric="tabular-nums">
                                        {formatDistanceKm(item.distanceKm)}
                                    </Text>
                                </HStack>
                            )}
                        </HStack>
                    </Box>

                    {/* Finished tournaments show who won; upcoming ones show how
                        many pairs are already in. The two never coexist, so they
                        share one slot and the footer stays at the same height. */}
                    {finished ? (
                        winner ? (
                            <HStack gap="2" align="center" minW="0">
                                <Text
                                    fontSize={SITE_DESIGN.typeScale ? "11px" : "2xs"}
                                    fontWeight="bold"
                                    letterSpacing="0.1em"
                                    textTransform="uppercase"
                                    color="fg.muted"
                                    flexShrink="0"
                                >
                                    {t("pages.tournaments.winnersLabel")}
                                </Text>
                                <Box
                                    px="2"
                                    py="0.5"
                                    rounded="full"
                                    bg="yellow.subtle"
                                    color="yellow.fg"
                                    fontSize="xs"
                                    fontWeight="bold"
                                    minW="0"
                                    truncate
                                >
                                    {winner}
                                </Box>
                            </HStack>
                        ) : (
                            <Text fontSize="xs" color="fg.subtle">
                                {t("pages.tournaments.card.noWinner")}
                            </Text>
                        )
                    ) : SITE_DESIGN.leanCards ? (
                        /* Lean card (critique P2): "Popunjenost" was said
                           three times — label, count, bar. Bar + count. */
                        <HStack gap="2.5" align="center">
                            <Box flex="1" h="6px" bg="bg.muted" rounded="full" overflow="hidden">
                                <Box
                                    h="100%"
                                    w={`${Math.round(fill * 100)}%`}
                                    rounded="full"
                                    bg={status.kind === "full" ? "live" : "brand.solid"}
                                    transition="width .2s ease"
                                />
                            </Box>
                            <Text
                                textStyle="numericSm"
                                fontSize="xs"
                                color="fg.soft"
                                flexShrink="0"
                                aria-label={t("pages.tournaments.card.fillLabel")}
                            >
                                {item.registeredPairs ?? 0}
                                {typeof item.maxPairs === "number" ? ` / ${item.maxPairs}` : " / ∞"}
                            </Text>
                        </HStack>
                    ) : (
                        <Box>
                            <Flex justify="space-between" align="baseline" mb="1.5">
                                <Text fontSize="xs" color="fg.muted" fontWeight="medium">
                                    {t("pages.tournaments.card.fillLabel")}
                                </Text>
                                <Text textStyle="mono" fontFamily="mono" fontVariantNumeric="tabular-nums" fontSize="xs">
                                    {item.registeredPairs ?? 0}
                                    {typeof item.maxPairs === "number" ? ` / ${item.maxPairs}` : " / ∞"}
                                </Text>
                            </Flex>
                            <Box h="6px" bg="bg.muted" rounded="full" overflow="hidden">
                                <Box
                                    h="100%"
                                    w={`${Math.round(fill * 100)}%`}
                                    rounded="full"
                                    bg={status.kind === "full" ? "live" : "brand.solid"}
                                    transition="width .2s ease"
                                />
                            </Box>
                        </Box>
                    )}

                    {/* Game-rules chip line — below the capacity bar / winner
                        chip, above the kotizacija footer (2026-09-22, owner
                        placement). Absent entirely on older tournaments with
                        none of the underlying fields set — see
                        `useRulesLine()`. */}
                    {rules && <RulesChipLine rules={rules} />}

                    {/* ── Footer: kotizacija, large and in the brand colour ── */}
                    <Flex
                        align="baseline"
                        gap="2"
                        wrap="wrap"
                        rowGap="1"
                        pt="3"
                        mt="auto"
                        borderTopWidth="1px"
                        borderColor="border.subtle"
                        minW="0"
                    >
                        {price ? (
                            <HStack gap="1.5" align="baseline" minW="0">
                                <Text
                                    fontSize="lg"
                                    fontWeight="bold"
                                    fontFamily="mono"
                                    fontVariantNumeric="tabular-nums"
                                    color="brand.fg"
                                    letterSpacing="-0.02em"
                                >
                                    {price}
                                </Text>
                                <Text fontSize={SITE_DESIGN.typeScale ? "11px" : "2xs"} color="fg.muted" fontWeight="medium">
                                    {t("pages.tournaments.card.entryFeeLabel")}
                                </Text>
                            </HStack>
                        ) : (
                            <Text fontSize="sm" color="fg.muted" fontWeight="medium">
                                {t("pages.tournaments.card.freeEntry")}
                            </Text>
                        )}

                        {repassage && (
                            <>
                                <Text as="span" color="fg.subtle" fontSize="sm">/</Text>
                                <HStack gap="1.5" align="baseline" minW="0">
                                    <Text
                                        fontSize="sm"
                                        fontWeight="bold"
                                        fontFamily="mono"
                                        fontVariantNumeric="tabular-nums"
                                        color="fg.soft"
                                    >
                                        {repassage}
                                    </Text>
                                    <Text fontSize={SITE_DESIGN.typeScale ? "11px" : "2xs"} color="fg.muted" fontWeight="medium">
                                        {t("pages.tournaments.card.repassageLabel")}
                                    </Text>
                                </HStack>
                            </>
                        )}

                    </Flex>
                </VStack>
            </Box>
        </RouterLink>
    )
}

/** Loading skeleton with the card's silhouette, so the grid doesn't jump. */
export function ListingCardSkeleton() {
    return (
        <Box
            borderWidth="1px"
            borderColor="border.subtle"
            rounded="l3" /* was xl */
            overflow="hidden"
            bg="bg.panel"
        >
            <Skeleton h={{ base: SITE_DESIGN.leanCards ? "118px" : "150px", md: "170px" }} css={{ [SHORT_LANDSCAPE]: { h: "96px" } }} />
            <VStack align="stretch" gap="3" p="4">
                <Skeleton h="4" w="75%" />
                <Skeleton h="3" w="45%" />
                <Skeleton h="2" w="100%" />
                <Skeleton h="5" w="35%" />
            </VStack>
        </Box>
    )
}
