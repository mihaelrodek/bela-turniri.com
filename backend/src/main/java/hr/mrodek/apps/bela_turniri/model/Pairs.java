package hr.mrodek.apps.bela_turniri.model;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.OffsetDateTime;

@Entity
@Table(name = "pairs")
@Getter @Setter @NoArgsConstructor
public class Pairs {

    @Id
    @SequenceGenerator(name = "pairs_seq", sequenceName = "seq_pairs_id", allocationSize = 1)
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "pairs_seq")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tournament_id", nullable = false)
    private Tournaments tournament;

    @Column(name = "name", length = 200, nullable = false)
    private String name;

    @Column(name = "is_eliminated", nullable = false)
    private boolean eliminated = false;

    @Column(name = "extra_life", nullable = false)
    private boolean extraLife = false;

    /**
     * Lives bought (2026-12-07): 0, 1, or 2 when the tournament sells a second
     * repassage. The elimination rule reads this; {@link #extraLife} is kept
     * equal to {@code extraLives > 0} for everything that still reads the flag.
     * Change both through {@link #changeExtraLives}.
     */
    @Column(name = "extra_lives", nullable = false)
    private int extraLives = 0;

    /** Set the bought-lives count and the legacy flag together. */
    public void changeExtraLives(int lives) {
        this.extraLives = Math.max(0, lives);
        this.extraLife = this.extraLives > 0;
    }

    /**
     * The elimination rule: out once the losses exceed the lives bought — and
     * always while the pair is withdrawn ({@link #withdrawnAt}) or did not go
     * through from its group ({@link #groupOut}), whatever its record, so no
     * recomputation can put such a pair back into play.
     */
    public boolean outWith(int lossCount) {
        return withdrawnAt != null || groupOut || lossCount > extraLives;
    }

    /**
     * "Po grupama" (2026-12-12): the pair's group, 0-based (A = 0). Null in
     * the other format and until the groups are drawn (at start).
     */
    @Column(name = "group_no")
    private Integer groupNo;

    /**
     * "Po grupama": the pair did not go through from its group. Set when the
     * knockout is drawn, cleared when that draw is undone (the first knockout
     * round reset, or the tournament reset). See {@link #outWith}.
     */
    @Column(name = "group_out", nullable = false)
    private boolean groupOut = false;

    /**
     * When the pair went out (2026-12-12) — the "Eliminirani" list is ordered
     * by it. Maintained by {@link #setEliminated} only: stamped when the flag
     * turns on, cleared when it turns off.
     */
    @Column(name = "eliminated_at")
    @Setter(AccessLevel.NONE)
    private OffsetDateTime eliminatedAt;

    /**
     * The stamp this instance held before the flag was last cleared. Several
     * write paths clear the flag and set it again within one request (a
     * corrected score, the full recompute after a round reset); a pair that
     * ends up out again must keep its original time, not "now". Lives only as
     * long as the managed instance, i.e. one request.
     */
    @Transient
    @Getter(AccessLevel.NONE)
    @Setter(AccessLevel.NONE)
    private OffsetDateTime previousEliminatedAt;

    /** Replaces Lombok's setter: keeps {@link #eliminatedAt} in step. */
    public void setEliminated(boolean eliminated) {
        if (eliminated && !this.eliminated) {
            this.eliminatedAt = previousEliminatedAt != null ? previousEliminatedAt : OffsetDateTime.now();
        } else if (!eliminated && this.eliminated) {
            this.previousEliminatedAt = this.eliminatedAt;
            this.eliminatedAt = null;
        }
        this.eliminated = eliminated;
    }

    /**
     * Withdrawal ("Izbaci par", 2026-12-12). Non-null = the organiser took the
     * pair out of a running tournament because it left; the pair counts as
     * eliminated regardless of its losses (see {@link #outWith}). It can be
     * put back ("Vrati u turnir") only until a round newer than
     * {@link #withdrawnRound} exists.
     */
    @Column(name = "withdrawn_at")
    private OffsetDateTime withdrawnAt;

    /** Number of the newest round when the pair was withdrawn (0 = none drawn yet). */
    @Column(name = "withdrawn_round")
    private Integer withdrawnRound;

    @Column(name = "wins", nullable = false)
    private int wins = 0;

    @Column(name = "losses", nullable = false)
    private int losses = 0;

    @Column(name = "paid", nullable = false)
    private boolean paid = false;

    /** Firebase UID of the user who self-registered this pair (null if added by organizer). */
    @Column(name = "submitted_by_uid", length = 64)
    private String submittedByUid;

    /**
     * Phone the organiser can reach this pair on. Required for a pair
     * registered WITHOUT an account (there is no profile to look a number up
     * in); optional and usually null otherwise. Organiser-only on the wire —
     * see PairMapper.
     */
    @Column(name = "contact_phone", length = 32)
    private String contactPhone;

    /** True while waiting for the organizer to confirm a self-registered pair. */
    @Column(name = "pending_approval", nullable = false)
    private boolean pendingApproval = false;

    /**
     * Opaque random token embedded in the pair-sharing URL
     * (/claim-pair/{token}). Set when a pair is self-registered or
     * backfilled for existing pairs. Stable — the same primary can
     * keep sharing the same link.
     */
    @Column(name = "claim_token", length = 48, unique = true)
    private String claimToken;

    /**
     * Firebase UID of the partner who claimed co-ownership of this
     * pair via the share link. Equal-participant view: appears on
     * their profile, receives push notifications, sees own invoices.
     * Pair-internal edits (paid toggle, name, etc.) stay
     * organizer-only.
     */
    @Column(name = "co_submitted_by_uid", length = 64)
    private String coSubmittedByUid;

    /**
     * Soft delete (2026-10-03). Non-null = the organiser removed this pair
     * while the tournament was still in DRAFT; it is hidden from every read
     * path and can be restored until the tournament starts. Deliberately NOT
     * a Hibernate @Where: the deleted-list and restore queries must see
     * these rows, so every query filters {@code deletedAt is null} itself.
     */
    @Column(name = "deleted_at")
    private OffsetDateTime deletedAt;

    /** Firebase UID of whoever deleted the pair (audit only, never exposed). */
    @Column(name = "deleted_by_uid", length = 64)
    private String deletedByUid;

    @CreationTimestamp
    @Column(name = "created_at")
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private OffsetDateTime updatedAt;
}