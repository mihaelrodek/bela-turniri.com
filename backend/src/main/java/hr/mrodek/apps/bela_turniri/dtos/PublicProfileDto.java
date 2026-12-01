package hr.mrodek.apps.bela_turniri.dtos;

import java.util.List;

/**
 * Everything a public profile page needs in one shot. Phone is nullable —
 * it is shown only when the owner opted in ({@code UserProfile.phonePublic},
 * owner decision 2026-10-30; private by default), and even then anonymous
 * reads receive null phone fields (see {@code PublicProfileService#getBySlug}).
 */
public record PublicProfileDto(
        String slug,
        String displayName,
        String phoneCountry,
        String phone,

        /**
         * True when the user has a phone on file AND opted in to showing it
         * publicly ({@code phonePublic}); false otherwise. Anonymous callers
         * see {@code phone = null} (redaction), so the SPA needs a separate
         * signal to know whether to show the "log in to see phone" prompt vs
         * just rendering nothing because the user never set one.
         */
        boolean hasPhone,

        /** Proxied avatar URL ({@code /api/resources/<id>/image}) or null. */
        String avatarUrl,

        /**
         * Id of the drawn character this user picked instead of a photo, or
         * null. Public for the same reason {@code avatarUrl} is: the page it
         * feeds is anonymous-readable, and a cartoon face is not PII. Already
         * resolved against the photo by
         * {@code AvatarPresetService.presetFor}, so at most one of the two is
         * ever non-null here.
         */
        String avatarPreset,

        /** Distinct pair names this user has played as, with how many tournaments each. */
        List<PairSummary> pairs,

        /** All participations across all tournaments, freshest first. */
        List<MyTournamentParticipationDto> tournaments
) {
    public record PairSummary(
            /** Pair name as shown to humans. */
            String name,
            /** Number of tournaments this pair has participated in. */
            int tournamentCount,
            /** How many of those tournaments this pair won. */
            int wins,
            /**
             * When the pair is co-owned via the preset share flow,
             * these point at the OTHER owner (from the profile owner's
             * perspective) so the UI can render a clickable link.
             * Null when the pair isn't shared.
             */
            String partnerSlug,
            String partnerName
    ) {
        /** Legacy 3-arg shim for callers that didn't carry partner info. */
        public PairSummary(String name, int tournamentCount, int wins) {
            this(name, tournamentCount, wins, null, null);
        }
    }
}
