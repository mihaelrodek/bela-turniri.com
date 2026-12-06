package hr.mrodek.apps.bela_turniri.services;

import jakarta.enterprise.context.RequestScoped;

/**
 * Per-request facts about the caller that the JWT cannot tell
 * {@link TournamentAuditService}: a waiter acting through a waiter token
 * (no Firebase account), or a Bela blok writing through its link. Set by
 * the gate that established them ({@code WaiterAccessService},
 * {@code BlokLinkService}); read only by the audit service.
 */
@RequestScoped
public class AuditContext {

    private Long waiterId;
    private String waiterName;
    private String via;
    private String viaName;

    /** The caller was let in by a waiter token. */
    public void asWaiter(Long waiterId, String waiterName) {
        this.waiterId = waiterId;
        this.waiterName = waiterName;
    }

    /**
     * The write arrived through a channel other than the organiser's UI,
     * e.g. {@code "BLOK_LINK"}; {@code name} is who that channel says the
     * caller is (the name typed on the blok).
     */
    public void via(String channel, String name) {
        this.via = channel;
        this.viaName = name;
    }

    public Long waiterId() { return waiterId; }
    public String waiterName() { return waiterName; }
    public String via() { return via; }
    public String viaName() { return viaName; }
}
