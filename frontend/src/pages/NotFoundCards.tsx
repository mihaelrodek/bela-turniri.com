import { Box, Flex, Text } from "@chakra-ui/react"
import PlayingCard from "../game/components/PlayingCard"

/* The 404 felt's cards (2026-10-28, owner: real bela cards, not poker ones).
   Two real mađarice and, between them, the empty place of the card that is
   "not in the deck". Its own module so NotFoundPage can lazy-load it: the
   card art never enters the main bundle for a page nobody plans to visit. */
export default function NotFoundCards() {
    return (
        <Flex justify="center" align="center" gap={{ base: "3", sm: "5" }} aria-hidden="true">
            <Box transform="rotate(-8deg) translateY(4px)" filter="drop-shadow(0 10px 18px rgba(0,0,0,0.35))">
                <PlayingCard card="JHERC" size="lg" disabled />
            </Box>
            <Flex
                w={{ base: "68px", sm: "84px" }}
                h={{ base: "110px", sm: "136px" }}
                rounded="lg"
                borderWidth="2px"
                borderStyle="dashed"
                borderColor="whiteAlpha.600"
                align="center"
                justify="center"
                transform="translateY(-6px)"
            >
                <Text fontSize="3xl" fontWeight="bold" color="whiteAlpha.800">?</Text>
            </Flex>
            <Box transform="rotate(8deg) translateY(4px)" filter="drop-shadow(0 10px 18px rgba(0,0,0,0.35))">
                <PlayingCard card="KTREF" size="lg" disabled />
            </Box>
        </Flex>
    )
}
