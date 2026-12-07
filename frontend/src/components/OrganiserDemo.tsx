import { useEffect, useRef, useState, type ReactNode } from "react"
import { Badge, Box, Button, chakra, Dialog, Heading, HStack, IconButton, Input, InputGroup, Portal, Text, VStack } from "@chakra-ui/react"
import {
    FiArrowRight, FiAward, FiCheck, FiCheckCircle, FiCircle, FiDollarSign, FiFlag, FiHeart, FiInfo, FiPlay, FiPlus,
    FiRotateCcw, FiShuffle, FiTrash2, FiUserPlus, FiUsers, FiX,
} from "react-icons/fi"

import { usePlural, useTranslation } from "../i18n"
import { PairAvatar } from "./PairsSection"

/* ──────────────────────────────────────────────────────────────────────────
   OrganiserDemo — the tournament page's "Demo" section (2026-12-07, owner).

   A practice tournament for someone organising for the first time. It is a
   small copy of the real page: a tournament menu on the left with the section
   being shown highlighted, and that section's real-looking screen on the
   right — "Parovi" with the quick-add card and the pair cards, "Ždrijeb" with
   the start card, the toolbar and the round's table rows. After round 1 the
   losing pairs can be sold a life ("repasaž") in "Parovi", and round 2 is
   drawn from the winners and the revived pairs. The organiser does
   each step by hand, in the order an evening goes, and has to open "Ždrijeb"
   from the menu themselves, exactly as on the real page.

   Everything is LOCAL STATE. Nothing here reads or writes the real tournament,
   and nothing survives leaving the section. The draw is a plain shuffle (an
   odd pair out gets the bye); the real pairing rules live on the server.
   ────────────────────────────────────────────────────────────────────── */

type StepKey = "pairs" | "fees" | "start" | "draw" | "results" | "repassage" | "round2"
/** setup → started → drawn (round 1 playing) → roundDone (round 1 over, lives on sale) → finished (round 2 drawn). */
type Phase = "setup" | "started" | "drawn" | "roundDone" | "finished"
type View = "pairs" | "bracket"
type DemoPair = { id: number; name: string; paid: boolean; out?: boolean; life?: boolean }
type DemoMatch = { table: number; a: DemoPair; b: DemoPair | null; winnerId: number | null }

const STEP_ORDER: StepKey[] = ["pairs", "fees", "start", "draw", "results", "repassage", "round2"]
/** Sample roster the practice starts with; the organiser adds the fourth pair. */
const SEED_NAMES = ["Marko & Ivan", "Josip & Luka", "Ante & Petar"]
const MIN_PAIRS = SEED_NAMES.length + 1
const MAX_PAIRS = 8

const seedPairs = (): DemoPair[] => SEED_NAMES.map((name, i) => ({ id: i + 1, name, paid: false }))

function drawMatches(pairs: DemoPair[]): DemoMatch[] {
    const pool = [...pairs]
    for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[pool[i], pool[j]] = [pool[j], pool[i]]
    }
    const matches: DemoMatch[] = []
    for (let i = 0; i < pool.length; i += 2) {
        const b = pool[i + 1] ?? null
        // A bye is a win without a match, so it needs no click.
        matches.push({ table: matches.length + 1, a: pool[i], b, winnerId: b ? null : pool[i].id })
    }
    return matches
}

/* The draw is shown being made INSIDE the round card (2026-12-07, owner; a
   full-screen overlay took the practice away from the page it is teaching):
   table by table the two names spin through the pairs still waiting and land
   on the pairing. */
/** How long one table spins before its pairing lands. */
const DRAW_STEP_MS = 850
/** How often the spinning names change. */
const DRAW_SPIN_MS = 70

/* ---------- Showing the next thing to press ----------
   SPOTLIGHT goes on exactly ONE element per step. Its second box-shadow is a
   veil thousands of pixels wide, clipped by the frame's `overflow: hidden`, so
   everything else in the copy of the page greys out and only the target stays
   in full colour; the first shadow is a ring that pulses. One element only:
   two veils would grey each other out. Where a step has several things to
   press (every unpaid pair, every table), the spotlight sits on their common
   box and each control inside carries the quiet INNER ring. */
const VEIL = "color-mix(in srgb, var(--chakra-colors-bg-canvas) 82%, transparent)"
const RING = "var(--chakra-colors-brand-solid)"
const PULSE_CSS = `
@keyframes organiser-demo-pulse {
    0%, 100% { box-shadow: 0 0 0 2px ${RING}, 0 0 0 9999px ${VEIL}; }
    50% { box-shadow: 0 0 0 7px color-mix(in srgb, ${RING} 45%, transparent), 0 0 0 9999px ${VEIL}; }
}`
const SPOTLIGHT = {
    position: "relative",
    zIndex: 2,
    boxShadow: `0 0 0 2px ${RING}, 0 0 0 9999px ${VEIL}`,
    animation: "organiser-demo-pulse 1.4s ease-in-out infinite",
    "@media (prefers-reduced-motion: reduce)": { animation: "none" },
} as const
/** The same, for a box that holds several controls: room for the ring around them. */
const SPOTLIGHT_GROUP = { ...SPOTLIGHT, padding: "8px", margin: "-8px", borderRadius: "var(--chakra-radii-l3)" } as const
/** A control inside a spotlighted box. */
const INNER = { outline: "2px solid", outlineColor: "brand.solid", outlineOffset: "2px" } as const

/** The real page's panel card. */
function Panel({ children, ...rest }: { children: ReactNode } & Record<string, unknown>) {
    return (
        <Box bg="bg.panel" borderWidth="1px" borderColor="border" rounded="l3" shadow="card" {...rest}>
            {children}
        </Box>
    )
}

export default function OrganiserDemo({
    onOpenTab,
}: {
    /** Jump to the real section once the practice is over. */
    onOpenTab: (tab: "pairs" | "bracket") => void
}) {
    const { t } = useTranslation()
    const plural = usePlural()
    const [pairs, setPairs] = useState<DemoPair[]>(seedPairs)
    const [phase, setPhase] = useState<Phase>("setup")
    const [view, setView] = useState<View>("pairs")
    const [matches, setMatches] = useState<DemoMatch[]>([])
    const [matches2, setMatches2] = useState<DemoMatch[]>([])
    const [doneOpen, setDoneOpen] = useState(false)
    /** The round whose draw is being shown, and how many of its tables have landed. */
    const [drawing, setDrawing] = useState<{ round: 1 | 2; revealed: number } | null>(null)
    const [spin, setSpin] = useState<[string, string]>(["", ""])
    const [draft, setDraft] = useState("")
    const [draftPaid, setDraftPaid] = useState(false)
    const nextId = useRef(SEED_NAMES.length + 1)

    const paidCount = pairs.filter((p) => p.paid).length
    const enoughPairs = pairs.length >= MIN_PAIRS
    const allPaid = pairs.length > 0 && paidCount === pairs.length
    const allDecided = matches.length > 0 && matches.every((m) => m.winnerId != null)
    const begun = phase !== "setup"

    const livesBought = pairs.filter((p) => p.life).length
    const current: StepKey | null =
        phase === "finished" ? null
            : phase === "roundDone" ? (livesBought === 0 ? "repassage" : "round2")
            : phase === "drawn" ? "results"
                : phase === "started" ? "draw"
                    : !enoughPairs ? "pairs"
                        : !allPaid ? "fees"
                            : "start"
    const doneCount = current ? STEP_ORDER.indexOf(current) : STEP_ORDER.length
    /** Where the current step is done on the real page. */
    const stepView: View = current === "pairs" || current === "fees" || current === "repassage" ? "pairs" : "bracket"
    const wrongView = current != null && view !== stepView

    function addPair() {
        const name = draft.trim()
        if (!name || pairs.length >= MAX_PAIRS || begun) return
        setPairs((list) => [...list, { id: nextId.current++, name, paid: draftPaid }])
        setDraft("")
    }

    function restart() {
        nextId.current = SEED_NAMES.length + 1
        setPairs(seedPairs())
        setMatches([])
        setMatches2([])
        setDoneOpen(false)
        setDrawing(null)
        setDraft("")
        setDraftPaid(false)
        setPhase("setup")
        setView("pairs")
    }

    function startDrawing(round: 1 | 2) {
        const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        if (reduce) {
            if (round === 2) setDoneOpen(true)
            return
        }
        setDrawing({ round, revealed: 0 })
    }

    /* One table at a time: spin the names of the pairs not seated yet, then
       land. Runs off `drawing`, so "Ponovi demo" (which clears it) stops it. */
    const drawList = drawing ? (drawing.round === 1 ? matches : matches2) : []
    useEffect(() => {
        if (!drawing) return
        if (drawing.revealed >= drawList.length) {
            setDrawing(null)
            if (drawing.round === 2) setDoneOpen(true)
            return
        }
        const waiting = drawList.slice(drawing.revealed).flatMap((m) => (m.b ? [m.a.name, m.b.name] : [m.a.name]))
        const pick = () => waiting[Math.floor(Math.random() * waiting.length)] ?? ""
        const spinId = window.setInterval(() => setSpin([pick(), pick()]), DRAW_SPIN_MS)
        const landId = window.setTimeout(
            () => setDrawing((d) => (d ? { ...d, revealed: d.revealed + 1 } : d)),
            DRAW_STEP_MS,
        )
        return () => {
            window.clearInterval(spinId)
            window.clearTimeout(landId)
        }
        // `drawList` is derived from `drawing` and the match lists, which do
        // not change while a draw is being shown.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [drawing])

    /** Round 1 is over: every pair that lost a played match is out. */
    function finishRoundOne() {
        const losers = new Set(matches.flatMap((m) => (m.b ? [m.a.id, m.b.id].filter((id) => id !== m.winnerId) : [])))
        setPairs((list) => list.map((p) => ({ ...p, out: losers.has(p.id) })))
        setPhase("roundDone")
        // The next thing to do is on the roster, so the menu spotlight shows the way.
    }

    function buyLife(id: number) {
        setPairs((list) => list.map((p) => (p.id === id ? { ...p, out: false, life: true } : p)))
    }

    /** Round 2: the winners plus whoever bought a life. */
    function drawRoundTwo() {
        const drawn = drawMatches(pairs.filter((p) => !p.out))
        setMatches2(drawn)
        setPhase("finished")
        // The closing note waits for the draw animation to end.
        startDrawing(2)
    }

    /* The veil is only a shadow, so it does not stop a click. Everything that
       is greyed out is also made `inert` (no pointer, no keyboard, hidden from
       assistive tech) until its own step; once the practice is over nothing
       is locked. */
    const lock = (isTarget: boolean) => (current && !isTarget ? { inert: true } : {})

    const viewLabel: Record<View, string> = {
        pairs: t("tournament.tab.pairs"),
        bracket: t("tournament.tab.bracket"),
    }
    const hint = !current ? t("common.organiserSteps.done.body")
        : wrongView ? t("common.organiserSteps.goToSection", { tab: viewLabel[stepView] })
            : current === "fees" ? t("common.organiserSteps.fees.hint", { paid: paidCount, total: pairs.length })
                : current === "results" ? `${t("common.organiserSteps.pickWinner")} ${t("common.organiserSteps.results.hint")}`
                    : t(`common.organiserSteps.${current}.hint`)

    /* ---------- The copy of the tournament menu ----------
       Only the two sections the practice uses can be opened; the rest are
       there so the menu reads as the real one. */
    const navItems: { key: string; label: string; icon: ReactNode; view?: View }[] = [
        { key: "details", label: t("tournament.tab.details"), icon: <FiInfo size={14} /> },
        { key: "pairs", label: viewLabel.pairs, icon: <FiUsers size={14} />, view: "pairs" },
        { key: "bracket", label: viewLabel.bracket, icon: <FiShuffle size={14} />, view: "bracket" },
        { key: "rules", label: t("tournament.tab.rules"), icon: <FiAward size={14} /> },
        { key: "cjenik", label: t("tournament.tab.cjenik"), icon: <FiDollarSign size={14} /> },
    ]
    const nav = (
        <Box
            as="nav"
            aria-label={t("common.organiserSteps.navAria")}
            flexShrink={0}
            w={{ base: "full", md: "168px" }}
            p="2"
            bg="bg.panel"
            borderColor="border.subtle"
            borderRightWidth={{ base: "0", md: "1px" }}
            borderBottomWidth={{ base: "1px", md: "0" }}
            display="flex"
            flexDirection={{ base: "row", md: "column" }}
            gap="1"
            flexWrap={{ base: "wrap", md: "nowrap" }}
        >
            {navItems.map((item) => {
                const active = item.view === view
                const wanted = wrongView && item.view === stepView
                return (
                    <chakra.button
                        key={item.key}
                        type="button"
                        // While a step is running only the menu item it asks for can be pressed.
                        disabled={!item.view || (current != null && !wanted)}
                        aria-current={active ? "page" : undefined}
                        onClick={() => item.view && setView(item.view)}
                        display="flex"
                        alignItems="center"
                        gap="2"
                        flexShrink={0}
                        px="3"
                        h="9"
                        rounded="l2"
                        fontSize="sm"
                        fontWeight={active ? "semibold" : "medium"}
                        textAlign="left"
                        whiteSpace="nowrap"
                        cursor={item.view && (current == null || wanted) ? "pointer" : "default"}
                        bg={active ? "brand.solid" : "transparent"}
                        color={active ? "brand.contrast" : item.view ? "fg" : "fg.subtle"}
                        _hover={item.view && !active ? { bg: "bg.muted" } : undefined}
                        css={wanted ? SPOTLIGHT : undefined}
                    >
                        {item.icon} {item.label}
                    </chakra.button>
                )
            })}
        </Box>
    )

    /* ---------- "Parovi" ---------- */
    const pairsScreen = (
        <VStack align="stretch" gap="4">
            {!begun && (
                <Panel p="3" css={current === "pairs" ? SPOTLIGHT : undefined} {...lock(current === "pairs")}>
                    <HStack
                        as="form"
                        gap="2"
                        wrap="wrap"
                        onSubmit={(e) => {
                            e.preventDefault()
                            addPair()
                        }}
                    >
                        <InputGroup flex="1" minW="180px" startElement={<FiUserPlus />}>
                            <Input
                                size="sm"
                                fontSize="16px"
                                value={draft}
                                maxLength={60}
                                disabled={pairs.length >= MAX_PAIRS}
                                onChange={(e) => setDraft(e.target.value)}
                                placeholder={t("tournament.pairs.quickPlaceholder")}
                                aria-label={t("tournament.pairs.quickPlaceholder")}
                            />
                        </InputGroup>
                        <chakra.label
                            display="inline-flex"
                            alignItems="center"
                            gap="2"
                            px="2.5"
                            h="9"
                            rounded="l2"
                            borderWidth="1px"
                            borderColor="border.subtle"
                            fontSize="sm"
                            cursor="pointer"
                        >
                            <input type="checkbox" checked={draftPaid} onChange={(e) => setDraftPaid(e.target.checked)} />
                            {t("tournament.pairs.quickPaid")}
                        </chakra.label>
                        <Button type="submit" size="sm" colorPalette="brand" disabled={!draft.trim() || pairs.length >= MAX_PAIRS}>
                            <FiPlus /> {t("tournament.pairs.quickAdd")}
                        </Button>
                    </HStack>
                </Panel>
            )}

            {([false, true] as const).map((outGroup) => {
                const group = pairs.filter((p) => !!p.out === outGroup)
                // "Eliminirani" exists only once somebody has lost.
                if (outGroup && group.length === 0) return null
                return (
                    <VStack
                        key={String(outGroup)}
                        align="stretch"
                        gap="2"
                        css={(outGroup ? current === "repassage" : current === "fees") ? SPOTLIGHT_GROUP : undefined}
                        {...lock(outGroup ? current === "repassage" : current === "fees")}
                    >
                        <HStack justify="center" align="baseline" gap="2">
                            <Text fontSize="sm" fontWeight="bold" letterSpacing="wider" textTransform="uppercase" color="fg.muted">
                                {t(outGroup ? "tournament.pairs.eliminatedHeading"
                                    : begun ? "tournament.pairs.inPlayHeading" : "tournament.pairs.registeredHeading")}
                            </Text>
                            <Text fontSize="sm" color="fg.muted">{plural("tournament.pairs.groupCount", group.length)}</Text>
                        </HStack>
                        {group.map((p) => (
                            <Panel key={p.id} px="3" py="2.5" shadow="none">
                                <HStack gap="3" align="center">
                                    <PairAvatar name={p.name} eliminated={p.out} />
                                    <Box flex="1" minW="0">
                                        <Text fontSize="sm" fontWeight="medium" truncate>{p.name}</Text>
                                        <HStack gap="2" mt="1" wrap="wrap">
                                            {!begun && (
                                                <Badge size="sm" variant="subtle" colorPalette={p.paid ? "green" : "red"}>
                                                    {p.paid ? <FiCheck size={10} /> : <FiX size={10} />}
                                                    {t(p.paid ? "tournament.pairs.paid" : "tournament.pairs.unpaid")}
                                                </Badge>
                                            )}
                                            {p.out && (
                                                <Badge size="sm" variant="subtle" colorPalette="gray">
                                                    {t("tournament.pairs.eliminated")}
                                                </Badge>
                                            )}
                                            {p.life && (
                                                <Badge size="sm" variant="subtle" colorPalette="red">
                                                    <FiHeart size={10} /> {t("tournament.pairs.noLife")}
                                                </Badge>
                                            )}
                                            {/* Same rule as the real roster: only between the
                                                loss and the next draw. */}
                                            {p.out && phase === "roundDone" && (
                                                <Button
                                                    size="xs"
                                                    h="6"
                                                    colorPalette="green"
                                                    css={current === "repassage" ? INNER : undefined}
                                                    onClick={() => buyLife(p.id)}
                                                >
                                                    <FiHeart /> {t("tournament.pairs.life.buy")}
                                                </Button>
                                            )}
                                            {!begun && !p.paid && (
                                                <Button
                                                    size="xs"
                                                    h="6"
                                                    colorPalette="red"
                                                    css={current === "fees" ? INNER : undefined}
                                                    onClick={() => setPairs((list) => list.map((x) => (x.id === p.id ? { ...x, paid: true } : x)))}
                                                >
                                                    <FiDollarSign /> {t("tournament.pairs.markPaid")}
                                                </Button>
                                            )}
                                            {!begun && (
                                                <IconButton
                                                    size="xs"
                                                    h="6"
                                                    minW="6"
                                                    variant="outline"
                                                    colorPalette="red"
                                                    aria-label={`${t("common.delete")}: ${p.name}`}
                                                    onClick={() => setPairs((list) => list.filter((x) => x.id !== p.id))}
                                                >
                                                    <FiTrash2 />
                                                </IconButton>
                                            )}
                                        </HStack>
                                    </Box>
                                </HStack>
                            </Panel>
                        ))}
                    </VStack>
                )
            })}
        </VStack>
    )

    /* ---------- "Ždrijeb" ---------- */
    const pairBox = (m: DemoMatch, p: DemoPair, live: boolean) => {
        const isWinner = m.winnerId === p.id
        const decided = m.winnerId != null
        const pickable = live && !!m.b
        const box = {
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "2",
            w: "full",
            minW: "0",
            minH: "40px",
            px: "3",
            py: "1.5",
            rounded: "l2",
            borderWidth: "1px",
            borderColor: isWinner ? "green.solid" : decided ? "border" : "transparent",
            bg: isWinner ? "green.subtle" : decided ? "transparent" : "bg.muted",
        } as const
        const inner = (
            <>
                {(isWinner || pickable) && (
                    <Box color={isWinner ? "green.fg" : "fg.subtle"} flexShrink={0} display="flex" aria-hidden="true">
                        {isWinner ? <FiCheckCircle size={18} /> : <FiCircle size={18} />}
                    </Box>
                )}
                <Text
                    minW="0"
                    fontSize="sm"
                    fontWeight={isWinner ? "bold" : decided ? "normal" : "medium"}
                    color={isWinner ? "green.fg" : decided ? "fg.muted" : "fg.ink"}
                    truncate
                >
                    {p.name}
                </Text>
            </>
        )
        if (!pickable) return <Box {...box}>{inner}</Box>
        return (
            <chakra.button
                type="button"
                {...box}
                cursor="pointer"
                aria-pressed={isWinner}
                title={t("common.organiserSteps.winner")}
                onClick={() => setMatches((list) => list.map((x) => (x.table === m.table ? { ...x, winnerId: p.id } : x)))}
                _hover={{ bg: isWinner ? "green.subtle" : "bg.emphasized" }}
            >
                {inner}
            </chakra.button>
        )
    }

    /** Where a table is in the draw being shown: landed, spinning now, or still empty. */
    const rowState = (round: number, index: number): "seated" | "spinning" | "waiting" =>
        !drawing || drawing.round !== round || index < drawing.revealed ? "seated"
            : index === drawing.revealed ? "spinning" : "waiting"
    /** A pair box while its table is being drawn: the spinning name, or nothing yet. */
    const spinBox = (name: string) => (
        <Box
            display="flex"
            alignItems="center"
            justifyContent="center"
            w="full"
            minW="0"
            minH="40px"
            px="3"
            rounded="l2"
            borderWidth="1px"
            borderStyle="dashed"
            borderColor={name ? "brand.solid" : "border"}
            aria-hidden="true"
        >
            <Text fontSize="sm" fontWeight="medium" color="fg.muted" truncate>{name || "…"}</Text>
        </Box>
    )

    /** One round's card. `live` = winners can still be picked and the round finished. */
    const roundCard = (n: number, list: DemoMatch[], live: boolean, done: boolean) => (
                <Panel key={n} px={{ base: "3", md: "4" }} py="3" css={live ? SPOTLIGHT : undefined} {...lock(live)}>
                    <HStack justify="space-between" gap="2" wrap="wrap" mb="3">
                        <HStack gap="2">
                            <Heading as="h3" fontSize="lg">{t("tournament.round.heading", { n })}</Heading>
                            <Badge variant="subtle" colorPalette={done ? "green" : "yellow"} size="sm">
                                {done
                                    ? <HStack gap="1"><FiCheckCircle size={11} /> {t("tournament.round.completed")}</HStack>
                                    : t("tournament.round.inProgress")}
                            </Badge>
                        </HStack>
                        {live && (
                            <Button
                                size="xs"
                                colorPalette="green"
                                disabled={!allDecided}
                                css={allDecided ? INNER : undefined}
                                onClick={finishRoundOne}
                            >
                                <FiFlag /> {t("tournament.round.finishButton")}
                            </Button>
                        )}
                    </HStack>
                    <VStack align="stretch" gap="2">
                        {list.map((m, i) => (
                            <Box
                                key={m.table}
                                display="grid"
                                gridTemplateColumns={{ base: "56px minmax(0, 1fr)", md: "64px minmax(0, 1fr) auto minmax(0, 1fr)" }}
                                alignItems="center"
                                gap="2"
                                p="2"
                                rounded="l2"
                                borderWidth="1px"
                                borderColor={m.winnerId != null ? "green.muted" : "border"}
                            >
                                <VStack
                                    gap="0"
                                    py="1"
                                    rounded="l2"
                                    borderWidth="1px"
                                    borderColor="border"
                                    bg="bg.panel"
                                    gridRow={{ base: m.b ? "span 2" : undefined, md: "auto" }}
                                >
                                    <Text fontSize="2xs" letterSpacing="widest" textTransform="uppercase" color="fg.muted">
                                        {m.b ? t("tournament.tableLabel") : t("tournament.bracket.bye")}
                                    </Text>
                                    {m.b && <Text fontWeight="bold" fontFamily="mono" lineHeight="1.1">{m.table}</Text>}
                                </VStack>
                                {rowState(n, i) === "seated" ? pairBox(m, m.a, live) : spinBox(rowState(n, i) === "spinning" ? spin[0] : "")}
                                {m.b && (
                                    <>
                                        <Text display={{ base: "none", md: "block" }} fontSize="xs" color="fg.muted" textTransform="uppercase" px="2">
                                            {t("tournament.match.versus")}
                                        </Text>
                                        {rowState(n, i) === "seated" ? pairBox(m, m.b, live) : spinBox(rowState(n, i) === "spinning" ? spin[1] : "")}
                                    </>
                                )}
                            </Box>
                        ))}
                    </VStack>
                </Panel>
    )

    const bracketScreen = !begun ? (
        <Panel p="6" {...lock(current === "start")}>
            <VStack gap="3">
                <Text fontWeight="semibold">{t("tournament.bracket.notStartedTitle")}</Text>
                <Button
                    size="lg"
                    colorPalette="orange"
                    disabled={current !== "start"}
                    title={current !== "start" ? t("common.organiserSteps.startBlocked") : undefined}
                    css={current === "start" ? SPOTLIGHT : undefined}
                    onClick={() => setPhase("started")}
                >
                    <FiPlay /> {t("tournament.start.button")}
                </Button>
                {current !== "start" && (
                    <Text fontSize="xs" color="fg.muted">{t("common.organiserSteps.startBlocked")}</Text>
                )}
            </VStack>
        </Panel>
    ) : (
        <VStack align="stretch" gap="3">
            <Panel px="3" py="2.5" {...lock(phase === "started" || current === "round2")}>
                <HStack justify="flex-end">
                    <Button
                        size="xs"
                        colorPalette="blue"
                        disabled={!(phase === "started" || current === "round2")}
                        css={phase === "started" || current === "round2" ? SPOTLIGHT : undefined}
                        onClick={() => {
                            if (phase === "started") {
                                const drawn = drawMatches(pairs)
                                setMatches(drawn)
                                setPhase("drawn")
                                startDrawing(1)
                            } else {
                                drawRoundTwo()
                            }
                        }}
                    >
                        <FiShuffle /> {t(matches.length === 0 ? "tournament.round.generateFirst" : "tournament.round.generate")}
                    </Button>
                </HStack>
            </Panel>

            {matches.length > 0 && roundCard(1, matches, phase === "drawn" && !drawing, phase !== "drawn")}
            {matches2.length > 0 && roundCard(2, matches2, false, false)}
        </VStack>
    )

    return (
        <Box rounded="l3" bg="bg.panel" borderWidth="1px" borderColor="border.subtle" p={{ base: "4", md: "5" }}>
            <HStack justify="space-between" align="center" gap="3" mb="1">
                <Heading as="h2" size="md">{t("common.organiserSteps.title")}</Heading>
                <Button size="xs" variant="ghost" onClick={restart}>
                    <FiRotateCcw /> {t("common.organiserSteps.restart")}
                </Button>
            </HStack>
            <Text fontSize="xs" color="fg.muted" mb="4">{t("common.organiserSteps.sandbox")}</Text>

            {/* Where the practice is: done steps ticked, the current one filled. */}
            <HStack as="ol" gap="1.5" wrap="wrap" mb="4" listStyleType="none">
                {STEP_ORDER.map((key, i) => {
                    const done = i < doneCount
                    const active = key === current
                    return (
                        <HStack
                            as="li"
                            key={key}
                            gap="1.5"
                            pl="1"
                            pr="2.5"
                            h="7"
                            rounded="full"
                            fontSize="xs"
                            fontWeight={active ? "semibold" : "normal"}
                            borderWidth="1px"
                            borderColor={active ? "brand.solid" : "border.subtle"}
                            bg={active ? "brand.subtle" : "transparent"}
                            color={active ? "brand.fg" : "fg.muted"}
                            aria-current={active ? "step" : undefined}
                        >
                            <Box
                                boxSize="5"
                                rounded="full"
                                display="flex"
                                alignItems="center"
                                justifyContent="center"
                                bg={done ? "green.solid" : "transparent"}
                                color={done ? "green.contrast" : "inherit"}
                                borderWidth={done ? "0" : "1px"}
                                borderColor="currentColor"
                            >
                                {done ? <FiCheck size={12} /> : i + 1}
                            </Box>
                            {t(`common.organiserSteps.${key}.title`)}
                        </HStack>
                    )
                })}
            </HStack>

            {/* What to do now. Announced, because it changes under the reader's hands. */}
            {current && (
                <Box aria-live="polite" mb="4" p="3" rounded="l2" bg="bg.canvas">
                    <Text fontWeight="semibold">{t(`common.organiserSteps.${current}.title`)}</Text>
                    <Text fontSize="sm" color="fg.muted" mt="0.5">{hint}</Text>
                </Box>
            )}

            <style>{PULSE_CSS}</style>
            {/* The copy of the page: menu + the section it has open. */}
            <Text fontSize="xs" fontWeight="semibold" color="brand.fg" mb="1.5">
                {t("common.organiserSteps.section", { tab: viewLabel[view] })}
            </Text>
            <Box
                display="flex"
                flexDirection={{ base: "column", md: "row" }}
                rounded="l3"
                borderWidth="1px"
                borderColor="border"
                // `hidden` clips the spotlight's veil to this frame; `isolate`
                // keeps the spotlight's z-index from leaking onto the page.
                overflow="hidden"
                isolation="isolate"
                bg="bg.canvas"
            >
                {nav}
                <Box flex="1" minW="0" p={{ base: "3", md: "4" }}>
                    {view === "pairs" ? pairsScreen : bracketScreen}
                </Box>
            </Box>

            {/* The closing note is a dialog (2026-12-07, owner), opened the
                moment round 2 is drawn. Closing it leaves the finished
                practice on screen; "Ponovi demo" stays in the header. */}
            <Dialog.Root open={doneOpen} onOpenChange={(e) => setDoneOpen(e.open)} placement="center">
                <Portal>
                    <Dialog.Backdrop />
                    <Dialog.Positioner>
                        <Dialog.Content maxW={{ base: "92%", md: "md" }}>
                            <Dialog.Header>
                                <Dialog.Title>{t("common.organiserSteps.done.title")}</Dialog.Title>
                            </Dialog.Header>
                            <Dialog.Body>
                                <Dialog.Description color="fg.muted">
                                    {t("common.organiserSteps.done.body")}
                                </Dialog.Description>
                            </Dialog.Body>
                            <Dialog.Footer gap="2" flexWrap="wrap">
                                <Button variant="outline" onClick={restart}>
                                    <FiRotateCcw /> {t("common.organiserSteps.restart")}
                                </Button>
                                <Button colorPalette="brand" onClick={() => onOpenTab("pairs")}>
                                    {t("common.organiserSteps.open", { tab: viewLabel.pairs })} <FiArrowRight />
                                </Button>
                            </Dialog.Footer>
                        </Dialog.Content>
                    </Dialog.Positioner>
                </Portal>
            </Dialog.Root>
        </Box>
    )
}
