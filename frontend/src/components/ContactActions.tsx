import { Button, HStack } from "@chakra-ui/react"
import { FaWhatsapp } from "react-icons/fa"
import { FiPhone } from "react-icons/fi"
import { useTranslation } from "../i18n"
import { whatsappNumber } from "../utils/phone"

/**
 * "Poziv" + "WhatsApp" next to a contact number (2026-12-05, owner): the
 * number alone was a `tel:` link nobody recognised as tappable, and most
 * people would rather message the organiser than ring them.
 */
export default function ContactActions({ phone, justify = "flex-start" }: {
    phone: string
    justify?: "flex-start" | "flex-end"
}) {
    const { t } = useTranslation()
    const wa = whatsappNumber(phone)
    return (
        <HStack gap="1.5" wrap="wrap" justify={justify} mt="1">
            <Button asChild size="xs" variant="outline" colorPalette="brand">
                <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>
                    <FiPhone /> {t("tournament.contact.call")}
                </a>
            </Button>
            {wa && (
                <Button asChild size="xs" variant="outline" colorPalette="brand">
                    <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">
                        <FaWhatsapp /> {t("tournament.contact.whatsapp")}
                    </a>
                </Button>
            )}
        </HStack>
    )
}
