package hr.mrodek.apps.bela_turniri.model;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * A full copy of a tournament's played state, written before a reset
 * destroys it (see {@code TournamentSnapshotService}). No association to
 * {@link Tournaments} on purpose: the row must survive anything that happens
 * to the tournament, so it only carries the id, uuid and name as plain values.
 */
@Entity
@Table(name = "tournament_snapshots")
@Getter @Setter @NoArgsConstructor
public class TournamentSnapshot {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tournament_id", nullable = false)
    private Long tournamentId;

    @Column(name = "tournament_uuid")
    private UUID tournamentUuid;

    @Column(name = "tournament_name", length = 300)
    private String tournamentName;

    /** {@code TOURNAMENT_RESET} | {@code ROUND_RESET}. */
    @Column(name = "reason", nullable = false, length = 32)
    private String reason;

    /** The round being reset, for {@code ROUND_RESET}. */
    @Column(name = "round_number")
    private Integer roundNumber;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    @Column(name = "created_by_uid", length = 128)
    private String createdByUid;

    @Column(name = "created_by_name", length = 300)
    private String createdByName;

    /** Strings, numbers and booleans only — see the jsonb note in CLAUDE.md. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "payload", columnDefinition = "jsonb", nullable = false)
    private JsonNode payload;
}
