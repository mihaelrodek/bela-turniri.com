import { Box, Button, Dialog, Portal, Text, VStack } from "@chakra-ui/react"
import { FiCoffee } from "react-icons/fi"
import { useTranslation } from "../i18n"
import { siteName } from "../site"
import { openDonatePage, silenceDonatePrompt } from "../donate"

/* ──────────────────────────────────────────────────────────────────────────
   DonatePrompt — the occasional "Doniraj" ask after a finished game
   (2026-12-12, owner). When it may appear is decided in `donate.ts`; this is
   only the dialog. Three ways out, none of them a dead end: donate (opens
   the Ko-fi page in a new tab), later (asked again after the cadence), and
   never again.
   ────────────────────────────────────────────────────────────────────── */

export default function DonatePrompt({ open, onClose }: { open: boolean; onClose: () => void }) {
    const { t } = useTranslation()
    return (
        <Dialog.Root open={open} onOpenChange={(e) => { if (!e.open) onClose() }} placement="center">
            <Portal>
                <Dialog.Backdrop />
                <Dialog.Positioner>
                    <Dialog.Content maxW={{ base: "92%", md: "sm" }}>
                        <Dialog.Body pt="6">
                            <VStack gap="3" textAlign="center">
                                <Box display="grid" placeItems="center" w="12" h="12" rounded="full" bg="brand.subtle" color="brand.fg" fontSize="2xl" aria-hidden="true">
                                    <FiCoffee />
                                </Box>
                                <Dialog.Title>{t("common.donate.title")}</Dialog.Title>
                                <Dialog.Description asChild>
                                    <Text color="fg.muted">{t("common.donate.body", { site: siteName })}</Text>
                                </Dialog.Description>
                            </VStack>
                        </Dialog.Body>
                        <Dialog.Footer flexDirection="column" alignItems="stretch" gap="2">
                            <Button colorPalette="brand" onClick={() => { openDonatePage(); onClose() }}>
                                <FiCoffee />
                                {t("common.donate.action")}
                            </Button>
                            <Button variant="outline" onClick={onClose}>{t("common.donate.later")}</Button>
                            <Button variant="ghost" size="sm" color="fg.muted" onClick={() => { silenceDonatePrompt(); onClose() }}>
                                {t("common.donate.never")}
                            </Button>
                        </Dialog.Footer>
                    </Dialog.Content>
                </Dialog.Positioner>
            </Portal>
        </Dialog.Root>
    )
}
