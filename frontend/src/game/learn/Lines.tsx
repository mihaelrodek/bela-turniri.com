import { Box, HStack, Text, VStack } from "@chakra-ui/react"
import { useTranslation } from "../../i18n"

/** A short list of rules, one bullet each — the tutorial's and the rules
 *  page's way of saying several things on one slide. */
export default function Lines({ keys }: { keys: readonly string[] }) {
    const { t } = useTranslation()
    return (
        <VStack as="ul" align="stretch" gap="1" listStyleType="none" ps="0" fontSize={{ base: "sm", md: "md" }}>
            {keys.map((key) => (
                <HStack as="li" key={key} align="start" gap="2">
                    <Box mt="0.55em" w="1.5" h="1.5" rounded="full" bg="brand.solid" flexShrink={0} />
                    <Text>{t(key)}</Text>
                </HStack>
            ))}
        </VStack>
    )
}
