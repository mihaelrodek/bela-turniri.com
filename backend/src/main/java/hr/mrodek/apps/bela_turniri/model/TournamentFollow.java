package hr.mrodek.apps.bela_turniri.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.io.Serializable;
import java.time.OffsetDateTime;

/**
 * "{@code user} follows {@code tournament}" — the signed-in user's own
 * shortlist ("Pratim"), shown first on the listing and on their profile.
 *
 * <p>The pair IS the primary key, so following twice is one row. Private to
 * the follower: nothing in the API tells an organiser who follows their
 * tournament, and there is no follower count.
 */
@Entity
@Table(name = "tournament_follows")
@IdClass(TournamentFollow.Key.class)
@Getter @Setter @NoArgsConstructor
public class TournamentFollow {

    @Id
    @Column(name = "user_uid", length = 128, nullable = false)
    private String userUid;

    @Id
    @Column(name = "tournament_id", nullable = false)
    private Long tournamentId;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    /** Composite id — required by JPA, carries no behaviour of its own. */
    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @EqualsAndHashCode
    public static class Key implements Serializable {
        private String userUid;
        private Long tournamentId;
    }
}
