import { useMemo, useState } from "react"
import type { ReactNode } from "react"
import { Box, Dialog, HStack, IconButton, Portal, Text, VStack, chakra } from "@chakra-ui/react"
import { keyframes } from "@emotion/react"
import { FiChevronDown, FiX } from "react-icons/fi"
import { QUICK_TARGET, RANKS, cardPoints, cardStrength, findDeclarations, makeCard } from "@bela/engine"
import type { Card, Suit } from "@bela/engine"
import type { RoomState } from "@bela/protocol"
import { usePlural, useTranslation } from "../../i18n"
import { BottomSheet, SheetBody, SheetCloseTrigger, SheetHeader, SheetTitle } from "../../components/sheet/AdaptiveSheet"
import { usePhoneSheet } from "../../components/sheet/usePhoneSheet"
import { TABLET } from "../../utils/tablet"
import { useTableReducedMotion } from "../hooks/usePrefersReducedMotion"
import PlayingCard, { SuitIcon } from "./PlayingCard"
import { DIALOG_SHORT_LANDSCAPE } from "./dialogFit"
import { INK, INK_MUTED } from "./tableStyles"

/* ──────────────────────────────────────────────────────────────────────────
   CheatSheet — "Šalabahter" (2026-12-12, owner): the three things a player
   looks up mid-game, on one sheet opened from the game settings, so nobody
   has to leave the table for the rules page:
     1. how strong each card of a suit is and what it is worth, plain and trump
     2. the declarations and their value, each with an example hand
     3. a handful of rules in a sentence each, the room's target included.

   Nothing that the engine knows is written down here: the order of a row is
   `cardStrength`, the number under a card is `cardPoints`, and the value of
   a declaration is what `findDeclarations` makes of its example hand — so
   the sheet cannot drift from how the table scores. The three numbers the
   engine keeps private (bela 20, last trick 10, štiglja 90; `scoring.ts`)
   are the only constants below.

   Same frame as GameSettingsSheet: a real bottom sheet on a phone, the
   centred dialog elsewhere. It is opened FROM that sheet, so it must stack
   above it — both frames are zag layers sharing one dismissable stack, which
   raises `--layer-index` for the newer layer (the recipes add it to their
   z-index) and lets Escape close only the topmost one.
   ────────────────────────────────────────────────────────────────────── */

/** Private in the engine (`scoring.ts`); the rules page quotes them too. */
const BELA_POINTS = 20
const LAST_TRICK_POINTS = 10
const STIGLJA_POINTS = 90

/** The suit the two strength rows are drawn in; any other suit stands in as
 *  "the trump" for the plain row. Hearts reads well in every deck. */
const ROW_SUIT: Suit = "HERC"
const OTHER_SUIT: Suit = "PIK"
/** The trump the bela example is shown under. */
const BELA_TRUMP: Suit = "HERC"

/* Module scope (game/DESIGN.md: nested `@keyframes` in a `css` prop do not
   always register). The example hand drops in under its row. */
const REVEAL = keyframes({
    from: { opacity: 0, transform: "translateY(-6px)" },
    to: { opacity: 1, transform: "translateY(0)" },
})

/** The eight cards of `suit`, weakest first, judged with `trump` as trump. */
function strengthOrder(suit: Suit, trump: Suit): Card[] {
    return RANKS.map((rank) => makeCard(rank, suit)).sort((a, b) => cardStrength(a, trump) - cardStrength(b, trump))
}

type DeclarationRow = {
    id: string
    /** i18n key of the row's name. */
    label: string
    hand: readonly Card[]
    points: number
    bela?: boolean
}

/** Points of the one declaration `hand` makes — the engine's verdict. */
function declared(hand: readonly Card[]): number {
    return findDeclarations(hand)[0]?.points ?? 0
}

function declarationRows(): DeclarationRow[] {
    const seq3: Card[] = ["7KARA", "8KARA", "9KARA"]
    const seq4: Card[] = ["10PIK", "JPIK", "QPIK", "KPIK"]
    const seq5: Card[] = ["9TREF", "10TREF", "JTREF", "QTREF", "KTREF"]
    const four: Card[] = ["KHERC", "KKARA", "KPIK", "KTREF"]
    const nines: Card[] = ["9HERC", "9KARA", "9PIK", "9TREF"]
    const jacks: Card[] = ["JHERC", "JKARA", "JPIK", "JTREF"]
    const bela: Card[] = [makeCard("K", BELA_TRUMP), makeCard("Q", BELA_TRUMP)]
    return [
        { id: "seq3", label: "game.cheat.decl.seq3", hand: seq3, points: declared(seq3) },
        { id: "seq4", label: "game.cheat.decl.seq4", hand: seq4, points: declared(seq4) },
        { id: "seq5", label: "game.cheat.decl.seq5", hand: seq5, points: declared(seq5) },
        { id: "four", label: "game.cheat.decl.four", hand: four, points: declared(four) },
        { id: "nines", label: "game.cheat.decl.nines", hand: nines, points: declared(nines) },
        { id: "jacks", label: "game.cheat.decl.jacks", hand: jacks, points: declared(jacks) },
        { id: "bela", label: "game.cheat.decl.bela", hand: bela, points: BELA_POINTS, bela: true },
    ]
}

/** Computed once: the hands are fixed, so is the engine's verdict. */
const DECLARATION_ROWS: readonly DeclarationRow[] = declarationRows()

/* ── Section 1 ─────────────────────────────────────────────────────────── */

/**
 * One suit, weakest on the left. Eight `sm` cards (56 px) side by side need
 * ~480 px; a 360 px phone has ~310 inside the sheet. So the first seven
 * columns share what is left after the last card (`minmax(0, 1fr)`, capped
 * at a card and a gap) and each card overhangs its column into the next —
 * the later card covers the earlier one's right side, the corner index
 * stays visible, and on a wide dialog the overlap simply disappears.
 */
function StrengthStrip({ cards, trump, label, isTrump }: {
    cards: readonly Card[]
    trump: Suit
    label: string
    isTrump: boolean
}) {
    const plural = usePlural()
    return (
        <Box>
            <HStack gap="1.5" mb="1.5">
                {isTrump && <SuitIcon suit={ROW_SUIT} size="14px" />}
                <Text fontSize="xs" fontWeight="bold" textTransform="uppercase" letterSpacing="wider"
                    color={isTrump ? "gold.fg" : INK_MUTED}>
                    {label}
                </Text>
            </HStack>
            <Box role="list" aria-label={label} display="grid" justifyContent="center"
                gridTemplateColumns="repeat(7, minmax(0, 62px)) 56px">
                {cards.map((card, i) => {
                    const points = cardPoints(card, trump)
                    return (
                        <Box key={card} role="listitem" aria-posinset={i + 1} aria-setsize={cards.length}
                            minW="0" position="relative" zIndex={i}>
                            <Box w="56px">
                                <PlayingCard card={card} size="sm" />
                            </Box>
                            {/* Under the part of the card that stays in view. */}
                            <Text mt="1" fontSize="xs" fontFamily="mono" fontWeight="bold" fontVariantNumeric="tabular-nums"
                                textAlign="center" maxW="56px"
                                color={points > 0 ? INK : "fg.subtle"}
                                aria-label={plural("game.learn.points", points)}>
                                {points}
                            </Text>
                        </Box>
                    )
                })}
            </Box>
        </Box>
    )
}

function StrengthSection() {
    const { t } = useTranslation()
    const plain = useMemo(() => strengthOrder(ROW_SUIT, OTHER_SUIT), [])
    const trump = useMemo(() => strengthOrder(ROW_SUIT, ROW_SUIT), [])
    return (
        <VStack align="stretch" gap="3">
            <StrengthStrip cards={plain} trump={OTHER_SUIT} label={t("game.cheat.strength.plain")} isTrump={false} />
            <StrengthStrip cards={trump} trump={ROW_SUIT} label={t("game.cheat.strength.trump")} isTrump />
            {/* The direction of the rows, as a scale rather than a sentence. */}
            <HStack gap="2" fontSize="xs" color={INK_MUTED} aria-hidden="true">
                <Text>{t("game.cheat.strength.weak")}</Text>
                <Box flex="1" h="2px" rounded="full" bgGradient="to-r" gradientFrom="border.subtle" gradientTo="brand.solid" />
                <Text>{t("game.cheat.strength.strong")}</Text>
            </HStack>
            <Text fontSize="xs" color={INK_MUTED}>{t("game.cheat.strength.note")}</Text>
        </VStack>
    )
}

/* ── Section 2 ─────────────────────────────────────────────────────────── */

function DeclarationsSection({ room }: { room?: RoomState | null }) {
    const { t } = useTranslation()
    const reducedMotion = useTableReducedMotion()
    const rows = DECLARATION_ROWS
    const [openId, setOpenId] = useState<string | null>(null)

    // Room switches (README §1.4): no declarations means only the bela can
    // count, and only while `allowBela` is on.
    const declarationsOff = room?.noDeclarations === true
    const belaOff = declarationsOff && room?.allowBela === false
    const shown = rows.filter((row) => (row.bela ? !belaOff : !declarationsOff))

    return (
        <VStack align="stretch" gap="2">
            {declarationsOff && (
                <Text fontSize="sm" color={INK_MUTED} bg="bg.muted" rounded="l2" px="3" py="2">
                    {belaOff ? t("game.cheat.decl.offNoBela") : t("game.cheat.decl.offBelaOnly")}
                </Text>
            )}
            {shown.length > 0 && (
                <VStack align="stretch" gap="0" borderWidth="1px" borderColor="border.subtle" rounded="l3" overflow="hidden">
                    {shown.map((row, i) => {
                        const open = openId === row.id
                        const panelId = `cheat-decl-${row.id}`
                        return (
                            <Box key={row.id} borderTopWidth={i === 0 ? "0" : "1px"} borderColor="border.subtle"
                                bg={open ? "bg.muted" : undefined}>
                                <chakra.button type="button" w="100%" minH="44px" px="3" py="2"
                                    display="flex" alignItems="center" gap="3" textAlign="start" cursor="pointer"
                                    aria-expanded={open} aria-controls={panelId}
                                    onClick={() => setOpenId(open ? null : row.id)}
                                    _hover={{ bg: "bg.muted" }}
                                    _focusVisible={{ outline: "2px solid", outlineColor: "brand.solid", outlineOffset: "-2px" }}>
                                    <Text flex="1" minW="0" fontSize="sm" fontWeight="medium" color={INK}>{t(row.label)}</Text>
                                    <Text fontSize="sm" fontFamily="mono" fontWeight="bold" fontVariantNumeric="tabular-nums" color="gold.fg">
                                        +{row.points}
                                    </Text>
                                    <Box as="span" color={INK_MUTED} display="flex" aria-hidden="true"
                                        transform={open ? "rotate(180deg)" : undefined}
                                        transition={reducedMotion ? "none" : "transform 200ms ease-out"}>
                                        <FiChevronDown />
                                    </Box>
                                </chakra.button>
                                {open && (
                                    <Box id={panelId} px="3" pb="3"
                                        css={reducedMotion ? undefined : { animation: `${REVEAL} 220ms ease-out` }}>
                                        <HStack gap="0" justify="center" role="list" aria-label={t("game.cheat.decl.example")}>
                                            {row.hand.map((card, j) => (
                                                <Box key={card} role="listitem" ml={j === 0 ? "0" : "-26px"}>
                                                    <PlayingCard card={card} size="sm" />
                                                </Box>
                                            ))}
                                        </HStack>
                                        {row.bela && (
                                            <HStack justify="center" gap="1.5" mt="1.5" fontSize="xs" color={INK_MUTED}>
                                                <SuitIcon suit={BELA_TRUMP} size="12px" />
                                                <Text>{t("game.cheat.decl.belaExample", { suit: t(`game.suit.${BELA_TRUMP}`) })}</Text>
                                            </HStack>
                                        )}
                                    </Box>
                                )}
                            </Box>
                        )
                    })}
                </VStack>
            )}
            {!declarationsOff && (
                <Text fontSize="xs" color={INK_MUTED}>{t("game.cheat.decl.note")}</Text>
            )}
        </VStack>
    )
}

/* ── Section 3 ─────────────────────────────────────────────────────────── */

function RulesSection({ room }: { room?: RoomState | null }) {
    const { t } = useTranslation()
    const rules: string[] = [
        t("game.cheat.rules.follow"),
        t("game.cheat.rules.trump"),
        t("game.cheat.rules.bonus", { last: LAST_TRICK_POINTS, stiglja: STIGLJA_POINTS }),
        t("game.cheat.rules.fall"),
    ]
    if (room == null) {
        rules.push(t("game.cheat.rules.targetAny"))
    } else if (room.targetScore === QUICK_TARGET) {
        rules.push(t("game.cheat.rules.targetQuick", { target: room.targetScore }))
    } else {
        rules.push(t("game.cheat.rules.target", { target: room.targetScore }))
        rules.push(room.gameEndRule === "dosta" ? t("game.cheat.rules.endDosta") : t("game.cheat.rules.endProlaz"))
    }
    return (
        <VStack as="ul" align="stretch" gap="2" listStyleType="none" m="0" p="0">
            {rules.map((rule) => (
                <HStack as="li" key={rule} align="flex-start" gap="2.5">
                    <Box flexShrink={0} mt="7px" boxSize="6px" rounded="full" bg="brand.solid" aria-hidden="true" />
                    <Text fontSize="sm" color={INK} lineHeight="1.45">{rule}</Text>
                </HStack>
            ))}
        </VStack>
    )
}

/* ── Frame ─────────────────────────────────────────────────────────────── */

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <Box as="section">
            <Text as="h3" fontSize="sm" fontWeight="bold" color={INK} mb="2.5">{title}</Text>
            {children}
        </Box>
    )
}

export default function CheatSheet({ open, onClose, room }: {
    open: boolean
    onClose: () => void
    /** The room being sat in: its switches and target shape the sheet. */
    room?: RoomState | null
}) {
    const { t } = useTranslation()
    const phoneSheet = usePhoneSheet()

    const parts = (
        <>
            <SheetHeader display="flex" alignItems="center" justifyContent="space-between" gap="2">
                <SheetTitle>{t("game.cheat.title")}</SheetTitle>
                <SheetCloseTrigger>
                    <IconButton aria-label={t("game.common.close")} size="sm" variant="ghost" color={INK_MUTED} onClick={onClose}>
                        <FiX />
                    </IconButton>
                </SheetCloseTrigger>
            </SheetHeader>
            <SheetBody pt="1" pb="5">
                <VStack align="stretch" gap="6">
                    <Section title={t("game.cheat.strength.title")}><StrengthSection /></Section>
                    <Section title={t("game.cheat.decl.title")}><DeclarationsSection room={room} /></Section>
                    <Section title={t("game.cheat.rules.title")}><RulesSection room={room} /></Section>
                </VStack>
            </SheetBody>
        </>
    )

    if (phoneSheet) {
        return (
            // The whole sheet drags, as in GameSettingsSheet: a pull down
            // closes it once the body is at its top, otherwise it scrolls.
            <BottomSheet open={open} onOpenChange={(next) => { if (!next) onClose() }}>
                {parts}
            </BottomSheet>
        )
    }

    return (
        <Dialog.Root open={open} onOpenChange={(e) => { if (!e.open) onClose() }} placement="center" scrollBehavior="inside"
            // Both frames unmount when closed, so every opening starts at the
            // top with every declaration row folded.
            lazyMount unmountOnExit>
            <Portal>
                <Dialog.Backdrop backdropFilter="blur(6px)" />
                <Dialog.Positioner>
                    <Dialog.Content maxW={{ base: "94%", sm: "480px" }} rounded="2xl"
                        css={{ ...DIALOG_SHORT_LANDSCAPE, [TABLET]: { maxW: "560px" } }}>
                        {parts}
                    </Dialog.Content>
                </Dialog.Positioner>
            </Portal>
        </Dialog.Root>
    )
}
