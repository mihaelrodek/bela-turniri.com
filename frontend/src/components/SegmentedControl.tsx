import { chakra, HStack, Text } from "@chakra-ui/react"

/* ──────────────────────────────────────────────────────────────────────────
   SegmentedControl — one pill holding a few mutually exclusive choices, the
   chosen one raised. Used where a row of separate toggle buttons read as
   unrelated actions: the round's table filter and the fullscreen board's
   filter and card size (2026-12-07).

   Buttons with `aria-pressed` inside a labelled group, not a radiogroup: the
   arrow-key roving a radiogroup promises is not implemented, and plain Tab
   between two or three buttons is what people expect here anyway.
   ────────────────────────────────────────────────────────────────────── */

export type Segment<K> = {
    key: K
    label: string
    /** Shown after the label in tabular digits. */
    count?: number
}

export default function SegmentedControl<K extends string | undefined>({
    segments,
    value,
    onChange,
    ariaLabel,
}: {
    segments: readonly Segment<K>[]
    value: K
    onChange: (key: K) => void
    ariaLabel: string
}) {
    return (
        <HStack role="group" aria-label={ariaLabel} gap="0.5" p="0.5" rounded="full" bg="bg.muted" flexShrink={0}>
            {segments.map((s) => {
                const on = s.key === value
                return (
                    <chakra.button
                        key={s.key ?? "__all"}
                        type="button"
                        aria-pressed={on}
                        onClick={() => onChange(s.key)}
                        display="inline-flex"
                        alignItems="center"
                        gap="1.5"
                        h="7"
                        px="3"
                        rounded="full"
                        fontSize="xs"
                        fontWeight={on ? "semibold" : "medium"}
                        whiteSpace="nowrap"
                        cursor="pointer"
                        bg={on ? "bg.panel" : "transparent"}
                        color={on ? "fg" : "fg.muted"}
                        shadow={on ? "xs" : undefined}
                        _hover={on ? undefined : { color: "fg" }}
                        _focusVisible={{ outline: "2px solid", outlineColor: "brand.solid", outlineOffset: "1px" }}
                    >
                        {s.label}
                        {s.count != null && (
                            <Text as="span" fontFamily="mono" fontVariantNumeric="tabular-nums" opacity={0.7}>
                                {s.count}
                            </Text>
                        )}
                    </chakra.button>
                )
            })}
        </HStack>
    )
}
