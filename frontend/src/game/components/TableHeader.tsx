import type { ReactNode } from "react"
import { Box, Flex, HStack, IconButton, Text, chakra } from "@chakra-ui/react"
import { FiEye, FiSettings } from "react-icons/fi"
import type { GameEndRule } from "@bela/protocol"
import { useTranslation, usePlural } from "../../i18n"
import LayoutToggleButton from "./LayoutToggleButton"
import { INK, INK_MUTED, TEAM, type TeamSide } from "./tableStyles"

/* Compact HUD controls. The room's rules (target score + end rule) sit over
   the trump cell, in place of the room name — a player already inside the
   room knows which one it is; what they glance up for mid-deal is "are we
   playing to 1001" and "is there a re-entry". Navigation pinned to the outer
   corner (settings only — leaving mid-deal is not offered from here). */

/** "1001 · PROLAZ" — the room's rules, one line of mono. The quick game has
 *  no end rule to show; its name says it all. */
export function TableTitle({ targetScore, gameEndRule, compact = false }: { targetScore: number; gameEndRule: GameEndRule; compact?: boolean }) {
    const { t } = useTranslation()
    return (
        // `compact` is the score panel's foot: the exact type of the two
        // match totals beside it (2xs, mono, regular, 1.2) so the three sit
        // on one line at one size.
        <Text
            fontSize="xs" // compact was 2xs (10px) — 2026-10-14, HIG review: ≥ 11 pt, same as the totals beside it
            lineHeight={compact ? "1.2" : undefined}
            fontFamily="mono"
            fontVariantNumeric="tabular-nums"
            fontWeight={compact ? "normal" : "semibold"}
            color={compact ? INK_MUTED : INK}
            whiteSpace="nowrap"
            minW="0"
            textAlign="center"
        >
            {targetScore === 163
                ? t("game.create.quick.name").toUpperCase()
                : `${targetScore} · ${t(`game.lobby.finishMode.${gameEndRule}`).toUpperCase()}`}
        </Text>
    )
}

export default function TableHeader({
    targetScore,
    gameEndRule,
    center,
    chips,
    spectators = null,
    layoutToggle = false,
    onSettings,
}: {
    targetScore: number
    gameEndRule: GameEndRule
    /** What the middle of the row shows instead of the rules label — the
     *  "Zvanja" / "Štihovi" pills (`TableActions`) since 2026-10-08; the
     *  label then lives at the score panel's foot. */
    center?: ReactNode
    /** Spectating / connection / autoplay chips, built by the page. */
    chips?: ReactNode
    /** How many people are watching. Null when the room takes no spectators
     *  at all — the number would always be 0. Sits beside the settings gear
     *  (2026-09-29, user request — moved off the Zvanja/Štihovi row, where it
     *  read as one more action button rather than a status). */
    spectators?: number | null
    /** The rotation button back to the full-screen table, left of the gear
     *  (2026-10-12, owner). The page sets it only on a landscape phone whose
     *  player chose the ordinary layout — nowhere else is there a table to
     *  switch to. */
    layoutToggle?: boolean
    onSettings: () => void
}) {
    const { t } = useTranslation()
    // Each button at the end is 32 px; the row keeps the same padding on
    // both sides so its middle stays the screen's middle.
    const endButtons = layoutToggle ? 2 : 1

    return (
        <Flex
            position="relative"
            align="center"
            justify="center"
            // Shorter on a phone (2026-09-20): one line of 12 px type does
            // not need 32 px of row, and the gear keeps its own 32 px tap
            // target by overhanging it.
            minH={{ base: "28px", md: "32px" }}
            px={endButtons === 1 ? "9" : "68px"}
            pt="0"
            flexShrink={0}
            minW="0"
        >
            <HStack gap="1" minW="0" w="100%" justify="center">
                {center ?? <TableTitle targetScore={targetScore} gameEndRule={gameEndRule} />}
                {chips}
            </HStack>

            {spectators !== null && (
                <Box position="absolute" insetEnd={`${endButtons * 32 + 4}px`} top="50%" transform="translateY(-50%)">
                    <StatusChip tone="outline" label={t("game.table.spectatorCount", { count: spectators })}>
                        <FiEye aria-hidden="true" size={12} />
                        {spectators}
                    </StatusChip>
                </Box>
            )}

            {layoutToggle && (
                <Box position="absolute" insetEnd="32px" top="0">
                    <LayoutToggleButton target="landscape" />
                </Box>
            )}

            <IconButton
                position="absolute"
                insetEnd="0"
                top="0"
                size="xs"
                minW="32px"
                minH="32px"
                variant="ghost"
                color={INK}
                _hover={{ bg: "bg.muted" }}
                aria-label={t("game.table.settings")}
                title={t("game.table.settings")}
                onClick={onSettings}
            >
                <FiSettings />
            </IconButton>
        </Flex>
    )
}

export function TableActions({
    declarationsEnabled,
    declarationPoints,
    onDeclarations,
}: {
    declarationsEnabled: boolean
    declarationPoints: Record<TeamSide, number>
    onDeclarations: () => void
}) {
    const { t } = useTranslation()

    return (
        <HStack gap="1" justify="center" flexWrap="wrap">
            <Flex position="relative" align="center">
                <PillButton
                    label={t("game.table.declarationsPill")}
                    badge={null}
                    badgeLabel={t("game.score.declarationBonus")}
                    ariaLabel={`${t("game.declarations.title")} — ${t("game.score.us")}: ${declarationPoints.us}, ${t("game.score.them")}: ${declarationPoints.them}`}
                    disabled={!declarationsEnabled}
                    onClick={onDeclarations}
                />
            </Flex>
        </HStack>
    )
}

/**
 * "Štihovi" — the played-tricks review. Not in the header row any more
 * (2026-10-08, owner): it lives in the felt's top-left corner, and only
 * once there IS a trick to look at; an empty deal shows nothing there.
 */
export function TricksPill({
    tricksPlayed,
    onTricks,
}: {
    tricksPlayed: number
    onTricks: () => void
}) {
    const { t } = useTranslation()
    const plural = usePlural()
    return (
        <PillButton
            label={t("game.tricks.title")}
            title={t("game.tricks.open")}
            // No count on the corner (2026-10-08, owner); the number stays
            // in the accessible name and the tooltip.
            badge={null}
            badgeLabel={plural("game.table.trickCount", tricksPlayed, { n: tricksPlayed })}
            ariaLabel={`${t("game.tricks.title")} — ${plural("game.table.trickCount", tricksPlayed, { n: tricksPlayed })}`}
            onClick={onTricks}
        />
    )
}

/**
 * One header action. Not a glass capsule any more (2026-10-08, owner: it
 * read as a foreign widget on the cream): a mono, letter-spaced, uppercase
 * word in the brand green — the exact voice of the "MI" / "ONI" labels under
 * it. Disabled, it drops to the muted ink.
 *
 * A plain `<Button>` with a `<Box position="absolute">` inside would have
 * done, except that Chakra's Button clips nothing and centres everything —
 * the badge has to hang off the top-right CORNER, which needs the button to
 * be the positioned ancestor. So this is a `chakra.button`.
 */
export function PillButton({
    label,
    title,
    badge,
    badgeLabel,
    ariaLabel,
    disabled = false,
    vertical = false,
    onClick,
}: {
    label: string
    /** A fuller sentence for the tooltip, when the label is only a noun. */
    title?: string
    /** The number on the corner, already formatted; null = no badge. */
    badge: string | null
    /** What that number MEANS, for the screen reader and the tooltip. */
    badgeLabel: string
    ariaLabel?: string
    disabled?: boolean
    /** The landscape table's left rail (2026-10-12): the same pill stood on
     *  end, its text running bottom-to-top, so the strip is a few px wide. */
    vertical?: boolean
    onClick: () => void
}) {
    return (
        <chakra.button
            type="button"
            position="relative"
            display="inline-flex"
            alignItems="center"
            justifyContent="center"
            gap="0.5"
            // 2026-10-14, HIG review: no fixed `h` (was { base: 24px, md: 28px })
            // so scaled text grows the pill instead of clipping; the VISUAL
            // pill stays 24/28 px and the `_before` below pads the HIT area
            // 4 px past every edge — 32/36 px tall, ≥ 28 pt minimum.
            w={vertical ? "26px" : undefined}
            minW={vertical ? "26px" : "32px"}
            minH={vertical ? "72px" : { base: "24px", md: "28px" }}
            _before={{ content: '""', position: "absolute", inset: "-4px" }} // was none (hit = visual)
            px={vertical ? "0" : "2.5"}
            py={vertical ? "2.5" : "0"}
            css={vertical ? { writingMode: "vertical-rl", transform: "rotate(180deg)" } : undefined}
            rounded="full"
            bg="transparent"
            // The one hairline the whole panel allows itself: the same
            // `border.subtle` as the match lines, so it belongs here.
            borderWidth="1px"
            borderColor={disabled ? "border.subtle" : "brand.300"}
            color={disabled ? INK_MUTED : TEAM.us}
            fontSize="11px" // was 2xs (10px) — 2026-10-14, HIG review: ≥ 11 pt
            fontFamily="mono"
            fontWeight="bold"
            textTransform="uppercase"
            letterSpacing="widest"
            lineHeight="1"
            flexShrink={0}
            cursor={disabled ? "default" : "pointer"}
            disabled={disabled}
            _hover={disabled ? undefined : { "@media (hover: hover)": { bg: "bg.muted" } }}
            _active={disabled ? undefined : { bg: "bg.muted" }}
            _focusVisible={{ outline: "2px solid", outlineColor: "brand.300", outlineOffset: "2px" }}
            transition="background 0.12s ease, color 0.12s ease"
            aria-label={ariaLabel ?? (badge ? `${label} — ${badgeLabel}` : label)}
            title={badge ? `${title ?? label} — ${badgeLabel}` : (title ?? label)}
            onClick={disabled ? undefined : onClick}
        >
            <Box as="span" className="fold-game-header-label">
                {label}
            </Box>

            {badge !== null && (
                <Flex
                    as="span"
                    aria-hidden="true"
                    position="absolute"
                    top="-5px"
                    insetEnd="-4px"
                    minW="19px" // was 17px
                    minH="19px" // was h 17px — 2026-10-14, HIG review
                    px="1"
                    align="center"
                    justify="center"
                    rounded="full"
                    bg="brand.300"
                    color="brand.950"
                    borderWidth="2px"
                    borderColor="brand.950"
                    fontSize="11px" // was 9px — 2026-10-14, HIG review: ≥ 11 pt
                    fontFamily="mono"
                    fontWeight="bold"
                    fontVariantNumeric="tabular-nums"
                    lineHeight="1"
                >
                    {badge}
                </Flex>
            )}
        </chakra.button>
    )
}

/** The header's little state chips — connection, autoplay, spectating. Lives
 *  here rather than in the page because it is the header's own vocabulary,
 *  and the page had two copies of it. */
export function StatusChip({
    children,
    tone = "muted",
    label,
}: {
    children: ReactNode
    /** `outline` is the deal-history chip's look in the opposite corner
     *  (`ScoreBoard`): green hairline, mono digits, no fill — so the two
     *  corners of the header read as a pair (2026-12-02, owner). */
    tone?: "muted" | "warn" | "outline"
    /** Spoken/hover text for a chip whose visible content is only an icon. */
    label?: string
}) {
    const outline = tone === "outline"
    return (
        <Flex
            align="center"
            gap="1"
            title={label}
            role={label ? "img" : undefined}
            aria-label={label}
            px={outline ? "2" : "1.5"}
            py="0.5"
            minH={outline ? { base: "24px", md: "28px" } : undefined}
            rounded="full"
            flexShrink={0}
            bg={outline ? "transparent" : tone === "warn" ? "live" : "bg.opaque"}
            color={outline ? TEAM.us : tone === "warn" ? "brand.950" : INK_MUTED}
            borderWidth="1px"
            borderColor={outline ? "brand.300" : tone === "warn" ? "live" : "bg.muted"}
            fontSize={outline ? "12px" : "11px"} // was 9px — 2026-10-14, HIG review: ≥ 11 pt
            fontFamily={outline ? "mono" : undefined}
            fontVariantNumeric={outline ? "tabular-nums" : undefined}
            lineHeight={outline ? "1" : undefined}
            fontWeight="bold"
            textTransform="uppercase"
            letterSpacing="wide"
            whiteSpace="nowrap"
        >
            {children}
        </Flex>
    )
}
