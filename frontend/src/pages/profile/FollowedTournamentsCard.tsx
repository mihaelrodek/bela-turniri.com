import { Card, Heading, Text, VStack } from "@chakra-ui/react"
import ListingRow from "../../components/ListingRow"
import type { ListingTournament } from "../../components/listingShared"
import { useFollowedTournaments } from "../../hooks/useFollowedTournaments"
import { useTranslation } from "../../i18n"

/**
 * "Pratim" on the owner's own profile: every tournament they follow, as the
 * listing's rows, upcoming and still-running first. Owner only — the
 * shortlist is private and comes from the caller's own endpoint.
 */
export function FollowedTournamentsCard() {
    const { t } = useTranslation()
    const { list, loading } = useFollowedTournaments()
    if (loading) return null

    // The endpoint returns newest start first; open tournaments lead, soonest
    // first, then the finished ones as they came.
    // (An entry with no name is the hook's optimistic placeholder.)
    const known = list.filter((item) => item.name)
    const open = known.filter((item) => item.status !== "FINISHED").reverse()
    const finished = known.filter((item) => item.status === "FINISHED")

    return (
        <Card.Root variant="outline" rounded="l3" borderColor="border.emphasized" shadow="sm">
            <Card.Body p={{ base: "4", md: "5" }}>
                <VStack align="stretch" gap="3">
                    <Heading textStyle="heading" fontSize="lg">
                        {t("pages.tournaments.follow.heading")}
                    </Heading>
                    {known.length === 0 ? (
                        <Text fontSize="sm" color="fg.muted">
                            {t("pages.tournaments.follow.empty")}
                        </Text>
                    ) : (
                        <VStack align="stretch" gap="2">
                            {open.map((item) => (
                                <ListingRow key={item.uuid} item={item as ListingTournament} variant="upcoming" />
                            ))}
                            {finished.map((item) => (
                                <ListingRow key={item.uuid} item={item as ListingTournament} variant="finished" />
                            ))}
                        </VStack>
                    )}
                </VStack>
            </Card.Body>
        </Card.Root>
    )
}
