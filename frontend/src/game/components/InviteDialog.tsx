import { Box, Button, CloseButton, Dialog, HStack, Portal, Text, VStack } from "@chakra-ui/react"
import { FaViber, FaWhatsapp } from "react-icons/fa"
import { FiCopy, FiShare2 } from "react-icons/fi"
import type { RoomState } from "@bela/protocol"
import { useTranslation } from "../../i18n"
import { isNative } from "../../platform"
import { nativeShare } from "../../platform/nativeIo"
import { siteName } from "../../site"
import { showError, showSuccess } from "../../toaster"
import { inviteUrl, openExternal, viberShareUrl, whatsappShareUrl } from "../util/invite"
import { DIALOG_SHORT_LANDSCAPE } from "./dialogFit"
import { TABLET } from "../../utils/tablet"

/* ──────────────────────────────────────────────────────────────────────────
   InviteDialog — "Pozovi prijatelje" (2026-10-12).

   Getting three friends to the table is the whole adoption loop of a card
   game, and in this market that happens on Viber and WhatsApp. So the room
   offers, in this order:

     • "Podijeli…" — the OS share sheet (Capacitor Share in the native apps,
       `navigator.share` in a mobile browser). Every messenger the phone has
       is in there, so on a phone this is the one tap that matters. Hidden
       where neither exists (most desktop browsers).
     • WhatsApp and Viber by name — explicit, because a desktop visitor has
       no share sheet and because "send it on Viber" is what people say.
     • "Kopiraj poveznicu" — always works, for everything else.

   The message carries the room name, the code (private rooms) and the link
   (`util/invite.ts` — the link alone already lets the friend in; the code is
   in the text so it can also be read out loud or typed into "Pridruži se
   šifrom").
   ────────────────────────────────────────────────────────────────────── */

type ShareNavigator = Navigator & { share?: (data: { title?: string; text?: string; url?: string }) => Promise<void> }

function webShare(): ShareNavigator["share"] | undefined {
    if (typeof navigator === "undefined") return undefined
    const nav = navigator as ShareNavigator
    return typeof nav.share === "function" ? nav.share.bind(nav) : undefined
}

export default function InviteDialog({ open, room, onClose }: {
    open: boolean
    room: Pick<RoomState, "id" | "name" | "private" | "code">
    onClose: () => void
}) {
    const { t } = useTranslation()
    const url = inviteUrl(room)
    const withCode = room.private && room.code !== ""
    // Without the link: the share sheet gets the URL in its own field (an
    // Android target appends it, iOS shows a preview), so putting it in the
    // text as well would send it twice.
    const intro = withCode
        ? t("game.invite.messageWithCode", { room: room.name, brand: siteName, code: room.code })
        : t("game.invite.message", { room: room.name, brand: siteName })
    const fullText = `${intro} ${url}`
    const canSystemShare = isNative || webShare() !== undefined

    const systemShare = async () => {
        if (isNative) {
            try {
                const Share = await nativeShare()
                await Share.share({ title: t("game.invite.title"), text: intro, url, dialogTitle: t("game.invite.title") })
            } catch {
                /* cancelled — not an error */
            }
            return
        }
        const share = webShare()
        if (!share) return
        try {
            await share({ title: t("game.invite.title"), text: intro, url })
        } catch {
            /* cancelled — not an error */
        }
    }

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(fullText)
            showSuccess(t("game.invite.copied"))
        } catch {
            showError(t("game.invite.copyFailed"), url)
        }
    }

    return (
        <Dialog.Root open={open} placement="center" onOpenChange={(e) => { if (!e.open) onClose() }}>
            <Portal>
                <Dialog.Backdrop />
                <Dialog.Positioner>
                    <Dialog.Content maxW={{ base: "92%", sm: "400px" }} rounded="2xl"
                        // Tablet (2026-10-29, owner): roomier centred card.
                        css={{ ...DIALOG_SHORT_LANDSCAPE, [TABLET]: { maxW: "520px" } }}>
                        <Dialog.Header pb="1">
                            <Dialog.Title fontFamily="heading">{t("game.invite.title")}</Dialog.Title>
                        </Dialog.Header>
                        <Dialog.CloseTrigger asChild>
                            <CloseButton size="sm" />
                        </Dialog.CloseTrigger>
                        <Dialog.Body>
                            <VStack align="stretch" gap="3">
                                <Text fontSize="sm" color="fg.muted">
                                    {t(withCode ? "game.invite.descriptionPrivate" : "game.invite.description")}
                                </Text>
                                {withCode && (
                                    <HStack justify="space-between" px="3" py="2" rounded="lg" bg="bg.subtle"
                                        borderWidth="1px" borderColor="border.subtle">
                                        <Text fontSize="sm" fontWeight="semibold">{t("game.lobby.joinByCode.codeLabel")}</Text>
                                        <Text fontFamily="mono" fontSize="xl" fontWeight="bold" letterSpacing="widest"
                                            fontVariantNumeric="tabular-nums">{room.code}</Text>
                                    </HStack>
                                )}
                                <Box px="3" py="2" rounded="lg" bg="bg.subtle" borderWidth="1px" borderColor="border.subtle">
                                    <Text fontSize="xs" fontFamily="mono" color="fg.muted" truncate title={url}>{url}</Text>
                                </Box>
                                <VStack align="stretch" gap="2">
                                    {canSystemShare && (
                                        <Button size="lg" colorPalette="brand" onClick={systemShare}>
                                            <FiShare2 /> {t("game.invite.share")}
                                        </Button>
                                    )}
                                    <HStack gap="2">
                                        <Button flex="1" size="lg" variant="outline" colorPalette="green"
                                            onClick={() => openExternal(whatsappShareUrl(fullText))}>
                                            <FaWhatsapp /> WhatsApp
                                        </Button>
                                        <Button flex="1" size="lg" variant="outline" colorPalette="purple"
                                            onClick={() => openExternal(viberShareUrl(fullText))}>
                                            <FaViber /> Viber
                                        </Button>
                                    </HStack>
                                    <Button size="lg" variant="ghost" onClick={copyLink}>
                                        <FiCopy /> {t("game.invite.copyLink")}
                                    </Button>
                                </VStack>
                            </VStack>
                        </Dialog.Body>
                    </Dialog.Content>
                </Dialog.Positioner>
            </Portal>
        </Dialog.Root>
    )
}
