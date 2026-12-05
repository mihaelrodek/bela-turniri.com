import { Badge, Box, HStack, Text, VStack } from "@chakra-ui/react"
import { Link as RouterLink } from "react-router-dom"
import { FaBookmark } from "react-icons/fa"
import { FiAward, FiChevronRight, FiClock, FiMapPin, FiNavigation, FiTarget, FiUsers } from "react-icons/fi"
import { useTranslation } from "../i18n"
import { formatDistanceKm } from "../utils/distance"
import { DateTile, Meta } from "./rowPrimitives"
import {
    positiveAmount,
    shortLocation,
    useDateParts,
    useListingStatus,
    useRulesLine,
    useTournamentPrefetch,
    type ListingTournament,
    type ListingVariant,
    type RulesLine,
} from "./listingShared"

/**
 * Compact rules chip line, row flavour — same parts as `ListingCard`'s
 * `RulesChipLine` (`useRulesLine()` in `listingShared.ts`), but the whole
 * line truncates as ONE unit (`truncate` + `minW="0"` on the wrapping Text)
 * instead of only the last chip: a list row is one line tall and has far
 * less width to spend than a card, especially on a 360px phone, so the row
 * would rather clip the whole tail ("1001 · Prolaz · Zvan…") than fight to
 * keep every chip's separator visible.
 */
function RulesChipLine({ rules }: { rules: RulesLine }) {
    // Target score stays its own flex-fixed, bold-mono span (same emphasis
    // as the card); everything else joins into one truncating tail so the
    // row clips gracefully as a unit instead of per-chip.
    const rest: string[] = []
    if (rules.endRule) rest.push(rules.endRule)
    if (rules.declarations) rest.push(rules.declarations)
    if (rules.bela) rest.push(rules.bela)
    if (rules.direction) rest.push(rules.direction)
    if (rules.targetScore == null && rest.length === 0) return null

    return (
        <HStack gap="1" fontSize="11px" /* was 2xs */ fontWeight="medium" color="fg.soft" minW="0">
            {rules.targetScore != null && (
                <>
                    <Box flexShrink="0" display="inline-flex" color="fg.soft">
                        <FiTarget size={11} />
                    </Box>
                    <Text
                        as="span"
                        flexShrink="0"
                        fontFamily="mono"
                        fontVariantNumeric="tabular-nums"
                        fontWeight="bold"
                    >
                        {rules.targetScore}
                    </Text>
                </>
            )}
            {rest.length > 0 && (
                <Text as="span" minW="0" truncate>
                    {rules.targetScore != null ? "· " : ""}
                    {rest.join(" · ")}
                </Text>
            )}
        </HStack>
    )
}

/* ──────────────────────────────────────────────────────────────────────────
   ListingRow — one tournament in the "Popis" (list) view.

   Same facts as the grid card, one row tall. The card spends most of its
   height on a poster; when you are scanning twenty tournaments for a date and
   a price, the poster is the one thing you do not need, so the row drops it
   and keeps the date tile, the name, the meta line and the kotizacija.

   The layout is deliberately the same skeleton as `CalendarEventRow` — date
   tile, then a two-line body, then the numbers pinned right on md+ — so the
   calendar's agenda and this list read as the same object rendered twice
   rather than two different components that happen to show tournaments.
   ────────────────────────────────────────────────────────────────────── */

export default function ListingRow({
    item,
    variant,
    mine = false,
    followed = false,
}: {
    item: ListingTournament
    variant: ListingVariant
    /** The viewer organised this tournament. */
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
    const rules = rulesLine(item)
    const showStatus = status.label !== t("pages.tournaments.badge.upcoming")

    const prefetch = useTournamentPrefetch()
    const idOrSlug = item.slug ?? item.uuid
    const warm = () => prefetch(idOrSlug)

    return (
        <RouterLink
            to={`/turniri/${idOrSlug}`}
            onMouseEnter={warm}
            onPointerDown={warm}
            style={{ display: "block", textDecoration: "none", color: "inherit" }}
        >
            <HStack
                align="stretch"
                gap="3"
                px="3"
                py="2.5"
                rounded="l3" /* was xl */
                // Being played right now: red pulsing frame, see `.bela-live` in index.css.
                className={status.kind === "live" ? "bela-live" : undefined}
                borderWidth={mine || status.kind === "live" ? "2px" : "1px"}
                borderColor={mine ? "gold" : "border.subtle"}
                bg="bg.panel"
                opacity={finished ? 0.78 : 1}
                transition="border-color .15s ease, box-shadow .15s ease, opacity .15s ease"
                _hover={{ borderColor: mine ? "gold" : "brand.emphasized", shadow: "card", opacity: 1 }}
            >
                {/* Date tile — themed rather than white-on-poster: the row has
                    no image behind it, so it uses surface tokens and follows
                    the colour mode. Shared with the calendar agenda; see
                    components/rowPrimitives.tsx. */}
                <DateTile
                    weekday={parts?.weekday ?? "—"}
                    day={parts?.day ?? "—"}
                    month={parts?.month || undefined}
                    accent={!finished}
                />

                <VStack align="stretch" gap="1" flex="1" minW="0" justify="center">
                    <HStack gap="2" align="center" minW="0">
                        <Text
                            fontFamily="heading"
                            fontWeight="semibold"
                            letterSpacing="-0.015em"
                            fontSize={{ base: "sm", md: "md" }}
                            lineHeight="short"
                            minW="0"
                            truncate
                        >
                            {item.name}
                        </Text>
                        {/* Right after the name, not pushed to the far end of
                            the row (2026-12-01, owner): out there it sat at a
                            different x on every row, wherever the price column
                            happened to start, and read as a stray label. The
                            plain "Nadolazeći" fallback is not shown at all —
                            in the upcoming list it says nothing the list does
                            not; a countdown, "U tijeku" or "Popunjeno" does. */}
                        {mine && (
                            <Badge size="sm" variant="solid" colorPalette="brand" flexShrink="0">
                                {t("pages.tournaments.mine.badge")}
                            </Badge>
                        )}
                        {followed && !mine && (
                            <Box
                                as="span"
                                role="img"
                                aria-label={t("pages.tournaments.follow.badge")}
                                title={t("pages.tournaments.follow.badge")}
                                color="brand.fg"
                                display="inline-flex"
                                flexShrink="0"
                            >
                                <FaBookmark size={12} />
                            </Box>
                        )}
                        {showStatus && <Badge
                            size="sm"
                            variant="subtle"
                            colorPalette={
                                status.kind === "finished"
                                    ? "gray"
                                    : status.kind === "full" || status.kind === "live"
                                        ? "orange"
                                        : "brand"
                            }
                            flexShrink="0"
                            display={{ base: "none", sm: "inline-flex" }}
                        >
                            {status.label}
                        </Badge>}
                    </HStack>

                    <HStack gap="3" rowGap="1" wrap="wrap" fontSize="xs" minW="0">
                        {parts?.time && <Meta icon={<FiClock size={12} />} numeric>{parts.time}</Meta>}
                        {place && <Meta icon={<FiMapPin size={12} />}>{place}</Meta>}
                        {typeof item.distanceKm === "number" && (
                            <Meta icon={<FiNavigation size={12} />} numeric>
                                {formatDistanceKm(item.distanceKm)}
                            </Meta>
                        )}
                        {finished && winner && (
                            <HStack gap="1" color="yellow.fg" fontWeight="semibold" minW="0">
                                <FiAward size={12} />
                                <Text truncate>{winner}</Text>
                            </HStack>
                        )}
                        {/* "0 / ∞" is two facts that are both "nothing yet":
                            the count appears once somebody has signed up or
                            the organiser has set a cap. */}
                        {!finished && typeof item.registeredPairs === "number"
                            && (item.registeredPairs > 0 || typeof item.maxPairs === "number") && (
                            <Meta icon={<FiUsers size={12} />} numeric>
                                {item.registeredPairs}
                                {typeof item.maxPairs === "number" ? ` / ${item.maxPairs}` : " / ∞"}
                            </Meta>
                        )}
                        {/* Phone: the kotizacija folds onto the meta line, the
                            only place a 390px row still has room for it. On md+
                            it moves to its own right-hand column, where the
                            repasaž fits under it too. */}
                        <HStack
                            gap="1"
                            color={price ? "brand.fg" : "fg.muted"}
                            fontWeight="bold"
                            display={{ base: "flex", md: "none" }}
                        >
                            <Text
                                fontFamily={price ? "mono" : undefined}
                                fontVariantNumeric={price ? "tabular-nums" : undefined}
                            >
                                {price ?? t("pages.tournaments.card.freeEntry")}
                            </Text>
                        </HStack>
                    </HStack>

                    {/* Game-rules chip line — its own line under the meta row
                        (2026-09-22). Absent entirely when the tournament has
                        none of the underlying fields set — see
                        `useRulesLine()` in `listingShared.ts`. */}
                    {rules && <RulesChipLine rules={rules} />}
                </VStack>

                {/* Desktop: kotizacija anchored opposite the title, so the eye
                    can run straight down the price column. */}
                <VStack
                    align="end"
                    justify="center"
                    gap="0"
                    flexShrink="0"
                    pl="2"
                    // One width for every row, so the prices form a column.
                    minW="136px"
                    display={{ base: "none", md: "flex" }}
                >
                    {price ? (
                        <>
                            <HStack gap="1" align="baseline">
                                <Text
                                    fontSize="md"
                                    fontWeight="bold"
                                    fontFamily="mono"
                                    fontVariantNumeric="tabular-nums"
                                    color="brand.fg"
                                    letterSpacing="-0.02em"
                                >
                                    {price}
                                </Text>
                                <Text fontSize="11px" /* was 2xs */ color="fg.muted" fontWeight="medium">
                                    {t("pages.tournaments.card.entryFeeLabel")}
                                </Text>
                            </HStack>
                            {/* The two fees are labelled separately rather than
                                summed into "30€ + 10€ kotizacija", which read as
                                if the repasaž were part of the entry fee. */}
                            {repassage && (
                                <HStack gap="1" align="baseline">
                                    <Text
                                        fontSize="xs"
                                        fontWeight="semibold"
                                        fontFamily="mono"
                                        fontVariantNumeric="tabular-nums"
                                        color="fg.soft"
                                    >
                                        + {repassage}
                                    </Text>
                                    <Text fontSize="11px" /* was 2xs */ color="fg.muted" fontWeight="medium">
                                        {t("pages.tournaments.card.repassageLabel")}
                                    </Text>
                                </HStack>
                            )}
                        </>
                    ) : (
                        <Text fontSize="xs" color="fg.muted" fontWeight="medium">
                            {t("pages.tournaments.card.freeEntry")}
                        </Text>
                    )}
                </VStack>

                <Box as="span" color="fg.subtle" alignSelf="center" flexShrink="0">
                    <FiChevronRight />
                </Box>
            </HStack>
        </RouterLink>
    )
}

/** Skeleton with the row's silhouette, so the list doesn't jump on load. */
export function ListingRowSkeleton() {
    return (
        <Box
            h={{ base: "72px", md: "76px" }}
            rounded="l3" /* was xl */
            borderWidth="1px"
            borderColor="border.subtle"
            bg="bg.subtle"
        />
    )
}
