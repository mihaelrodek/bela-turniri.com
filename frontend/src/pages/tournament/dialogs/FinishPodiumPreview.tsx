import { useEffect, useState } from "react"
import { Box, Flex, HStack, Text } from "@chakra-ui/react"
import { FaTrophy } from "react-icons/fa"
import { getFinishPreview, type FinishPreview } from "../../../api/tournaments"
import { MEDALS } from "../../../components/medals"
import { useTranslation } from "../../../i18n"

/* ──────────────────────────────────────────────────────────────────────────
   FinishPodiumPreview — the body of the "Završiti turnir?" confirmation
   (2026-12-20, owner): the top three exactly as the finish would store
   them, so the organiser checks the order before closing the tournament.

   The names come from the server (`GET …/finish-preview`), which runs the
   same rule as the finish itself — the SPA has no copy of the podium rule
   to drift. Mounted only while the dialog is open, so every open asks
   again. A failed load never blocks the finish: the note says so and the
   confirm button stays.
   ────────────────────────────────────────────────────────────────────── */

type Load =
    | { kind: "loading" }
    | { kind: "error" }
    | { kind: "ready"; preview: FinishPreview }

export default function FinishPodiumPreview({
    uuid,
    thirdPlaceOpen,
}: {
    uuid: string
    /** A third-place match is still undecided: 3rd is filled when it ends. */
    thirdPlaceOpen: boolean
}) {
    const { t: tr } = useTranslation()
    const [load, setLoad] = useState<Load>({ kind: "loading" })

    useEffect(() => {
        let cancelled = false
        getFinishPreview(uuid).then(
            (preview) => { if (!cancelled) setLoad({ kind: "ready", preview }) },
            () => { if (!cancelled) setLoad({ kind: "error" }) },
        )
        return () => { cancelled = true }
    }, [uuid])

    if (load.kind === "loading") {
        return <Text color="fg.muted" fontSize="sm" role="status">{tr("tournament.finish.confirm.loading")}</Text>
    }
    if (load.kind === "error") {
        return <Text color="fg.muted" fontSize="sm" role="alert">{tr("tournament.finish.confirm.error")}</Text>
    }

    const { first, second, third } = load.preview
    const places = [
        { label: tr("tournament.place.first"), name: first, pending: false },
        { label: tr("tournament.place.second"), name: second, pending: false },
        { label: tr("tournament.place.third"), name: third, pending: thirdPlaceOpen && !third?.trim() },
    ]

    return (
        <Flex direction="column" gap="3">
            <Text fontSize="sm">{tr("tournament.finish.confirm.intro")}</Text>
            <Flex as="ol" direction="column" gap="1.5" listStyleType="none" m="0" p="0">
                {places.map((p, i) => {
                    const named = !!p.name?.trim()
                    return (
                        <HStack
                            as="li"
                            key={p.label}
                            gap="2.5"
                            px="2.5"
                            py="2"
                            rounded="l2"
                            borderWidth="1px"
                            borderColor="border.subtle"
                        >
                            <Box color={MEDALS[i]} flexShrink={0} display="flex" alignItems="center" opacity={named ? 1 : 0.45}>
                                <FaTrophy size={16} aria-hidden />
                            </Box>
                            <Box minW="0">
                                <Text fontSize="xs" color="fg.muted" fontVariantNumeric="tabular-nums" lineHeight="1.2">
                                    {p.label}
                                </Text>
                                {named ? (
                                    <Text fontWeight="semibold" fontSize="sm" lineHeight="1.3" truncate>
                                        {p.name}
                                    </Text>
                                ) : (
                                    <Text fontSize="sm" color="fg.muted" lineHeight="1.3">
                                        {tr(p.pending ? "tournament.finish.confirm.thirdOpen" : "tournament.finish.confirm.empty")}
                                    </Text>
                                )}
                            </Box>
                        </HStack>
                    )
                })}
            </Flex>
            <Text fontSize="xs" color="fg.muted">{tr("tournament.finish.confirm.hint")}</Text>
        </Flex>
    )
}
