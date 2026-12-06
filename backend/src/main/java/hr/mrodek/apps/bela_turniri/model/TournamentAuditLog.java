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
 * One action taken on a tournament: who, when, from where, what (see
 * {@code TournamentAuditService}). No association to {@link Tournaments} on
 * purpose — like {@link TournamentSnapshot}, the row must outlive the
 * tournament, so it only carries the id and uuid as plain values.
 */
@Entity
@Table(name = "tournament_audit_log")
@Getter @Setter @NoArgsConstructor
public class TournamentAuditLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tournament_id", nullable = false)
    private Long tournamentId;

    @Column(name = "tournament_uuid")
    private UUID tournamentUuid;

    /** Machine code from {@code TournamentAuditActions}. */
    @Column(name = "action", nullable = false, length = 64)
    private String action;

    /** Firebase UID, null for an anonymous caller, a waiter or the system. */
    @Column(name = "actor_uid", length = 128)
    private String actorUid;

    @Column(name = "actor_name", length = 300)
    private String actorName;

    @Column(name = "actor_email", length = 320)
    private String actorEmail;

    @Column(name = "actor_admin", nullable = false)
    private boolean actorAdmin;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    /** The {@code X-Request-Id} of the request that did it. */
    @Column(name = "request_id", length = 64)
    private String requestId;

    @Column(name = "ip", length = 64)
    private String ip;

    /** Strings, numbers and booleans only — see the jsonb note in CLAUDE.md. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "details", columnDefinition = "jsonb")
    private JsonNode details;
}
