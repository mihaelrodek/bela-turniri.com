package hr.mrodek.apps.bela_turniri.repository;

import hr.mrodek.apps.bela_turniri.model.GameResultPlayer;
import jakarta.enterprise.context.ApplicationScoped;

import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@ApplicationScoped
public class GameResultPlayerRepository implements AppRepository<GameResultPlayer, Long> {

    /**
     * One tally row per category actually played by a user.
     *
     * @param targetScore 163, 501, 701 or 1001
     * @param games       games played in that category
     * @param wins        of those, games won
     */
    public record TargetScoreTally(int targetScore, long games, long wins) {
        public long losses() {
            return games - wins;
        }
    }

    /**
     * "A normal game" for the profile (2026-10-28, owner): §8.1's eligible
     * games, PLUS games whose other seats were demo people. A demo seat
     * (`player_kind = 'DEMO'`, stored with `is_bot = true`) is a fake PERSON
     * to whoever played against it, so here it counts as a human: a game is
     * normal when each team holds a human or a demo seat. Only games against
     * real bots are left out — they are the "Protiv botova" practice record.
     * Karma keeps §8.1's plain `eligible` rule; this is the record only.
     *
     * <p>A NULL verdict never counts as normal (2026-09-22 rule, re-asserted
     * 2026-11-09): {@code eligible} is nullable because an older game server
     * may omit it, and the changeset backfilled every pre-column row to TRUE,
     * so a NULL is a game nobody vouched for.
     *
     * <p>The demo branch therefore requires an explicit {@code eligible = false}
     * (2026-11-10 review fix): it exists for exactly one case — the game server
     * judges a table whose other seats are demo people ineligible, because a
     * demo seat travels as {@code is_bot = true} — and before this fix it also
     * let a NULL verdict in whenever each team had a human or a demo seat.
     */
    static final String NORMAL_GAME = """
            (g.eligible = true
             or (g.eligible = false
                 and exists (select 1 from GameResultPlayer a where a.gameResult = g and a.team = 'A'
                         and (a.bot = false or a.playerKind = 'DEMO'))
                 and exists (select 1 from GameResultPlayer b where b.gameResult = g and b.team = 'B'
                         and (b.bot = false or b.playerKind = 'DEMO'))))""";

    /** One normal game in the detailed stats' recent form or as the biggest win. */
    public record RecentGame(boolean won, int targetScore, int ourScore, int theirScore,
                             OffsetDateTime playedAt) {}

    /** Normal games on one Europe/Zagreb calendar day. */
    public record DayCount(LocalDate date, int games) {}

    /**
     * Everything the profile's detailed statistics show, already aggregated.
     *
     * @param recentForm newest first, at most the requested size
     * @param botForm    the same for the games that are not normal (against
     *                   real bots), newest first
     * @param biggestWin NULL when there is no normal win
     * @param activity   oldest first, days without a normal game omitted
     */
    public record DetailsSummary(long normalGames, long normalWins, long botGames, long botWins,
                                 long dealsPlayed, int currentStreak, int bestStreak,
                                 List<RecentGame> recentForm, List<RecentGame> botForm,
                                 RecentGame biggestWin, List<DayCount> activity) {}

    /**
     * The detailed statistics in ONE native statement (2026-11-10 review fix;
     * it replaced a 10,000-row read with two correlated EXISTS per row that
     * was folded in Java). One statement means one snapshot, so the totals,
     * streaks and activity cannot disagree under a concurrent insert.
     *
     * <p>{@code normal} is {@link #NORMAL_GAME} rewritten as a grouped
     * semi-join: only the account's {@code eligible = false} games are looked
     * up, once each, through the unique {@code (game_result_id, seat)} index.
     * {@code IS TRUE} / {@code IS FALSE} keep a NULL verdict out of the normal
     * games; like every other non-normal game it lands in the bot bucket.
     *
     * <p>Streaks are gaps-and-islands over the normal games in play order
     * ({@code played_at}, then id): a win's island is the number of losses up
     * to it, the best streak is the largest island and the current streak is
     * the island after the last loss. Ties on the biggest margin go to the
     * oldest game, as the old in-memory fold did.
     *
     * <p>Every row of the UNION carries a {@code kind}: T totals, S streaks,
     * D one activity day, F one recent-form game, B one recent game against
     * bots, W the biggest win.
     */
    private static final String DETAILS_SQL = """
            with mine as (
                select g.id as id, g.played_at as played_at, g.target_score as target_score,
                       g.eligible as eligible, coalesce(g.deals_count, 0) as deals, p.won as won,
                       case when p.team = 'A' then g.score_a else g.score_b end as our_score,
                       case when p.team = 'A' then g.score_b else g.score_a end as their_score
                from game_result_players p
                join game_results g on g.id = p.game_result_id
                where p.uid = :uid
                  and (cast(:from as timestamptz) is null or g.played_at >= cast(:from as timestamptz))
            ),
            with_people as (
                select o.game_result_id as id
                from game_result_players o
                where o.game_result_id in (select m.id from mine m where m.eligible = false)
                  and (o.is_bot = false or o.player_kind = 'DEMO')
                group by o.game_result_id
                having count(distinct o.team) = 2
            ),
            classified as (
                select m.id, m.played_at, m.target_score, m.deals, m.won, m.our_score, m.their_score,
                       (m.eligible is true or (m.eligible is false and w.id is not null)) as is_normal
                from mine m
                left join with_people w on w.id = m.id
            ),
            normal_games as (
                select c.id, c.played_at, c.target_score, c.won, c.our_score, c.their_score,
                       row_number() over (order by c.played_at, c.id) as seq,
                       count(*) filter (where not c.won)
                           over (order by c.played_at, c.id rows between unbounded preceding and current row)
                           as losses_so_far
                from classified c
                where c.is_normal
            ),
            bot_games as (
                select c.id, c.played_at, c.target_score, c.won, c.our_score, c.their_score,
                       row_number() over (order by c.played_at, c.id) as seq
                from classified c
                where not c.is_normal
            ),
            runs as (
                select n.losses_so_far as run_id, count(*) as len
                from normal_games n
                where n.won
                group by n.losses_so_far
            )
            select 'T' as kind, cast(null as text) as day_key, cast(null as timestamptz) as played,
                   count(*) filter (where c.is_normal) as n1,
                   count(*) filter (where c.is_normal and c.won) as n2,
                   count(*) filter (where not c.is_normal) as n3,
                   count(*) filter (where not c.is_normal and c.won) as n4,
                   coalesce(sum(c.deals) filter (where c.is_normal), 0) as n5
            from classified c
            union all
            select 'S', null, null,
                   coalesce((select max(r.len) from runs r), 0),
                   coalesce((select r.len from runs r
                             where r.run_id = (select count(*) from normal_games n where not n.won)), 0),
                   null, null, null
            union all
            select 'D', to_char(n.played_at at time zone 'Europe/Zagreb', 'YYYY-MM-DD'), null,
                   count(*), null, null, null, null
            from normal_games n
            group by to_char(n.played_at at time zone 'Europe/Zagreb', 'YYYY-MM-DD')
            union all
            (select 'F', null, n.played_at, n.seq, case when n.won then 1 else 0 end,
                    n.target_score, n.our_score, n.their_score
             from normal_games n
             order by n.seq desc
             limit :formSize)
            union all
            (select 'B', null, b.played_at, b.seq, case when b.won then 1 else 0 end,
                    b.target_score, b.our_score, b.their_score
             from bot_games b
             order by b.seq desc
             limit :formSize)
            union all
            (select 'W', null, n.played_at, n.seq, 1, n.target_score, n.our_score, n.their_score
             from normal_games n
             where n.won
             order by n.our_score - n.their_score desc, n.seq
             limit 1)
            """;

    /** See {@link #DETAILS_SQL}. */
    public DetailsSummary detailsSummary(String uid, int recentFormSize, Instant from) {
        List<?> rows = typedBounds(getEntityManager().createNativeQuery(DETAILS_SQL)
                .unwrap(org.hibernate.query.NativeQuery.class), from, null, true)
                .setParameter("uid", uid)
                .setParameter("formSize", recentFormSize)
                .getResultList();

        long normalGames = 0, normalWins = 0, botGames = 0, botWins = 0, deals = 0;
        int current = 0, best = 0;
        RecentGame biggest = null;
        record Ranked(long seq, RecentGame game) {}
        List<Ranked> formRows = new ArrayList<>();
        List<Ranked> botRows = new ArrayList<>();
        List<DayCount> activity = new ArrayList<>();

        for (Object raw : rows) {
            Object[] r = (Object[]) raw;
            switch (String.valueOf(r[0])) {
                case "T" -> {
                    normalGames = asLong(r[3]);
                    normalWins = asLong(r[4]);
                    botGames = asLong(r[5]);
                    botWins = asLong(r[6]);
                    deals = asLong(r[7]);
                }
                case "S" -> {
                    best = (int) asLong(r[3]);
                    current = (int) asLong(r[4]);
                }
                case "D" -> activity.add(new DayCount(LocalDate.parse(String.valueOf(r[1])), (int) asLong(r[3])));
                case "F" -> formRows.add(new Ranked(asLong(r[3]), recentGame(r)));
                case "B" -> botRows.add(new Ranked(asLong(r[3]), recentGame(r)));
                case "W" -> biggest = recentGame(r);
                default -> throw new IllegalStateException("Unexpected details row kind: " + r[0]);
            }
        }

        // UNION ALL promises no row order: newest first by play order here,
        // oldest day first below.
        formRows.sort(Comparator.comparingLong(Ranked::seq).reversed());
        List<RecentGame> form = new ArrayList<>(formRows.size());
        for (Ranked entry : formRows) form.add(entry.game());
        botRows.sort(Comparator.comparingLong(Ranked::seq).reversed());
        List<RecentGame> botForm = new ArrayList<>(botRows.size());
        for (Ranked entry : botRows) botForm.add(entry.game());
        activity.sort(Comparator.comparing(DayCount::date));

        return new DetailsSummary(normalGames, normalWins, botGames, botWins, deals,
                current, best, form, botForm, biggest, activity);
    }

    /** An F, B or W row of {@link #DETAILS_SQL}: played, seq, won, target, ours, theirs. */
    private static RecentGame recentGame(Object[] r) {
        return new RecentGame(asLong(r[4]) == 1, (int) asLong(r[5]), (int) asLong(r[6]), (int) asLong(r[7]),
                timestamp(r[2]));
    }

    /** timestamptz from a native query: the JDBC driver/Hibernate version decides the Java type. */
    private static OffsetDateTime timestamp(Object value) {
        if (value == null) return null;
        if (value instanceof OffsetDateTime t) return t;
        if (value instanceof Instant t) return t.atOffset(ZoneOffset.UTC);
        if (value instanceof java.sql.Timestamp t) return t.toInstant().atOffset(ZoneOffset.UTC);
        if (value instanceof java.time.ZonedDateTime t) return t.toOffsetDateTime();
        throw new IllegalStateException("Unexpected timestamp type: " + value.getClass());
    }

    /**
     * Per-category game/win counts for one Firebase UID.
     *
     * <p>Deliberately ONE query for the whole statistics endpoint: the global
     * row and every win rate are folded up in Java from these (at most three)
     * tallies, because a second "and now without the filter" query would read
     * the same rows again and could, under a concurrent insert, disagree with
     * the per-category numbers it is supposed to be the sum of.
     *
     * <p>{@code won} is denormalised onto the player row, so the join to
     * {@code game_results} exists only to reach {@code target_score} — the
     * filter itself is served by {@code idx_game_result_players_uid}.
     *
     * <p>Bot seats have a NULL uid and can never match a real UID, so no
     * explicit {@code is_bot} filter is needed here.
     *
     * <p>{@link #NORMAL_GAME} written as the same grouped semi-join as
     * {@link #DETAILS_SQL} (2026-11-11 review fix): the JPQL form ran two
     * correlated EXISTS per {@code eligible = false} row, so an account with
     * many bot/demo games paid for them on every profile and lobby load.
     * {@code with_people} holds one row per game at most (grouped by id), so
     * the LEFT JOIN cannot multiply the player rows being counted.
     */
    private static final String TALLY_SQL = """
            with mine as (
                select g.id as id, g.target_score as target_score, g.eligible as eligible, p.won as won
                from game_result_players p
                join game_results g on g.id = p.game_result_id
                where p.uid = :uid
                  and (cast(:from as timestamptz) is null or g.played_at >= cast(:from as timestamptz))
                  and (cast(:to as timestamptz) is null or g.played_at < cast(:to as timestamptz))
            ),
            with_people as (
                select o.game_result_id as id
                from game_result_players o
                where o.game_result_id in (select m.id from mine m where m.eligible = false)
                  and (o.is_bot = false or o.player_kind = 'DEMO')
                group by o.game_result_id
                having count(distinct o.team) = 2
            )
            select m.target_score, count(*), sum(case when m.won then 1 else 0 end)
            from mine m
            left join with_people w on w.id = m.id
            where m.eligible is true or (m.eligible is false and w.id is not null)
            group by m.target_score
            order by m.target_score
            """;

    /** Binds the period bounds with an explicit type, so a null is still a timestamptz. */
    @SuppressWarnings("rawtypes")
    private static org.hibernate.query.NativeQuery typedBounds(org.hibernate.query.NativeQuery q,
                                                                Instant from, Instant to, boolean fromOnly) {
        q.setParameter("from", from == null ? null : from.atOffset(ZoneOffset.UTC), OffsetDateTime.class);
        if (!fromOnly) q.setParameter("to", to == null ? null : to.atOffset(ZoneOffset.UTC), OffsetDateTime.class);
        return q;
    }

    /** See {@link #TALLY_SQL}. */
    public List<TargetScoreTally> tallyByTargetScore(String uid) {
        return tallyByTargetScore(uid, null, null);
    }

    /**
     * Same, limited to games with {@code from <= played_at < to}; either bound
     * may be null (unbounded). The bounds are typed explicitly and cast in the
     * SQL because Postgres cannot infer the type of an untyped NULL parameter.
     */
    public List<TargetScoreTally> tallyByTargetScore(String uid, Instant from, Instant to) {
        List<?> rows = typedBounds(getEntityManager().createNativeQuery(TALLY_SQL)
                .unwrap(org.hibernate.query.NativeQuery.class), from, to, false)
                .setParameter("uid", uid)
                .getResultList();

        List<TargetScoreTally> out = new ArrayList<>(rows.size());
        for (Object raw : rows) {
            Object[] row = (Object[]) raw;
            // Widths vary by dialect/provider (smallint -> Short, sum -> Long
            // or BigInteger), so normalise through Number rather than casting.
            out.add(new TargetScoreTally(
                    ((Number) row[0]).intValue(),
                    ((Number) row[1]).longValue(),
                    row[2] == null ? 0L : ((Number) row[2]).longValue()));
        }
        return out;
    }

    /**
     * One row of the admin "who played" list — an account or a named guest.
     *
     * <p>ANALYTICS VIEW: {@code games}/{@code wins} count every RECORDED game
     * (§8.7), including the ones played against bots or against the demo
     * lobby, because the point of this list is "who has actually been on the
     * site". {@code rankedGames}/{@code rankedWins} are the §8.1-eligible
     * subset — the same number the player's own profile shows — so the admin
     * sees both without either one having to lie.
     *
     * @param uid          Firebase UID of a real account, or NULL for a guest
     *                     row (guests are grouped by {@code name} instead)
     * @param name         display name; NULL for an account row, where the
     *                     caller resolves the name from the profile instead
     * @param games        finished games recorded for it, eligible or not
     * @param wins         of those, games won
     * @param rankedGames  of those, the §8.1-eligible ones
     * @param rankedWins   of the eligible ones, games won
     * @param lastPlayedAt the newest {@code game_results.played_at} among them
     */
    public record PlayerTally(String uid, String name, long games, long wins,
                              long rankedGames, long rankedWins, OffsetDateTime lastPlayedAt) {}

    /**
     * The busiest real accounts, most games first.
     *
     * <p>ONE grouped query for the whole list — the per-player extras (name,
     * karma, abandons) are looked up in bulk by the caller from the uids this
     * returns, so no part of the admin list fans out per player.
     *
     * <p>{@code uid is not null} is the entire "real account" filter: a bot
     * seat has no uid by construction and a guest seat is rejected at write
     * time if it carries one ({@code GameStatsService.validateSeats}). The
     * {@code is_bot = false} clause is therefore redundant and deliberately
     * left in anyway — it is free (the rows are already loaded) and it keeps
     * the query honest if a future seat kind ever gets both.
     *
     * <p>NOT filtered by {@code eligible}: this is the analytics list, and
     * hiding a person's bot games here is precisely the bug this replaces.
     * The eligible subset travels alongside in {@code rankedGames}.
     *
     * @param limit hard cap on returned rows; the caller reports the true
     *              distinct total separately via {@link #countDistinctPlayers()}
     */
    public List<PlayerTally> topPlayers(int limit) {
        List<Object[]> rows = getEntityManager().createQuery("""
                        select p.uid,
                               count(p),
                               sum(case when p.won = true then 1 else 0 end),
                               sum(case when g.eligible = true then 1 else 0 end),
                               sum(case when g.eligible = true and p.won = true then 1 else 0 end),
                               max(g.playedAt)
                        from GameResultPlayer p
                        join p.gameResult g
                        where p.uid is not null and p.bot = false
                        group by p.uid
                        order by count(p) desc, max(g.playedAt) desc
                        """, Object[].class)
                .setMaxResults(Math.max(1, limit))
                .getResultList();

        List<PlayerTally> out = new ArrayList<>(rows.size());
        for (Object[] row : rows) {
            out.add(new PlayerTally(
                    (String) row[0], null,
                    ((Number) row[1]).longValue(),
                    asLong(row[2]), asLong(row[3]), asLong(row[4]),
                    (OffsetDateTime) row[5]));
        }
        return out;
    }

    /**
     * The busiest GUESTS, grouped by the name they played under.
     *
     * <p>A guest has no identifier by design — {@code GameStatsService}
     * rejects a guest seat that carries a uid — so the name is the only thing
     * there is to group by, and two different people who both typed "Ivan"
     * merge into one row. That is a real limitation of guest play, not a bug
     * to be fixed here, and the admin UI says so in a note.
     *
     * <p>Seats recorded before 2026-09-22 have no {@code player_name} at all
     * and are therefore absent from this list; they still show up in
     * {@link #anonymousSeatTally()}'s guest counters.
     */
    public List<PlayerTally> topGuests(int limit) {
        List<Object[]> rows = getEntityManager().createQuery("""
                        select p.playerName,
                               count(p),
                               sum(case when p.won = true then 1 else 0 end),
                               sum(case when g.eligible = true then 1 else 0 end),
                               sum(case when g.eligible = true and p.won = true then 1 else 0 end),
                               max(g.playedAt)
                        from GameResultPlayer p
                        join p.gameResult g
                        where p.uid is null and p.bot = false
                          and p.playerName is not null
                        group by p.playerName
                        order by count(p) desc, max(g.playedAt) desc
                        """, Object[].class)
                .setMaxResults(Math.max(1, limit))
                .getResultList();

        List<PlayerTally> out = new ArrayList<>(rows.size());
        for (Object[] row : rows) {
            out.add(new PlayerTally(
                    null, (String) row[0],
                    ((Number) row[1]).longValue(),
                    asLong(row[2]), asLong(row[3]), asLong(row[4]),
                    (OffsetDateTime) row[5]));
        }
        return out;
    }

    /**
     * How many distinct real accounts appear in any recorded game.
     *
     * <p>Analytics view, so deliberately NOT filtered by {@code eligible}:
     * somebody who has only ever played against bots has still played.
     */
    public long countDistinctPlayers() {
        return getEntityManager().createQuery("""
                        select count(distinct p.uid)
                        from GameResultPlayer p
                        where p.uid is not null and p.bot = false
                        """, Long.class)
                .getSingleResult();
    }

    /**
     * How many distinct guest NAMES appear in any recorded game — the guest
     * twin of {@link #countDistinctPlayers()}, so the admin "Online igrači"
     * tab (2026-10-13) can tell whether the list it got is the whole set.
     */
    public long countDistinctGuests() {
        return getEntityManager().createQuery("""
                        select count(distinct p.playerName)
                        from GameResultPlayer p
                        where p.uid is null and p.bot = false
                          and p.playerName is not null
                        """, Long.class)
                .getSingleResult();
    }

    /**
     * Seats played by someone who is NOT a real account, split by kind.
     *
     * <p>Aggregate counters only, and deliberately unfiltered by
     * {@code eligible} — this is the analytics side. Guest seats from before
     * 2026-09-22 carry no name and can only ever be counted here; newer guest
     * seats are ALSO listed by name via {@link #topGuests(int)}, so the two
     * numbers overlap on purpose (seats vs. people).
     *
     * @return {@code [guestSeats, guestWins, botSeats, demoSeats]}
     */
    public long[] anonymousSeatTally() {
        Object[] row = getEntityManager().createQuery("""
                        select sum(case when p.uid is null and p.bot = false then 1 else 0 end),
                               sum(case when p.uid is null and p.bot = false and p.won = true then 1 else 0 end),
                               sum(case when p.bot = true and (p.playerKind is null or p.playerKind <> 'DEMO') then 1 else 0 end),
                               sum(case when p.playerKind = 'DEMO' then 1 else 0 end)
                        from GameResultPlayer p
                        """, Object[].class)
                .getSingleResult();
        return new long[]{ asLong(row[0]), asLong(row[1]), asLong(row[2]), asLong(row[3]) };
    }

    private static long asLong(Object value) {
        return value == null ? 0L : ((Number) value).longValue();
    }

    /**
     * Finished games this user actually played inside a time window.
     *
     * <p>Used by the karma popup (2026-09-21): "napustio X od Y partija u
     * zadnjih 30 dana", where Y is this count plus the abandons.
     *
     * <p>ELIGIBLE ONLY. Until 2026-09-22 that was true by construction — the
     * game server reported nothing else — and the comment here said so. Now
     * that §8.7 also records games played against bots and demo people, the
     * filter has to be written out, because letting a bot game into the
     * denominator would quietly soften everyone's abandon rate.
     *
     * <p>A bot seat carries a NULL uid and can never match, so no
     * {@code is_bot} filter is needed.
     */
    public long countGamesSince(String uid, OffsetDateTime since) {
        if (uid == null || uid.isBlank()) return 0;
        return getEntityManager().createQuery("""
                        select count(p)
                        from GameResultPlayer p
                        join p.gameResult g
                        where p.uid = :uid
                          and g.playedAt > :since
                          and g.eligible = true
                        """, Long.class)
                .setParameter("uid", uid)
                .setParameter("since", since)
                .getSingleResult();
    }

    /**
     * The same count for many uids in ONE query, so a caller holding a list of
     * seats never fans out into a query per player. Uids with no games in the
     * window are absent from the map and read as zero.
     *
     * <p>Same {@code eligible = true} filter as the single-uid version, for
     * the same reason — the two must not disagree about what a "game played"
     * is, or the karma popup would contradict itself between the seat pill
     * and the profile card.
     */
    public Map<String, Long> countGamesSinceByUid(Collection<String> uids, OffsetDateTime since) {
        if (uids == null || uids.isEmpty()) return Map.of();
        List<Object[]> rows = getEntityManager().createQuery("""
                        select p.uid, count(p)
                        from GameResultPlayer p
                        join p.gameResult g
                        where p.uid in :uids
                          and g.playedAt > :since
                          and g.eligible = true
                        group by p.uid
                        """, Object[].class)
                .setParameter("uids", uids)
                .setParameter("since", since)
                .getResultList();

        Map<String, Long> out = new HashMap<>(rows.size());
        for (Object[] row : rows) {
            out.put((String) row[0], ((Number) row[1]).longValue());
        }
        return out;
    }
}
