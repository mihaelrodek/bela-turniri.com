package hr.mrodek.apps.bela_turniri.enums;

/**
 * How a tournament is played (2026-12-12, {@code tournaments.format}).
 *
 * <ul>
 *   <li>{@code ROUNDS} — "po kolima", the default and the only format before
 *       this column: rounds drawn one at a time among the pairs still in
 *       play, a loss eliminates unless a life covers it.</li>
 *   <li>{@code GROUPS} — "po grupama": round-robin groups, then a knockout
 *       bracket seeded from the group tables. Rules in
 *       {@code services/GroupStage}. No lives (repassage) in this format.</li>
 * </ul>
 */
public enum TournamentFormat {
    ROUNDS, GROUPS
}
