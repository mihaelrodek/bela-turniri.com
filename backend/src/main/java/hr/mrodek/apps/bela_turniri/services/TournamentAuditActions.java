package hr.mrodek.apps.bela_turniri.services;

/**
 * Every {@code tournament_audit_log.action} code, in one place. Stable
 * machine strings: the admin endpoint filters on them and stored rows keep
 * them forever, so an existing code is never renamed — add a new one.
 */
public final class TournamentAuditActions {

    private TournamentAuditActions() {}

    /* ---------- tournament ---------- */
    public static final String TOURNAMENT_CREATED = "TOURNAMENT_CREATED";
    /** Edit form saved; {@code details.changes} = field → {old, new}. */
    public static final String TOURNAMENT_UPDATED = "TOURNAMENT_UPDATED";
    public static final String TOURNAMENT_POSTER_CHANGED = "TOURNAMENT_POSTER_CHANGED";
    public static final String TOURNAMENT_POSTER_REMOVED = "TOURNAMENT_POSTER_REMOVED";
    public static final String TOURNAMENT_DELETED = "TOURNAMENT_DELETED";
    public static final String TOURNAMENT_STARTED = "TOURNAMENT_STARTED";
    public static final String TOURNAMENT_FINISHED = "TOURNAMENT_FINISHED";
    public static final String TOURNAMENT_FINISHED_MANUALLY = "TOURNAMENT_FINISHED_MANUALLY";
    /** Closed by the hourly stale-tournament job; actor is the system. */
    public static final String TOURNAMENT_AUTO_FINISHED = "TOURNAMENT_AUTO_FINISHED";
    public static final String TOURNAMENT_RESET = "TOURNAMENT_RESET";
    public static final String TOURNAMENT_PODIUM_CHANGED = "TOURNAMENT_PODIUM_CHANGED";
    public static final String TOURNAMENT_SCORE_ENTRY_CHANGED = "TOURNAMENT_SCORE_ENTRY_CHANGED";
    public static final String TOURNAMENT_PAIRS_VISIBILITY_CHANGED = "TOURNAMENT_PAIRS_VISIBILITY_CHANGED";
    public static final String TOURNAMENT_PRESERVE_MATCHMAKING_CHANGED = "TOURNAMENT_PRESERVE_MATCHMAKING_CHANGED";
    /** Admin dashboard: status forced to DRAFT / STARTED / FINISHED. */
    public static final String TOURNAMENT_STATUS_OVERRIDDEN = "TOURNAMENT_STATUS_OVERRIDDEN";
    /** Admin dashboard: tournament handed to another account. */
    public static final String TOURNAMENT_TRANSFERRED = "TOURNAMENT_TRANSFERRED";

    /* ---------- rounds ---------- */
    public static final String ROUND_DRAWN = "ROUND_DRAWN";
    public static final String ROUND_DRAWN_MANUALLY = "ROUND_DRAWN_MANUALLY";
    public static final String ROUND_FINISHED = "ROUND_FINISHED";
    public static final String ROUND_RESET = "ROUND_RESET";

    /* ---------- matches ---------- */
    /** Score typed (or wiped / tied — then {@code new.status} is SCHEDULED). */
    public static final String MATCH_SCORE_SAVED = "MATCH_SCORE_SAVED";
    /** Winner-only entry: winner marked without a score. */
    public static final String MATCH_WINNER_SAVED = "MATCH_WINNER_SAVED";
    /** Winner-only entry with no winner: result cleared. */
    public static final String MATCH_RESULT_CLEARED = "MATCH_RESULT_CLEARED";
    /** Correction of a match in a completed round ("override-score"). */
    public static final String MATCH_SCORE_OVERRIDDEN = "MATCH_SCORE_OVERRIDDEN";

    /* ---------- pairs ---------- */
    public static final String PAIR_ADDED = "PAIR_ADDED";
    /** Roster edit of an existing pair (rename, paid, counters…); {@code details.changes}. */
    public static final String PAIR_UPDATED = "PAIR_UPDATED";
    public static final String PAIR_DELETED = "PAIR_DELETED";
    public static final String PAIR_RESTORED = "PAIR_RESTORED";
    public static final String PAIR_PAID_CHANGED = "PAIR_PAID_CHANGED";
    public static final String PAIR_APPROVED = "PAIR_APPROVED";
    public static final String PAIR_SELF_REGISTERED = "PAIR_SELF_REGISTERED";
    /** Share/claim link used: the caller adopted the pair or became its co-owner. */
    public static final String PAIR_CLAIMED = "PAIR_CLAIMED";
    /** Admin dashboard: pair attached to a registered user. */
    public static final String PAIR_ATTACHED_TO_USER = "PAIR_ATTACHED_TO_USER";
    /** "Izbaci par": pair taken out of a running tournament because it left. */
    public static final String PAIR_WITHDRAWN = "PAIR_WITHDRAWN";
    /** "Vrati u turnir": a withdrawn pair put back before the next round. */
    public static final String PAIR_REINSTATED = "PAIR_REINSTATED";
    /** Repasaž bought. */
    public static final String PAIR_EXTRA_LIFE_BOUGHT = "PAIR_EXTRA_LIFE_BOUGHT";

    /* ---------- "Tražim para" board ---------- */
    public static final String PAIR_REQUEST_CREATED = "PAIR_REQUEST_CREATED";
    public static final String PAIR_REQUEST_UPDATED = "PAIR_REQUEST_UPDATED";
    public static final String PAIR_REQUEST_MATCHED = "PAIR_REQUEST_MATCHED";
    public static final String PAIR_REQUEST_DELETED = "PAIR_REQUEST_DELETED";

    /* ---------- bills / drinks ---------- */
    public static final String MATCH_DRINK_ADDED = "MATCH_DRINK_ADDED";
    public static final String MATCH_DRINK_REMOVED = "MATCH_DRINK_REMOVED";
    public static final String MATCH_BILL_PAID = "MATCH_BILL_PAID";
    public static final String MATCH_BILL_UNPAID = "MATCH_BILL_UNPAID";
    public static final String EXTRA_BILL_CREATED = "EXTRA_BILL_CREATED";
    public static final String EXTRA_BILL_RENAMED = "EXTRA_BILL_RENAMED";
    public static final String EXTRA_BILL_DELETED = "EXTRA_BILL_DELETED";
    public static final String EXTRA_BILL_DRINK_ADDED = "EXTRA_BILL_DRINK_ADDED";
    public static final String EXTRA_BILL_DRINK_REMOVED = "EXTRA_BILL_DRINK_REMOVED";
    public static final String EXTRA_BILL_PAID = "EXTRA_BILL_PAID";
    public static final String EXTRA_BILL_UNPAID = "EXTRA_BILL_UNPAID";
    /** Price list saved or a template imported into it; added/removed/changed items. */
    public static final String CJENIK_CHANGED = "CJENIK_CHANGED";

    /* ---------- waiters ---------- */
    public static final String WAITER_INVITED = "WAITER_INVITED";
    public static final String WAITER_REVOKED = "WAITER_REVOKED";
    public static final String WAITERS_ALL_REVOKED = "WAITERS_ALL_REVOKED";
    /** A waiter typed their code on a device and got a session. */
    public static final String WAITER_SIGNED_IN = "WAITER_SIGNED_IN";

    /* ---------- Bela blok links ---------- */
    public static final String BLOK_LINK_REQUESTED = "BLOK_LINK_REQUESTED";
    public static final String BLOK_LINK_APPROVED = "BLOK_LINK_APPROVED";
    public static final String BLOK_LINK_REJECTED = "BLOK_LINK_REJECTED";
    public static final String BLOK_LINK_REVOKED = "BLOK_LINK_REVOKED";
    /** Provisional (not final) series score pushed by a linked blok, only when it changed the numbers. */
    public static final String BLOK_LINK_SCORE_SYNCED = "BLOK_LINK_SCORE_SYNCED";
}
