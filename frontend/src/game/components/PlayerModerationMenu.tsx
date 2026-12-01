import { useState, useSyncExternalStore, type ReactElement } from "react"
import { Box, Button, HStack, IconButton, Menu, Portal, Stack, Text } from "@chakra-ui/react"
import { FiFlag, FiMoreVertical, FiSlash } from "react-icons/fi"
import type { BlockedPlayer, ReportReason } from "@bela/protocol"
import ConfirmDialog from "../../components/ConfirmDialog"
import ReportDialog from "../../components/ReportDialog"
import { useTranslation } from "../../i18n"
import { showError, showSuccess } from "../../toaster"
import { blockPlayer, getSnapshot, reportPlayer, subscribe, unblockPlayer } from "../gameConnection"
import type { GameError } from "../types"

/* ──────────────────────────────────────────────────────────────────────────
   "Prijavi" / "Blokiraj" for one other player at the table (App Store 1.2,
   game/README.md §3 "Prijava i blokiranje", 2026-10-12).

   The only user-authored content at a card table is a player's name and
   uploaded photo, so this sits next to exactly that: the seat rows of the
   room lobby. Both actions go through the game socket, not REST, because
   most players are guests with no bearer token — the game server files them
   with the backend on the player's behalf.

   The report dialog is the app's own `ReportDialog` with a `submit`
   override, so the reasons, the copy and the error wording are the same
   as reporting a profile on the web.
   ────────────────────────────────────────────────────────────────────── */

const selectBlocked = () => getSnapshot().blockedPlayers

/** The game server's `message` is Croatian prose for its own log and never
 *  shown: the toast is built from the `code` alone, in the player's language. */
function showModerationError(err: unknown, t: ReturnType<typeof useTranslation>["t"]): void {
    const code = (err as GameError | null)?.code
    showError(t("game.moderation.failed"), code === "RATE_LIMITED" ? t("game.moderation.rateLimited") : undefined)
}

export default function PlayerModerationMenu({ uid, name, size = "xs", children }: {
    uid: string
    name: string
    size?: "xs" | "sm"
    /** A custom trigger instead of the ⋮ button — the seat avatar on the
     *  table (2026-10-14, HIG review / App Review 1.2: report and block have
     *  to be reachable WHILE the game runs, not only in the room lobby). Must
     *  be one element that forwards its ref and props (`Menu.Trigger asChild`)
     *  and carries its own accessible name. */
    children?: ReactElement
}) {
    const { t } = useTranslation()
    const blocked = useSyncExternalStore(subscribe, selectBlocked, selectBlocked)
    const isBlocked = blocked.some((b) => b.uid === uid)
    const [reportOpen, setReportOpen] = useState(false)
    const [blockOpen, setBlockOpen] = useState(false)
    const [busy, setBusy] = useState(false)

    async function onConfirmBlock() {
        try {
            setBusy(true)
            await blockPlayer(uid)
            showSuccess(t("game.moderation.blocked", { name }))
            setBlockOpen(false)
        } catch (err) {
            showModerationError(err, t)
        } finally {
            setBusy(false)
        }
    }

    async function onUnblock() {
        try {
            await unblockPlayer(uid)
            showSuccess(t("game.moderation.unblocked"))
        } catch (err) {
            showModerationError(err, t)
        }
    }

    return (
        <>
            <Menu.Root>
                <Menu.Trigger asChild>
                    {children ?? (
                        <IconButton size={size} flexShrink={0} variant="ghost" rounded="full"
                            aria-label={t("game.moderation.menuAria", { name })}
                            title={t("game.moderation.menuAria", { name })}>
                            <FiMoreVertical />
                        </IconButton>
                    )}
                </Menu.Trigger>
                <Portal>
                    <Menu.Positioner>
                        <Menu.Content minW="200px">
                            <Menu.Item value="report" onSelect={() => setReportOpen(true)}>
                                <FiFlag /> {t("game.moderation.report")}
                            </Menu.Item>
                            {isBlocked ? (
                                <Menu.Item value="unblock" onSelect={() => void onUnblock()}>
                                    <FiSlash /> {t("game.moderation.unblock")}
                                </Menu.Item>
                            ) : (
                                <Menu.Item value="block" color="red.fg" onSelect={() => setBlockOpen(true)}>
                                    <FiSlash /> {t("game.moderation.block")}
                                </Menu.Item>
                            )}
                        </Menu.Content>
                    </Menu.Positioner>
                </Portal>
            </Menu.Root>

            <ReportDialog
                targetType="GAME_PLAYER"
                targetId={uid}
                targetLabel={name}
                open={reportOpen}
                onClose={() => setReportOpen(false)}
                submit={(reason: ReportReason, message) => reportPlayer(uid, reason, message)}
            />

            <ConfirmDialog
                open={blockOpen}
                title={t("game.moderation.blockTitle", { name })}
                description={t("game.moderation.blockBody")}
                confirmLabel={t("game.moderation.block")}
                destructive
                busy={busy}
                onConfirm={() => void onConfirmBlock()}
                onCancel={() => setBlockOpen(false)}
            />
        </>
    )
}

/** "Blokirani igrači" — the list a guest can unblock from (they have no
 *  profile page). Renders nothing when the list is empty and `showEmpty` is off. */
export function BlockedPlayersList({ showEmpty = true }: { showEmpty?: boolean }) {
    const { t } = useTranslation()
    const blocked = useSyncExternalStore(subscribe, selectBlocked, selectBlocked)
    const [pending, setPending] = useState<string | null>(null)

    async function onUnblock(uid: string) {
        try {
            setPending(uid)
            await unblockPlayer(uid)
            showSuccess(t("game.moderation.unblocked"))
        } catch (err) {
            showModerationError(err, t)
        } finally {
            setPending(null)
        }
    }

    if (blocked.length === 0 && !showEmpty) return null
    return (
        <BlockedList blocked={blocked} pending={pending} onUnblock={(uid) => void onUnblock(uid)}
            heading={t("game.moderation.blockedHeading")} hint={t("game.moderation.blockedHint")}
            empty={t("game.moderation.blockedEmpty")} unblockLabel={t("game.moderation.unblock")}
            guestLabel={t("game.moderation.guest")} />
    )
}

function BlockedList({ blocked, pending, onUnblock, heading, hint, empty, unblockLabel, guestLabel }: {
    blocked: BlockedPlayer[]
    pending: string | null
    onUnblock: (uid: string) => void
    heading: string
    hint: string
    empty: string
    unblockLabel: string
    /** Shown for a player with no name: a guest who never set one. */
    guestLabel: string
}) {
    return (
        <Stack gap="2">
            <Box>
                <Text fontSize="sm" fontWeight="semibold">{heading}</Text>
                <Text fontSize="xs" color="fg.muted">{hint}</Text>
            </Box>
            {blocked.length === 0 ? (
                <Text fontSize="sm" color="fg.muted">{empty}</Text>
            ) : blocked.map((b) => (
                <HStack key={b.uid} justify="space-between" gap="2">
                    <Text fontSize="sm" truncate>{b.name || guestLabel}</Text>
                    <Button size="xs" variant="outline" loading={pending === b.uid} onClick={() => onUnblock(b.uid)}>
                        {unblockLabel}
                    </Button>
                </HStack>
            ))}
        </Stack>
    )
}
