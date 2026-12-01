import { useCallback, useRef, type CSSProperties, type ReactNode } from "react"
import { Box } from "@chakra-ui/react"
import type { Card as CardId, PlayerView, RoomState, Seat as SeatId } from "@bela/protocol"
import type { TrickCard } from "@bela/engine"
import { useTurnClock, useTurnCountdown } from "../hooks/useTurnCountdown"
import { MOTION } from "../util/spring"
import { SEATS, SEAT_ANCHORS, positionOf, teamOf, type TablePosition } from "../util/seats"
import type { SeatBubble } from "./reactionBubbles"
import SeatView, { type SeatBid } from "./Seat"
import TrickArea, { type PileSize } from "./TrickArea"
import type { FanPlacement } from "./landscapeGeometry"
import { tableGeometry } from "./tableStyles"
import { WINTER } from "../../winter/winterMode"

/** The seats' turn ring drains itself (2026-10-14, motion review: one WAAPI
 *  animation per deadline in `Seat.tsx`'s `TurnRing`), so with
 *  `MOTION.timerOffReact` the table re-renders on a new deadline and once when
 *  the clock turns urgent, never at clock cadence. Off = the old 4 Hz tick
 *  feeding the stepped conic gradient. */
const useTableTurnClock = MOTION.timerOffReact ? useTurnClock : useTurnCountdown

/* ──────────────────────────────────────────────────────────────────────────
   Table — player positions and the central trick over the app background.

   MY seat is always at the bottom (`positionOf` rotates everyone by my
   index), and the others run counter-clockwise from there: the player who
   acts after me is on my RIGHT, exactly as at a physical table. Getting that
   direction wrong is the kind of bug nobody reports and everybody feels.

   MY OWN seat is not drawn here. It lives in `GameRoomPage`, docked to the
   bottom-left corner of the play area, next to the hand tray. A SPECTATOR
   has no seat of their own, so for them seat 0 is drawn on the felt as usual,
   and `tableGeometry(true)` widens the space under the trick to make room
   for it.

   THE WHOLE BLOCK IS DRIVEN BY FOUR CSS VARIABLES, set right here and read by
   `SEAT_ANCHORS` and `TrickArea` (see `tableGeometry` in
   tableStyles.ts). The most important of them is `--cy-bottom`: the table's
   centre is that far above the BOTTOM of this box, not at 50 % of it, because
   the bottom seat is normally missing. A symmetric box reserved a whole
   seat's worth of empty felt between the flank seats and the hand — a third
   of the table saying nothing.
   ────────────────────────────────────────────────────────────────────── */

export default function Table({
    room,
    view,
    turnDeadline,
    turnDurationMs,
    trickCards,
    holdingSeat = null,
    flyIn = null,
    collectTo = null,
    reducedMotion = false,
    showTurn = true,
    bids,
    reactions,
    corner,
    declarations,
    anchors = SEAT_ANCHORS,
    geometry,
    pileSize,
    pileFlat = false,
    seatCards = null,
    fanPlacement,
}: {
    room: RoomState
    view: PlayerView
    turnDeadline: number | null
    turnDurationMs: number | null
    /** What to draw in the middle — the live trick, or a resolved one while
     *  its TRICK_WON event is on screen. */
    trickCards: TrickCard[]
    /** Seat whose card is currently winning the trick on the felt. */
    holdingSeat?: SeatId | null
    /** The card being thrown right now; every other card is already at rest. */
    flyIn?: CardId | null
    collectTo?: SeatId | null
    reducedMotion?: boolean
    /** False while a finished trick is still being held and swept: the server
     *  has already handed the turn to the winner, but lighting their seat up
     *  before the trick is even gone reads as a jump (2026-09-20). */
    showTurn?: boolean
    /** Per-seat bid chip while the deal is being called. */
    bids?: Partial<Record<SeatId, SeatBid>>
    /** Per-seat quick phrase currently floating (from `chat.reaction`). */
    reactions?: Partial<Record<SeatId, SeatBubble>>
    /** The felt's top-left corner — the "Štihovi" pill once a trick has
     *  been played (2026-10-08, owner). Empty on every layout: the top seat
     *  is centred and the flank seats sit at mid-height. */
    corner?: ReactNode
    /** The declared cards lying on the felt during the reveal window
     *  (`DeclarationsOnTable`, 2026-10-11). A slot rather than data: it is
     *  rendered INSIDE this box because its slots are stated against the
     *  geometry variables set right here, but what it shows and when is the
     *  page's event business, not the table's. */
    declarations?: ReactNode
    /** Where each table position is pinned. The portrait map by default;
     *  the landscape table passes `LANDSCAPE_SEAT_ANCHORS` (2026-10-12) —
     *  its own map, so the portrait values are never edited for it. */
    anchors?: Record<TablePosition, CSSProperties>
    /** The geometry variables for this box, in place of `tableGeometry`. */
    geometry?: Record<string, unknown>
    /** Draw the trick at one fixed size (see `TrickArea`). */
    pileSize?: PileSize
    /** The landscape table's flatter cross (see `TrickArea`). */
    pileFlat?: boolean
    /** `view.handSizes`, when a seat should show a fan of card backs for the
     *  cards it still holds (landscape, 2026-10-12). Null draws no fans. */
    seatCards?: Record<SeatId, number> | null
    /** Where each seat's fan lies — the side facing the middle
     *  (`LANDSCAPE_FAN_PLACEMENT`, seventh pass 2026-10-12). */
    fanPlacement?: Record<TablePosition, FanPlacement>
}) {
    const mySeat = view.seat
    const botTurn = view.turn !== null && room.seats[view.turn]?.occupant?.kind === "BOT"
    // Bots have a deliberate think pause, not a player-visible timer. Do not
    // keep this whole table re-rendering at clock cadence while they think.
    const countdown = useTableTurnClock(
        botTurn ? null : turnDeadline,
        botTurn ? 0 : (turnDurationMs ?? room.turnTimeoutMs),
    )
    const caller = view.bidding.caller
    const trump = view.bidding.trump
    // Team colour is relative to the VIEWER (DESIGN §6). A spectator has no
    // pair of their own, so they look at the table from seat 0's chair —
    // exactly the chair `positionOf` already seats them in, so the colours
    // and the layout agree about who is partnered with whom.
    const myTeam = teamOf(mySeat ?? 0)

    /* Where a seat's thrown card starts (2026-10-29, owner: in landscape
       the backs are drawn, so a card that materialised 170 px from the
       centre "nije prirodno"): the centre of that seat's row of backs,
       measured when the card mounts, as the pile's own px — the anchor is
       scaled by `--pile-k`, so screen distances are divided by it. Only
       when backs are drawn (`seatCards`); the portrait table keeps its
       fixed fly-in. */
    const rootRef = useRef<HTMLDivElement | null>(null)
    const flyFrom = useCallback((position: TablePosition) => {
        const root = rootRef.current
        if (!root || seatCards === null) return null
        const fan = root.querySelector<HTMLElement>(`[data-table-seat="${position}"] [data-seat-fan]`)
        const anchor = root.querySelector<HTMLElement>("[data-trick-anchor]")
        if (!fan || !anchor) return null
        const f = fan.getBoundingClientRect()
        const a = anchor.getBoundingClientRect()
        const k = Number.parseFloat(getComputedStyle(anchor).getPropertyValue("--pile-k")) || 1
        return { x: (f.left + f.width / 2 - a.left) / k, y: (f.top + f.height / 2 - a.top) / k }
    }, [seatCards])

    return (
        <Box
            ref={rootRef}
            className="fold-game-table"
            position="relative"
            w="100%"
            maxH="100%"
            minH="0"
            px="2"
            // Height, the seat gaps and the centre's offset, in one block.
            // A spectator gets a bottom seat and therefore a taller box.
            css={[
                geometry ?? tableGeometry(mySeat === null),
                // Winter mode: a faint snowy rim around the stadium the seats
                // sit on. Behind every child (first in DOM order), no input.
                {
                    [WINTER]: {
                        "&::before": {
                            content: '""',
                            position: "absolute",
                            left: "50%",
                            top: "var(--table-cy)",
                            width: "var(--table-w)",
                            height: "var(--table-h)",
                            transform: "translate(-50%, -50%)",
                            borderRadius: "999px",
                            pointerEvents: "none",
                            border: "2px solid rgba(120,160,205,0.30)",
                            boxShadow: "inset 0 0 18px rgba(150,190,230,0.14)",
                            _dark: {
                                border: "2px solid rgba(225,238,255,0.20)",
                                boxShadow: "inset 0 0 18px rgba(225,238,255,0.08)",
                            },
                        },
                    },
                },
            ]}
        >
            {corner && (
                <Box position="absolute" top="1" insetStart="2" zIndex={7}>
                    {corner}
                </Box>
            )}

            <TrickArea
                cards={trickCards}
                mySeat={mySeat}
                holdingSeat={holdingSeat}
                flyIn={flyIn}
                collectTo={collectTo}
                reducedMotion={reducedMotion}
                size={pileSize}
                flat={pileFlat}
                flyFrom={seatCards === null ? undefined : flyFrom}
            />

            {declarations}

            {SEATS.map((seat) => {
                const position = positionOf(seat, mySeat)
                const isBotTurn = view.turn === seat && room.seats[seat]?.occupant?.kind === "BOT"
                // Mine is in the bar under the felt; a spectator has no bar.
                if (position === "bottom" && mySeat !== null) return null
                return (
                    <Box
                        key={seat}
                        // `DeclarationsOnTable` fits a flank's rows under the
                        // partner's block by this (2026-10-13).
                        data-table-seat={position}
                        position="absolute"
                        zIndex={6}
                        style={anchors[position]}
                    >
                        <SeatView
                            info={room.seats[seat]}
                            isMe={seat === mySeat}
                            isTurn={showTurn && view.turn === seat}
                            isDealer={view.dealer === seat}
                            // The caller's medallion has to last the whole
                            // deal, so it is keyed off the SETTLED trump, not
                            // off the moment of the bid.
                            callerTrump={caller === seat ? trump : null}
                            countdown={showTurn && view.turn === seat && !isBotTurn ? countdown : null}
                            bid={bids?.[seat] ?? null}
                            reaction={reactions?.[seat] ?? null}
                            // The partner sits right under the header: a bubble
                            // above them covered the "Zvanja" tile, so theirs
                            // goes beside the avatar (`ReactionAlign`).
                            reactionAlign={position === "top" ? "beside" : position === "left" || position === "right" ? position : "center"}
                            reducedMotion={reducedMotion}
                            team={teamOf(seat) === myTeam ? "us" : "them"}
                            cardsLeft={seatCards === null ? null : seatCards[seat]}
                            fanPlacement={fanPlacement?.[position]}
                        />
                    </Box>
                )
            })}
        </Box>
    )
}
