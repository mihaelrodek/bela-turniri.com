package hr.mrodek.apps.bela_turniri.enums;

/**
 * What a match is played for (2026-12-06, {@code matches.kind}). NULL on the
 * row = an ordinary knockout match. See {@code BracketStage} for the rules
 * that create and read each kind.
 *
 * <ul>
 *   <li>{@code FINAL} — the final. Normal stats: the loser is out (and can
 *       never buy a life for it), the winner is the last pair standing.</li>
 *   <li>{@code THIRD_PLACE} — semifinal losers playing for 3rd place. Never
 *       touches wins, losses, elimination or life eligibility.</li>
 *   <li>{@code PLAYOFF} — with three pairs left and "one straight to the
 *       final": the match for the other place in the final. Normal stats;
 *       its loser is 3rd.</li>
 *   <li>{@code ROUND_ROBIN} — with three pairs left and "everyone against
 *       everyone": one of the three matches of the mini-league. No wins or
 *       losses; elimination is decided by the league table once all three
 *       are played.</li>
 *   <li>{@code GROUP} — a group-stage match of the "po grupama" format
 *       (2026-12-12). No wins or losses on the pair; who goes through is
 *       decided by the group tables ({@code GroupStage}).</li>
 * </ul>
 */
public enum MatchKind {
    FINAL, THIRD_PLACE, PLAYOFF, ROUND_ROBIN, GROUP;

    /** Kinds whose result never counts as a win/loss on the pair. */
    public boolean skipsPairStats() {
        return this == THIRD_PLACE || this == ROUND_ROBIN || this == GROUP;
    }

    /** True for a kind (possibly null) whose result never counts on the pair. */
    public static boolean skipsStats(MatchKind k) {
        return k != null && k.skipsPairStats();
    }
}
