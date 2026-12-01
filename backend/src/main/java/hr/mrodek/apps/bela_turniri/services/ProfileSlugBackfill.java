package hr.mrodek.apps.bela_turniri.services;

import com.google.firebase.FirebaseApp;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.UserRecord;
import hr.mrodek.apps.bela_turniri.model.UserProfile;
import hr.mrodek.apps.bela_turniri.repository.UserProfileRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.runtime.StartupEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.inject.Inject;
import org.jboss.logging.Logger;

import java.util.List;

/**
 * Startup backfill (2026-12-01): every profile still on a placeholder slug
 * ({@code igrac}, {@code igrac-10} …) gets one built from its owner's e-mail
 * address — the part before the {@code @}.
 *
 * <p>The address is not stored here, so it is read from Firebase Auth, which
 * needs the optional service account ({@link FcmSender#firebaseApp()}).
 * Without one this does nothing and the same replacement happens lazily, the
 * next time each owner signs in ({@link SlugService#ensureProfile(String,
 * String, String)}).
 *
 * <p>Off the startup thread: a slow or unreachable Firebase must not delay
 * the boot. Idempotent — a profile that has been moved no longer matches, and
 * one whose account has no e-mail (or no Firebase record) is left alone and
 * simply looked at again on the next boot. Deleted accounts keep their slug.
 */
@ApplicationScoped
public class ProfileSlugBackfill {

    private static final Logger LOG = Logger.getLogger(ProfileSlugBackfill.class);

    @Inject UserProfileRepository profileRepo;
    @Inject SlugService slugService;
    @Inject FcmSender fcm;

    void onStart(@Observes StartupEvent ev) {
        FirebaseApp app = fcm.firebaseApp();
        if (app == null) return;
        Thread worker = new Thread(() -> run(app), "profile-slug-backfill");
        worker.setDaemon(true);
        worker.start();
    }

    private void run(FirebaseApp app) {
        try {
            List<String> uids = QuarkusTransaction.requiringNew().call(() -> profileRepo
                    .find("deletedAt is null and (slug = 'igrac' or slug like 'igrac-%')")
                    .stream()
                    .filter(p -> SlugService.isPlaceholderSlug(p.getSlug()))
                    .map(UserProfile::getUserUid)
                    .toList());
            if (uids.isEmpty()) return;

            LOG.infof("Profile slug backfill: %d profile(s) on a placeholder slug.", uids.size());
            int moved = 0;
            for (String uid : uids) {
                if (moveOne(app, uid)) moved++;
            }
            LOG.infof("Profile slug backfill done: %d moved, %d left as they were.", moved, uids.size() - moved);
        } catch (Exception e) {
            LOG.warnf(e, "Profile slug backfill failed (ignored; owners are moved on their next sign-in).");
        }
    }

    /** One profile per transaction, so one bad row cannot undo the rest. */
    private boolean moveOne(FirebaseApp app, String uid) {
        try {
            UserRecord record = FirebaseAuth.getInstance(app).getUser(uid);
            String local = SlugService.emailLocalPart(record.getEmail());
            if (local == null) return false;
            return QuarkusTransaction.requiringNew().call(() -> profileRepo.findByUid(uid)
                    .filter(p -> !p.isDeleted())
                    .map(p -> slugService.replacePlaceholderSlug(p, local))
                    .orElse(false));
        } catch (Exception e) {
            // No Firebase record (USER_NOT_FOUND), a network hiccup, a slug race.
            LOG.debugf(e, "Profile slug backfill: skipped %s.", uid);
            return false;
        }
    }
}
