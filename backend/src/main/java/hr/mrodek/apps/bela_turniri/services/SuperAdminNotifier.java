package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.model.Tournaments;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.util.List;
import java.util.Optional;

/**
 * Push notifications for the site owner ("super admin"), 2026-12-07.
 *
 * <p>Who that is comes from configuration, not from the Firebase
 * {@code role: admin} claim: the claim lives only inside a caller's token, so
 * the backend has no list of admins to send to. {@code SUPER_ADMIN_UIDS} is a
 * comma-separated list of Firebase UIDs; empty (the default) switches the
 * feature off.
 *
 * <p>Sends ride {@link PushService}: composed in the recipient's stored
 * locale, delivered after the caller's transaction commits, dropped if it
 * rolls back.
 */
@ApplicationScoped
public class SuperAdminNotifier {

    @ConfigProperty(name = "app.super-admin-uids")
    Optional<List<String>> superAdminUids;

    @Inject PushService pushService;
    @Inject MessageService messages;

    /** A tournament was just created. Its own creator is not told about it. */
    public void tournamentCreated(Tournaments t) {
        List<String> uids = superAdminUids.orElse(List.of());
        if (uids.isEmpty()) return;

        String name = t.getName();
        String creator = t.getCreatedByName();
        String url = "/turniri/" + (t.getSlug() != null ? t.getSlug() : t.getUuid());

        for (String raw : uids) {
            String uid = raw == null ? "" : raw.trim();
            if (uid.isEmpty() || uid.equals(t.getCreatedByUid())) continue;
            pushService.sendToUser(uid, locale -> new PushService.PushPayload(
                    messages.t(locale, "push.newTournament.title"),
                    creator == null || creator.isBlank()
                            ? messages.t(locale, "push.newTournament.bodyNoCreator", name)
                            : messages.t(locale, "push.newTournament.body", name, creator),
                    url));
        }
    }
}
