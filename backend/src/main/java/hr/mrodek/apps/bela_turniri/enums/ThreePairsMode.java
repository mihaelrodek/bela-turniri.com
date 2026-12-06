package hr.mrodek.apps.bela_turniri.enums;

/**
 * The organiser's choice when an automatic draw meets exactly three active
 * pairs (2026-12-06). Sent in the body of {@code POST …/rounds/draw}.
 *
 * <ul>
 *   <li>{@code ROUND_ROBIN} — "Svaki sa svakim": one round with the three
 *       matches of a mini-league, played one after another.</li>
 *   <li>{@code BYE_TO_FINAL} — "Jedan direktno u finale": one pair sits the
 *       round out and waits in the final, the other two play for it.</li>
 * </ul>
 */
public enum ThreePairsMode {
    ROUND_ROBIN, BYE_TO_FINAL
}
