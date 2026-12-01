import { useMemo, useState } from "react"
import { Box, Button, Grid, HStack, IconButton, Text, VStack } from "@chakra-ui/react"
import { FiChevronLeft, FiChevronRight } from "react-icons/fi"
import type { GameStatsDetailsDto } from "../../api/userMe"
import { useLocale, usePlural, useTranslation } from "../../i18n"
import { intlTag } from "../../utils/format"

/* ──────────────────────────────────────────────────────────────────────────
   ActivityCalendar — "Aktivnost" on the profile's game stats (2026-10-28,
   owner: "prikaz po mjesecu i godini, po defaultu mjesec, lijevo/desno").

   Mjesec  a month calendar, Monday first: every day a cell with its number,
           tinted by how many games were played that day.
   Godina  twelve month tiles with their game count, tinted the same way;
           tapping one opens that month.

   ← → step one month or one year. "Next" stops at the current period, and
   "previous" at the first period with a game. The data is the whole
   history of days with games (backend `activity`), so paging is local.

   One sequential hue (brand), five steps, own steps in dark mode, so the
   busiest cell is the most prominent in both themes. Counts are always in
   the cell's label and title, so nothing is colour-only.
   ────────────────────────────────────────────────────────────────────── */

type Mode = "month" | "year"

const LEVELS = [
    "bg.muted",
    { _light: "brand.200", _dark: "brand.800" },
    { _light: "brand.400", _dark: "brand.600" },
    { _light: "brand.600", _dark: "brand.400" },
    { _light: "brand.800", _dark: "brand.200" },
] as const
/** Ink for each level: dark text on the light steps, light on the dark ones. */
const INK = [
    "fg.muted",
    { _light: "fg", _dark: "fg" },
    { _light: "fg", _dark: "fg" },
    { _light: "white", _dark: "fg" },
    { _light: "white", _dark: "black" },
] as const

function level(count: number, max: number): number {
    if (count === 0) return 0
    return Math.min(4, Math.max(1, Math.ceil((count / max) * 4)))
}

function key(y: number, m: number, d: number): string {
    return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`
}

export default function ActivityCalendar({ activity }: { activity: GameStatsDetailsDto["activity"] }) {
    const { t } = useTranslation()
    const plural = usePlural()
    const locale = useLocale()
    const tag = intlTag(locale)

    const today = new Date()
    const [mode, setMode] = useState<Mode>("month")
    const [year, setYear] = useState(today.getFullYear())
    const [month, setMonth] = useState(today.getMonth())

    const { byDay, byMonth, firstYear, firstMonth } = useMemo(() => {
        const days = new Map<string, number>()
        const months = new Map<string, number>()
        for (const a of activity) {
            days.set(a.date, a.games)
            const mk = a.date.slice(0, 7)
            months.set(mk, (months.get(mk) ?? 0) + a.games)
        }
        const first = activity[0]?.date
        return {
            byDay: days,
            byMonth: months,
            firstYear: first ? Number(first.slice(0, 4)) : today.getFullYear(),
            firstMonth: first ? Number(first.slice(5, 7)) - 1 : today.getMonth(),
        }
        // `today` changes identity every render; only the data matters here.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activity])

    const atStart = mode === "month"
        ? year < firstYear || (year === firstYear && month <= firstMonth)
        : year <= firstYear
    const atEnd = mode === "month"
        ? year > today.getFullYear() || (year === today.getFullYear() && month >= today.getMonth())
        : year >= today.getFullYear()

    const step = (dir: -1 | 1) => {
        if (mode === "year") {
            setYear((y) => y + dir)
            return
        }
        const next = month + dir
        if (next < 0) { setMonth(11); setYear((y) => y - 1) }
        else if (next > 11) { setMonth(0); setYear((y) => y + 1) }
        else setMonth(next)
    }

    const title = mode === "month"
        ? new Intl.DateTimeFormat(tag, { month: "long", year: "numeric" }).format(new Date(year, month, 1))
        : String(year)

    // The period's own totals, for the summary line.
    let periodGames = 0
    let periodDays = 0
    if (mode === "month") {
        const n = new Date(year, month + 1, 0).getDate()
        for (let d = 1; d <= n; d++) {
            const c = byDay.get(key(year, month, d)) ?? 0
            periodGames += c
            if (c > 0) periodDays++
        }
    } else {
        for (const [k, c] of byDay) {
            if (k.startsWith(`${year}-`)) { periodGames += c; periodDays++ }
        }
    }

    return (
        <VStack align="stretch" gap="3">
            <HStack justify="space-between" gap="2" wrap="wrap">
                <Text fontSize="sm" fontWeight="semibold">{t("profile.gameStats.activity")}</Text>
                <HStack gap="0.5" p="0.5" rounded="full" bg="bg.muted" role="group" aria-label={t("profile.gameStats.activityView")}>
                    {(["month", "year"] as const).map((m) => (
                        <Button
                            key={m}
                            size="xs"
                            rounded="full"
                            px="3"
                            variant={mode === m ? "solid" : "ghost"}
                            colorPalette={mode === m ? "brand" : "gray"}
                            aria-pressed={mode === m}
                            onClick={() => setMode(m)}
                        >
                            {t(`profile.gameStats.view.${m}`)}
                        </Button>
                    ))}
                </HStack>
            </HStack>

            <HStack justify="space-between" gap="2">
                <IconButton aria-label={t("profile.gameStats.previous")} size="sm" variant="ghost" rounded="full" disabled={atStart} onClick={() => step(-1)}>
                    <FiChevronLeft />
                </IconButton>
                <VStack gap="0">
                    <Text fontWeight="semibold" textTransform="capitalize">{title}</Text>
                    <Text fontSize="xs" color="fg.muted">
                        {periodGames === 0
                            ? t("profile.gameStats.noGamesInPeriod")
                            : t("profile.gameStats.periodSummary", {
                                games: plural("profile.gameStats.games", periodGames),
                                days: plural("profile.gameStats.activeDays", periodDays),
                            })}
                    </Text>
                </VStack>
                <IconButton aria-label={t("profile.gameStats.next")} size="sm" variant="ghost" rounded="full" disabled={atEnd} onClick={() => step(1)}>
                    <FiChevronRight />
                </IconButton>
            </HStack>

            {mode === "month" ? (
                <MonthGrid year={year} month={month} byDay={byDay} tag={tag} plural={plural} />
            ) : (
                <YearGrid
                    year={year}
                    byMonth={byMonth}
                    tag={tag}
                    plural={plural}
                    onOpen={(m) => { setMonth(m); setMode("month") }}
                />
            )}

            <HStack justify="flex-end" gap="1" fontSize="2xs" color="fg.muted" aria-hidden="true">
                <Text>{t("profile.gameStats.less")}</Text>
                {LEVELS.map((bg, i) => <Box key={i} w="10px" h="10px" rounded="2px" bg={bg} />)}
                <Text>{t("profile.gameStats.more")}</Text>
            </HStack>
        </VStack>
    )
}

type Plural = (baseKey: string, n: number, params?: Record<string, string | number>) => string

function MonthGrid({ year, month, byDay, tag, plural }: {
    year: number
    month: number
    byDay: Map<string, number>
    tag: string
    plural: Plural
}) {
    const days = new Date(year, month + 1, 0).getDate()
    const lead = (new Date(year, month, 1).getDay() + 6) % 7
    const counts = Array.from({ length: days }, (_, i) => byDay.get(key(year, month, i + 1)) ?? 0)
    const max = Math.max(4, ...counts)
    const weekdayFmt = new Intl.DateTimeFormat(tag, { weekday: "narrow" })
    const dateFmt = new Intl.DateTimeFormat(tag, { day: "numeric", month: "long" })
    const now = new Date()
    const isToday = (d: number) => now.getFullYear() === year && now.getMonth() === month && now.getDate() === d

    return (
        <Grid templateColumns="repeat(7, 1fr)" gap={{ base: "1", sm: "1.5" }} maxW="420px" w="full" mx="auto">
            {Array.from({ length: 7 }, (_, i) => (
                <Text key={`h${i}`} textAlign="center" fontSize="2xs" color="fg.muted" textTransform="uppercase">
                    {weekdayFmt.format(new Date(2024, 0, 1 + i))}
                </Text>
            ))}
            {Array.from({ length: lead }, (_, i) => <Box key={`b${i}`} />)}
            {counts.map((count, i) => {
                const lv = level(count, max)
                const label = `${dateFmt.format(new Date(year, month, i + 1))}: ${plural("profile.gameStats.games", count)}`
                return (
                    <Box
                        key={i}
                        role="img"
                        aria-label={label}
                        title={label}
                        aspectRatio="1"
                        rounded="md"
                        bg={LEVELS[lv]}
                        color={INK[lv]}
                        display="flex"
                        alignItems="center"
                        justifyContent="center"
                        fontSize={{ base: "xs", sm: "sm" }}
                        fontWeight={count > 0 ? "semibold" : "normal"}
                        fontVariantNumeric="tabular-nums"
                        outline={isToday(i + 1) ? "2px solid" : undefined}
                        outlineColor="brand.solid"
                        outlineOffset="1px"
                    >
                        {i + 1}
                    </Box>
                )
            })}
        </Grid>
    )
}

function YearGrid({ year, byMonth, tag, plural, onOpen }: {
    year: number
    byMonth: Map<string, number>
    tag: string
    plural: Plural
    onOpen: (month: number) => void
}) {
    const counts = Array.from({ length: 12 }, (_, m) => byMonth.get(`${year}-${String(m + 1).padStart(2, "0")}`) ?? 0)
    const max = Math.max(4, ...counts)
    const monthFmt = new Intl.DateTimeFormat(tag, { month: "short" })
    return (
        <Grid templateColumns={{ base: "repeat(3, 1fr)", sm: "repeat(4, 1fr)", md: "repeat(6, 1fr)" }} gap="2">
            {counts.map((count, m) => {
                const lv = level(count, max)
                const label = `${monthFmt.format(new Date(year, m, 1))}: ${plural("profile.gameStats.games", count)}`
                return (
                    <Box
                        key={m}
                        as="button"
                        onClick={() => onOpen(m)}
                        aria-label={label}
                        title={label}
                        rounded="l2"
                        bg={LEVELS[lv]}
                        color={INK[lv]}
                        py="2.5"
                        px="2"
                        textAlign="center"
                        cursor="pointer"
                        _hover={{ outline: "2px solid", outlineColor: "brand.solid", outlineOffset: "1px" }}
                    >
                        <Text fontSize="xs" textTransform="capitalize">{monthFmt.format(new Date(year, m, 1))}</Text>
                        <Text fontSize="lg" fontWeight="bold" fontFamily="mono" lineHeight="1.2">{count}</Text>
                    </Box>
                )
            })}
        </Grid>
    )
}
