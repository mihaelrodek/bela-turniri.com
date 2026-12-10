package hr.mrodek.apps.bela_turniri.dtos;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

/**
 * The profile's detailed online-game statistics (2026-10-28, owner: "slična
 * statistika kao na bela.fun"). Served by {@code GET /user/me/game-stats/details}
 * next to — not instead of — {@link GameStatsDto}, whose shape the game server
 * also forwards to the table.
 *
 * <p>Two populations, never mixed (owner, 2026-10-28):
 * <ul>
 *   <li>NORMAL games — against people, guests or demo people (a demo seat is
 *       a fake person, so it counts as a human here) — feed {@code vsHumans},
 *       the streaks, {@code recentForm}, {@code biggestWin},
 *       {@code dealsPlayed} and {@code activity};</li>
 *   <li>games against real bots feed {@code vsBots} and
 *       {@code recentFormBots} (2026-12-10) and nothing else.</li>
 * </ul>
 * Karma is not computed here and keeps game/README.md §8.1's eligible rule.
 *
 * @param activity one entry per Zagreb calendar day with at least one normal
 *                 game, over the whole history (aggregated per day in SQL,
 *                 so its size is days played, not games), oldest first;
 *                 days with no games are omitted. The
 *                 profile pages through it by month or by year (2026-10-28).
 */
public record GameStatsDetailsDto(
        GameStatsDto.Bucket vsHumans,
        GameStatsDto.Bucket vsBots,
        int currentStreak,
        int bestStreak,
        List<FormEntry> recentForm,
        List<FormEntry> recentFormBots,
        BiggestWin biggestWin,
        long dealsPlayed,
        List<ActivityDay> activity
) {
    /** Newest first. */
    public record FormEntry(boolean won, int targetScore, OffsetDateTime playedAt) {}

    public record BiggestWin(int ourScore, int theirScore, int targetScore, OffsetDateTime playedAt) {
        public int margin() {
            return ourScore - theirScore;
        }
    }

    public record ActivityDay(LocalDate date, int games) {}
}
