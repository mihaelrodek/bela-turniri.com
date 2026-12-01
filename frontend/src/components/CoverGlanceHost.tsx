import { Component, Suspense, type ErrorInfo, type ReactNode } from "react"
import { Box, Flex, Image, Text } from "@chakra-ui/react"
import { createPortal } from "react-dom"
import { useTranslation } from "../i18n"
import { brand, siteName } from "../site"
import { lazyWithReload, OFFLINE_CHUNK_ERROR } from "../utils/lazyWithReload"

/* The non-lazy half of the flip phone's cover screen (2026-11-11). The glance
   itself (`CoverGlance.tsx`) pulls in the game socket, the cards and the blok
   store, so it stays a lazy chunk; but the portal into <body> has to live
   HERE, in the main bundle. `platform/foldable.css` hides every body child
   but `[data-cover-glance]` under `html[data-cover]` — #root included — so a
   Suspense or error fallback rendered inside #root would be invisible and the
   outer screen blank until the phone is unfolded. With the container owned
   here, the Suspense fallback (empty canvas) and the error fallback (brand
   mark) both render inside it, and a chunk that cannot load (offline, not
   precached) never reaches the shell's boundary. */
const CoverGlance = lazyWithReload(() => import("./CoverGlance"))

export function CoverLogo() {
    return (
        <Flex direction="column" align="center" gap="2" flex="1" justify="center">
            <Image src={brand.symbolPng} alt="" w="16" h="16" borderRadius="l3" />
            <Text fontSize="md" fontWeight="600">{siteName}</Text>
        </Flex>
    )
}

/* Own tiny boundary instead of `ErrorBoundary`: its screens are page-sized
   (`minH="100dvh"`, `OfflineNotice`) and need strings; here a failed glance
   just falls back to the logo, needs no network and no new copy. */
class GlanceBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
    state = { failed: false }

    static getDerivedStateFromError() {
        return { failed: true }
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        // A chunk missing offline is an expected state, not a defect.
        if (error.name === OFFLINE_CHUNK_ERROR) return
        console.error("[CoverGlance]", error, info.componentStack)
    }

    render() {
        return this.state.failed ? <CoverLogo /> : this.props.children
    }
}

export default function CoverGlanceHost() {
    const { t } = useTranslation()
    /* Fixed over the viewport, and clear of the status bar itself: the
       shell's `StatusBarSafeArea` strip is hidden with the rest of #root. */
    return createPortal(
        <Flex
            data-cover-glance=""
            direction="column"
            gap="3"
            p="3"
            position="fixed"
            inset="0"
            h="100dvh"
            overflow="hidden"
            bg="bg.canvas"
            color="fg"
            justify="space-between"
            css={{
                paddingTop: "max(var(--chakra-spacing-3), var(--safe-top))",
                paddingBottom: "max(var(--chakra-spacing-3), var(--safe-bottom))",
            }}
        >
            <GlanceBoundary>
                <Suspense fallback={null}><CoverGlance /></Suspense>
            </GlanceBoundary>
            <Box bg="bg.panel" borderWidth="1px" borderColor="border.subtle" borderRadius="l2" py="2" px="3">
                <Text fontSize="sm" color="fg.muted" textAlign="center">{t("common.cover.unfold")}</Text>
            </Box>
        </Flex>,
        document.body,
    )
}
