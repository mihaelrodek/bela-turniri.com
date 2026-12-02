import { useCallback, useMemo } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { fetchFollowedTournaments, followTournament, unfollowTournament } from "../api/tournaments"
import { useAuth } from "../auth/authContextValue"
import { qk } from "../queryClient"
import { useTranslation } from "../i18n"
import { showError, showSuccess } from "../toaster"
import { errorMessage } from "../utils/apiError"
import type { TournamentCard } from "../types/tournaments"

const NONE: TournamentCard[] = []

/* ──────────────────────────────────────────────────────────────────────────
   useFollowedTournaments — the signed-in user's "Pratim" shortlist
   (2026-12-02, owner: with thirty tournaments on the listing, the few a
   player cares about should be one tap away).

   ONE query per account (`GET /tournaments/followed`), shared by the
   listing (followed lead the list), the tournament header (the bookmark
   button) and the profile ("Pratim"). `toggle` flips the cache first and
   lets the request follow, so the bookmark answers on the tap; a failed
   request puts the previous list back and says so. Both outcomes are toasted
   here (owner, same day: following must be confirmed out loud), which is why
   the API calls themselves are `silent`.

   Signed out: no request, an empty set, and `toggle` does nothing —
   `FollowButton` sends an anonymous visitor to the sign-in page instead.
   ────────────────────────────────────────────────────────────────────── */
export function useFollowedTournaments() {
    const { user } = useAuth()
    const uid = user?.uid ?? null
    const queryClient = useQueryClient()
    const { t } = useTranslation()
    const key = qk.followedTournaments(uid ?? "")

    const query = useQuery({
        queryKey: key,
        queryFn: fetchFollowedTournaments,
        enabled: uid !== null,
    })
    const list = uid === null ? NONE : (query.data ?? NONE)
    const uuids = useMemo(() => new Set(list.map((item) => item.uuid)), [list])

    const toggle = useCallback(
        async (uuid: string) => {
            if (uid === null) return
            const queryKey = qk.followedTournaments(uid)
            const previous = queryClient.getQueryData<TournamentCard[]>(queryKey) ?? NONE
            const following = previous.some((item) => item.uuid === uuid)
            // A request in flight would land on top of the optimistic list.
            await queryClient.cancelQueries({ queryKey })
            queryClient.setQueryData<TournamentCard[]>(
                queryKey,
                following
                    ? previous.filter((item) => item.uuid !== uuid)
                    // A placeholder carrying only the uuid, until the refetch
                    // below brings the real card; lists skip nameless entries.
                    : [{ uuid } as TournamentCard, ...previous],
            )
            try {
                if (following) {
                    await unfollowTournament(uuid)
                    showSuccess(t("pages.tournaments.follow.unfollowed"))
                } else {
                    await followTournament(uuid)
                    showSuccess(
                        t("pages.tournaments.follow.followed"),
                        t("pages.tournaments.follow.followedHint"),
                    )
                }
            } catch (e) {
                queryClient.setQueryData(queryKey, previous)
                showError(errorMessage(e))
            } finally {
                // Replace the placeholder with the real card.
                void queryClient.invalidateQueries({ queryKey })
            }
        },
        [queryClient, uid, t],
    )

    return { signedIn: uid !== null, list, uuids, loading: uid !== null && query.isPending, toggle }
}
