package hr.mrodek.apps.bela_turniri.model;

import com.fasterxml.jackson.databind.JsonNode;
import hr.mrodek.apps.bela_turniri.enums.RepassageUntil;
import hr.mrodek.apps.bela_turniri.enums.RewardType;
import hr.mrodek.apps.bela_turniri.enums.TournamentStatus;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.annotations.SQLRestriction;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "tournaments")
// Auto-filter soft-deleted rows from every query Hibernate runs against
// this entity — list, find-by-id, joins, count(), the works. Marking a
// tournament deleted is a single-field update; once the flag flips, the
// row vanishes from every read path without us having to audit every
// repository method.
@SQLRestriction("is_deleted = false")
@Getter @Setter @NoArgsConstructor
public class Tournaments {

    @Id
    @SequenceGenerator(name = "tournaments_seq", sequenceName = "seq_tournaments_id", allocationSize = 1)
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "tournaments_seq")
    private Long id;

    @Column(nullable = false, unique = true)
    private UUID uuid; // DB default via gen_random_uuid(); or set in @PrePersist if you prefer

    /**
     * Human-readable URL slug, e.g. {@code "1st-bela-open-22-04-2026"}.
     * Generated from name + startAt on insert/update by SlugGenerator.
     * Nullable in the DB only because legacy rows are backfilled lazily on
     * application startup; new rows always have a slug.
     */
    @Column(length = 220, unique = true)
    private String slug;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(length = 200)
    private String location;

    @Column(columnDefinition = "text")
    private String details;

    @Column(name = "start_at")
    private OffsetDateTime startAt;

    @Enumerated(EnumType.STRING)
    @Column(length = 20, nullable = false)
    private TournamentStatus status = TournamentStatus.DRAFT;

    /**
     * Optional cap on the number of registered pairs. Null means "no
     * cap" — the organiser left it unspecified, shown as "Neodređeno"
     * on the tournament page and as an infinity sign elsewhere. When
     * set it's always ≥ 2 (validated on the request DTO).
     */
    @Column(name = "max_pairs")
    private Integer maxPairs;

    @Column(name = "entry_price", precision = 10, scale = 2, nullable = false)
    private BigDecimal entryPrice = BigDecimal.ZERO;

    @Column(name = "repassage_price", precision = 10, scale = 2, nullable = false)
    private BigDecimal repassagePrice = BigDecimal.ZERO;

    @Column(name = "repassage_second_price", precision = 10, scale = 2)
    private BigDecimal repassageSecondPrice;

    @Enumerated(EnumType.STRING)
    @Column(name = "repassage_until", length = 20)
    private RepassageUntil repassageUntil;

    // Rules for the individual bela games played at this tournament.
    @Column(name = "target_score", nullable = false)
    private Integer targetScore = 1001;

    @Column(name = "game_end_rule", length = 8, nullable = false)
    private String gameEndRule = "prolaz";

    @Column(name = "deal_direction", length = 8, nullable = false)
    private String dealDirection = "right";

    @Column(name = "declarations_enabled", nullable = false)
    private Boolean declarationsEnabled = true;

    @Column(name = "allow_bela", nullable = false)
    private Boolean allowBela = true;

    /**
     * The organiser's edited rulebook (2026-10-03), a sparse versioned document
     * normalised by TournamentRulesNormaliser. NULL = never customised → the
     * SPA shows the global defaults. A JsonNode (not a String) like
     * {@code Resources.metadata}: Hibernate's own Jackson mapper handles it
     * and it holds only strings, numbers and booleans.
     */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "rules", columnDefinition = "jsonb")
    private JsonNode rules;

    // contact
    @Column(name = "contact_name", length = 120)
    private String contactName;

    @Column(name = "contact_phone", length = 60)
    private String contactPhone;

    // rewards
    @Enumerated(EnumType.STRING)
    @Column(name = "reward_type", length = 20)
    private RewardType rewardType;

    @Column(name = "reward_first", precision = 10, scale = 2)
    private BigDecimal rewardFirst;

    @Column(name = "reward_second", precision = 10, scale = 2)
    private BigDecimal rewardSecond;

    @Column(name = "reward_third", precision = 10, scale = 2)
    private BigDecimal rewardThird;

    // media
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "resource_id")
    private Resources resource;

    @CreationTimestamp
    @Column(name = "created_at")
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private OffsetDateTime updatedAt;

    // length matches the varchar(200) Liquibase created (tournaments.xml);
    // without it Hibernate assumes 255 and dev-mode schema validation complains.
    @Column(name = "winner_name", length = 200)
    private String winnerName;

    /**
     * Silver-place pair name, set by the organiser from the Parovi tab
     * after the tournament finishes. Nullable — the organiser can
     * leave the podium incomplete (small tournaments may not have a
     * meaningful 2nd or 3rd place). Free-text string rather than a FK
     * to {@link Pairs} so we can also paste in a historical name for
     * legacy/imported tournaments where the pair entity isn't present.
     */
    @Column(name = "second_place_name", length = 200)
    private String secondPlaceName;

    /** Bronze-place pair name. Same semantics as {@link #secondPlaceName}. */
    @Column(name = "third_place_name", length = 200)
    private String thirdPlaceName;

    /** True = the draw avoids repeat opponents. On by default since 2026-12-05 (owner). */
    @Column(name = "preserve_matchmaking", nullable = false)
    private boolean preserveMatchmaking = true;

    /**
     * How results are entered (2026-12-05): {@code WINNER} = only who won,
     * {@code SCORE} = exact series result. Chosen at start
     * ({@code PUT …/start} body) or changed mid-tournament
     * ({@code PATCH …/score-entry}); drives the SPA only — the match
     * endpoints accept both shapes. DB default {@code WINNER}.
     */
    @Enumerated(EnumType.STRING)
    @Column(name = "score_entry", length = 16, nullable = false)
    private hr.mrodek.apps.bela_turniri.enums.ScoreEntryMode scoreEntry =
            hr.mrodek.apps.bela_turniri.enums.ScoreEntryMode.WINNER;

    /**
     * How the tournament is played (2026-12-12): {@code ROUNDS} = "po
     * kolima", {@code GROUPS} = groups, then knockout. Chosen in the dialog
     * before "Startaj turnir" ({@code PUT …/start} body) and fixed once a
     * round exists. DB default {@code ROUNDS}.
     */
    @Enumerated(EnumType.STRING)
    @Column(name = "format", length = 16, nullable = false)
    private hr.mrodek.apps.bela_turniri.enums.TournamentFormat format =
            hr.mrodek.apps.bela_turniri.enums.TournamentFormat.ROUNDS;

    /** {@code GROUPS} only: how many groups. Null otherwise. */
    @Column(name = "group_count")
    private Integer groupCount;

    /** {@code GROUPS} only: how many pairs of each group go through. Null otherwise. */
    @Column(name = "advance_per_group")
    private Integer advancePerGroup;

    /** Whether visitors may see the registered pair roster. Managers always may. */
    @Column(name = "pairs_public", nullable = false)
    private boolean pairsPublic = true;

    /** Firebase UID of the user who created the tournament (null for legacy rows). */
    @Column(name = "created_by_uid", length = 64)
    private String createdByUid;

    /** Display name copied from the creator's Firebase profile at create-time. */
    @Column(name = "created_by_name", length = 200)
    private String createdByName;

    // --- Geocoding (populated by GeocodeService when location is set) ---
    @Column(name = "latitude")
    private Double latitude;

    @Column(name = "longitude")
    private Double longitude;

    @Column(name = "geocoded_at")
    private OffsetDateTime geocodedAt;

    /**
     * Real start instant of play. Rule: stamped with now() on every transition INTO STARTED
     * from a different status (organiser start from DRAFT; admin override from DRAFT or a
     * FINISHED reopen); cleared on any move to DRAFT; untouched otherwise. Null if never
     * started or started before 2026-11-11.
     */
    @Column(name = "started_at")
    private OffsetDateTime startedAt;

    /**
     * Soft-delete marker. Set by an admin via DELETE /tournaments/{uuid}.
     * Combined with the class-level {@code @SQLRestriction("is_deleted = false")},
     * once this flips to {@code true} the row disappears from every read.
     */
    @Column(name = "is_deleted", nullable = false)
    private boolean deleted = false;

    @PrePersist
    protected void onCreate() {
        if (uuid == null) uuid = UUID.randomUUID();     // 👈 generate server-side
        if (status == null) status = TournamentStatus.DRAFT;
        if (scoreEntry == null) scoreEntry = hr.mrodek.apps.bela_turniri.enums.ScoreEntryMode.WINNER;
        if (format == null) format = hr.mrodek.apps.bela_turniri.enums.TournamentFormat.ROUNDS;
        // maxPairs is intentionally NOT defaulted — null is a valid,
        // meaningful value ("no cap on registered pairs").
        if (entryPrice == null) entryPrice = BigDecimal.ZERO;
        if (repassagePrice == null) repassagePrice = BigDecimal.ZERO;
        if (targetScore == null) targetScore = 1001;
        if (gameEndRule == null || gameEndRule.isBlank()) gameEndRule = "prolaz";
        if (dealDirection == null || dealDirection.isBlank()) dealDirection = "right";
        if (declarationsEnabled == null) declarationsEnabled = true;
        if (allowBela == null) allowBela = true;
    }
}
