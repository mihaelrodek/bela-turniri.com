import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Box, Button, Drawer, Flex, HStack, Heading, IconButton, Portal, Text, VStack, chakra, useBreakpointValue } from "@chakra-ui/react"
import { FiArrowLeft, FiArrowRight, FiCheck, FiChevronRight, FiList, FiPlay, FiX } from "react-icons/fi"
import { useAuth } from "../../auth/authContextValue"
import { useDocumentHead } from "../../hooks/useDocumentHead"
import { usePlural, useTranslation } from "../../i18n"
import { CONTENT_TOP, NAVBAR_SAFE_TOP } from "../../components/navChrome"
import { gameLobbyPath } from "../../site"
import { TABLET } from "../../utils/tablet"
import { FOLD_WIDE } from "../../utils/formFactor"
import { BASICS } from "./chapters/basics"
import { BIDDING } from "./chapters/bidding"
import { DECLARATIONS } from "./chapters/declarations"
import { SCORING } from "./chapters/scoring"
import type { Chapter } from "./chapters/types"
import { learnIdentity, markChapterDone, readChaptersDone } from "./learnStorage"
import { RISE, useLearnReducedMotion } from "./motion"
import PracticeGame from "./PracticeGame"

/* ──────────────────────────────────────────────────────────────────────────
   GameLearnPage (/igra/ucenje) — "Nauči kartati belu".

   Reworked 2026-10-28 (owner: "jednostavniji, intuitivniji — prvo osnove,
   onda zvanja pa ostalo"). The first version (2026-09-29) was eight lessons,
   each with its own run of examples and then its own run of tasks, every
   run with its own buttons and counter: three levels of "next" on one
   screen. Now:

     SADRŽAJ     four chapters and the practice game, with a tick on what is
                 done. Everything can be opened directly.
     KARTICE     a chapter is a row of slides — one idea or one question per
                 screen — behind ONE pair of buttons, Natrag / Dalje. The
                 progress bar is the chapter's slides.
     PARTIJA     the practice game, unchanged (PracticeGame).

   Order: Osnove (stol, boje, jačina, štih, što smiješ) → Zvanja → Zvanje
   aduta → Bodovanje. Each chapter needs only the ones before it.

   Still true from the first version: everything runs in the browser, no
   socket, nothing recorded; the page sits behind the game's kill switch but
   not behind the identity gate; a question never comes before the thing it
   asks about; "Dalje" is never withheld, it only turns solid once a question
   is answered.
   ────────────────────────────────────────────────────────────────────── */

const CHAPTERS: readonly Chapter[] = [BASICS, DECLARATIONS, BIDDING, SCORING]

type View = { kind: "contents" } | { kind: "slide"; chapter: number; slide: number } | { kind: "practice" }

export default function GameLearnPage() {
    const { t } = useTranslation()
    const plural = usePlural()
    const { user } = useAuth()
    const reducedMotion = useLearnReducedMotion()
    const cardSize = useBreakpointValue<"sm" | "md">({ base: "sm", md: "md" }) ?? "sm"
    const identity = learnIdentity(user?.uid)

    const [view, setView] = useState<View>({ kind: "contents" })
    const [done, setDone] = useState<readonly string[]>(() => readChaptersDone(identity))
    // The route renders before auth resolves, so `done` was first read under the guest key. Re-read when the
    // identity flips to the account key (2026-11-09); not a key on the component, which would reset `view` mid-slide.
    useEffect(() => { setDone(readChaptersDone(identity)) }, [identity])
    /** Slide ids answered in this visit. */
    const [solved, setSolved] = useState<readonly string[]>([])
    /** Bumped when a chapter is (re)opened, so its slides start clean. */
    const [run, setRun] = useState(0)
    /** The lesson list as a side drawer, opened from inside a chapter. */
    const [menuOpen, setMenuOpen] = useState(false)

    useDocumentHead({ title: t("game.learn.metaTitle"), description: t("game.learn.metaDescription") })

    const go = (next: View) => {
        setView(next)
        window.scrollTo({ top: 0 })
    }
    const openChapter = (index: number) => {
        setRun((n) => n + 1)
        go({ kind: "slide", chapter: index, slide: 0 })
    }
    const finishChapter = (index: number) => {
        const chapter = CHAPTERS[index]
        if (chapter === undefined) return
        markChapterDone(identity, chapter.id)
        setDone((cur) => (cur.includes(chapter.id) ? cur : [...cur, chapter.id]))
    }

    if (view.kind === "practice") {
        return <PracticeGame reducedMotion={reducedMotion} onLessons={() => go({ kind: "contents" })} />
    }

    if (view.kind === "contents") {
        const firstOpen = CHAPTERS.findIndex((c) => !done.includes(c.id))
        return (
            <Box maxW="640px" mx="auto" css={{ paddingBottom: "calc(16px + var(--safe-bottom))", [TABLET]: { maxW: "900px" }, [FOLD_WIDE]: { maxW: "900px" } }}>
                <VStack gap="4" align="stretch">
                    <HStack justify="space-between" align="start" gap="2">
                        <Box>
                            <Heading as="h1" size={{ base: "xl", md: "2xl" }} fontFamily="heading" css={{ [TABLET]: { fontSize: "3xl" }, [FOLD_WIDE]: { fontSize: "3xl" } }}>{t("game.learn.title")}</Heading>
                            <Text color="fg.muted" mt="1" css={{ [TABLET]: { fontSize: "lg" }, [FOLD_WIDE]: { fontSize: "lg" } }}>{t("game.learn.contents.subtitle")}</Text>
                        </Box>
                        <IconButton asChild variant="ghost" size="sm" aria-label={t("game.learn.exit")} rounded="full">
                            <Link to={gameLobbyPath}><FiX /></Link>
                        </IconButton>
                    </HStack>

                    {/* 2026-10-29, owner: tablet = 2x2 chapters, practice full width. */}
                    <VStack
                        gap="2"
                        align="stretch"
                        css={{ [TABLET]: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "4" }, [FOLD_WIDE]: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "4" } }}
                    >
                        {CHAPTERS.map((chapter, index) => {
                            const finished = done.includes(chapter.id)
                            return (
                                <chakra.button
                                    key={chapter.id}
                                    type="button"
                                    onClick={() => openChapter(index)}
                                    textAlign="start"
                                    rounded="l3"
                                    bg="bg.panel"
                                    borderWidth="1px"
                                    borderColor={finished ? "brand.emphasized" : "border.subtle"}
                                    shadow="card"
                                    p="4"
                                    cursor="pointer"
                                    _hover={{ borderColor: "brand.solid" }}
                                    _focusVisible={{ outline: "2px solid", outlineColor: "brand.solid", outlineOffset: "2px" }}
                                >
                                    <HStack gap="3" align="center">
                                        <Flex
                                            w="9"
                                            h="9"
                                            rounded="full"
                                            align="center"
                                            justify="center"
                                            flexShrink={0}
                                            bg={finished ? "brand.solid" : "bg.subtle"}
                                            color={finished ? "brand.contrast" : "fg.muted"}
                                            fontWeight="bold"
                                            fontFamily="mono"
                                        >
                                            {finished ? <FiCheck /> : index + 1}
                                        </Flex>
                                        <Box flex="1" minW="0">
                                            <Text fontWeight="semibold" lineHeight="1.3" css={{ [TABLET]: { fontSize: "lg" }, [FOLD_WIDE]: { fontSize: "lg" } }}>{t(chapter.title)}</Text>
                                            <Text fontSize="sm" color="fg.muted">{t(chapter.blurb)}</Text>
                                        </Box>
                                        <Text fontSize="xs" color="fg.subtle" flexShrink={0}>
                                            {plural("game.learn.contents.steps", chapter.slides.length)}
                                        </Text>
                                        <Box color="fg.muted" flexShrink={0}><FiChevronRight /></Box>
                                    </HStack>
                                </chakra.button>
                            )
                        })}

                        <chakra.button
                            type="button"
                            onClick={() => go({ kind: "practice" })}
                            textAlign="start"
                            rounded="l3"
                            bg="brand.subtle"
                            borderWidth="1px"
                            borderColor="brand.muted"
                            p="4"
                            cursor="pointer"
                            css={{ [TABLET]: { gridColumn: "1 / -1" }, [FOLD_WIDE]: { gridColumn: "1 / -1" } }}
                            _hover={{ borderColor: "brand.solid" }}
                            _focusVisible={{ outline: "2px solid", outlineColor: "brand.solid", outlineOffset: "2px" }}
                        >
                            <HStack gap="3" align="center">
                                <Flex w="9" h="9" rounded="full" align="center" justify="center" flexShrink={0} bg="brand.solid" color="brand.contrast" fontSize="lg">
                                    <FiPlay />
                                </Flex>
                                <Box flex="1" minW="0">
                                    <Text fontWeight="semibold" lineHeight="1.3">{t("game.learn.practice.title")}</Text>
                                    <Text fontSize="sm" color="fg.muted">{t("game.learn.contents.practiceBlurb")}</Text>
                                </Box>
                                <Box color="fg.muted" flexShrink={0}><FiChevronRight /></Box>
                            </HStack>
                        </chakra.button>
                    </VStack>

                    <Button
                        colorPalette="brand"
                        size="lg"
                        onClick={() => (firstOpen === -1 ? go({ kind: "practice" }) : openChapter(firstOpen))}
                    >
                        {firstOpen === -1
                            ? t("game.learn.toPractice")
                            : firstOpen === 0
                              ? t("game.learn.contents.start")
                              : t("game.learn.contents.continue")}
                        <FiArrowRight />
                    </Button>
                </VStack>
            </Box>
        )
    }

    const chapter = CHAPTERS[view.chapter] ?? BASICS
    const slide = chapter.slides[view.slide] ?? chapter.slides[0]
    if (slide === undefined) return null
    const isFirst = view.slide === 0
    const isLast = view.slide === chapter.slides.length - 1
    const lastChapter = view.chapter === CHAPTERS.length - 1
    const answered = !slide.asks || solved.includes(`${run}:${slide.id}`)
    const Body = slide.Body

    const next = () => {
        if (!isLast) {
            go({ kind: "slide", chapter: view.chapter, slide: view.slide + 1 })
            return
        }
        finishChapter(view.chapter)
        if (lastChapter) go({ kind: "practice" })
        else openChapter(view.chapter + 1)
    }
    const back = () => {
        if (isFirst) go({ kind: "contents" })
        else go({ kind: "slide", chapter: view.chapter, slide: view.slide - 1 })
    }

    return (
        // One screen, no page scroll on a phone (2026-10-28, owner): the
        // column is the viewport minus the navbar, like the practice table.
        // Header, progress and the buttons keep their height; the card takes
        // the rest and, only if a slide is still too tall for a small phone,
        // scrolls on its own — the buttons never leave the screen. From `md`
        // up the card is content-sized and the page may scroll as usual.
        <Flex
            direction="column"
            maxW="820px"
            mx="auto"
            mt={{ base: "-24px", md: "0" }}
            mb="-24px"
            pt={{ base: "2", md: "0" }}
            h={{ base: `calc(100dvh - ${NAVBAR_SAFE_TOP.base})`, md: "auto" }}
            minH={{ md: `calc(100dvh - ${CONTENT_TOP.md})` }}
            gap="2"
        >
            <HStack justify="space-between" gap="2">
                {/* The lesson list, drawn as a list (2026-12-02, owner: the
                    navigation was not intuitive) — as a chevron it read as a
                    second "back" next to the one in the bottom row. It opens
                    the list as a drawer over the lesson (same day) instead of
                    leaving the lesson for the contents page. */}
                <IconButton variant="ghost" size="sm" rounded="full" aria-label={t("game.learn.contents.title")} title={t("game.learn.contents.title")} onClick={() => setMenuOpen(true)}>
                    <FiList />
                </IconButton>
                <Text fontSize="xs" fontWeight="bold" textTransform="uppercase" letterSpacing="wider" color="fg.muted" textAlign="center" minW="0" flex="1" lineClamp={1}>
                    {view.chapter + 1} · {t(chapter.title)}
                    <Box as="span" fontWeight="medium" fontVariantNumeric="tabular-nums" aria-hidden="true">
                        {" · "}{view.slide + 1}/{chapter.slides.length}
                    </Box>
                </Text>
                {/* No "Preskoči" here any more (2026-12-02, owner): one tap
                    threw the learner out of the lesson and into the practice
                    game. The contents list still reaches the practice. */}
                <IconButton asChild variant="ghost" size="sm" rounded="full" aria-label={t("game.learn.exit")} title={t("game.learn.exit")}>
                    <Link to={gameLobbyPath}><FiX /></Link>
                </IconButton>
            </HStack>

            <HStack
                gap="1"
                role="progressbar"
                aria-valuemin={1}
                aria-valuemax={chapter.slides.length}
                aria-valuenow={view.slide + 1}
                aria-label={t("game.learn.progress", { n: view.slide + 1, total: chapter.slides.length })}
            >
                {chapter.slides.map((s, i) => (
                    <Box
                        key={s.id}
                        flex="1"
                        h="5px"
                        rounded="full"
                        bg={i < view.slide ? "brand.solid" : i === view.slide ? "brand.emphasized" : "bg.muted"}
                        transition={reducedMotion ? "none" : "background 240ms ease"}
                    />
                ))}
            </HStack>

            <Box
                // A new slide is a new subtree: its question starts over,
                // and the panel rises in.
                key={`${run}-${slide.id}`}
                flex={{ base: "1", md: "0 0 auto" }}
                minH="0"
                overflowY={{ base: "auto", md: "visible" }}
                rounded="l3"
                bg="bg.panel"
                borderWidth="1px"
                borderColor="border.subtle"
                shadow="card"
                px={{ base: "3", md: "6" }}
                py={{ base: "3", md: "5" }}
                css={reducedMotion ? undefined : { animation: `${RISE} 260ms ease-out` }}
            >
                <Heading as="h2" size={{ base: "md", md: "xl" }} fontFamily="heading" textAlign="center" mb={{ base: "2", md: "3" }}>
                    {t(slide.title)}
                </Heading>
                <Body
                    reducedMotion={reducedMotion}
                    cardSize={cardSize}
                    onDone={() => setSolved((cur) => (cur.includes(`${run}:${slide.id}`) ? cur : [...cur, `${run}:${slide.id}`]))}
                />
            </Box>

            {/* Natrag · Dalje — always on screen (2026-10-28, owner): the
                last row of the viewport-high column, paying the
                home-indicator inset itself. Two buttons only (2026-12-02,
                owner): Back is a small outlined arrow, Next is the one wide,
                filled button. It is disabled until the slide's task is done
                (same day: "stalno se može dalje bez da se završi korak"); a
                slide that asks nothing has it enabled from the start. */}
            <HStack
                flexShrink={0}
                gap="2"
                pt="1"
                pb="calc(8px + var(--safe-bottom))"
                // From `md` the page scrolls, so the row sticks to the bottom
                // edge on the page's own background instead.
                position={{ md: "sticky" }}
                bottom="0"
                bg={{ md: "bg.canvas" }}
            >
                <Button size="lg" variant="outline" flexShrink={0} onClick={back} aria-label={t("game.learn.back")} px={{ base: "4", md: "5" }}>
                    <FiArrowLeft />
                    <Box as="span" display={{ base: "none", md: "inline" }}>{t("game.learn.back")}</Box>
                </Button>
                <Button size="lg" flex="1" minW="0" colorPalette="brand" variant="solid" disabled={!answered} onClick={next}>
                    {isLast ? (lastChapter ? t("game.learn.toPractice") : t("game.learn.nextChapter")) : t("game.learn.next")}
                    <FiArrowRight />
                </Button>
            </HStack>

            <Drawer.Root open={menuOpen} onOpenChange={(e) => setMenuOpen(e.open)} placement="start" size="xs">
                <Portal>
                    <Drawer.Backdrop />
                    <Drawer.Positioner>
                        <Drawer.Content bg="bg.opaque" shadow="xl" css={{ paddingTop: "var(--safe-top)", paddingBottom: "var(--safe-bottom)", paddingLeft: "var(--safe-left)" }}>
                            <Drawer.Header pb="2">
                                <HStack justify="space-between" gap="2">
                                    <Drawer.Title fontSize="md">{t("game.learn.contents.title")}</Drawer.Title>
                                    <Drawer.CloseTrigger asChild position="static">
                                        <IconButton variant="ghost" size="sm" rounded="full" aria-label={t("common.close")}>
                                            <FiX />
                                        </IconButton>
                                    </Drawer.CloseTrigger>
                                </HStack>
                            </Drawer.Header>
                            <Drawer.Body px="3">
                                <VStack align="stretch" gap="1">
                                    {CHAPTERS.map((item, index) => {
                                        const finished = done.includes(item.id)
                                        const current = index === view.chapter
                                        return (
                                            <chakra.button
                                                key={item.id}
                                                type="button"
                                                onClick={() => {
                                                    setMenuOpen(false)
                                                    // The chapter already open stays where it is.
                                                    if (!current) openChapter(index)
                                                }}
                                                aria-current={current ? "true" : undefined}
                                                textAlign="start"
                                                rounded="l2"
                                                px="2.5"
                                                py="2.5"
                                                cursor="pointer"
                                                bg={current ? "brand.subtle" : "transparent"}
                                                _hover={{ bg: current ? "brand.subtle" : "bg.muted" }}
                                                _focusVisible={{ outline: "2px solid", outlineColor: "brand.solid", outlineOffset: "2px" }}
                                            >
                                                <HStack gap="3" align="center">
                                                    <Flex
                                                        w="8"
                                                        h="8"
                                                        rounded="full"
                                                        align="center"
                                                        justify="center"
                                                        flexShrink={0}
                                                        bg={finished ? "brand.solid" : "bg.subtle"}
                                                        color={finished ? "brand.contrast" : "fg.muted"}
                                                        fontWeight="bold"
                                                        fontFamily="mono"
                                                        fontSize="sm"
                                                    >
                                                        {finished ? <FiCheck /> : index + 1}
                                                    </Flex>
                                                    <Box flex="1" minW="0">
                                                        <Text fontWeight="semibold" lineHeight="1.3">{t(item.title)}</Text>
                                                        <Text fontSize="xs" color="fg.muted">
                                                            {plural("game.learn.contents.steps", item.slides.length)}
                                                        </Text>
                                                    </Box>
                                                </HStack>
                                            </chakra.button>
                                        )
                                    })}
                                    <chakra.button
                                        type="button"
                                        onClick={() => {
                                            setMenuOpen(false)
                                            go({ kind: "practice" })
                                        }}
                                        textAlign="start"
                                        rounded="l2"
                                        px="2.5"
                                        py="2.5"
                                        mt="2"
                                        cursor="pointer"
                                        borderWidth="1px"
                                        borderColor="brand.muted"
                                        _hover={{ borderColor: "brand.solid" }}
                                        _focusVisible={{ outline: "2px solid", outlineColor: "brand.solid", outlineOffset: "2px" }}
                                    >
                                        <HStack gap="3" align="center">
                                            <Flex w="8" h="8" rounded="full" align="center" justify="center" flexShrink={0} bg="brand.solid" color="brand.contrast">
                                                <FiPlay />
                                            </Flex>
                                            <Text fontWeight="semibold" lineHeight="1.3">{t("game.learn.practice.title")}</Text>
                                        </HStack>
                                    </chakra.button>
                                </VStack>
                            </Drawer.Body>
                        </Drawer.Content>
                    </Drawer.Positioner>
                </Portal>
            </Drawer.Root>
        </Flex>
    )
}
