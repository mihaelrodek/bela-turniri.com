import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react"
import { keyframes } from "@emotion/react"
import { Box, Flex, Text, chakra } from "@chakra-ui/react"
import BelaAvatar from "../../components/avatars/BelaAvatar"
import { isAvatarId } from "../../components/avatars/avatarArt"
import type { SeatInfo, Suit } from "@bela/protocol"
import { useTranslation } from "../../i18n"
import type { TurnCountdown } from "../hooks/useTurnCountdown"
import { suitKey } from "../util/cards"
import { occupantName, type Occupant } from "../util/seats"
import { botAvatarPreset } from "../util/botAvatar"
import { REACTION_TEXT_KEYS } from "../util/reactions"
import { MOTION } from "../util/spring"
import { useGamePrefs } from "../hooks/useGamePrefs"
import { getSnapshot, subscribe } from "../gameConnection"
import AvatarPhoto from "./AvatarPhoto"
import PlayerModerationMenu from "./PlayerModerationMenu"
import {
    SEAT_AVATAR_CY,
    SEAT_FAN_BACK_H as FAN_BACK_H,
    SEAT_FAN_BACK_W as FAN_BACK_W,
    SEAT_FAN_GAP as FAN_GAP,
    SEAT_FAN_SCALE as FAN_SCALE,
    SEAT_FAN_STEP as FAN_STEP,
    type FanPlacement,
} from "./landscapeGeometry"
import { CardBack } from "./PlayingCard"
import type { SeatBubble } from "./reactionBubbles"
import SuitGlyph from "./SuitGlyph"
import { INK, INK_MUTED, SHORT, TEAM, type TeamSide } from "./tableStyles"
import { useTablet } from "../../utils/tablet"

/* ──────────────────────────────────────────────────────────────────────────
   Seat — one player around the table.

   ONE ANATOMY, four sides. The seat used to be three different components in
   a trench coat: the top seat laid its parts out in a row, the flanks stacked
   them and then squeezed the name and a chip into a single line (which is why
   a bot called "Bot Ivo" rendered as "Bot…" with empty felt all round it),
   and each of them pinned the dealer's "D" somewhere else. Now every seat is
   the same fixed-width column, in the same order, at the same spacing:

       ┌──────────── var(--seat-w) ─────────────┐
       │            [ AVATAR + marks ]          │  40 / 44 px
       │                  4 px                  │
       │           [ name pill, full width ]    │  ~19 px
       │                  3 px                  │
       │        [ status chip, reserved slot ]  │  16 px
       └────────────────────────────────────────┘   = var(--seat-h)

   Which SIDE a seat is on decides only where the column is pinned
   (`SEAT_ANCHORS`), never what is in it. The status slot keeps its height
   whether or not it has a chip, so a seat never jumps as the deal moves.

   Three facts can live on the avatar, in the SAME corner on every seat —
   that is the whole reason they are corners and not a row of chips:

       top-left      THEY CALLED TRUMP, with the suit  (all deal)
       top-right     they are the dealer

   Every mark is pinned by `pinAt()`, which puts it TANGENT to the outside of
   the turn ring — the dealer's "D" cutting through that ring is what made the
   old right-hand seat look broken.

   The active player has a clear avatar ring and a neutral name pill.
   Human turn deadlines drain around the avatar without moving the seat.

   WHICH PAIR a seat belongs to is the `team` prop, painted from `TEAM`
   (tableStyles.ts, DESIGN §6): our green, theirs gold, on the ring and on the
   name pill. Position said it before — partner opposite, opponents on the
   flanks — and position still says it; the colour just means you do not have
   to re-derive it every time you look up from your own cards. The urgent
   countdown overrides it with red, because "two seconds left" outranks
   "these are the opponents".
   ────────────────────────────────────────────────────────────────────── */

/** What a seat is currently saying out loud, if anything. */
export type SeatBid = { kind: "pass" } | { kind: "suit"; suit: Suit }

/** Permanent marks pinned around the avatar. The temporary reaction is a
 *  separate speech bubble because it now carries a short phrase. */
const MARK = 18
/** …and on a big avatar (the tablet's 72 px seat, 2026-10-29, owner): one
 *  step up, so the dealer coin and the trump medallion keep their weight
 *  against the photo. Picked by `size`, so phones (42) and my docked corner
 *  avatar (44) keep 18. */
const MARK_BIG = 22
const BIG_AVATAR = 60
/** On a tablet, any seat (2026-10-30, owner: "da se jasnije vidi adut i
 *  D"): the called trump and the dealer coin are read from across a 13"
 *  screen, so they get a real coin's size and a glyph that fills it. */
const MARK_TABLET = 32

/** The ring's own thickness, i.e. how far the avatar's outer edge sits from
 *  the photo. Shared by `pinAt` so a mark can be placed outside it. */
const RING = 3

/**
 * A Chakra colour token as something raw CSS can use.
 *
 * The ring is a `conic-gradient` and the spotlight a `radial-gradient`, and a
 * gradient string is handed to the browser verbatim — Chakra never looks
 * inside it for tokens. Both `TEAM.us` (`brand.fg`) and `TEAM.them` (`tan`)
 * are semantic tokens and become their CSS variable; a literal (`#…`) would
 * pass straight through.
 */
function tokenColor(token: string): string {
    return token.startsWith("#") ? token : `var(--chakra-colors-${token.replace(".", "-")})`
}

function initialsOf(name: string): string {
    return (
        name
            .split(/[\s@]+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase())
            .join("") || "?"
    )
}

/**
 * Where a corner mark goes: on the 45° diagonal, just outside the turn ring.
 *
 * Computed rather than hand-tuned because the avatar comes in two sizes (the
 * felt's seats and the smaller one `GameRoomPage` docks in the corner for my
 * own seat) and a fixed `bottom: -4px`
 * that clears the ring at 44 px cuts straight through it at 32 px. Distances
 * are from the centre of the frame, which is `size/2 + RING` in from either
 * edge.
 */
function pinAt(size: number, corner: "tl" | "tr" | "bl" | "br", mark: number): CSSProperties {
    const radius = size / 2 + RING
    // +1 px of air, so the mark's dark halo touches the ring instead of
    // overlapping it.
    const distance = radius + mark / 2 + 1
    const step = distance * Math.SQRT1_2
    const cx = radius + (corner === "tl" || corner === "bl" ? -step : step)
    const cy = radius + (corner === "tl" || corner === "tr" ? -step : step)
    return { left: `${cx - mark / 2}px`, top: `${cy - mark / 2}px` }
}

/**
 * The turn ring as a DRAINING SVG STROKE (2026-10-14, motion review F6,
 * `MOTION.timerOffReact`). It used to be a `conic-gradient` re-drawn from a
 * 4 Hz React tick in `Table` — the whole table re-rendered for it and the arc
 * moved in visible 250 ms steps. Now it is ONE WAAPI animation per deadline,
 * like `TurnProgressBar`: `stroke-dashoffset` from the share left when it
 * starts to empty in exactly the time left, always against the server's
 * absolute deadline (a reconnect or a woken tab starts a fresh animation
 * from wherever the clock really is). SVG rather than `@property
 * --turn-angle`, which iOS Safari only has from 16.4.
 *
 * Same picture as the gradient: a RING-wide band just outside the photo,
 * the lit arc running clockwise from 12 o'clock and shrinking back towards
 * it, the spent part in the dim `border` colour. Urgency only swaps the
 * stroke colour (a re-render, not a restart — the effect does not depend on
 * `tint`). No blink here, as before: the red urgent blink is the bar's.
 */
function TurnRing({
    frame,
    deadline,
    totalMs,
    tint,
}: {
    frame: number
    deadline: number
    totalMs: number
    tint: string
}) {
    const arcRef = useRef<SVGCircleElement | null>(null)
    const radius = (frame - RING) / 2
    const circumference = 2 * Math.PI * radius

    useLayoutEffect(() => {
        const arc = arcRef.current
        if (!arc) return
        const left = Math.max(0, deadline - Date.now())
        const from = totalMs > 0 ? Math.max(0, Math.min(1, left / totalMs)) : 0
        // Resting value = empty, so a dead animation never shows a full dial.
        arc.style.strokeDashoffset = `${circumference}px`
        if (left <= 0) return
        if (typeof arc.animate !== "function") {
            arc.style.strokeDashoffset = `${circumference * (1 - from)}px`
            return
        }
        const animation = arc.animate(
            [
                { strokeDashoffset: `${circumference * (1 - from)}px` },
                { strokeDashoffset: `${circumference}px` },
            ],
            { duration: left, easing: "linear", fill: "forwards" },
        )
        return () => animation.cancel()
    }, [deadline, totalMs, circumference])

    return (
        <svg
            width={frame}
            height={frame}
            viewBox={`0 0 ${frame} ${frame}`}
            aria-hidden="true"
            // Under the photo's frame (zIndex 1), which covers the centre.
            style={{ position: "absolute", inset: 0, zIndex: 0, transform: "rotate(-90deg)", pointerEvents: "none" }}
        >
            <circle
                cx={frame / 2}
                cy={frame / 2}
                r={radius}
                fill="none"
                strokeWidth={RING}
                // CSS, not the presentation attribute: `var()` in an SVG
                // attribute is not reliable across engines.
                style={{ stroke: "var(--chakra-colors-border)" }}
            />
            <circle
                ref={arcRef}
                cx={frame / 2}
                cy={frame / 2}
                r={radius}
                fill="none"
                strokeWidth={RING}
                style={{ stroke: tint }}
                strokeDasharray={`${circumference} ${circumference}`}
            />
        </svg>
    )
}

/**
 * The avatar and everything pinned to it. Exported because `GameRoomPage`
 * shows exactly this for my own seat, docked in the corner, and nothing
 * else — my name is not repeated, and my turn is already said by the pill
 * over the hand.
 */
export function SeatAvatar({
    occupant,
    name,
    size = 44,
    isTurn = false,
    isDealer = false,
    callerTrump = null,
    countdown = null,
    reaction = null,
    reactionAlign = "center",
    reducedMotion = false,
    team = "us",
}: {
    occupant: Occupant | null
    name: string
    /** Edge length of the photo, in px. The ring and every mark scale off it. */
    size?: number
    isTurn?: boolean
    isDealer?: boolean
    /** Which pair this seat plays for, relative to ME (`TEAM` in
     *  tableStyles.ts). Defaults to "us" so my own corner avatar in
     *  `GameRoomPage` needs no argument. */
    team?: TeamSide
    /** Trump suit when THIS seat called it — the marker that has to last the
     *  whole deal, not just the moment they said it. */
    callerTrump?: Suit | null
    countdown?: TurnCountdown | null
    reaction?: SeatBubble | null
    /** Keep a flank seat's speech bubble inside the table; `beside` floats it
     *  to the right of the avatar instead of above it. */
    reactionAlign?: ReactionAlign
    reducedMotion?: boolean
}) {
    const { t } = useTranslation()
    const disconnected = occupant?.kind === "PLAYER" && !occupant.connected
    const avatarUrl = occupant?.kind === "PLAYER" ? occupant.user.avatarUrl : null
    // Same order of preference as `PlayerAvatar` (picked face > photo >
    // initials), kept in step by hand because the felt draws its own avatar:
    // this one carries the turn-clock ring and the seat marks.
    const avatarPreset = occupant?.kind === "PLAYER"
        ? occupant.user.avatarPreset
        : occupant?.kind === "BOT"
            ? occupant.avatarPreset ?? botAvatarPreset(occupant.name)
            : null

    // A conic gradient is the cheapest ring that animates without SVG: the
    // filled arc is the remaining fraction of a human turn clock, the rest is the
    // unspent part of it, drawn dim so the ring reads as a dial and not as a
    // border that happens to be two colours.
    //
    // The lit colour is the SEAT'S TEAM; urgency takes it over because a
    // human seat about to time out is no longer telling you who it plays
    // with. Outside a timed human turn the avatar stays unringed.
    const teamColor = TEAM[team]
    const liveTint = countdown?.urgent ? "var(--chakra-colors-danger)" : tokenColor(teamColor)
    // `MOTION.timerOffReact` (2026-10-14, motion review): the same dial as an
    // SVG stroke that drains by itself (`TurnRing`), so neither this seat nor
    // the table above it re-renders 4× a second for it.
    const ringDeadline = MOTION.timerOffReact && isTurn && countdown ? countdown.deadline : null
    const drawnRing = ringDeadline !== null
    const ring = isTurn && countdown && !drawnRing
        ? `conic-gradient(from 0deg, ${liveTint} ${countdown.fraction * 360}deg, var(--chakra-colors-border) 0deg)`
        : "transparent"

    const frame = size + RING * 2
    const big = size >= BIG_AVATAR
    const tablet = useTablet()
    // My own docked corner avatar (44 px) keeps the smaller coin: a 32 px
    // one there covered the edge of the first card in hand.
    const bigTablet = tablet && big
    const mark = bigTablet ? MARK_TABLET : big || tablet ? MARK_BIG : MARK

    return (
        <Box position="relative" w={`${frame}px`} h={`${frame}px`} flexShrink={0}>
            {ringDeadline !== null && countdown && (
                <TurnRing
                    frame={frame}
                    deadline={ringDeadline}
                    totalMs={countdown.totalMs}
                    tint={liveTint}
                />
            )}
            <Box
                position="absolute"
                inset="0"
                zIndex={1}
                p={`${RING}px`}
                rounded="full"
                background={ring}
                boxShadow="none"
                transition="box-shadow 0.2s ease"
            >
                <Box
                    w="100%"
                    h="100%"
                    rounded="full"
                    overflow="hidden"
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                    bg="bg.opaque"
                    borderWidth="1px"
                    borderStyle={occupant === null ? "dashed" : "solid"}
                    borderColor="border"
                    color={INK}
                    fontWeight="semibold"
                    fontSize={big ? "lg" : size >= 40 ? "sm" : "xs"}
                    opacity={disconnected ? 0.5 : 1}
                >
                    {isAvatarId(avatarPreset) ? (
                        <BelaAvatar id={avatarPreset} boxSize="100%" />
                    ) : avatarUrl ? (
                        <AvatarPhoto src={avatarUrl} fallback={initialsOf(name)} />
                    ) : occupant === null ? (
                        <Text fontSize="md" color={INK_MUTED} aria-hidden="true">+</Text>
                    ) : (
                        initialsOf(name)
                    )}
                </Box>
            </Box>

            {callerTrump && (
                <Mark
                    at={pinAt(size, "tl", mark)}
                    size={mark}
                    bg="brand.50"
                    color="brand.950"
                    label={t("game.seat.calledTrump", { suit: t(suitKey(callerTrump)) })}
                >
                    <SuitGlyph suit={callerTrump} size={bigTablet ? 22 : big || tablet ? 14 : 11} />
                </Mark>
            )}

            {/* The dealer's "D" as a struck COIN: a metal gradient, a darker
                milled edge and the letter cut into it. It is the one mark
                that is about an object a player can picture (the buck at a
                real table), and a flat amber disc was reading as one more
                status chip. */}
            {isDealer && (
                <Mark
                    at={pinAt(size, "tr", mark)}
                    size={mark}
                    bg="linear-gradient(160deg, color-mix(in srgb, var(--chakra-colors-gold) 55%, white) 0%, var(--chakra-colors-gold) 52%, color-mix(in srgb, var(--chakra-colors-gold) 70%, black) 100%)"
                    color="brand.950"
                    label={t("game.seat.dealer")}
                    edge="color-mix(in srgb, var(--chakra-colors-gold) 40%, white)"
                >
                    <Box as="span" fontSize={bigTablet ? "17px" : big || tablet ? "13px" : "11px"} fontWeight="bold" lineHeight="1">
                        {t("game.seat.dealerShort")}
                    </Box>
                </Mark>
            )}

            <ReactionBubble
                bubble={reaction}
                align={reactionAlign}
                frame={frame}
                reducedMotion={reducedMotion}
            />
        </Box>
    )
}

/* The speech bubble's entrance and exit. Module-scope emotion keyframes — a
   nested "@keyframes" in Chakra's `css` prop does not run (game/DESIGN.md;
   the old `belaReactionPop` was exactly that, which is why the bubble just
   blinked in). POP_IN ends on the resting look, so a dead animation still
   leaves a readable bubble; POP_OUT runs `forwards` and the bubble unmounts
   when BUBBLE_EXIT_MS is up either way. */
const POP_IN = keyframes({
    "0%": { opacity: 0, transform: "translateY(8px) scale(0.4)" },
    "55%": { opacity: 1, transform: "translateY(-3px) scale(1.08)" },
    "80%": { transform: "translateY(0) scale(0.98)" },
    "100%": { opacity: 1, transform: "translateY(0) scale(1)" },
})
const POP_OUT = keyframes({
    from: { opacity: 1, transform: "translateY(0) scale(1)" },
    to: { opacity: 0, transform: "translateY(-6px) scale(0.6)" },
})
const FADE_IN = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
const FADE_OUT = keyframes({ from: { opacity: 1 }, to: { opacity: 0 } })
const BUBBLE_IN_MS = 320
const BUBBLE_EXIT_MS = 200
const BUBBLE_FADE_MS = 150

/**
 * The quick phrase floating over a seat, with a real exit: when the bubble's
 * time is up (`useReactionBubbles` drops the seat) the last one is held for
 * BUBBLE_EXIT_MS so it can shrink and fade away instead of vanishing, and a
 * NEW reaction from the same seat (a new id, even the same phrase) remounts
 * the inner bubble via `key` so its pop plays again from the start.
 *
 * Reduced motion (OS or the table's "Smanji animacije") keeps only a short
 * opacity fade — no scale, no float.
 */
/**
 * Where a seat's speech bubble goes, relative to the avatar.
 *
 * `left` / `center` / `right` all float ABOVE it and only differ in which edge
 * the tail hugs. `beside` floats it to the RIGHT, vertically centred: the
 * partner's seat sits right under the table header, and a bubble rising from
 * it landed on the "Zvanja" tile and the two covered each other (2026-10-08,
 * owner report).
 */
export type ReactionAlign = "left" | "center" | "right" | "beside"

/** Exported for the landscape table (2026-10-12, owner: "zašto ne vidim
 *  reakcije u landscapeu?"): my own seat has no avatar there, so the page
 *  floats this bubble over the fan's centre instead. `frame` only matters to
 *  the `left`/`right` tails; `center` works on a zero-size anchor. */
export function ReactionBubble({
    bubble,
    align,
    frame,
    reducedMotion,
}: {
    bubble: SeatBubble | null
    align: ReactionAlign
    frame: number
    reducedMotion: boolean
}) {
    const { t } = useTranslation()
    // What is on screen: the live bubble, or the last one while it leaves.
    const [shown, setShown] = useState<SeatBubble | null>(bubble)
    if (bubble && bubble.id !== shown?.id) setShown(bubble)
    const leaving = bubble === null && shown !== null
    const exitMs = reducedMotion ? BUBBLE_FADE_MS : BUBBLE_EXIT_MS

    useEffect(() => {
        if (!leaving) return
        const id = setTimeout(() => setShown(null), exitMs)
        return () => clearTimeout(id)
    }, [leaving, exitMs])

    if (!shown) return null

    // Grow out of the tail, which points at the avatar.
    const origin = align === "beside"
        ? "0% 50%"
        : align === "left"
            ? `${frame / 2}px 100%`
            : align === "right" ? `calc(100% - ${frame / 2}px) 100%` : "50% 100%"
    const beside = align === "beside"
    const animation = leaving
        ? reducedMotion
            ? `${FADE_OUT} ${BUBBLE_FADE_MS}ms ease-in forwards`
            : `${POP_OUT} ${BUBBLE_EXIT_MS}ms cubic-bezier(0.4, 0, 1, 1) forwards`
        : reducedMotion
            ? `${FADE_IN} ${BUBBLE_FADE_MS}ms ease-out backwards`
            : `${POP_IN} ${BUBBLE_IN_MS}ms cubic-bezier(0.22, 1, 0.36, 1) backwards`

    return (
        <Box
            position="absolute"
            bottom={beside ? "auto" : `calc(100% + 7px)`}
            top={beside ? "50%" : "auto"}
            left={beside ? "calc(100% + 9px)" : align === "right" ? "auto" : align === "left" ? "0" : "50%"}
            right={align === "right" ? "0" : "auto"}
            transform={beside ? "translateY(-50%)" : align === "center" ? "translateX(-50%)" : undefined}
            zIndex={8}
            pointerEvents="none"
            aria-hidden={leaving || undefined}
        >
            <Flex
                key={shown.id}
                position="relative"
                w="max-content"
                maxW="min(180px, calc(100vw - 32px))"
                px="3"
                py="1.5"
                align="center"
                justify="center"
                rounded="xl"
                bg="brand.50"
                color="brand.950"
                borderWidth="1px"
                borderColor="brand.300"
                boxShadow="0 5px 18px rgba(0,0,0,0.28)"
                fontSize="11px"
                fontWeight="semibold"
                lineHeight="short"
                textAlign="center"
                whiteSpace="normal"
                transformOrigin={origin}
                willChange="transform, opacity"
                css={{
                    animation,
                    "&::after": beside
                        ? {
                            // Tail on the left edge, pointing back at the avatar.
                            content: "''",
                            position: "absolute",
                            right: "100%",
                            top: "50%",
                            transform: "translateY(-50%)",
                            borderTop: "5px solid transparent",
                            borderBottom: "5px solid transparent",
                            borderRight: "6px solid var(--chakra-colors-brand-50)",
                        }
                        : {
                            content: "''",
                            position: "absolute",
                            top: "100%",
                            left: align === "left"
                                ? `${frame / 2 - 5}px`
                                : align === "right" ? "auto" : "50%",
                            right: align === "right" ? `${frame / 2 - 5}px` : "auto",
                            transform: align === "center" ? "translateX(-50%)" : undefined,
                            borderLeft: "5px solid transparent",
                            borderRight: "5px solid transparent",
                            borderTop: "6px solid var(--chakra-colors-brand-50)",
                        },
                }}
            >
                <Box as="span" aria-hidden="true" fontSize="14px" mr="1.5" lineHeight="1">{shown.reaction}</Box>
                {t(REACTION_TEXT_KEYS[shown.reaction])}
            </Flex>
        </Box>
    )
}

/** One corner mark. Same disc, same halo, same size for all three permanent
 *  ones — only the fill changes — so "there is something in that corner" is
 *  one glance and reading which one is the second. The dark halo is what
 *  separates a mark from an avatar photo of any colour. */
function Mark({
    at,
    size = MARK,
    bg,
    color,
    label,
    edge,
    children,
}: {
    at: CSSProperties
    /** The disc's edge, px (`MARK`, or `MARK_BIG` on a big avatar). */
    size?: number
    /** A token, or any raw CSS background — the dealer's coin is a gradient. */
    bg: string
    color: string
    label: string
    /** An optional lit inner edge, for the marks that are meant to look
     *  struck rather than printed. */
    edge?: string
    children: ReactNode
}) {
    return (
        <Flex
            position="absolute"
            style={at}
            w={`${size}px`}
            h={`${size}px`}
            align="center"
            justify="center"
            rounded="full"
            zIndex={2}
            background={bg}
            color={color}
            boxShadow={[
                edge ? `inset 0 1px 0 ${edge}` : null,
                "0 0 0 2px var(--chakra-colors-bg-opaque)",
                "0 1px 4px rgba(0,0,0,0.5)",
            ].filter(Boolean).join(", ")}
            lineHeight="1"
            title={label}
            aria-label={label}
            role="img"
        >
            {children}
        </Flex>
    )
}

const selectMyUid = () => getSnapshot().me?.uid ?? null

export default function Seat({
    info,
    isMe = false,
    isTurn = false,
    isDealer = false,
    callerTrump = null,
    countdown = null,
    bid = null,
    reaction = null,
    reactionAlign = "center",
    reducedMotion = false,
    team = "us",
    cardsLeft = null,
    fanPlacement = "right",
}: {
    info: SeatInfo
    isMe?: boolean
    isTurn?: boolean
    isDealer?: boolean
    /** Trump this seat called, for the medallion that lasts the whole deal. */
    callerTrump?: Suit | null
    /** Only passed for the seat on turn. */
    countdown?: TurnCountdown | null
    /** This deal's bid, shown as a chip while the bidding runs. */
    bid?: SeatBid | null
    /** Quick phrase from `chat.reaction`, floated briefly above the avatar. */
    reaction?: SeatBubble | null
    reactionAlign?: ReactionAlign
    reducedMotion?: boolean
    /** My pair or theirs, relative to the viewer (`TEAM`, DESIGN §6). */
    team?: TeamSide
    /** How many cards this seat still holds, drawn as a small fan of backs
     *  beside the avatar (the landscape table, 2026-10-12). Null = no fan. */
    cardsLeft?: number | null
    /** Where the fan lies, relative to the seat block — the side facing
     *  the middle of the table. */
    fanPlacement?: FanPlacement
}) {
    const { t } = useTranslation()
    const occupant = info.occupant
    const name = occupantName(occupant, t("game.seat.empty"))
    const disconnected = occupant?.kind === "PLAYER" && !occupant.connected
    // "Prijavi / Blokiraj" from the table itself (2026-10-14, HIG review /
    // App Review 1.2 — until now only the room lobby had it). Another HUMAN
    // only: never a bot, never me (checked by seat AND by uid, so a second
    // tab of mine across the table is not offered either).
    const myUid = useSyncExternalStore(subscribe, selectMyUid, selectMyUid)
    const moderated = occupant?.kind === "PLAYER" && !isMe && occupant.user.uid !== myUid
        ? occupant.user
        : null
    // A tablet's seat (2026-10-28, owner: seats further apart, bigger): a 72
    // px avatar and a 15 px name in a 156 × 138 block (2026-10-29, owner:
    // "korisnički avatari bi mogli biti veći"; was 52 / 13) — `--seat-w` /
    // `--seat-h` in tableStyles' TABLET block and `TABLET_SEAT_*` in
    // landscapeGeometry grow with it. The corner marks are computed off
    // `size` (`pinAt`, 22 px from 60 px up), and their overhang above the
    // frame SHRINKS as the avatar grows (~8 px at 72 with the 22 px mark), so `pt="10px"`
    // still holds.
    const tablet = useTablet()

    const avatar = (
        <SeatAvatar
            occupant={occupant}
            name={name}
            size={tablet ? 72 : 42}
            isTurn={isTurn}
            isDealer={isDealer}
            callerTrump={callerTrump}
            countdown={countdown}
            reaction={reaction}
            reactionAlign={reactionAlign}
            reducedMotion={reducedMotion}
            team={team}
        />
    )

    // At most one chip, in falling order of urgency, in a slot that keeps its
    // height when empty. Anything PERMANENT about the seat — dealer or called
    // trump — is a mark on the avatar instead, so this line only ever
    // carries what is true right now.
    const chip: ReactNode = disconnected
        ? <Chip tone="danger">{t("game.seat.disconnected")}</Chip>
        // No chip for a pass (2026-09-20, user request): the turn frame moving
        // on already says it, and four "Dalje" labels were noise.
        : bid?.kind === "suit"
            ? <Chip tone="accent"><SuitGlyph suit={bid.suit} size={12} /></Chip>
            : null

    return (
        <Flex
            direction="column"
            align="center"
            gap="0"
            w="var(--seat-w)"
            minH="var(--seat-h)"
            position="relative"
        >
            {cardsLeft !== null && <SeatCardFan count={cardsLeft} placement={fanPlacement} />}

            {/* Whose turn it is: a green frame around the avatar AND the name,
                not an "on turn" chip under them (2026-09-20, user request).
                The frame is always there — transparent off-turn — so a seat
                never changes size as the turn goes round.

                `pt="10px"` (2026-09-20, user report): the dealer's "D" and
                the caller's medallion are pinned OUTSIDE the avatar ring
                (`pinAt` in this file) and overhang its top edge by ~9.04 px
                at `size=42` — with the old 2 px of padding the frame's own
                top border cut straight across both badges instead of
                sitting above them. 10 px clears the 9.04 px overhang with a
                couple of px of air on top; horizontally the badges overhang
                by the same ~9 px, but the seat column (`--seat-w`, 92/116 px)
                gives the 48 px avatar frame 20+ px of clearance on each
                side, so only the top needed the extra room. This adds 8 px
                to the seat block's height — see `SEAT_BLOCK` / `--seat-h` /
                `--box-h` in tableStyles.ts, kept in step. */}
            <Flex
                direction="column"
                align="center"
                w="100%"
                pt="10px"
                pb="1px"
                rounded="xl"
                borderWidth="2px"
                borderColor={isTurn ? "brand.400" : "transparent"}
                bg={isTurn ? "brand.500/15" : "transparent"}
                boxShadow={isTurn ? "0 0 12px var(--chakra-colors-brand-500)" : undefined}
                transition="border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease"
                aria-current={isTurn ? "true" : undefined}
            >
                {/* A tap on another human's avatar opens the same menu the
                    lobby's ⋮ does — no visible chrome on the felt, the avatar
                    (48 px frame) is the target. */}
                {moderated ? (
                    <PlayerModerationMenu uid={moderated.uid} name={moderated.name}>
                        <chakra.button
                            type="button"
                            display="block"
                            p="0"
                            bg="transparent"
                            rounded="full"
                            cursor="pointer"
                            aria-label={t("game.moderation.menuAria", { name: moderated.name })}
                            title={t("game.moderation.menuAria", { name: moderated.name })}
                            _focusVisible={{ outline: "2px solid", outlineColor: "brand.300", outlineOffset: "2px" }}
                        >
                            {avatar}
                        </chakra.button>
                    </PlayerModerationMenu>
                ) : avatar}

                <Box
                    mt="0.5"
                    w="100%"
                    px="1.5"
                    py="0.5"
                    rounded="full"
                    textAlign="center"
                    bg="transparent"
                    color={INK}
                    fontSize={tablet ? "15px" : { base: "11px", md: "12px" }}
                    // Constant weight (2026-09-20, user report): this used to
                    // go bold on turn/me, which changes the text's metrics
                    // and reflows the pill (and everything below it) by a
                    // couple of px every time the turn moves. Whose turn it
                    // is already reads from the frame above, the avatar ring
                    // and "(ti)"/"(you)" in the name itself, so the pill does
                    // not need to repeat it at the cost of a layout jump.
                    fontWeight="medium"
                    lineHeight="1.45"
                    // The pill gets the seat's FULL width now. The old flank seat
                    // shared its line with the status chip, which is why a bot
                    // called "Bot Ivo" rendered as "Bot…" with empty felt on
                    // either side of it. Nothing in this app's own vocabulary
                    // truncates at 92 px / 11 px any more; a long human name still
                    // can, and keeps its `title`.
                    whiteSpace="nowrap"
                    overflow="hidden"
                    textOverflow="ellipsis"
                    title={name}
                    transition="background 0.2s ease, color 0.2s ease"
                >
                    {isMe ? t("game.seat.youSuffix", { name }) : name}
                </Box>
            </Flex>

            {/* The status slot. Present even when empty: four seats that
                change height as the bidding goes round is four seats that
                twitch.

                A landscape phone has no 17 px to spare between the top seat
                and the trick, so there the slot goes entirely — everything it
                could have said is still on the turn ring, on the status pill
                above the hand, or (for the caller) on the avatar's medallion.
                `--seat-h` drops to 84 px under the same query (2026-09-20:
                was 76, +8 in step with `SEAT_BLOCK` growing for the badge-
                clipping fix above); the two have to move together. */}
            <Flex
                minH="17px" // was h 17px — 2026-10-14, HIG review: scaled text grows the slot instead of clipping
                mt="0.5"
                align="center"
                justify="center"
                maxW="100%"
                css={{ [SHORT]: { display: "none" } }}
            >
                {chip}
            </Flex>
        </Flex>
    )
}

/* The fan's sizes (`FAN_*`) live in landscapeGeometry.ts, beside the
   declared cards' flank slots that have to clear it. */

/** The slight hand-held disorder of the backs: ±1.5° at most, the same on
 *  every render (a pattern, not randomness, so nothing twitches). */
const FAN_JITTER = [-1.5, 1, -0.5, 1.5, -1, 0.5, -1.5, 1] as const

/**
 * The cards a seat still holds, face down, IN FRONT of the player, facing
 * the middle of the table (landscape; seventh pass, 2026-10-12, owner — the
 * classic bela apps' picture). A flank seat's backs lie sideways (turned
 * 90°, long axis toward the centre) in a vertical column just inboard of
 * the seat block, centred on the avatar; the partner's (and a spectator's
 * bottom seat's) stand upright in a horizontal row just under (above) it,
 * centred. ~70 % overlap, a ±1.5° jitter. Absolutely placed off the seat
 * block, so the block keeps its size and the anchors stay honest; it is a
 * COUNT (`view.handSizes`), shrinking as cards are played — every back the
 * same CSS-drawn `CardBack` the hand uses for the talon, scaled. Sizes come
 * from landscapeGeometry.ts, which also places the declared cards and the
 * trick clear of it.
 */
function SeatCardFan({ count, placement }: { count: number; placement: FanPlacement }) {
    const [prefs] = useGamePrefs()
    const n = Math.max(0, Math.min(8, count))
    if (n === 0) return null
    const column = placement === "left" || placement === "right"
    const length = FAN_BACK_W + (n - 1) * FAN_STEP
    // One back's footprint in the flow: sideways in a column, upright in a row.
    const backW = column ? FAN_BACK_H : FAN_BACK_W
    const backH = column ? FAN_BACK_W : FAN_BACK_H
    const where: CSSProperties = placement === "right"
        ? { left: `calc(100% + ${FAN_GAP}px)`, top: `${SEAT_AVATAR_CY}px`, transform: "translateY(-50%)" }
        : placement === "left"
            ? { right: `calc(100% + ${FAN_GAP}px)`, top: `${SEAT_AVATAR_CY}px`, transform: "translateY(-50%)" }
            : placement === "below"
                ? { top: `calc(100% + ${FAN_GAP}px)`, left: "50%", transform: "translateX(-50%)" }
                : { bottom: `calc(100% + ${FAN_GAP}px)`, left: "50%", transform: "translateX(-50%)" }
    return (
        <Box
            aria-hidden="true"
            // `Table` measures this box: a thrown card starts its flight
            // from the owner's backs (2026-10-29, owner).
            data-seat-fan=""
            position="absolute"
            style={where}
            w={`${column ? FAN_BACK_H : length}px`}
            h={`${column ? length : FAN_BACK_H}px`}
            pointerEvents="none"
        >
            {Array.from({ length: n }, (_, i) => (
                <Box
                    key={i}
                    position="absolute"
                    {...(column ? { top: `${i * FAN_STEP}px`, left: "0" } : { left: `${i * FAN_STEP}px`, top: "0" })}
                    w={`${backW}px`}
                    h={`${backH}px`}
                >
                    {/* The upright back, centred in its footprint and turned
                        about its own middle — 90° in a column. */}
                    <Box
                        position="absolute"
                        left="50%"
                        top="50%"
                        w={`${FAN_BACK_W}px`}
                        h={`${FAN_BACK_H}px`}
                        transform={`translate(-50%, -50%) rotate(${(column ? 90 : 0) + FAN_JITTER[i]}deg)`}
                    >
                        <Box transform={`scale(${FAN_SCALE})`} transformOrigin="top left" w="56px" h="90px">
                            <CardBack size="sm" deck={prefs.deck} />
                        </Box>
                    </Box>
                </Box>
            ))}
        </Box>
    )
}

/** The one chip shape the seat uses, so every state stays one size. */
function Chip({ children, tone }: { children: ReactNode; tone: "muted" | "accent" | "danger" }) {
    const palette = {
        muted: { bg: "bg.opaque", color: INK_MUTED, border: "border" },
        accent: { bg: "brand.300", color: "brand.950", border: "brand.100" },
        danger: { bg: "danger", color: "brand.contrast", border: "danger" },
    }[tone]

    return (
        <Flex
            align="center"
            gap="1"
            px="1.5"
            rounded="full"
            alignSelf="stretch" // was h 100% (a % of a min-height parent does not resolve)
            maxW="100%"
            flexShrink={0}
            bg={palette.bg}
            color={palette.color}
            borderWidth="1px"
            borderColor={palette.border}
            fontSize="11px" // was 9px — 2026-10-14, HIG review: iOS minimum 11 pt
            fontWeight="bold"
            lineHeight="1"
            textTransform="uppercase"
            letterSpacing="wide"
            whiteSpace="nowrap"
        >
            {children}
        </Flex>
    )
}
