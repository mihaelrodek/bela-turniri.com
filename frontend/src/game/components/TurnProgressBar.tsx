import { useLayoutEffect, useRef } from "react"
import { Box, Flex } from "@chakra-ui/react"
import { keyframes } from "@emotion/react"
import { useTranslation } from "../../i18n"
import type { TurnCountdown } from "../hooks/useTurnCountdown"
import { MOTION } from "../util/spring"
import { TEAM } from "./tableStyles"

/* A single shared turn clock under the table. It reads the same absolute
   server deadline as the avatar ring, so reconnects and throttled browser
   tabs cannot restart the visual timer locally. */
/* The last seconds blink (2026-10-08, owner): opacity only, so the fill's
   width keeps draining underneath and nothing around it moves. Off under
   reduced motion — the red alone says it then. */
const URGENT_BLINK = keyframes({
    "0%, 100%": { opacity: 1 },
    "50%": { opacity: 0.35 },
})

/* THE DRAIN (2026-10-14, motion review F6, `MOTION.timerOffReact`). The fill
   used to be `width: N%` re-set from React state 4× a second, with a 250 ms
   `width` transition papering over the steps — a layout property, smooth
   only while the main thread made every tick, and the reason the whole
   2200-line room page re-rendered at clock cadence. Now it is ONE WAAPI
   `scaleX` animation per deadline, from the share left at the moment it
   starts down to 0 in exactly the time left: compositor-only, no ticks, and
   still the server's absolute deadline (a reconnect or a woken tab starts
   a fresh animation from wherever the clock really is). The spoken value
   (`aria-valuenow`, the label) is refreshed once a second straight on the
   node, outside React. */

export default function TurnProgressBar({
    countdown,
    active,
    reducedMotion = false,
    size = "md",
}: {
    countdown: TurnCountdown
    active: boolean
    reducedMotion?: boolean
    /** `lg` (the landscape table's bottom-left corner, 2026-10-12): a
     *  180 × 8 px capsule, filling its block, over the turn words. */
    size?: "md" | "lg"
}) {
    const { t } = useTranslation()
    const large = size === "lg"
    const percent = Math.round(countdown.fraction * 100)
    const label = t("game.table.turnTimeLeft", { seconds: countdown.seconds })
    const trackRef = useRef<HTMLDivElement | null>(null)
    const fillRef = useRef<HTMLDivElement | null>(null)
    const labelRef = useRef(t)
    labelRef.current = t
    const drains = MOTION.timerOffReact
    const { deadline, totalMs } = countdown

    useLayoutEffect(() => {
        const fill = fillRef.current
        const track = trackRef.current
        if (!drains || !fill) return
        if (!active || deadline === null || totalMs <= 0) {
            fill.style.transform = "scaleX(0)"
            return
        }
        const left = Math.max(0, deadline - Date.now())
        const from = Math.max(0, Math.min(1, left / totalMs))
        fill.style.transform = "scaleX(0)"
        let animation: Animation | null = null
        if (typeof fill.animate === "function" && left > 0) {
            animation = fill.animate(
                [{ transform: `scaleX(${from})` }, { transform: "scaleX(0)" }],
                { duration: left, easing: "linear", fill: "forwards" },
            )
        }
        const speak = () => {
            if (!track) return
            const remaining = Math.max(0, deadline - Date.now())
            track.setAttribute("aria-valuenow", String(Math.round((remaining / totalMs) * 100)))
            track.setAttribute("aria-label", labelRef.current("game.table.turnTimeLeft", { seconds: Math.ceil(remaining / 1000) }))
        }
        const id = window.setInterval(speak, 1000)
        return () => {
            window.clearInterval(id)
            animation?.cancel()
        }
    }, [drains, active, deadline, totalMs])

    return (
        // The track is a capsule in the same voice as the turn pill under it
        // (2026-10-08, owner): a hairline in the brand green on the faint
        // tint while a clock runs, red for the last seconds; with no clock
        // it fades to the bare hairline track it used to be.
        <Flex
            w="100%"
            maxW={large ? "180px" : "160px"}
            minH={large ? "8px" : "6px"}
            mx={large ? "0" : "auto"}
            px={large ? "0" : "2"}
            align="center"
            flexShrink={0}
        >
            <Box
                ref={trackRef}
                flex="1"
                h={large ? "8px" : "6px"}
                rounded="full"
                borderWidth="1px"
                // Readable in both themes (2026-12-12, owner: the outline was
                // all but invisible on the dark table and weak on the light
                // one). The running clock's edge is the pair's own ink
                // (`brand.fg`, which has a light and a dark value) instead of
                // the fixed `brand.300`; the idle track is a filled groove
                // with an emphasised edge instead of a bare `border.subtle`
                // hairline on nothing.
                borderColor={active ? (countdown.urgent ? "danger" : TEAM.us) : "border.emphasized"}
                bg={active ? (countdown.urgent ? "red.subtle" : "brand.subtle") : "bg.muted"}
                overflow="hidden"
                transition={reducedMotion ? "none" : "border-color 150ms ease, background-color 150ms ease"}
                animation={active && countdown.urgent && !reducedMotion ? `${URGENT_BLINK} 0.8s ease-in-out infinite` : undefined}
                role={active ? "progressbar" : undefined}
                aria-valuemin={active ? 0 : undefined}
                aria-valuemax={active ? 100 : undefined}
                aria-valuenow={active ? percent : undefined}
                aria-label={active ? label : undefined}
            >
                {drains ? (
                    <Box
                        ref={fillRef}
                        h="100%"
                        w="100%"
                        rounded="full"
                        transformOrigin="left center"
                        bg={countdown.urgent ? "danger" : TEAM.us}
                        willChange={active ? "transform" : undefined}
                        transition={reducedMotion ? "none" : "background-color 150ms ease"}
                    />
                ) : (
                    <Box
                        h="100%"
                        rounded="full"
                        bg={countdown.urgent ? "danger" : TEAM.us}
                        style={{ width: active ? `${percent}%` : "0%" }}
                        transition={reducedMotion ? "none" : "width 250ms linear, background-color 150ms ease"}
                    />
                )}
            </Box>
        </Flex>
    )
}
