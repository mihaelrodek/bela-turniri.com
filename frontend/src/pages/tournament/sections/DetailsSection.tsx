import { useMemo, useState, type ReactNode } from "react"
import { Badge, Box, Button, chakra, Dialog, Flex, HStack, Image, Portal, Text, VStack } from "@chakra-ui/react"
import {
    FiAward,
    FiCalendar,
    FiCheck,
    FiClock,
    FiDollarSign,
    FiExternalLink,
    FiFlag,
    FiGift,
    FiInfo,
    FiMapPin,
    FiMaximize2,
    FiPhone,
    FiRotateCcw,
    FiRotateCw,
    FiSettings,
    FiUser,
    FiUsers,
    FiX,
} from "react-icons/fi"
import { FaTrophy } from "react-icons/fa"
import ContactActions from "../../../components/ContactActions"

import DetailTile from "../../../components/DetailTile"
import TournamentQrCard from "../../../components/TournamentQrCard"
import { MEDALS } from "../../../components/medals"
import { useTranslation } from "../../../i18n"
import { formatAmount, formatDate, formatTime } from "../../../utils/format"
import { DETAIL_POSTER_SIZES, posterSrcSet } from "../../../utils/imageUrl"
import type { TournamentDetails } from "../../../types/tournaments"
import { TABLET } from "../../../utils/tablet"
import { SITE_DESIGN } from "../../../designFlagsSite"

/** Terse euro amount with an em-dash placeholder — the tiles never render blank. */
const fmtMoney = (n?: number | null) => formatAmount(n) ?? "—"

/**
 * "Detalji", read mode: the poster, the QR card and every factual tile.
 *
 * Three blocks in ONE grid rather than three nested flex columns, because
 * their order has to change between breakpoints and grid areas express that
 * without duplicating any markup:
 *
 *   • `poster` — the plakat, framed.
 *   • `qr`     — the scannable code + save.
 *   • `info`   — everything factual.
 *
 * Desktop (xl+, i.e. once the 244px sidebar plus a 264px media column still
 * leave the facts a readable measure) is a narrow media column carrying
 * poster-over-QR beside a wide information column.
 *
 * Phones (under `md`, 2026-12-02, owner: the full-width plakat filled the
 * whole first screen and the facts started a scroll away) get the poster as
 * a 200 px strip cut from its top, then the facts, then the QR; a tap on the
 * strip opens the whole poster over the page. A thumbnail beside a "kad i
 * gdje" block was tried the same day and dropped — it repeated the tiles.
 * Between `md` and `xl` it is one column with the poster shown whole.
 *
 * Without a poster the `poster` area is dropped from the template entirely
 * (rather than left empty, which would still cost a row gap and push the QR
 * out of alignment with the top of the information column).
 */
export default function DetailsSection({
    t,
    pairCount,
}: {
    t: TournamentDetails
    /** Registered pairs — the numerator of the "parovi" tile. */
    pairCount: number
}) {
    const { t: tr } = useTranslation()

    // Same URL the listing card and the hover preload use (both come from
    // `TournamentMapper.publicUrl`) — same `srcSet`/`sizes` pair too, via
    // `DETAIL_POSTER_SIZES`, so a hover-warmed cache entry actually matches
    // what this `<img>` requests instead of triggering a second fetch.
    const poster = useMemo(() => posterSrcSet(t.bannerUrl, DETAIL_POSTER_SIZES), [t.bannerUrl])
    const [posterOpen, setPosterOpen] = useState(false)

    /* Nagradni fond — type badge plus the three medal places. Memoised so a
       poll tick that leaves the reward fields untouched doesn't rebuild the
       three-row breakdown. */
    const rewardPlaces = useMemo(() => {
        if (!t.rewardType) return null
        const isPercent = t.rewardType === "PERCENTAGE"
        const fmt = (n: number | null | undefined) => (isPercent ? `${n ?? 0}%` : fmtMoney(n))
        return {
            isPercent,
            places: [
                // Medal metals from the one shared podium palette
                // (components/TournamentResultsCard) — gold / silver / bronze
                // read as themselves in both themes and have no sensible
                // semantic-token equivalent.
                { place: tr("tournament.place.first"), color: MEDALS[0], value: fmt(t.rewardFirst) },
                { place: tr("tournament.place.second"), color: MEDALS[1], value: fmt(t.rewardSecond) },
                { place: tr("tournament.place.third"), color: MEDALS[2], value: fmt(t.rewardThird) },
            ],
        }
    }, [t.rewardType, t.rewardFirst, t.rewardSecond, t.rewardThird, tr])

    // Tiles in the money row: igra se do + repasaž do always, the prices
    // only when set.
    // Parovi + repasaž do, plus each price that is set.
    const moneyTileCount =
        2 +
        (typeof t.entryPrice === "number" ? 1 : 0) +
        (typeof t.repassagePrice === "number" ? 1 : 0) +
        (typeof t.repassageSecondPrice === "number" ? 1 : 0)

    return (
        <Box
            display="grid"
            alignItems="start"
            gap={{ base: "4", xl: "5" }}
            gridTemplateColumns={{
                base: "minmax(0, 1fr)",
                xl: "264px minmax(0, 1fr)",
            }}
            gridTemplateAreas={
                t.bannerUrl
                    ? {
                        base: `"poster" "info" "qr"`,
                        xl: `"poster info" "qr info"`,
                    }
                    : {
                        base: `"info" "qr"`,
                        xl: `"qr info"`,
                    }
            }
            // 2026-10-29, owner: tablet = the facts (and prices) on the left,
            // poster + QR card on the right. `auto 1fr` keeps the QR card
            // right under the poster while the fact list runs long.
            css={{
                [TABLET]: {
                    gap: "6",
                    gridTemplateColumns: "minmax(0, 3fr) minmax(0, 2fr)",
                    gridTemplateRows: t.bannerUrl ? "auto 1fr" : "auto",
                    gridTemplateAreas: t.bannerUrl ? `"info poster" "info qr"` : `"info qr"`,
                },
            }}
        >
            {/* ── Plakat ──
                The <img> sizes itself from its own aspect ratio (`w`/`h` auto,
                capped by maxW/maxH) instead of being stretched into a
                fixed-height strip, so a portrait A3 poster and a landscape
                banner are both shown whole. */}
            {t.bannerUrl && (
                <chakra.button
                    type="button"
                    gridArea="poster"
                    position="relative"
                    rounded="l3" /* was xl */
                    overflow="hidden"
                    borderWidth="1px"
                    borderColor="border.subtle"
                    bg="bg.subtle"
                    shadow="card"
                    display="flex"
                    justifyContent="center"
                    p="0"
                    // A button only where it is a thumbnail: from md up the
                    // poster is already shown whole.
                    cursor={{ base: "zoom-in", md: "default" }}
                    pointerEvents={{ base: "auto", md: "none" }}
                    aria-label={tr("tournament.poster.open")}
                    onClick={() => setPosterOpen(true)}
                    _focusVisible={{ outline: "2px solid", outlineColor: "brand.focusRing", outlineOffset: "2px" }}
                >
                    <Image
                        src={poster?.src ?? t.bannerUrl}
                        srcSet={poster?.srcSet}
                        sizes={poster?.srcSet ? poster.sizes : undefined}
                        alt={t.name}
                        display="block"
                        // Phone: a full-width strip 200 px tall, cropped
                        // from the top where a plakat carries its title.
                        w={{ base: "full", md: "auto" }}
                        h={{ base: "200px", md: "auto" }}
                        maxW="full"
                        maxH={{ base: "none", md: "56vh", xl: "70vh" }}
                        objectFit={{ base: "cover", md: "contain" }}
                        objectPosition="top"
                        draggable={false}
                        // This IS the detail page's LCP element on most
                        // tournaments — eager (default) load, high priority,
                        // async decode so it never blocks the main thread.
                        fetchPriority="high"
                        decoding="async"
                    />
                    {/* The strip fades out where it is cut, and says so. */}
                    <Flex
                        aria-hidden="true"
                        display={{ base: "flex", md: "none" }}
                        position="absolute"
                        insetX="0"
                        bottom="0"
                        h="72px"
                        align="end"
                        justify="center"
                        pb="2.5"
                        bgGradient="to-t"
                        gradientFrom="blackAlpha.800"
                        gradientTo="transparent"
                    >
                        <HStack
                            gap="1.5"
                            px="3"
                            py="1.5"
                            rounded="full"
                            bg="blackAlpha.700"
                            color="white"
                            fontSize="sm"
                            fontWeight="semibold"
                        >
                            <FiMaximize2 size={13} />
                            <Text>{tr("tournament.poster.open")}</Text>
                        </HStack>
                    </Flex>
                </chakra.button>
            )}

            {t.bannerUrl && (
                <Dialog.Root
                    open={posterOpen}
                    onOpenChange={(e) => setPosterOpen(e.open)}
                    placement="center"
                    size="full"
                >
                    <Portal>
                        <Dialog.Backdrop bg="blackAlpha.800" />
                        <Dialog.Positioner>
                            {/* The whole sheet closes it: there is nothing
                                else on it to tap. */}
                            <Dialog.Content
                                bg="transparent"
                                shadow="none"
                                display="flex"
                                alignItems="center"
                                justifyContent="center"
                                p="3"
                                aria-label={t.name}
                                onClick={() => setPosterOpen(false)}
                            >
                                <Image
                                    src={t.bannerUrl}
                                    alt={t.name}
                                    maxW="full"
                                    maxH="calc(100dvh - 24px)"
                                    objectFit="contain"
                                    rounded="l2"
                                    draggable={false}
                                />
                                <Dialog.CloseTrigger asChild>
                                    <chakra.button
                                        type="button"
                                        position="fixed"
                                        top="calc(env(safe-area-inset-top, 0px) + 12px)"
                                        insetEnd="12px"
                                        w="40px"
                                        h="40px"
                                        rounded="full"
                                        bg="blackAlpha.700"
                                        color="white"
                                        display="flex"
                                        alignItems="center"
                                        justifyContent="center"
                                        aria-label={tr("common.close")}
                                    >
                                        <FiX size={20} />
                                    </chakra.button>
                                </Dialog.CloseTrigger>
                            </Dialog.Content>
                        </Dialog.Positioner>
                    </Portal>
                </Dialog.Root>
            )}

            {/* ── QR kod ──
                Server-rendered PNG with the app mark in the middle; the dialog
                behind the sidebar's QR button still exists for "put it on the
                projector", but the code itself no longer hides behind a click. */}
            <Box gridArea="qr">
                <TournamentQrCard
                    tournamentUuid={t.uuid}
                    tournamentSlug={t.slug}
                    tournamentName={t.name}
                />
            </Box>

            {/* ── Informacije ── */}
            {SITE_DESIGN.factList ? (
                <DetailsFactList t={t} pairCount={pairCount} rewardPlaces={rewardPlaces} />
            ) : (
            <VStack gridArea="info" align="stretch" gap="3" minW="0">
                {/* Identity row — who is running it and how to reach them.
                    Two equal tiles with the brand stripe. */}
                <Box
                    order={{ base: -2, md: 0 }}
                    display="grid"
                    gridTemplateColumns="repeat(2, minmax(0, 1fr))"
                    gap="3"
                >
                    <DetailTile
                        accent
                        icon={<FiUser size={13} />}
                        label={tr("tournament.tile.createdBy")}
                        value={
                            <Text lineClamp={1}>
                                {t.createdByName || tr("tournament.tile.notSpecified")}
                            </Text>
                        }
                    />
                    <DetailTile
                        accent
                        icon={<FiPhone size={13} />}
                        label={tr("tournament.tile.contact")}
                        value={
                            t.contactName || t.contactPhone ? (
                                <VStack align="stretch" gap="0.5">
                                    {t.contactName && (
                                        <Text lineClamp={1}>{t.contactName}</Text>
                                    )}
                                    {t.contactPhone && (
                                        <chakra.a
                                            href={`tel:${t.contactPhone.replace(/\s+/g, "")}`}
                                            color="blue.fg"
                                            fontSize="sm"
                                            fontWeight="medium"
                                            _hover={{ textDecoration: "underline" }}
                                        >
                                            {t.contactPhone}
                                        </chakra.a>
                                    )}
                                    {t.contactPhone && <ContactActions phone={t.contactPhone} />}
                                </VStack>
                            ) : (
                                <Text color="fg.muted" fontWeight="normal">
                                    {tr("tournament.tile.notSpecified")}
                                </Text>
                            )
                        }
                    />
                </Box>

                {/* When row — datum and vrijeme početka side by side. */}
                <Box
                    order={{ base: -2, md: 0 }}
                    display="grid"
                    gridTemplateColumns="repeat(2, minmax(0, 1fr))"
                    gap="3"
                >
                    <DetailTile
                        accent
                        icon={<FiCalendar size={13} />}
                        label={tr("tournament.tile.date")}
                        value={formatDate(t.startAt)}
                    />
                    <DetailTile
                        accent
                        icon={<FiClock size={13} />}
                        label={tr("tournament.tile.startTime")}
                        value={formatTime(t.startAt)}
                    />
                </Box>

                {/* Entry row — parovi, kotizacija, repasaž, repasaž do. One
                    track per tile that actually renders (four usually, five
                    with a second repassage), so the row never wraps an
                    orphan on desktop. Grid items stretch to equal height. */}
                <Box
                    display="grid"
                    gridTemplateColumns={{
                        base: "repeat(2, minmax(0, 1fr))",
                        md: `repeat(${moneyTileCount}, minmax(0, 1fr))`,
                    }}
                    gap="3"
                >
                    <DetailTile
                        icon={<FiUsers size={13} />}
                        label={tr("tournament.tile.pairs")}
                        value={`${pairCount} / ${typeof t.maxPairs === "number" ? t.maxPairs : "∞"}`}
                    />
                    {typeof t.entryPrice === "number" && (
                        <DetailTile
                            icon={SITE_DESIGN.typeScale ? undefined : <FiDollarSign size={13} />} /* was <FiDollarSign size={13} /> — no dollar sign next to euros */
                            label={tr("tournament.tile.entryPrice")}
                            value={fmtMoney(t.entryPrice)}
                        />
                    )}
                    {typeof t.repassagePrice === "number" && (
                        <DetailTile
                            icon={SITE_DESIGN.typeScale ? undefined : <FiDollarSign size={13} />} /* was <FiDollarSign size={13} /> — no dollar sign next to euros */
                            label={tr("tournament.tile.repassage")}
                            value={fmtMoney(t.repassagePrice)}
                        />
                    )}
                    {typeof t.repassageSecondPrice === "number" && (
                        <DetailTile
                            icon={SITE_DESIGN.typeScale ? undefined : <FiDollarSign size={13} />} /* was <FiDollarSign size={13} /> — no dollar sign next to euros */
                            label={tr("tournament.tile.repassageSecond")}
                            value={fmtMoney(t.repassageSecondPrice)}
                        />
                    )}
                    <DetailTile
                        icon={<FiRotateCcw size={13} />}
                        label={tr("tournament.tile.repassageUntil")}
                        value={
                            <Badge variant="subtle" colorPalette="blue" size="sm">
                                {t.repassageUntil === "FINALS"
                                    ? tr("tournament.repassageUntil.FINALS")
                                    : t.repassageUntil === "SEMIFINALS"
                                        ? tr("tournament.repassageUntil.SEMIFINALS")
                                        : t.repassageUntil === "FIRST_ROUND"
                                            ? tr("tournament.repassageUntil.FIRST_ROUND")
                                            : "—"}
                            </Badge>
                        }
                    />
                </Box>

                {/* Pravila — one card, one labelled item per rule, each value
                    carrying an icon that says it faster than the word:
                    check/x for zvanja and bela, a rotation arrow for the deal
                    direction. Replaces the three tiles that composed
                    "Vrijede · bela da" into one string. Fallbacks keep older
                    API responses readable. */}
                <RulesCard t={t} />

                {/* Lokacija — its own row, because the venue is the one fact
                    that carries an action next to it. */}
                {t.location && (
                    <Box
                        bg="bg.panel"
                        borderWidth="1px"
                        borderColor="border.subtle"
                        rounded="l3" /* was xl */
                        shadow="card"
                        p="4"
                        // Phone: right under the date row (2026-12-02, owner)
                        // — when and where read together; the rows above carry
                        // -2 so this -1 lands between them and the prices.
                        order={{ base: -1, md: 0 }}
                        display="flex"
                        flexDirection={{ base: "column", sm: "row" }}
                        alignItems={{ base: "stretch", sm: "center" }}
                        justifyContent="space-between"
                        gap="3"
                    >
                        <HStack gap="3" align="center" minW="0">
                            <Flex
                                w="36px"
                                h="36px"
                                rounded="l2" /* was lg */
                                bg="bg.subtle"
                                align="center"
                                justify="center"
                                color="blue.fg"
                                flexShrink={0}
                            >
                                <FiMapPin size={16} />
                            </Flex>
                            <Box minW="0">
                                <Text
                                    fontSize="11px" /* was 2xs */
                                    fontWeight="semibold"
                                    color="fg.muted"
                                    letterSpacing="wider"
                                    textTransform="uppercase"
                                >
                                    {tr("tournament.tile.location")}
                                </Text>
                                <Text fontWeight="medium">{t.location}</Text>
                            </Box>
                        </HStack>
                        <Button
                            asChild
                            size="sm"
                            variant="outline"
                            colorPalette="blue"
                            flexShrink={0}
                        >
                            <chakra.a
                                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t.location)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={tr("tournament.openInGoogleMaps")}
                            >
                                <FiExternalLink /> {tr("tournament.openInMaps")}
                            </chakra.a>
                        </Button>
                    </Box>
                )}

                {t.details && (
                    <DetailTile
                        icon={<FiInfo size={13} />}
                        emphasis
                        label={tr("tournament.tile.details")}
                        value={
                            <Text whiteSpace="pre-wrap" fontSize="sm" fontWeight="normal">
                                {t.details}
                            </Text>
                        }
                    />
                )}

                {rewardPlaces && (
                    <DetailTile
                        emphasis
                        icon={<FiGift size={13} />}
                        label={tr("tournament.tile.rewards")}
                        value={
                            <VStack align="stretch" gap="2.5">
                                <HStack>
                                    <Badge variant="subtle" colorPalette="purple" size="sm">
                                        {rewardPlaces.isPercent
                                            ? tr("tournament.reward.percentage")
                                            : tr("tournament.reward.fixed")}
                                    </Badge>
                                </HStack>
                                <Box
                                    display="grid"
                                    gridTemplateColumns={{ base: "1fr", sm: "repeat(3, minmax(0, 1fr))" }}
                                    gap="3"
                                >
                                    {rewardPlaces.places.map((p) => (
                                        <HStack
                                            key={p.place}
                                            gap="2"
                                            p="2"
                                            rounded="l2" /* was md */
                                            bg="bg.muted"
                                            minW="0"
                                        >
                                            <Box color={p.color} flexShrink={0} display="flex" alignItems="center">
                                                <FaTrophy size={20} />
                                            </Box>
                                            <Box minW="0">
                                                <Text fontSize="11px" /* was 2xs */ color="fg.muted" letterSpacing="wide" textTransform="uppercase">
                                                    {p.place}
                                                </Text>
                                                <Text fontWeight="semibold" lineHeight="short">
                                                    {p.value}
                                                </Text>
                                            </Box>
                                        </HStack>
                                    ))}
                                </Box>
                            </VStack>
                        }
                    />
                )}

                {t.additionalOptions && t.additionalOptions.length > 0 && (
                    <DetailTile
                        icon={<FiAward size={13} />}
                        label={tr("tournament.tile.additionalOptions")}
                        value={
                            <HStack wrap="wrap" gap="2">
                                {t.additionalOptions.map((opt) => (
                                    <Badge key={opt} variant="solid" colorPalette="blue">
                                        {opt}
                                    </Badge>
                                ))}
                            </HStack>
                        }
                    />
                )}
            </VStack>
            )}
        </Box>
    )
}

/* ── Fact list (2026-10-14, art-director pass, critique P1) ─────────────────
   `SITE_DESIGN.factList`: the 10–14 equal tiles (icon + VERZAL label + value,
   four with a brand stripe) gave the organiser's phone the same weight as
   the date. Now: one `title`-sized line for WHEN (date · time, mono), the
   venue under it with the map action, then a `<dl>` — label left in
   `fg.muted`, value right, mono for numbers and money, hairline
   `border.subtle` between rows, no icons, no stripes. Every fact the tiles
   carried is still here; the contact moves to the last row, as a call link.
   The free-text description and the prize breakdown follow as plain blocks
   under their own caption. */

type RewardPlaces = {
    isPercent: boolean
    places: { place: string; color: string; value: string }[]
} | null

function FactRow({ label, children, numeric }: { label: string; children: ReactNode; numeric?: boolean }) {
    return (
        <Flex
            as="div"
            justify="space-between"
            align="baseline"
            gap="4"
            py="2.5"
            borderBottomWidth="1px"
            borderColor="border.subtle"
            minW="0"
        >
            <Text as="dt" fontSize="sm" color="fg.muted" flexShrink={0}>
                {label}
            </Text>
            <Box
                as="dd"
                minW="0"
                textAlign="end"
                color="fg.ink"
                {...(numeric
                    ? { textStyle: "numericSm", fontSize: "sm" } as const
                    : { fontSize: "sm", fontWeight: "medium" } as const)}
            >
                {children}
            </Box>
        </Flex>
    )
}

function DetailsFactList({
    t,
    pairCount,
    rewardPlaces,
}: {
    t: TournamentDetails
    pairCount: number
    rewardPlaces: RewardPlaces
}) {
    const { t: tr } = useTranslation()
    const declarationsOn = t.declarationsEnabled !== false
    const belaOn = t.allowBela !== false
    const direction = t.dealDirection === "left" ? "left" : "right"
    const repassageUntil =
        t.repassageUntil === "FINALS"
            ? tr("tournament.repassageUntil.FINALS")
            : t.repassageUntil === "SEMIFINALS"
                ? tr("tournament.repassageUntil.SEMIFINALS")
                : t.repassageUntil === "FIRST_ROUND"
                    ? tr("tournament.repassageUntil.FIRST_ROUND")
                    : "—"

    return (
        <VStack gridArea="info" align="stretch" gap={{ base: "5", md: "6" }} minW="0">
            {/* WHEN — the one fact everyone came for, at title weight. The
                labels stay for screen readers. */}
            <Box>
                <Text
                    fontFamily="mono"
                    fontVariantNumeric="tabular-nums"
                    fontWeight="semibold"
                    fontSize={{ base: "xl", md: "2xl" }}
                    lineHeight="1.15"
                    letterSpacing="-0.02em"
                    color="fg.ink"
                >
                    <chakra.span srOnly>{tr("tournament.tile.date")}: </chakra.span>
                    {formatDate(t.startAt)}
                    <chakra.span color="fg.subtle" aria-hidden="true">{" · "}</chakra.span>
                    <chakra.span srOnly>{tr("tournament.tile.startTime")}: </chakra.span>
                    {formatTime(t.startAt)}
                </Text>
                {t.location && (
                    <Flex
                        mt="2"
                        gap="3"
                        align={{ base: "stretch", sm: "center" }}
                        direction={{ base: "column", sm: "row" }}
                        justify="space-between"
                    >
                        <Text fontSize="md" color="fg.soft" minW="0">
                            <chakra.span srOnly>{tr("tournament.tile.location")}: </chakra.span>
                            {t.location}
                        </Text>
                        <Button asChild size="sm" variant="outline" colorPalette="blue" flexShrink={0}>
                            <chakra.a
                                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t.location)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={tr("tournament.openInGoogleMaps")}
                            >
                                <FiExternalLink /> {tr("tournament.openInMaps")}
                            </chakra.a>
                        </Button>
                    </Flex>
                )}
            </Box>

            <chakra.dl borderTopWidth="1px" borderColor="border.subtle" m="0">
                <FactRow label={tr("tournament.tile.createdBy")}>
                    <Text lineClamp={1}>{t.createdByName || tr("tournament.tile.notSpecified")}</Text>
                </FactRow>
                <FactRow label={tr("tournament.tile.pairs")} numeric>
                    {`${pairCount} / ${typeof t.maxPairs === "number" ? t.maxPairs : "∞"}`}
                </FactRow>
                {typeof t.entryPrice === "number" && (
                    <FactRow label={tr("tournament.tile.entryPrice")} numeric>
                        {fmtMoney(t.entryPrice)}
                    </FactRow>
                )}
                {typeof t.repassagePrice === "number" && (
                    <FactRow label={tr("tournament.tile.repassage")} numeric>
                        {fmtMoney(t.repassagePrice)}
                    </FactRow>
                )}
                {typeof t.repassageSecondPrice === "number" && (
                    <FactRow label={tr("tournament.tile.repassageSecond")} numeric>
                        {fmtMoney(t.repassageSecondPrice)}
                    </FactRow>
                )}
                <FactRow label={tr("tournament.tile.repassageUntil")}>{repassageUntil}</FactRow>
                <FactRow label={tr("tournament.tile.targetScore")} numeric>
                    {String(t.targetScore ?? 1001)}
                </FactRow>
                <FactRow label={tr("tournament.tile.gameEndRule")}>
                    {tr(`tournament.rule.end.${t.gameEndRule === "dosta" ? "dosta" : "prolaz"}`)}
                </FactRow>
                <FactRow label={tr("tournament.tile.declarations")}>
                    {declarationsOn
                        ? tr("tournament.rule.declarations.enabled")
                        : tr("tournament.rule.declarations.off")}
                </FactRow>
                {/* Bela is a question only when zvanja are off — same rule as
                    the tile grid. */}
                {!declarationsOn && (
                    <FactRow label={tr("tournament.tile.bela")}>
                        {tr(belaOn ? "tournament.rule.belaCounts" : "tournament.rule.belaOff")}
                    </FactRow>
                )}
                <FactRow label={tr("tournament.tile.dealDirection")}>
                    {tr(`tournament.rule.direction.${direction}`)}
                </FactRow>
                {t.additionalOptions && t.additionalOptions.length > 0 && (
                    <FactRow label={tr("tournament.tile.additionalOptions")}>
                        {t.additionalOptions.join(" · ")}
                    </FactRow>
                )}
                <FactRow label={tr("tournament.tile.contact")}>
                    {t.contactName || t.contactPhone ? (
                        <Flex direction="column" align="end" gap="0.5">
                            {t.contactName && <Text lineClamp={1}>{t.contactName}</Text>}
                            {t.contactPhone && (
                                <chakra.a
                                    href={`tel:${t.contactPhone.replace(/\s+/g, "")}`}
                                    color="blue.fg"
                                    fontFamily="mono"
                                    fontVariantNumeric="tabular-nums"
                                    _hover={{ textDecoration: "underline" }}
                                >
                                    {t.contactPhone}
                                </chakra.a>
                            )}
                            {t.contactPhone && <ContactActions phone={t.contactPhone} justify="flex-end" />}
                        </Flex>
                    ) : (
                        <Text as="span" color="fg.muted" fontWeight="normal">
                            {tr("tournament.tile.notSpecified")}
                        </Text>
                    )}
                </FactRow>
            </chakra.dl>

            {rewardPlaces && (
                <Box>
                    <Text textStyle="caption" color="fg.muted" mb="1">
                        {tr("tournament.tile.rewards")}
                        <chakra.span textTransform="none" letterSpacing="0" fontWeight="medium">
                            {" · "}
                            {rewardPlaces.isPercent
                                ? tr("tournament.reward.percentage")
                                : tr("tournament.reward.fixed")}
                        </chakra.span>
                    </Text>
                    <chakra.dl borderTopWidth="1px" borderColor="border.subtle" m="0">
                        {rewardPlaces.places.map((p) => (
                            <FactRow
                                key={p.place}
                                numeric
                                label={p.place}
                            >
                                <HStack as="span" gap="2" justify="end">
                                    <Box as="span" color={p.color} display="inline-flex" aria-hidden="true">
                                        <FaTrophy size={13} />
                                    </Box>
                                    {p.value}
                                </HStack>
                            </FactRow>
                        ))}
                    </chakra.dl>
                </Box>
            )}

            {t.details && (
                <Box>
                    <Text textStyle="caption" color="fg.muted" mb="2">
                        {tr("tournament.tile.details")}
                    </Text>
                    <Text whiteSpace="pre-wrap" textStyle="body" color="fg.ink" maxW="65ch">
                        {t.details}
                    </Text>
                </Box>
            )}
        </VStack>
    )
}

/** One rule inside the "Pravila" card: muted label over an icon + value. */
function RuleItem({
    label,
    icon,
    iconColor,
    value,
}: {
    label: string
    icon: ReactNode
    iconColor: string
    /** Usually a string; a node lets a rule swap in a shorter label on
     *  desktop where five tiles share the row (see the zvanja-off case). */
    value: ReactNode
}) {
    return (
        <Box bg="bg.subtle" rounded="l2" /* was lg */ px="2.5" py="2.5" minW="0">
            <Text
                fontSize="11px" /* was 2xs */
                fontWeight="semibold"
                color="fg.muted"
                letterSpacing="wider"
                textTransform="uppercase"
                mb="1.5"
            >
                {label}
            </Text>
            <HStack gap="2" minW="0">
                <Flex
                    w="22px"
                    h="22px"
                    rounded="full"
                    bg="bg.panel"
                    borderWidth="1px"
                    borderColor="border.subtle"
                    align="center"
                    justify="center"
                    color={iconColor}
                    flexShrink={0}
                >
                    {icon}
                </Flex>
                {/* Wraps instead of truncating: five tiles share the row on
                    desktop and "Vrijede" was being cut to "Vrije…". */}
                <Text fontWeight="medium" lineHeight="1.2" minW="0" overflowWrap="anywhere">
                    {value}
                </Text>
            </HStack>
        </Box>
    )
}

/**
 * "Pravila" — how the tables play: igra se do, igra se na, zvanja, bela,
 * smjer kartanja.
 * Yes/no rules get a check or a cross so they read at a glance; the deal
 * direction gets the matching rotation arrow (↻ desno, ↺ lijevo).
 */
function RulesCard({ t }: { t: TournamentDetails }) {
    const { t: tr } = useTranslation()
    const declarationsOn = t.declarationsEnabled !== false
    const belaOn = t.allowBela !== false
    const direction = t.dealDirection === "left" ? "left" : "right"
    const yesColor = "teal.fg"
    const noColor = "red.fg"

    return (
        <Box
            bg="bg.panel"
            borderWidth="1px"
            borderColor="border.subtle"
            rounded="l3" /* was xl */
            shadow="card"
            p="3"
        >
            <HStack gap="1.5" mb="2.5" px="0.5">
                <Box color="brand.fg" display="flex" alignItems="center">
                    <FiSettings size={13} />
                </Box>
                <Text
                    fontSize="11px" /* was 2xs */
                    fontWeight="semibold"
                    color="fg.muted"
                    letterSpacing="wider"
                    textTransform="uppercase"
                >
                    {tr("tournament.tile.rules")}
                </Text>
            </HStack>
            <Box
                display="grid"
                gridTemplateColumns={{
                    base: "repeat(2, minmax(0, 1fr))",
                    md: `repeat(${declarationsOn ? 4 : 5}, minmax(0, 1fr))`,
                }}
                gap="2"
            >
                <RuleItem
                    label={tr("tournament.tile.targetScore")}
                    icon={<FiAward size={12} />}
                    iconColor="brand.fg"
                    value={String(t.targetScore ?? 1001)}
                />
                <RuleItem
                    label={tr("tournament.tile.gameEndRule")}
                    icon={<FiFlag size={12} />}
                    iconColor="brand.fg"
                    value={tr(`tournament.rule.end.${t.gameEndRule === "dosta" ? "dosta" : "prolaz"}`)}
                />
                <RuleItem
                    label={tr("tournament.tile.declarations")}
                    icon={declarationsOn ? <FiCheck size={13} /> : <FiX size={13} />}
                    iconColor={declarationsOn ? yesColor : noColor}
                    value={
                        declarationsOn ? (
                            tr("tournament.rule.declarations.enabled")
                        ) : (
                            // "Bez zvanja" on mobile (two tiles per row, room
                            // to spare) vs. the compact "Bez" on desktop,
                            // where five tiles share one row.
                            <>
                                <Box as="span" hideFrom="md">{tr("tournament.rule.declarations.off")}</Box>
                                <Box as="span" hideBelow="md">{tr("tournament.rule.declarations.offShort")}</Box>
                            </>
                        )
                    }
                />
                {/* Bela is a question only when zvanja are off: with zvanja on
                    it always counts, and the edit form does not even offer the
                    choice then. */}
                {!declarationsOn && (
                    <RuleItem
                        label={tr("tournament.tile.bela")}
                        icon={belaOn ? <FiCheck size={13} /> : <FiX size={13} />}
                        iconColor={belaOn ? yesColor : noColor}
                        value={tr(belaOn ? "tournament.rule.belaCounts" : "tournament.rule.belaOff")}
                    />
                )}
                <RuleItem
                    label={tr("tournament.tile.dealDirection")}
                    icon={direction === "left" ? <FiRotateCcw size={12} /> : <FiRotateCw size={12} />}
                    iconColor="brand.fg"
                    value={tr(`tournament.rule.direction.${direction}`)}
                />
            </Box>
        </Box>
    )
}
