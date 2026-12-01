import { useEffect, useRef, useState, type ReactNode, type Ref } from "react"
import { Box, Flex, HStack, Text, VStack, chakra } from "@chakra-ui/react"
import { FiList } from "react-icons/fi"
import type { PlayerView, RoomState, Seat } from "@bela/protocol"
import type { Team } from "@bela/engine"
import { useTranslation } from "../../i18n"
import { teamOf } from "../util/seats"
import { useSettledScore } from "../hooks/useSettledScore"
import SuitGlyph from "./SuitGlyph"
import TrumpBadge, { type TrumpGlyphState } from "./TrumpBadge"
import { INK, INK_MUTED, SHORT, TEAM, type TeamSide } from "./tableStyles"

/** Width of the middle column in both score rows (trump cell above, rules
 *  label below) — the same so the team columns either side line up. */
const MID_W = { base: "120px", md: "160px" } as const


/* ──────────────────────────────────────────────────────────────────────────
   ScoreBoard — the panel across the top of the felt.

   MI | adut+zvač | ONI, in that order and always in that order. A player does
   not think in team letters; "we are 40 behind" is the only framing that
   matters at the table, and the letters survive only in the protocol. A
   spectator has no team, so they get the seats' own perspective (Tim A /
   Tim B) instead.

   THE BIG NUMBER IS THE CURRENT DEAL ("bodovi mješanja"), the running match
   total sits small underneath. That is the way round the reference table
   reads it, and it is the right way round: during a deal the only number
   anyone is actually doing arithmetic with is "how much have we taken so
   far, and is it going to be enough" — the match total moves once every few
   minutes and can be glanced at. We had it inverted, with the trick count in
   the small line, so the number in the biggest type on the table was the one
   that never changed while you played.

   The deal figure is `PlayerView.currentDealPoints`: the card points of
   COMPLETED tricks (README §2). It is not a secret — those cards fell face up
   in front of everybody — but it is deliberately not a prediction either: no
   last-trick 10, no štiglja, no fall. Those are settled at the end of the deal
   and appear in the summary and in the total.

   Declarations are the ONE thing that stands beside it: `+150` in small type
   next to the big number, from `PlayerView.declarationPoints` (README §2).
   Only one team ever has it (the other's declarations are lost, §1.4), except
   for a bela, which is in the figure and can therefore put a `+20` on the
   losing side too. It is shown only when non-zero, and it is deliberately NOT
   added into the big number: the big number is card points taken, and a player
   reading "how much do we still need" wants those two quantities separately.
   It is the only place the deal's declarations show since 2026-10-08 — the
   "Zvanja" pill no longer carries a badge saying the same thing.

   HUD v3 (DESIGN §6) changed the packaging, not the facts:

   - each side is now a CARD in its team's colour (`TEAM`, tableStyles.ts) —
     ours green, theirs gold, the same two colours the seats wear, so the
     score and the ring of players finally agree about who is who;
   - a 2 px PROGRESS BAR under each card runs the match total toward the
     target. "512, do 1001" is two numbers and a subtraction; a bar half full
     is the same fact without the arithmetic, and it is the question every
     player asks between deals. The numbers stay under it for anyone who
     wants them exactly;
   - the old footer row is gone: it existed to carry "do 1001", and the bar
     carries that now. Only the history chevron survives it.
   ────────────────────────────────────────────────────────────────────── */

function seatName(seats: RoomState["seats"], seat: Seat, fallback: string): string {
    const occupant = seats[seat]?.occupant
    if (!occupant) return fallback
    return occupant.kind === "BOT" ? occupant.name : occupant.user.name
}

export default function ScoreBoard({
    view,
    seats,
    targetScore,
    header,
    foot,
    noDeclarations = false,
    allowBela = true,
    onBackgroundClick,
    trumpGlyph,
    trumpGlyphRef,
}: {
    view: PlayerView
    seats: RoomState["seats"]
    targetScore: number
    header?: ReactNode
    /** What sits between the two match lines at the panel's foot — the
     *  room's rules label (`TableTitle`), since the pills moved up into the
     *  header row (2026-10-08, owner: the header had grown a hole). */
    foot?: ReactNode
    /** The trump flight's hooks into the badge (see `TrumpBadge`): how its
     *  mark is shown, and the wrapper the page measures as the landing
     *  spot. Both only forwarded. */
    trumpGlyph?: TrumpGlyphState
    trumpGlyphRef?: Ref<HTMLDivElement>
    /** The room's house rules. They change how the deal SCORES, so they are
     *  stated on the table itself and not only on the room screen — and in a
     *  colour you cannot mistake for decoration. */
    noDeclarations?: boolean
    allowBela?: boolean
    /** A tap on the score panel ANYWHERE that is not itself a control (the
     *  history chevron, the settings gear, "Štihovi", "Zvanja" all are) —
     *  the page uses it to open the declarations (2026-09-21, user request).
     *  Undefined while there is nothing to open. */
    onBackgroundClick?: () => void
}) {
    const { t } = useTranslation()
    const [open, setOpen] = useState(false)
    const panelRef = useRef<HTMLDivElement | null>(null)
    const toggleRef = useRef<HTMLButtonElement | null>(null)

    // The history is a popover, so it behaves like one (2026-09-21, "gumb za
    // povijest ne radi dobro"): a tap anywhere else, or Escape, closes it. It
    // used to stay open until the chevron was found again — over the table,
    // on a phone, where the chevron is the smallest thing on the screen.
    useEffect(() => {
        if (!open) return
        const onPointerDown = (event: PointerEvent) => {
            const target = event.target as Node | null
            if (target && (panelRef.current?.contains(target) || toggleRef.current?.contains(target))) return
            setOpen(false)
        }
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") setOpen(false)
        }
        document.addEventListener("pointerdown", onPointerDown, true)
        document.addEventListener("keydown", onKeyDown)
        return () => {
            document.removeEventListener("pointerdown", onPointerDown, true)
            document.removeEventListener("keydown", onKeyDown)
        }
    }, [open])

    const spectator = view.seat === null
    const myTeam: Team = spectator ? "A" : teamOf(view.seat as Seat)
    const theirTeam: Team = myTeam === "A" ? "B" : "A"
    const trump = view.bidding.trump
    const caller = view.bidding.caller
    const hasHistory = view.history.length > 0

    const usLabel = spectator ? t("game.score.teamA") : t("game.score.us")
    const themLabel = spectator ? t("game.score.teamB") : t("game.score.them")
    const settled = useSettledScore(view)
    const shownTotal = settled.total
    const shownDeal = settled.deal
    const shownDeclarations = settled.declarations

    return (
        <Box
            // NO PANEL AT ALL (2026-09-18, user request, third pass): not
            // `{...GLASS}`, no background, no rounded corners, no shadow, no
            // backdrop blur. Every one of those reads as a "box around the
            // score" even with the border gone, which is the thing that was
            // actually being complained about. What is left is the score
            // itself sitting on the table, and ONE hairline under it as the
            // delimiter between the score and the playing surface.
            bg="transparent"
            boxShadow="none"
            borderColor="border.subtle"
            borderTopWidth="0"
            borderInlineStartWidth="0"
            borderInlineEndWidth="0"
            borderBottomWidth="1px"
            position="relative"
            zIndex={10}
            // The whole panel is one big button for "Zvanja" (see the prop):
            // a tap on a control, or inside the history popover, is left to
            // that control; everything else — the numbers, the trump, the
            // empty gaps — opens the declarations.
            onClick={onBackgroundClick ? (event) => {
                const target = event.target as HTMLElement | null
                if (target?.closest("button, a, input, [role='dialog']")) return
                onBackgroundClick()
            } : undefined}
            cursor={onBackgroundClick ? "pointer" : undefined}
            userSelect={onBackgroundClick ? "none" : undefined}
            px="3"
            // Trimmed on a phone (2026-09-20): the panel was ~135 px of a
            // 796 px column, and every pixel it gives back is a pixel of
            // felt. Only padding and gaps went — the type is untouched.
            pt={{ base: "0.5", md: "0.5" }}
            pb={{ base: "0.5", md: "1" }}
            css={{ [SHORT]: { paddingTop: "2px", paddingBottom: "2px" } }}
        >
            {/* Moved off the "ONI" progress bar (2026-09-20, user request):
                it used to sit `insetEnd`/`bottom` of the score Flex below,
                level with "Zvanja", which on md+ put it tiny and half-hidden
                at the right end of the away team's progress line, overlapping
                the bar. It now mirrors the settings gear's own corner
                (`TableHeader.tsx`, `insetEnd="0" top="0"`, 32px hit target)
                on the OPPOSITE side of the same header row — a corner that
                row leaves empty otherwise — instead of sharing a row with
                anything that moves or means something else. Absolutely
                positioned against this Box exactly like the gear is against
                its own row, so it costs no height: the collapsed panel is
                exactly as tall on a phone as it was before this moved, and
                the table below (tuned to that height) does not shift. */}
            {/* A pill, not a bare chevron (2026-11-03, owner: "nije jasan što
                radi i teško ga je kliknuti"): a list glyph and the number
                of deals played, drawn like the "Pregled zvanja" pill in the
                middle of the same row, with the same 4 px hit pad past the
                edge and a filled state while the panel is open. */}
            {hasHistory && (
                <chakra.button
                    ref={toggleRef}
                    type="button"
                    position="absolute"
                    insetStart="0"
                    top="0"
                    display="inline-flex"
                    alignItems="center"
                    gap="1"
                    minH={{ base: "24px", md: "28px" }}
                    px="2"
                    _before={{ content: '""', position: "absolute", inset: "-6px" }}
                    rounded="full"
                    borderWidth="1px"
                    borderColor={open ? "brand.400" : "brand.300"}
                    bg={open ? "brand.subtle" : "transparent"}
                    color={TEAM.us}
                    fontSize="12px"
                    fontFamily="mono"
                    fontWeight="bold"
                    lineHeight="1"
                    cursor="pointer"
                    // Hover only where there IS a hover: on a touch screen a
                    // plain `_hover` stays lit after the tap.
                    _hover={{ "@media (hover: hover)": { bg: "bg.muted" } }}
                    _active={{ bg: "bg.muted" }}
                    _focusVisible={{ outline: "2px solid", outlineColor: "brand.300", outlineOffset: "2px" }}
                    transition="background 0.12s ease, border-color 0.12s ease"
                    aria-label={`${t("game.score.historyTitle")} (${view.history.length})`}
                    title={t("game.score.historyTitle")}
                    aria-expanded={open}
                    onClick={() => setOpen((v) => !v)}
                >
                    <FiList aria-hidden="true" />
                    <Box as="span" fontVariantNumeric="tabular-nums">{view.history.length}</Box>
                </chakra.button>
            )}
            {header}
            {/* Both rows share ONE middle width (`MID_W`), so the team
                column above a match line is exactly the column the line's
                total sits under — with the trump cell and the rules label
                sized by their own content the two rows drifted apart
                (2026-10-08, owner). */}
            <Flex position="relative" align="stretch" justify="space-between" gap={{ base: "1.5", md: "2" }}>
                <TeamCard
                    label={usLabel}
                    team="us"
                    dealPoints={shownDeal(myTeam)}
                    declarationPoints={shownDeclarations(myTeam)}
                    declarationLabel={t("game.score.declarationBonus")}
                />

                <VStack gap="0" align="center" flexShrink={0} w={MID_W}>
                    {(noDeclarations || !allowBela) && (
                        <HStack gap="1" role="group" aria-label={t("game.rules.title")}>
                            {noDeclarations && <RuleChip>{t("game.rules.noDeclarations")}</RuleChip>}
                            {!allowBela && <RuleChip>{t("game.rules.noBela")}</RuleChip>}
                        </HStack>
                    )}
                    <TrumpBadge
                        trump={trump}
                        callerName={caller === null ? null : seatName(seats, caller, t("game.seat.empty"))}
                        fallback={t("game.table.phaseBidding")}
                        glyph={trumpGlyph}
                        glyphRef={trumpGlyphRef}
                        // Whose deal this is, in the same two colours the
                        // seats and the cards use — so "who has to make it"
                        // is answered by the cell's own border, not only by
                        // the name inside it.
                        callerTeam={caller === null ? null : teamOf(caller) === myTeam ? "us" : "them"}
                    />
                </VStack>

                <TeamCard
                    label={themLabel}
                    team="them"
                    dealPoints={shownDeal(theirTeam)}
                    declarationPoints={shownDeclarations(theirTeam)}
                    declarationLabel={t("game.score.declarationBonus")}
                />
            </Flex>

            {/* The foot: both progress bars on ONE line with the room's rules
                label between them, and each pair's MATCH total
                under its own line (2026-10-08, owner — the phone panel was a
                row taller for a 2 px line under each card, and the total
                above the line read as part of the deal figure). The deal's
                declaration points live only on the pill's badge now; the
                "+20" that also rode beside the big number said the same
                thing twice.
                The bars fill from the OUTER edges inward, so the gap
                between the two fills is the gap in the match, and the pills
                sit in the middle of it. */}
            <Flex align="center" gap={{ base: "1.5", md: "2" }} mt={{ base: "-1", md: "-0.5" }}>
                <MatchProgress
                    team="us"
                    total={shownTotal(myTeam)}
                    targetScore={targetScore}
                    label={t("game.score.progress", { total: shownTotal(myTeam), target: targetScore })}
                    align="start"
                />
                {/* On the totals' baseline, not centred on the whole
                    bar-plus-total column (2026-10-08, owner): the label and
                    the two totals are the same 2xs line, so bottom-aligning
                    the slot puts all three in one row. */}
                <VStack flexShrink={0} gap="0.5" align="center" w={MID_W}>
                    {/* The same 2 px + gap the two `MatchProgress` columns
                        put above their totals, so the label's line box IS
                        the totals' line box — same row, same baseline. */}
                    <Box h="2px" />
                    {foot}
                </VStack>
                <MatchProgress
                    team="them"
                    total={shownTotal(theirTeam)}
                    targetScore={targetScore}
                    label={t("game.score.progress", { total: shownTotal(theirTeam), target: targetScore })}
                    align="end"
                />
            </Flex>

            {/* The history panel itself: wider than the old version (2026-09-18,
                user request — "bigger, full width") — it now bleeds to the
                same edges as the glass panel around it, `left="0" right="0"`,
                instead of stopping at the inner padding, and its rows carry
                more type and breathing room to match. */}
            {open && hasHistory && (
                <Box
                    ref={panelRef}
                    role="dialog"
                    aria-label={t("game.score.historyTitle")}
                    position="absolute"
                    // Exactly from the panel's bottom hairline (2026-10-08,
                    // owner): the pills moved up into the header row, so
                    // there is nothing left at the foot to cover and the
                    // score row above stays whole.
                    top="100%"
                    left="0"
                    right="0"
                    zIndex={20}
                    px="3"
                    py="2.5"
                    rounded="l2"
                    bg="bg.opaque"
                    borderWidth="1px"
                    borderColor="border"
                    boxShadow="0 12px 30px rgba(0,0,0,0.28)"
                    maxH="220px"
                    overflowY="auto"
                >
                    {/* Two unlabeled columns of numbers were guesswork: which
                        one is mine? The header names them, in the same words
                        the score row above uses. */}
                    <HStack gap="2" justify="space-between" pb="1" fontSize="11px" /* was 2xs (10px) — 2026-10-14, HIG review: ≥ 11 pt */ fontWeight="bold" textTransform="uppercase" letterSpacing="wider" color={INK_MUTED}>
                        <Text>{t("game.score.historyTitle")}</Text>
                        <HStack gap="2" flexShrink={0}>
                            <Text minW="34px" textAlign="end" fontFamily="mono">{usLabel}</Text>
                            <Text minW="34px" textAlign="end" fontFamily="mono">{themLabel}</Text>
                        </HStack>
                    </HStack>
                    {view.history.map((deal) => (
                        <HStack
                            key={deal.dealNo}
                            gap="2"
                            justify="space-between"
                            py="1"
                            fontSize="xs"
                            color={INK}
                        >
                            <HStack gap="1.5" minW="0">
                                <Text color={INK_MUTED} minW="16px" fontFamily="mono" fontVariantNumeric="tabular-nums">{deal.dealNo}.</Text>
                                <SuitGlyph suit={deal.trump} size={13} />
                                <Text color={INK_MUTED} lineClamp={1}>
                                    {seatName(seats, deal.caller, t("game.seat.empty"))}
                                </Text>
                                <Text color={deal.passed ? "brand.fg" : "fg.error"} fontWeight="bold">
                                    {deal.passed ? t("game.deal.passed") : t("game.deal.fell")}
                                </Text>
                            </HStack>
                            <HStack gap="2" fontFamily="mono" fontVariantNumeric="tabular-nums" flexShrink={0}>
                                <Text minW="34px" textAlign="end" fontWeight="bold">
                                    {deal.total[myTeam]}
                                </Text>
                                <Text minW="34px" textAlign="end" color={INK_MUTED}>
                                    {deal.total[theirTeam]}
                                </Text>
                            </HStack>
                        </HStack>
                    ))}
                </Box>
            )}
        </Box>
    )
}

/** A house rule in force this deal ("Bez zvanja", "Bez bele"). THEME `live`
 *  orange (was amber; 2026-09-21 rollout) on a green table: it has to be the
 *  one thing on the scoreboard that is not brand-coloured, or it reads as
 *  another muted caption and nobody sees it. */
function RuleChip({ children }: { children: ReactNode }) {
    return (
        <Flex
            align="center"
            px="1.5"
            py="0.5"
            rounded="full"
            bg="live.subtle"
            color="live"
            borderWidth="1px"
            borderColor="live"
            fontSize="11px" // was 9px — 2026-10-14, HIG review: iOS minimum 11 pt
            fontWeight="bold"
            lineHeight="1.4"
            textTransform="uppercase"
            letterSpacing="wide"
            whiteSpace="nowrap"
        >
            {children}
        </Flex>
    )
}

function TeamCard({
    label,
    team,
    dealPoints,
    declarationPoints,
    declarationLabel,
}: {
    label: string
    /** Which pair this card is, relative to the viewer (`TEAM`, DESIGN §6). */
    team: TeamSide
    /** This deal, from completed tricks — the big number. */
    dealPoints: number
    /** Declarations (+ an announced bela) this team has banked; 0 for the pair
     *  that lost the declarations contest. Rendered only when non-zero. */
    declarationPoints: number
    declarationLabel: string
}) {
    return (
        <VStack
            gap="0"
            align="center"
            minW="0"
            flex="1"
            px={{ base: "1.5", md: "2" }}
            pt="0"
            pb="0"
            rounded="l2"
            bg="transparent"
            borderWidth="1px"
            // The team's own colour as a hairline: enough to bind the card to
            // the seats that share it, too quiet to fight the big number.
            borderColor="transparent"
        >
            <Text
                fontSize="12px" // was 2xs (10px) — 2026-10-14, HIG review: ≥ 11 pt
                color={TEAM[team]}
                textTransform="uppercase"
                letterSpacing="widest"
                fontFamily="mono"
                fontWeight="bold"
            >
                {label}
            </Text>
            {/* The bonus rides on the big number's own line — the table screen
                is a phone in portrait and there is no row to spare (DESIGN §4.6).
                Always to the RIGHT of the number (2026-10-08, owner): "0 +100"
                reads as a sum on both sides, where a leading "+100 0" on the
                far column read backwards. */}
            <Flex justify="center" w="100%">
                <Box position="relative" display="inline-flex" alignItems="baseline">
                    <Text
                        fontSize={{ base: "2xl", md: "3xl" }}
                        lineHeight="1.05"
                        fontFamily="mono"
                        fontWeight="bold"
                        color={INK}
                        fontVariantNumeric="tabular-nums"
                        css={{ [SHORT]: { fontSize: "22px" } }}
                    >
                        {dealPoints}
                    </Text>
                    {declarationPoints > 0 && (
                        <Text
                            position="absolute"
                            top="50%"
                            transform="translateY(-50%)"
                            left="calc(100% + 4px)"
                            fontSize="xs"
                            fontFamily="mono"
                            fontWeight="bold"
                            color={TEAM[team]}
                            fontVariantNumeric="tabular-nums"
                            whiteSpace="nowrap"
                            title={declarationLabel}
                            aria-label={`${declarationLabel}: ${declarationPoints}`}
                        >
                            +{declarationPoints}
                        </Text>
                    )}
                </Box>
            </Flex>
        </VStack>
    )
}

/**
 * One pair's match progress: a 2 px line filling from the card's OUTER edge
 * inward (`row-reverse` on the right-hand one) so the two lines grow toward
 * each other, with the banked match total UNDER the line. Lives on the
 * panel's foot beside the pills, not under its card.
 */
function MatchProgress({
    team,
    total,
    targetScore,
    label,
    align,
}: {
    team: TeamSide
    total: number
    targetScore: number
    /** Spoken form of the bar, for anyone who cannot see a 2 px line. */
    label: string
    align: "start" | "end"
}) {
    // Clamped, because the deal that wins the match usually overshoots the
    // target and a bar past 100 % would render as a bar that lost its end.
    const progress = Math.max(0, Math.min(1, targetScore > 0 ? total / targetScore : 0))
    return (
        // Same side padding as `TeamCard`, so this column's centre IS the
        // card's centre above it and the total sits under the big number.
        <VStack flex="1" minW="0" gap="0.5" align="stretch" px={{ base: "1.5", md: "2" }}>
            <Box
                h="2px"
                rounded="full"
                bg="border.subtle"
                overflow="hidden"
                display="flex"
                flexDirection={align === "end" ? "row-reverse" : "row"}
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={targetScore}
                aria-valuenow={total}
                aria-label={label}
            >
                <Box
                    h="100%"
                    rounded="full"
                    bg={TEAM[team]}
                    style={{ width: `${progress * 100}%` }}
                    // Points arrive once a deal, so this can afford to move;
                    // 160 ms is under the reaction-time floor where motion
                    // starts to feel like waiting.
                    transition="width 160ms ease-out"
                />
            </Box>
            <Text
                fontSize="xs" // was 2xs (10px) — 2026-10-14, HIG review: ≥ 11 pt
                lineHeight="1.2"
                color={INK_MUTED}
                fontFamily="mono"
                fontVariantNumeric="tabular-nums"
                textAlign="center"
            >
                {total}
            </Text>
        </VStack>
    )
}
