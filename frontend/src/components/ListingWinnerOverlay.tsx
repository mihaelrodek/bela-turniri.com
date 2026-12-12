import { Box, Flex, Text } from "@chakra-ui/react"
import { FaTrophy } from "react-icons/fa"

/* ──────────────────────────────────────────────────────────────────────────
   The winner of a finished tournament, written across the middle of its
   poster (2026-12-07, owner: the name under the card was easy to miss, and
   a finished tournament's poster — now slightly blurred — is free space).

   Shared by `ListingCard` and `ListingTile`. It floats over a photograph,
   so the colours are fixed literals like the other poster overlays, not
   theme tokens. Purely decorative for the pointer: the whole card is a link.
   ────────────────────────────────────────────────────────────────────── */

/** Filter for a finished tournament's poster: muted and a little out of
 *  focus, so the winner's name is what reads. */
export const FINISHED_POSTER_FILTER = "grayscale(0.5) blur(2px)"

/** A blurred image fades to transparent at its edges; scaling it up a touch
 *  pushes that fringe outside the clipping poster box. */
export const FINISHED_POSTER_TRANSFORM = "scale(1.06)"

export default function ListingWinnerOverlay({ winner, size }: { winner: string; size: "tile" | "card" }) {
    const tile = size === "tile"
    return (
        <Flex position="absolute" inset="0" align="center" justify="center" px={tile ? "2" : "4"} pointerEvents="none">
            <Flex
                // One row (2026-12-12, owner: the mark on a line of its own
                // above the name "ne izgleda dobro"), and a cup, not a medal.
                align="center"
                gap={tile ? "1" : "2"}
                maxW="100%"
                px={tile ? "2" : "3.5"}
                py={tile ? "1.5" : "2"}
                rounded="l2"
                bg="rgba(42,33,26,0.80)" // THEME --ink (light) as a scrim
                color="#FFFCF7" // THEME --on-brand
                boxShadow="0 2px 10px rgba(0,0,0,0.35)"
                textAlign="start"
            >
                <Box color="#E5B82E" display="inline-flex" flexShrink={0}>
                    <FaTrophy size={tile ? 12 : 16} />
                </Box>
                <Text
                    fontFamily="heading"
                    fontWeight="bold"
                    fontSize={tile ? "xs" : "md"}
                    lineHeight="1.2"
                    lineClamp={2}
                    wordBreak="break-word"
                >
                    {winner}
                </Text>
            </Flex>
        </Flex>
    )
}
