import { Box, Text } from "@chakra-ui/react"
import type { BoxProps } from "@chakra-ui/react"

/* ──────────────────────────────────────────────────────────────────────────
   Pločica — motif 3 of the art-director pass (2026-10-14). The paper date
   tile on a listing poster (PON / 03 / KOL) is the site's one original
   element; in a café the same object is the TABLE NUMBER on a tournament
   night. Always the same anatomy: a `monoLabel`-style caption on top, the
   number in mono below, `l2` corners, `bg.panel`, `shadow="card"`.

   Compact by design — it sits in a match row whose score inputs are 32–36
   px tall, so the two lines together stay under that.
   ────────────────────────────────────────────────────────────────────── */

export default function Plocica({
    label,
    value,
    ...rest
}: {
    /** Upper line, e.g. "Stol". */
    label: string
    /** The number itself. */
    value: string | number
} & Omit<BoxProps, "children">) {
    return (
        <Box
            display="inline-flex"
            flexDirection="column"
            alignItems="center"
            justifyContent="center"
            minW="44px"
            px="2"
            py="0.5"
            rounded="l2"
            bg="bg.panel"
            borderWidth="1px"
            borderColor="border"
            shadow="card"
            textAlign="center"
            {...rest}
        >
            <Text
                fontFamily="mono"
                fontWeight="semibold"
                fontSize="11px"
                lineHeight="1.2"
                letterSpacing="0.1em"
                textTransform="uppercase"
                color="fg.muted"
            >
                {label}
            </Text>
            <Text
                fontFamily="mono"
                fontWeight="bold"
                fontSize="md"
                lineHeight="1.1"
                letterSpacing="-0.02em"
                fontVariantNumeric="tabular-nums"
                color="fg.ink"
            >
                {value}
            </Text>
        </Box>
    )
}
