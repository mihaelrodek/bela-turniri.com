import { Box, Button, Flex, HStack, Text } from "@chakra-ui/react"
import { FaTrophy } from "react-icons/fa"
import { FiDownload } from "react-icons/fi"
import { useTranslation } from "../i18n"
import { MEDALS } from "./medals"
import { useTournamentResultsDownload } from "./tournamentQr"

/* ──────────────────────────────────────────────────────────────────────────
   TournamentResultsCard — the podium of a finished tournament, as a compact
   card. Lives in the tournament detail sidebar on lg+ (under the section
   nav) and in the content column on phones, mirroring the sibling futsal
   app's „Rezultati“ block.

   Read-only on purpose: filling the podium in stays where it already is,
   in the Parovi tab's PodiumEditor. This is the always-visible summary.

   The three metals are literal hex values rather than theme tokens — gold,
   silver and bronze read as themselves in both colour modes and have no
   sensible semantic equivalent. Everything around them (surface, border,
   text) is a semantic token, so the card follows light/dark like any other.
   ────────────────────────────────────────────────────────────────────── */

export default function TournamentResultsCard({
    winnerName,
    secondName,
    thirdName,
    downloadRef,
}: {
    winnerName?: string | null
    secondName?: string | null
    thirdName?: string | null
    /** Slug or uuid: with it the card offers "Preuzmi" — the results as a
     *  picture with the tournament's QR code, made to be shared (2026-12-06). */
    downloadRef?: string | null
}) {
    const { t: tr } = useTranslation()
    const { downloading, download } = useTournamentResultsDownload(downloadRef ?? "")

    const places = [
        { label: tr("tournament.place.first"), name: winnerName },
        { label: tr("tournament.place.second"), name: secondName },
        { label: tr("tournament.place.third"), name: thirdName },
    ].map((p, i) => ({ ...p, color: MEDALS[i] }))

    // Nothing decided yet — the card would be an empty golden box.
    if (!places.some((p) => p.name && p.name.trim())) return null

    return (
        <Box
            flexShrink={0}
            bg="yellow.subtle"
            borderWidth="1px"
            borderColor="yellow.muted"
            rounded="l3" /* was xl */
            shadow="card"
            p="3"
        >
            <Text
                fontSize="11px" /* was 2xs */
                fontWeight="semibold"
                color="fg.muted"
                letterSpacing="wider"
                textTransform="uppercase"
                mb="2"
                px="0.5"
            >
                {tr("tournament.results.heading")}
            </Text>
            <Flex direction="column" gap="1.5">
                {places.map((p) =>
                    p.name && p.name.trim() ? (
                        <HStack
                            key={p.label}
                            gap="2.5"
                            px="2.5"
                            py="2"
                            rounded="l2" /* was lg */
                            bg="bg.panel"
                            borderWidth="1px"
                            borderColor="border.subtle"
                        >
                            <Box color={p.color} flexShrink={0} display="flex" alignItems="center">
                                <FaTrophy size={16} />
                            </Box>
                            <Box minW="0">
                                <Text
                                    fontSize="11px" /* was 2xs */
                                    fontFamily="mono"
                                    fontWeight="semibold"
                                    fontVariantNumeric="tabular-nums"
                                    color="fg.muted"
                                    letterSpacing="wide"
                                    textTransform="uppercase"
                                    lineHeight="1.2"
                                >
                                    {p.label}
                                </Text>
                                <Text fontWeight="semibold" fontSize="sm" lineHeight="1.3" truncate>
                                    {p.name}
                                </Text>
                            </Box>
                        </HStack>
                    ) : null,
                )}
            </Flex>
            {downloadRef && (
                <Button
                    mt="2.5"
                    w="full"
                    size="sm"
                    variant="outline"
                    loading={downloading}
                    onClick={() => void download()}
                >
                    <FiDownload />
                    {tr("common.results.download")}
                </Button>
            )}
        </Box>
    )
}
