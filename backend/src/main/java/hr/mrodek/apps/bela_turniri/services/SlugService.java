package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.model.UserProfile;
import hr.mrodek.apps.bela_turniri.repository.UserProfileRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

import java.text.Normalizer;

/**
 * Builds public, URL-safe handles like {@code marko-markovic} from a display
 * name. Croatian diacritics are stripped (š → s, ć → c, …), runs of
 * non-alphanumerics collapse to a single dash, and the result is lower-cased.
 *
 * Collisions are resolved with {@code -2}, {@code -3}, … suffixes per the
 * product decision (we don't add hashes — just plain numbers).
 */
@ApplicationScoped
public class SlugService {

    @Inject UserProfileRepository profileRepo;
    @Inject MessageService messages;
    @Inject AvatarPresetService avatarPresets;

    /** Hard fallback when displayName / email are both empty. */
    private static final String DEFAULT_BASE = "igrac";

    /** {@code igrac}, {@code igrac-2}, {@code igrac-10} … — the slug of a
     *  profile that was created with nothing to name it after. */
    private static final java.util.regex.Pattern PLACEHOLDER_SLUG =
            java.util.regex.Pattern.compile(DEFAULT_BASE + "(-\\d+)?");

    /** True for a slug that is only the fallback ({@code igrac-10}), i.e. one
     *  worth replacing as soon as something better is known. */
    public static boolean isPlaceholderSlug(String slug) {
        return slug != null && PLACEHOLDER_SLUG.matcher(slug).matches();
    }

    /** The part of an e-mail address before the {@code @}, or null. */
    public static String emailLocalPart(String email) {
        if (email == null) return null;
        String trimmed = email.trim();
        int at = trimmed.indexOf('@');
        String local = at < 0 ? trimmed : trimmed.substring(0, at);
        return local.isBlank() ? null : local;
    }

    /** Normalize a free-form name into a slug base — never returns blank. */
    public String baseSlug(String displayName) {
        String src = displayName == null ? "" : displayName.trim();
        // An e-mail address (the display-name fallback for an account with no
        // name) contributes only what is before the @: the provider's domain
        // has no business in a public profile URL.
        if (src.indexOf('@') > 0) src = src.substring(0, src.indexOf('@'));
        if (src.isBlank()) return DEFAULT_BASE;

        // NFD normalization splits accented chars into base + combining marks;
        // stripping the combining marks gives us the closest ASCII shape.
        String ascii = Normalizer.normalize(src, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "");

        // Croatian-specific letters that don't decompose under NFD:
        ascii = ascii
                .replace("đ", "d").replace("Đ", "d")
                .replace("ð", "d") // historical
                .replace("ł", "l").replace("Ł", "l");

        String slug = ascii.toLowerCase()
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");

        return slug.isBlank() ? DEFAULT_BASE : slug;
    }

    /**
     * Build a slug guaranteed to be unique, given the UID that wants to claim
     * it. If the user already owns a slug we keep it. Otherwise we walk
     * {@code base, base-2, base-3, …} until we find one that's free.
     */
    public String allocateUniqueSlug(String displayName, String forUid) {
        String base = baseSlug(displayName);
        // The user might already own `base` (or a numbered variant) from a
        // previous sync — we shouldn't bump them to base-2 just because they
        // re-synced.
        var existing = profileRepo.findByUid(forUid).map(p -> p.getSlug()).orElse(null);
        if (existing != null && !existing.isBlank() && existing.startsWith(base)) {
            // Confirm it's still free or owned by us — if some race left a
            // duplicate we'd rather notice now than at insert time.
            if (!profileRepo.slugTaken(existing)
                    || profileRepo.findBySlug(existing)
                                  .map(p -> forUid.equals(p.getUserUid()))
                                  .orElse(false)) {
                return existing;
            }
        }

        String candidate = base;
        int n = 2;
        while (profileRepo.slugTaken(candidate)) {
            candidate = base + "-" + n;
            n++;
            if (n > 9999) {
                // Defensive — shouldn't ever happen.
                throw new IllegalStateException(messages.t("profile.slug.exhausted", displayName));
            }
        }
        return candidate;
    }

    /**
     * Make sure the user has a {@link UserProfile} row with a slug. Called
     * from any path where we expect to enrich pair / tournament results with
     * submitter info — covers users whose front-end {@code /user/me/sync}
     * call hasn't landed yet (or failed silently).
     *
     * Updates {@code displayName} on the row only when the supplied value is
     * non-blank; never blows away an existing name with null. Idempotent.
     */
    @Transactional
    public UserProfile ensureProfile(String uid, String displayName) {
        return ensureProfile(uid, displayName, null);
    }

    /**
     * As above, with the caller's e-mail address when it is known (the
     * {@code email} claim of their token). Two things use it (2026-12-01):
     *
     * <ul>
     *   <li>a NEW profile with no display name gets its slug from the part
     *       before the {@code @} instead of the anonymous {@code igrac-10};</li>
     *   <li>an EXISTING profile still on such a placeholder slug is moved to
     *       that same e-mail-derived slug the next time its owner shows up.</li>
     * </ul>
     *
     * A real slug is never rotated — only the placeholder is replaced.
     */
    @Transactional
    public UserProfile ensureProfile(String uid, String displayName, String email) {
        if (uid == null || uid.isBlank()) return null;
        UserProfile existing = profileRepo.findByUid(uid).orElse(null);
        // A deleted account is never resurrected. The row survives deletion
        // (AccountDeletionService explains why), and this is the method that
        // would otherwise quietly refill it with a fresh display name the next
        // time the Firebase credential was used — turning "obriši račun" into
        // "log out until you sign in again". 410 rather than a silent no-op so
        // the client gets an unambiguous signal instead of an empty profile.
        if (existing != null && existing.isDeleted()) {
            throw hr.mrodek.apps.bela_turniri.errors.ApiCodes.gone("ACCOUNT_DELETED");
        }
        if (existing == null) {
            existing = new UserProfile();
            existing.setUserUid(uid);
            // A brand-new profile starts with a drawn character rather than
            // grey initials. Only on creation: a user who deliberately cleared
            // theirs must not have one handed back on the next sync, which is
            // why this is not also called on the update path below.
            avatarPresets.assignDefaultIfMissing(existing);
        }
        if (displayName != null && !displayName.isBlank()) {
            existing.setDisplayName(displayName.trim());
        }
        String local = emailLocalPart(email);
        if (existing.getSlug() == null || existing.getSlug().isBlank()) {
            String name = existing.getDisplayName();
            existing.setSlug(allocateUniqueSlug(name == null || name.isBlank() ? local : name, uid));
        } else if (local != null && isPlaceholderSlug(existing.getSlug())) {
            replacePlaceholderSlug(existing, local);
        }
        profileRepo.persist(existing);
        return existing;
    }

    /**
     * Move {@code profile} off its {@code igrac-N} slug onto one built from
     * {@code source} (an e-mail local part). A no-op when the profile is not
     * on a placeholder, or when {@code source} normalises to nothing usable
     * — an address like {@code "+++@x.hr"} would only yield {@code igrac}
     * again. Returns true when the slug changed.
     */
    public boolean replacePlaceholderSlug(UserProfile profile, String source) {
        if (profile == null || !isPlaceholderSlug(profile.getSlug())) return false;
        if (DEFAULT_BASE.equals(baseSlug(source))) return false;
        String next = allocateUniqueSlug(source, profile.getUserUid());
        if (next.equals(profile.getSlug())) return false;
        profile.setSlug(next);
        return true;
    }
}
