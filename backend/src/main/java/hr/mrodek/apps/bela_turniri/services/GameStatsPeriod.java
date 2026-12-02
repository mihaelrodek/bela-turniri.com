package hr.mrodek.apps.bela_turniri.services;

import jakarta.enterprise.context.ApplicationScoped;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

/**
 * The online-game statistics periods, in one place (owner decision, 2026-12-02).
 *
 * <ul>
 *   <li>{@code game.stats.counting-since} (default 2026-12-01) is DISPLAY
 *       ONLY: it is the "since" shown while the first period runs. Nothing
 *       is reset and no game is filtered by it, so every recorded game keeps
 *       counting.</li>
 *   <li>{@code game.stats.season-start} (default 2027-01-01, 00:00
 *       Europe/Zagreb) starts a NEW period. From that instant the current
 *       period is only games with {@code played_at >= season-start} (a game
 *       exactly on the instant is NEW), and everything before it is the
 *       "legacy" period that each user keeps seeing on their own profile.
 *       Before that instant the current period is ALL games (no lower bound)
 *       and there is no legacy period.</li>
 * </ul>
 *
 * The switch is evaluated on every call against the clock, so it happens by
 * itself at New Year with no deploy and no data migration. Queries receive
 * only the instants from here and contain no date maths.
 *
 * <p>Not period-scoped on purpose: karma/reliability, the admin lists and
 * the (disabled) BR rating.
 */
@ApplicationScoped
public class GameStatsPeriod {

    public static final ZoneId ZONE = ZoneId.of("Europe/Zagreb");

    @ConfigProperty(name = "game.stats.counting-since", defaultValue = "2026-12-01")
    LocalDate countingSince;

    @ConfigProperty(name = "game.stats.season-start", defaultValue = "2027-01-01")
    LocalDate seasonStartDate;

    private volatile Clock clock = Clock.systemUTC();

    /** Test seam: move time. */
    public void setClock(Clock clock) {
        this.clock = clock == null ? Clock.systemUTC() : clock;
    }

    Instant now() {
        return clock.instant();
    }

    /** The instant the new period begins (season-start 00:00 Europe/Zagreb). */
    public Instant seasonStart() {
        return seasonStartDate.atStartOfDay(ZONE).toInstant();
    }

    public boolean seasonStarted() {
        return !now().isBefore(seasonStart());
    }

    /** Lower bound (inclusive) of the current period; null = all games. */
    public Instant currentFrom() {
        return seasonStarted() ? seasonStart() : null;
    }

    /** The date the current period is said to count from. */
    public LocalDate since() {
        return seasonStarted() ? seasonStartDate : countingSince;
    }

    /** Last day of the legacy period (season start minus one day). */
    public LocalDate legacyUntil() {
        return seasonStartDate.minusDays(1);
    }
}
