import { Box, SimpleGrid } from "@chakra-ui/react"
import { FaSnowflake } from "react-icons/fa"
import { useTranslation } from "../../i18n"
import { isWinterSeason } from "../../winter/winterMode"
import { HOLIDAY_AVATAR_IDS, pickableAvatarIds, type AvatarId } from "./avatarArt"

/** Frost blue of the holiday faces' ring — a seasonal mark, deliberately not
 *  a theme token: it means "winter set" in both colour modes. */
const FROST = "#8CC4E8"
import BelaAvatar from "./BelaAvatar"

/* ──────────────────────────────────────────────────────────────────────────
   The grid of pickable faces. Used in two places that must feel the same:
   the profile's own avatar section, and the screen where a player sets up
   their identity for online bela.

   Radio semantics, not buttons: a picker is one choice out of a set, and
   `role="radiogroup"` is what makes a screen reader announce it that way and
   what makes arrow keys move between the options. The visible ring is on
   `data-selected`, so nothing depends on colour alone.
   ────────────────────────────────────────────────────────────────────── */

export interface AvatarPickerProps {
    /** Currently picked preset, or null when the player has none yet. */
    value: string | null
    onChange: (id: AvatarId) => void
    /** Edge of one face. The grid reflows to fit. */
    size?: string
    /** Accessible name for the whole group. */
    label?: string
}

export default function AvatarPicker({ value, onChange, size = "56px", label }: AvatarPickerProps) {
    const { t } = useTranslation()
    const groupLabel = label ?? t("profile.avatar.pickerLabel")

    return (
        <SimpleGrid
            role="radiogroup"
            aria-label={groupLabel}
            columns={{ base: 4, sm: 6, md: 8 }}
            gap="2"
        >
            {/* Holiday faces join the grid in the winter season only. */}
            {pickableAvatarIds(isWinterSeason(), value).map((id) => {
                const selected = value === id
                const holiday = HOLIDAY_AVATAR_IDS.includes(id)
                return (
                    <Box
                        key={id}
                        as="button"
                        // `type` is not in Chakra's Box prop union; it has to
                        // ride through `asProp`-agnostic spread instead.
                        {...{ type: "button" as const }}
                        role="radio"
                        aria-checked={selected}
                        aria-label={t(`profile.avatar.name.${id}`)}
                        title={t(`profile.avatar.name.${id}`)}
                        data-selected={selected ? "" : undefined}
                        onClick={() => onChange(id)}
                        /* Grid items stretch to the full column width by
                           default. That turned the selected ring into a wide
                           pill in the compact game settings sheet. Keep every
                           hit target square so the ring follows the round
                           face at every picker size. */
                        boxSize={`calc(${size} + 14px)`}
                        justifySelf="center"
                        display="grid"
                        placeItems="center"
                        rounded="full"
                        lineHeight="0"
                        p="1"
                        borderWidth="3px"
                        // Holiday set (2026-12-02, owner): an icy ring and a
                        // snowflake set them apart from the sixteen regulars.
                        // The selected ring below still wins.
                        borderColor={holiday ? FROST : "transparent"}
                        boxShadow={holiday ? `0 0 0 3px ${FROST}40` : undefined}
                        position="relative"
                        transition="border-color 120ms, box-shadow 120ms, transform 120ms"
                        _hover={{ borderColor: holiday ? FROST : "border.emphasized" }}
                        /* The ring is the ONLY thing marking the pick, so it has
                           to win over the hover rule above — hence the attribute
                           selector rather than a plain `_selected` prop. A 2 px
                           `brand.solid` hairline was the first attempt and read
                           as nothing at all against the dark panel (reported
                           2026-09-11): the pick now carries a thick ring, a
                           brand halo and a slight lift, so it is obvious at a
                           glance which face is yours. */
                        css={{
                            "&[data-selected]": {
                                borderColor: "var(--chakra-colors-brand-solid)",
                                boxShadow: "0 0 0 3px var(--chakra-colors-brand-subtle)",
                                transform: "scale(1.06)",
                            },
                        }}
                    >
                        <BelaAvatar id={id} size={size} />
                        {holiday && (
                            <Box
                                as="span"
                                aria-hidden
                                position="absolute"
                                top="-5px"
                                right="-5px"
                                boxSize="18px"
                                display="grid"
                                placeItems="center"
                                rounded="full"
                                bg="bg.panel"
                                color={FROST}
                                borderWidth="1.5px"
                                borderColor={FROST}
                            >
                                <FaSnowflake size={10} />
                            </Box>
                        )}
                    </Box>
                )
            })}
        </SimpleGrid>
    )
}
