import { Box, Flex, Text, VStack } from "@chakra-ui/react"
import { FiRotateCcw, FiUser } from "react-icons/fi"
import { useTranslation } from "../../i18n"

/** The raised panel the rules page and the tutorial draw the table on. */
function Panel({ children }: { children: React.ReactNode }) {
    return (
        <Box bg="bg.panel" borderWidth="1px" borderColor="border.subtle" rounded="l2" p={{ base: "2", md: "4" }} shadow="sm">
            {children}
        </Box>
    )
}

/** Four seats round a table: you at the bottom dealing, play going
 *  counter-clockwise, so the right-hand opponent plays first. */
export default function SeatCompass() {
    const { t } = useTranslation()
    const seat = (label: string, opts?: { dealer?: boolean; first?: boolean; you?: boolean }) => (
        <VStack gap="1">
            <Box position="relative">
                <Flex
                    w={{ base: "9", md: "11" }}
                    h={{ base: "9", md: "11" }}
                    rounded="full"
                    align="center"
                    justify="center"
                    bg={opts?.you ? "brand.solid" : "bg.subtle"}
                    color={opts?.you ? "brand.contrast" : "fg.muted"}
                    borderWidth="1px"
                    borderColor="border.subtle"
                    fontSize={{ base: "md", md: "lg" }}
                >
                    <FiUser />
                </Flex>
                {opts?.dealer && (
                    <Flex
                        position="absolute"
                        top="-1"
                        right="-1.5"
                        w="5"
                        h="5"
                        rounded="full"
                        align="center"
                        justify="center"
                        bg="yellow.solid"
                        color="yellow.contrast"
                        fontSize="2xs"
                        fontWeight="bold"
                        aria-label={t("game.rulesPage.basics.dealer")}
                    >
                        D
                    </Flex>
                )}
            </Box>
            <Text fontSize="xs" fontWeight="semibold">{label}</Text>
            {opts?.first && <Text fontSize="2xs" color="fg.muted" mt="-1">{t("game.rulesPage.basics.first")}</Text>}
        </VStack>
    )
    return (
        <Panel>
            <Box
                display="grid"
                gridTemplateColumns="1fr auto 1fr"
                gridTemplateRows="auto auto auto"
                alignItems="center"
                justifyItems="center"
                rowGap={{ base: "0", md: "1" }}
                maxW="320px"
                mx="auto"
                aria-hidden="true"
            >
                <Box gridColumn="2" gridRow="1">{seat(t("game.learn.seat.partner"))}</Box>
                <Box gridColumn="1" gridRow="2">{seat(t("game.rulesPage.basics.opponent"))}</Box>
                <Flex gridColumn="2" gridRow="2" color="fg.subtle" fontSize="2xl" p={{ base: "1", md: "3" }}><FiRotateCcw /></Flex>
                <Box gridColumn="3" gridRow="2">{seat(t("game.rulesPage.basics.opponent"), { first: true })}</Box>
                <Box gridColumn="2" gridRow="3">{seat(t("game.learn.seat.you"), { dealer: true, you: true })}</Box>
            </Box>
            <Text mt="2" fontSize={{ base: "xs", md: "sm" }} color="fg.muted" textAlign="center">{t("game.rulesPage.basics.caption")}</Text>
        </Panel>
    )
}

