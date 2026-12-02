import { IconButton } from "@chakra-ui/react"
import { useLocation, useNavigate } from "react-router-dom"
import { FaBookmark, FaRegBookmark } from "react-icons/fa"
import { useFollowedTournaments } from "../hooks/useFollowedTournaments"
import { useTranslation } from "../i18n"

/**
 * The "Prati" bookmark on a tournament — filled while followed. A signed-out
 * visitor sees it too (2026-12-02, owner); their tap goes to the sign-in
 * page with a `?next=` back to this tournament, like `RequireAuth`.
 */
export default function FollowButton({
    tournament,
}: {
    tournament: { uuid: string }
}) {
    const { t } = useTranslation()
    const { signedIn, uuids, toggle } = useFollowedTournaments()
    const navigate = useNavigate()
    const location = useLocation()
    const following = uuids.has(tournament.uuid)
    const label = t(following ? "pages.tournaments.follow.unfollow" : "pages.tournaments.follow.follow")
    return (
        <IconButton
            aria-label={label}
            title={label}
            aria-pressed={following}
            size="sm"
            variant={following ? "solid" : "outline"}
            rounded="full"
            // "blue" like the share button next to it: its outline carries the
            // visible ring; `brand` outline was near-invisible on the dark theme.
            colorPalette={following ? "brand" : "blue"}
            onClick={() => {
                if (signedIn) {
                    void toggle(tournament.uuid)
                    return
                }
                const from = location.pathname + location.search
                navigate(`/prijava?next=${encodeURIComponent(from)}`, { state: { from } })
            }}
        >
            {following ? <FaBookmark /> : <FaRegBookmark />}
        </IconButton>
    )
}
