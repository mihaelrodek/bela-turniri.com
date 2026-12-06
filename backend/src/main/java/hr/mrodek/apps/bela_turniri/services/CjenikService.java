package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.dtos.DrinkPriceDto;
import hr.mrodek.apps.bela_turniri.model.TournamentDrinkPrice;
import hr.mrodek.apps.bela_turniri.model.Tournaments;
import hr.mrodek.apps.bela_turniri.model.UserDrinkTemplate;
import hr.mrodek.apps.bela_turniri.repository.TournamentDrinkPriceRepository;
import hr.mrodek.apps.bela_turniri.repository.UserDrinkTemplateRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Cjenik (drink price list) management — both the per-tournament list and
 * the per-user reusable template. The "save as template" / "import
 * template" buttons on the UI route through here.
 */
@ApplicationScoped
public class CjenikService {

    @Inject TournamentDrinkPriceRepository priceRepo;
    @Inject UserDrinkTemplateRepository templateRepo;
    @Inject MessageService messages;
    @Inject TournamentAuditService audit;

    @Inject hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster live;

    /**
     * Ping every open tournament page that the cjenik changed. The send is
     * deferred until the caller's transaction commits (see LiveBroadcaster).
     */
    private void broadcast(Tournaments t) {
        if (t == null || t.getUuid() == null) return;
        live.notifyTournament(t.getUuid().toString(),
                hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster.SCOPE_TOURNAMENT);
    }

    /* =========================================================
       Per-tournament cjenik
       ========================================================= */

    public List<DrinkPriceDto> listForTournament(Long tournamentId) {
        return priceRepo.findByTournamentId(tournamentId).stream()
                .map(CjenikService::toDto)
                .toList();
    }

    /**
     * Replace the tournament's cjenik with the given items. Existing rows
     * that match by id get updated in place — that way attached match
     * drinks keep their soft FK link. Rows missing from the payload are
     * deleted (which sets their match_drinks.price_id to null via the
     * ON DELETE SET NULL constraint, preserving recorded bills).
     */
    @Transactional
    public List<DrinkPriceDto> replaceTournamentCjenik(Tournaments t, List<DrinkPriceDto> items) {
        return replaceTournamentCjenik(t, items, null);
    }

    /** {@code fromTemplate}: the template name when this is an import — audit only. */
    private List<DrinkPriceDto> replaceTournamentCjenik(Tournaments t, List<DrinkPriceDto> items, String fromTemplate) {
        Map<Long, TournamentDrinkPrice> existing = new HashMap<>();
        // Before-image for the audit row: id → "name|price".
        Map<Long, String[]> before = new HashMap<>();
        for (var p : priceRepo.findByTournamentId(t.getId())) {
            existing.put(p.getId(), p);
            before.put(p.getId(), new String[]{p.getName(), p.getPrice() == null ? null : p.getPrice().toPlainString()});
        }

        List<TournamentDrinkPrice> kept = new ArrayList<>();
        int order = 0;
        for (var dto : items) {
            String name = trimToNull(dto.name());
            if (name == null) continue;
            BigDecimal price = dto.price() != null ? dto.price() : BigDecimal.ZERO;
            int sort = dto.sortOrder() != null ? dto.sortOrder() : order++;

            TournamentDrinkPrice row = (dto.id() != null) ? existing.remove(dto.id()) : null;
            if (row == null) {
                row = new TournamentDrinkPrice();
                row.setTournament(t);
            }
            row.setName(name);
            row.setPrice(price);
            row.setSortOrder(sort);
            priceRepo.persist(row);
            kept.add(row);
        }

        // Whatever's left in `existing` was removed by the user — delete it.
        // ON DELETE SET NULL on match_drinks.price_id preserves the
        // snapshot rows; bills don't lose their history.
        for (var orphan : existing.values()) {
            priceRepo.delete(orphan);
        }

        audit.log(t, TournamentAuditActions.CJENIK_CHANGED, d -> {
            if (fromTemplate != null) d.put("importedTemplate", TournamentAuditService.text(fromTemplate));
            var added = d.putArray("added");
            var changed = d.putArray("changed");
            for (var row : kept) {
                String[] old = before.get(row.getId());
                String price = row.getPrice() == null ? null : row.getPrice().toPlainString();
                if (old == null) {
                    added.addObject().put("name", TournamentAuditService.text(row.getName())).put("price", price);
                } else if (!java.util.Objects.equals(old[0], row.getName())
                        || (old[1] == null ? price != null
                            : price == null || new BigDecimal(old[1]).compareTo(row.getPrice()) != 0)) {
                    var c = changed.addObject();
                    c.put("id", row.getId());
                    c.put("oldName", TournamentAuditService.text(old[0]));
                    c.put("newName", TournamentAuditService.text(row.getName()));
                    c.put("oldPrice", old[1]);
                    c.put("newPrice", price);
                }
            }
            var removed = d.putArray("removed");
            for (var orphan : existing.values()) {
                removed.addObject().put("name", TournamentAuditService.text(orphan.getName()))
                        .put("price", orphan.getPrice() == null ? null : orphan.getPrice().toPlainString());
            }
        });

        broadcast(t);

        return kept.stream().map(CjenikService::toDto).toList();
    }

    /* =========================================================
       Per-user reusable template
       ========================================================= */

    /** Names of all named templates this user has saved. */
    public List<String> listTemplateNames(String userUid) {
        return templateRepo.listTemplateNames(userUid);
    }

    /** Items belonging to one specific named template. */
    public List<DrinkPriceDto> listTemplate(String userUid, String templateName) {
        return templateRepo.findByUserUidAndTemplateName(userUid, templateName).stream()
                .map(CjenikService::toTemplateDto)
                .toList();
    }

    /**
     * Replace one named template (full rewrite — keeps no history).
     * Templates have no downstream foreign keys so a wipe-and-recreate
     * is fine. Creates the named template if it didn't exist yet.
     */
    @Transactional
    public List<DrinkPriceDto> replaceTemplate(String userUid, String templateName, List<DrinkPriceDto> items) {
        String tname = trimToNull(templateName);
        if (tname == null) throw new IllegalArgumentException(messages.t("cjenik.template.nameRequired"));
        templateRepo.deleteByUserUidAndTemplateName(userUid, tname);
        List<UserDrinkTemplate> kept = new ArrayList<>();
        int order = 0;
        for (var dto : items) {
            String name = trimToNull(dto.name());
            if (name == null) continue;
            BigDecimal price = dto.price() != null ? dto.price() : BigDecimal.ZERO;
            int sort = dto.sortOrder() != null ? dto.sortOrder() : order++;
            var row = new UserDrinkTemplate();
            row.setUserUid(userUid);
            row.setTemplateName(tname);
            row.setName(name);
            row.setPrice(price);
            row.setSortOrder(sort);
            templateRepo.persist(row);
            kept.add(row);
        }
        return kept.stream().map(CjenikService::toTemplateDto).toList();
    }

    /** Rename a template. No-op if newName == oldName. */
    @Transactional
    public void renameTemplate(String userUid, String oldName, String newName) {
        String oldT = trimToNull(oldName);
        String newT = trimToNull(newName);
        if (oldT == null || newT == null) throw new IllegalArgumentException(messages.t("cjenik.template.nameRequired"));
        if (oldT.equals(newT)) return;
        if (templateRepo.exists(userUid, newT)) {
            throw new IllegalStateException(messages.t("cjenik.template.exists"));
        }
        templateRepo.renameTemplate(userUid, oldT, newT);
    }

    @Transactional
    public void deleteTemplate(String userUid, String templateName) {
        String t = trimToNull(templateName);
        if (t == null) throw new IllegalArgumentException(messages.t("cjenik.template.nameRequired"));
        templateRepo.deleteByUserUidAndTemplateName(userUid, t);
    }

    /** Save the current tournament's cjenik into a named template. */
    @Transactional
    public List<DrinkPriceDto> saveTournamentAsTemplate(Tournaments t, String userUid, String templateName) {
        var items = priceRepo.findByTournamentId(t.getId()).stream()
                .map(p -> new DrinkPriceDto(null, p.getName(), p.getPrice(), p.getSortOrder()))
                .toList();
        return replaceTemplate(userUid, templateName, items);
    }

    /**
     * Import a named template into a tournament's cjenik (overwrites any
     * existing tournament cjenik). Useful when starting a new tournament
     * at the same venue.
     */
    @Transactional
    public List<DrinkPriceDto> importTemplateIntoTournament(Tournaments t, String userUid, String templateName) {
        var items = templateRepo.findByUserUidAndTemplateName(userUid, templateName).stream()
                .map(p -> new DrinkPriceDto(null, p.getName(), p.getPrice(), p.getSortOrder()))
                .toList();
        return replaceTournamentCjenik(t, items, templateName);
    }

    /* =========================================================
       Helpers
       ========================================================= */

    private static String trimToNull(String s) {
        if (s == null) return null;
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }

    private static DrinkPriceDto toDto(TournamentDrinkPrice p) {
        return new DrinkPriceDto(p.getId(), p.getName(), p.getPrice(), p.getSortOrder());
    }

    private static DrinkPriceDto toTemplateDto(UserDrinkTemplate p) {
        return new DrinkPriceDto(p.getId(), p.getName(), p.getPrice(), p.getSortOrder());
    }
}
