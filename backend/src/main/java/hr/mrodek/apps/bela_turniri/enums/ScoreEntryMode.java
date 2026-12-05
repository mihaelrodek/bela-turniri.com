package hr.mrodek.apps.bela_turniri.enums;

/**
 * How the organiser enters match results ({@code tournaments.score_entry},
 * changeset {@code 2026-12-05-tournaments-score-entry}).
 *
 * <ul>
 *   <li>{@link #WINNER} — only who won is recorded; the match is saved with
 *       {@code score1 == score2 == null} and a {@code winnerPair}. Default for
 *       new tournaments.</li>
 *   <li>{@link #SCORE} — the exact series result (2 : 1, 2 : 0) is typed in
 *       and the winner derived from it, as before 2026-12-05.</li>
 * </ul>
 *
 * The mode only drives the SPA's input; the match endpoints accept both
 * shapes whatever it says, and switching it never rewrites stored matches.
 */
public enum ScoreEntryMode {
    WINNER, SCORE
}
