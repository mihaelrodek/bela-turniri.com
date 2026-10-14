import { useEffect, useMemo, useState } from "react"
import {
    Box,
    Button,
    Grid,
    HStack,
    Input,
    Link,
    NativeSelect,
    Spinner,
    Stack,
    Table,
    Text,
    VStack,
} from "@chakra-ui/react"
import { useQuery } from "@tanstack/react-query"
import { Link as RouterLink } from "react-router-dom"
import { FiArrowDown, FiArrowUp, FiSearch, FiUserCheck, FiUsers } from "react-icons/fi"
import { adminGetGamePlayers, type AdminGamePlayerDto, type AdminGamePlayersDto } from "../api/admin"
import { useTranslation, usePlural } from "../i18n"
import { qk } from "../queryClient"
import { formatDateTime } from "../utils/format"
import EmptyState from "./EmptyState"
import SectionCard from "./SectionCard"

/**
 * Admin-only "Online igrači" tab (2026-10-13, owner): everyone who played the
 * online game — accounts and named guests — as a sortable, filterable table.
 * Split out of "Analitika igre", where it was a capped, fixed-order list.
 *
 * Not the same list as "Popis igrača" (AdminPlayersListTab), which shows
 * every REGISTERED profile whether or not it ever played online.
 *
 * The endpoint returns everyone (backend cap 5000, see GameStatsService
 * .MAX_ADMIN_PLAYERS), so filtering, sorting and paging are client-side; the
 * profile tabs are not URL-addressable, so the chosen view is remembered in
 * localStorage rather than in the query string.
 */

type SortKey = "name" | "games" | "wins" | "losses" | "winRate" | "ranked" | "abandons" | "karma" | "last"
type SortDir = "asc" | "desc"
type KindFilter = "all" | "account" | "guest"
type ActivityFilter = "7" | "30" | "90" | "all"

type ViewState = {
    q: string
    kind: KindFilter
    activity: ActivityFilter
    minGames: number
    abandonsOnly: boolean
    sort: SortKey
    dir: SortDir
}

const DEFAULT_VIEW: ViewState = {
    q: "",
    kind: "all",
    activity: "all",
    minGames: 1,
    abandonsOnly: false,
    sort: "games",
    dir: "desc",
}

const STORAGE_KEY = "bela:admin:onlinePlayers:v1"
const PAGE_SIZE = 50
const MIN_GAMES_OPTIONS = [1, 5, 10, 25, 50]
const SORT_KEYS: SortKey[] = ["name", "games", "wins", "losses", "winRate", "ranked", "abandons", "karma", "last"]
const ACTIVITY_OPTIONS: ActivityFilter[] = ["7", "30", "90", "all"]
const KIND_OPTIONS: KindFilter[] = ["all", "account", "guest"]

/** Reads the remembered view, keeping only values that are still valid. */
function loadView(): ViewState {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY)
        if (!raw) return DEFAULT_VIEW
        const v = JSON.parse(raw) as Partial<ViewState>
        return {
            q: typeof v.q === "string" ? v.q : DEFAULT_VIEW.q,
            kind: KIND_OPTIONS.includes(v.kind as KindFilter) ? (v.kind as KindFilter) : DEFAULT_VIEW.kind,
            activity: ACTIVITY_OPTIONS.includes(v.activity as ActivityFilter) ? (v.activity as ActivityFilter) : DEFAULT_VIEW.activity,
            minGames: MIN_GAMES_OPTIONS.includes(v.minGames as number) ? (v.minGames as number) : DEFAULT_VIEW.minGames,
            abandonsOnly: v.abandonsOnly === true,
            sort: SORT_KEYS.includes(v.sort as SortKey) ? (v.sort as SortKey) : DEFAULT_VIEW.sort,
            dir: v.dir === "asc" || v.dir === "desc" ? v.dir : DEFAULT_VIEW.dir,
        }
    } catch {
        return DEFAULT_VIEW
    }
}

function saveView(view: ViewState) {
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(view))
    } catch {
        /* private mode / blocked storage — the view just isn't remembered */
    }
}

const winRate = (p: AdminGamePlayerDto) => (p.games > 0 ? p.wins / p.games : 0)
const isGuest = (p: AdminGamePlayerDto) => p.kind === "GUEST"
const lastMs = (p: AdminGamePlayerDto) => (p.lastPlayedAt ? Date.parse(p.lastPlayedAt) : 0)

/** Numeric sort value; guests sort as "not tracked" (-1) on abandons/karma so
 *  they never sit between real records. */
function sortValue(p: AdminGamePlayerDto, key: Exclude<SortKey, "name">): number {
    switch (key) {
        case "games": return p.games
        case "wins": return p.wins
        case "losses": return p.losses
        case "winRate": return winRate(p)
        case "ranked": return p.rankedGames
        case "abandons": return isGuest(p) ? -1 : p.abandons
        case "karma": return isGuest(p) ? -1 : p.karma
        case "last": return lastMs(p)
    }
}

/** Numbers and dates start descending (biggest first), the name ascending. */
const defaultDir = (key: SortKey): SortDir => (key === "name" ? "asc" : "desc")

const rowKey = (p: AdminGamePlayerDto) => p.uid ?? `guest:${p.name}`

function KindChip({ kind }: { kind: AdminGamePlayerDto["kind"] }) {
    const { t } = useTranslation()
    const guest = kind === "GUEST"
    return (
        <Text
            as="span"
            flexShrink={0}
            fontSize="11px" /* was 2xs */
            fontWeight="bold"
            textTransform="uppercase"
            letterSpacing="0.04em"
            rounded="l1" /* was sm */
            px="1.5"
            py="0.5"
            bg={guest ? "bg.muted" : "brand.subtle"}
            color={guest ? "fg.muted" : "brand.fg"}
        >
            {t(guest ? "admin.analytics.kindGuest" : "admin.analytics.kindAccount")}
        </Text>
    )
}

/** Name + badge; an account with a profile links to it. */
function PlayerName({ player }: { player: AdminGamePlayerDto }) {
    return (
        <HStack gap="1.5" minW="0">
            {player.slug ? (
                <Link asChild fontWeight="semibold" color="fg" truncate>
                    <RouterLink to={`/profil/${player.slug}`}>{player.name}</RouterLink>
                </Link>
            ) : (
                <Text fontWeight="semibold" truncate>{player.name}</Text>
            )}
            <KindChip kind={player.kind} />
        </HStack>
    )
}

/** Abandons / karma cell — a guest has no account, so nothing is tracked and
 *  a "10/10" there would invent a record nobody earned. */
function TrackedValue({ player, children }: { player: AdminGamePlayerDto; children: React.ReactNode }) {
    const { t } = useTranslation()
    if (isGuest(player)) {
        return <Text as="span" color="fg.subtle" title={t("admin.onlinePlayers.notTracked")}>—</Text>
    }
    return <>{children}</>
}

const pctText = (p: AdminGamePlayerDto) => `${(winRate(p) * 100).toFixed(0)}%`
const rankedText = (p: AdminGamePlayerDto) => `${p.rankedGames} (${p.rankedWins}-${p.rankedLosses})`

function SortHeader({
    label,
    sortKey,
    view,
    onSort,
    numeric = true,
}: {
    label: string
    sortKey: SortKey
    view: ViewState
    onSort: (key: SortKey) => void
    numeric?: boolean
}) {
    const active = view.sort === sortKey
    return (
        <Table.ColumnHeader
            textAlign={numeric ? "end" : "start"}
            aria-sort={active ? (view.dir === "asc" ? "ascending" : "descending") : "none"}
            whiteSpace="nowrap"
            px="2"
        >
            <Box
                as="button"
                display="inline-flex"
                alignItems="center"
                gap="1"
                fontWeight={active ? "bold" : "semibold"}
                color={active ? "fg" : "fg.muted"}
                cursor="pointer"
                _hover={{ color: "fg" }}
                onClick={() => onSort(sortKey)}
            >
                {label}
                {active && (view.dir === "asc" ? <FiArrowUp size={12} /> : <FiArrowDown size={12} />)}
            </Box>
        </Table.ColumnHeader>
    )
}

function PlayersTable({ rows, view, onSort }: { rows: AdminGamePlayerDto[]; view: ViewState; onSort: (key: SortKey) => void }) {
    const { t } = useTranslation()
    const num = { textAlign: "end" as const, fontFamily: "mono", fontVariantNumeric: "tabular-nums", px: "2" }
    return (
        <Table.ScrollArea borderWidth="1px" borderColor="border.subtle" rounded="l2" /* was md */>
            <Table.Root size="sm" interactive>
                <Table.Header>
                    <Table.Row bg="bg.subtle">
                        <SortHeader label={t("admin.onlinePlayers.col.player")} sortKey="name" view={view} onSort={onSort} numeric={false} />
                        <SortHeader label={t("admin.onlinePlayers.col.games")} sortKey="games" view={view} onSort={onSort} />
                        <SortHeader label={t("admin.onlinePlayers.col.wins")} sortKey="wins" view={view} onSort={onSort} />
                        <SortHeader label={t("admin.onlinePlayers.col.losses")} sortKey="losses" view={view} onSort={onSort} />
                        <SortHeader label={t("admin.onlinePlayers.col.winRate")} sortKey="winRate" view={view} onSort={onSort} />
                        <SortHeader label={t("admin.onlinePlayers.col.ranked")} sortKey="ranked" view={view} onSort={onSort} />
                        <SortHeader label={t("admin.onlinePlayers.col.abandons")} sortKey="abandons" view={view} onSort={onSort} />
                        <SortHeader label={t("admin.onlinePlayers.col.karma")} sortKey="karma" view={view} onSort={onSort} />
                        <SortHeader label={t("admin.onlinePlayers.col.last")} sortKey="last" view={view} onSort={onSort} />
                    </Table.Row>
                </Table.Header>
                <Table.Body>
                    {rows.map((p) => (
                        <Table.Row key={rowKey(p)}>
                            <Table.Cell px="2" maxW="260px"><PlayerName player={p} /></Table.Cell>
                            <Table.Cell {...num} fontWeight="bold">{p.games}</Table.Cell>
                            <Table.Cell {...num}>{p.wins}</Table.Cell>
                            <Table.Cell {...num}>{p.losses}</Table.Cell>
                            <Table.Cell {...num}>{pctText(p)}</Table.Cell>
                            <Table.Cell {...num} whiteSpace="nowrap">{rankedText(p)}</Table.Cell>
                            <Table.Cell {...num}>
                                <TrackedValue player={p}>
                                    <Text as="span" color={p.abandons > 0 ? "danger" : undefined}>{p.abandons}</Text>
                                </TrackedValue>
                            </Table.Cell>
                            <Table.Cell {...num} whiteSpace="nowrap">
                                <TrackedValue player={p}>{`${p.karma}/${p.maxKarma}`}</TrackedValue>
                            </Table.Cell>
                            <Table.Cell {...num} whiteSpace="nowrap" fontFamily="body" color="fg.muted">
                                {formatDateTime(p.lastPlayedAt, "—")}
                            </Table.Cell>
                        </Table.Row>
                    ))}
                </Table.Body>
            </Table.Root>
        </Table.ScrollArea>
    )
}

function Metric({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <Box minW="0">
            <Text fontSize="11px" /* was 2xs */ color="fg.muted" textTransform="uppercase" letterSpacing="0.04em" truncate>{label}</Text>
            <Text fontSize="sm" fontFamily="mono" fontVariantNumeric="tabular-nums">{children}</Text>
        </Box>
    )
}

/** Phone layout: one card per player, the same numbers as the table's columns. */
function PlayerCard({ player: p }: { player: AdminGamePlayerDto }) {
    const { t } = useTranslation()
    return (
        <VStack align="stretch" gap="1.5" bg="bg.subtle" rounded="l2" /* was md */ px="3" py="2" minW="0">
            <HStack justify="space-between" gap="3" minW="0">
                <PlayerName player={p} />
                <Text flexShrink={0} fontWeight="bold" fontFamily="mono" fontVariantNumeric="tabular-nums">{p.games}</Text>
            </HStack>
            <Grid templateColumns="repeat(3, minmax(0, 1fr))" gap="2">
                <Metric label={t("admin.onlinePlayers.col.wins")}>{p.wins}</Metric>
                <Metric label={t("admin.onlinePlayers.col.losses")}>{p.losses}</Metric>
                <Metric label={t("admin.onlinePlayers.col.winRate")}>{pctText(p)}</Metric>
                <Metric label={t("admin.onlinePlayers.col.ranked")}>{rankedText(p)}</Metric>
                <Metric label={t("admin.onlinePlayers.col.abandons")}>
                    <TrackedValue player={p}>{p.abandons}</TrackedValue>
                </Metric>
                <Metric label={t("admin.onlinePlayers.col.karma")}>
                    <TrackedValue player={p}>{`${p.karma}/${p.maxKarma}`}</TrackedValue>
                </Metric>
            </Grid>
            <Text fontSize="xs" color="fg.muted">
                {t("admin.onlinePlayers.col.last")}: {formatDateTime(p.lastPlayedAt, "—")}
            </Text>
        </VStack>
    )
}

function FilterSelect<V extends string | number>({
    label,
    value,
    options,
    onChange,
}: {
    label: string
    value: V
    options: Array<{ value: V; label: string }>
    onChange: (value: V) => void
}) {
    return (
        <Box minW="0">
            <Text fontSize="xs" color="fg.muted" fontWeight="semibold" mb="1">{label}</Text>
            <NativeSelect.Root size="sm">
                <NativeSelect.Field
                    aria-label={label}
                    value={String(value)}
                    onChange={(e) => {
                        const hit = options.find((o) => String(o.value) === e.target.value)
                        if (hit) onChange(hit.value)
                    }}
                >
                    {options.map((o) => (
                        <option key={String(o.value)} value={String(o.value)}>{o.label}</option>
                    ))}
                </NativeSelect.Field>
                <NativeSelect.Indicator />
            </NativeSelect.Root>
        </Box>
    )
}

/** "Gosti i botovi" — seat-level totals that have no row in the table. */
function AnonymousSummary({ data }: { data: AdminGamePlayersDto }) {
    const { t } = useTranslation()
    return (
        <Box borderTopWidth="1px" borderColor="border.subtle" pt="3">
            <Text fontWeight="semibold" fontSize="sm">{t("admin.analytics.anonymous")}</Text>
            <Grid templateColumns={{ base: "1fr", md: "repeat(2, minmax(0, 1fr))" }} columnGap="4" fontSize="sm" color="fg.muted" fontVariantNumeric="tabular-nums">
                <Text>{t("admin.analytics.guestSeats", { seats: data.guestSeats, wins: data.guestWins })}</Text>
                <Text>{t("admin.analytics.botSeats", { seats: data.botSeats })}</Text>
                <Text>{t("admin.analytics.demoSeats", { seats: data.demoSeats })}</Text>
                <Text>{t("admin.analytics.demoGames", { games: data.demoGames })}</Text>
                <Text>{t("admin.analytics.botOnlyGames", { games: data.botOnlyGames })}</Text>
            </Grid>
            <Text fontSize="xs" color="fg.muted" mt="2">{t("admin.analytics.guestsNote")}</Text>
            <Text fontSize="xs" color="fg.muted">{t("admin.analytics.rankedNote")}</Text>
        </Box>
    )
}

export default function AdminOnlinePlayersTab() {
    const { t } = useTranslation()
    const plural = usePlural()
    const query = useQuery({ queryKey: qk.adminGamePlayers, queryFn: () => adminGetGamePlayers() })
    const [view, setView] = useState<ViewState>(loadView)
    const [visible, setVisible] = useState(PAGE_SIZE)

    useEffect(() => { saveView(view) }, [view])

    const update = (patch: Partial<ViewState>) => {
        setView((v) => ({ ...v, ...patch }))
        setVisible(PAGE_SIZE)
    }

    const onSort = (key: SortKey) => {
        setView((v) => (v.sort === key
            ? { ...v, dir: v.dir === "asc" ? "desc" : "asc" }
            : { ...v, sort: key, dir: defaultDir(key) }))
    }

    const players = query.data?.players

    const filtered = useMemo(() => {
        if (!players) return []
        const q = view.q.trim().toLocaleLowerCase()
        // "now" only has to be stable for one pass over the list.
        const since = view.activity === "all" ? null : Date.now() - Number(view.activity) * 86_400_000
        const out = players.filter((p) => {
            if (q && !p.name.toLocaleLowerCase().includes(q)) return false
            if (view.kind === "account" && isGuest(p)) return false
            if (view.kind === "guest" && !isGuest(p)) return false
            if (p.games < view.minGames) return false
            if (view.abandonsOnly && (isGuest(p) || p.abandons <= 0)) return false
            if (since != null && lastMs(p) < since) return false
            return true
        })
        const sign = view.dir === "asc" ? 1 : -1
        out.sort((a, b) => {
            const primary = view.sort === "name"
                ? a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
                : sortValue(a, view.sort) - sortValue(b, view.sort)
            if (primary !== 0) return primary * sign
            // Stable, meaningful tie-break: more games, then newest activity.
            return (b.games - a.games) || (lastMs(b) - lastMs(a))
        })
        return out
    }, [players, view])

    const filtersActive = view.q.trim() !== "" || view.kind !== DEFAULT_VIEW.kind || view.activity !== DEFAULT_VIEW.activity
        || view.minGames !== DEFAULT_VIEW.minGames || view.abandonsOnly

    const data = query.data
    const total = data ? data.totalPlayers + data.totalGuests : 0
    const shownRows = filtered.slice(0, visible)

    return (
        <SectionCard icon={<FiUserCheck />} title={t("admin.onlinePlayers.title")} description={t("admin.onlinePlayers.description")}>
            {query.isLoading && (
                <HStack justify="center" py="8" gap="2"><Spinner size="sm" /><Text fontSize="sm">{t("admin.analytics.playersLoading")}</Text></HStack>
            )}
            {!query.isLoading && !data && <Text color="danger" fontSize="sm">{t("admin.analytics.error")}</Text>}

            {data && data.players.length === 0 && (
                <EmptyState icon={FiUsers} title={t("admin.analytics.playersEmpty")} compact />
            )}

            {data && data.players.length > 0 && (
                <VStack align="stretch" gap="3">
                    <Box position="relative">
                        <Box position="absolute" left="3" top="50%" transform="translateY(-50%)" color="fg.muted" pointerEvents="none">
                            <FiSearch />
                        </Box>
                        <Input
                            pl="9"
                            size="sm"
                            placeholder={t("admin.onlinePlayers.search.placeholder")}
                            aria-label={t("admin.onlinePlayers.search.placeholder")}
                            value={view.q}
                            onChange={(e) => update({ q: e.target.value })}
                        />
                    </Box>

                    <Grid templateColumns={{ base: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" }} gap="2" alignItems="end">
                        <FilterSelect
                            label={t("admin.onlinePlayers.filter.kind")}
                            value={view.kind}
                            onChange={(kind) => update({ kind })}
                            options={KIND_OPTIONS.map((k) => ({ value: k, label: t(`admin.onlinePlayers.filter.kind.${k}`) }))}
                        />
                        <FilterSelect
                            label={t("admin.onlinePlayers.filter.activity")}
                            value={view.activity}
                            onChange={(activity) => update({ activity })}
                            options={ACTIVITY_OPTIONS.map((a) => ({ value: a, label: t(`admin.onlinePlayers.filter.activity.${a}`) }))}
                        />
                        <FilterSelect
                            label={t("admin.onlinePlayers.filter.minGames")}
                            value={view.minGames}
                            onChange={(minGames) => update({ minGames })}
                            options={MIN_GAMES_OPTIONS.map((n) => ({ value: n, label: t("admin.onlinePlayers.filter.minGames.option", { n }) }))}
                        />
                        <Button
                            size="sm"
                            variant={view.abandonsOnly ? "solid" : "outline"}
                            colorPalette={view.abandonsOnly ? "brand" : "gray"}
                            aria-pressed={view.abandonsOnly}
                            onClick={() => update({ abandonsOnly: !view.abandonsOnly })}
                        >
                            {t("admin.onlinePlayers.filter.abandons")}
                        </Button>
                    </Grid>

                    {/* Phones have no column headers to click, so the sort
                        gets its own control there. */}
                    <HStack hideFrom="md" gap="2" align="end">
                        <Box flex="1" minW="0">
                            <FilterSelect
                                label={t("admin.onlinePlayers.sortBy")}
                                value={view.sort}
                                onChange={(sort) => setView((v) => ({ ...v, sort, dir: defaultDir(sort) }))}
                                options={SORT_KEYS.map((k) => ({
                                    value: k,
                                    label: t(`admin.onlinePlayers.col.${k === "name" ? "player" : k}`),
                                }))}
                            />
                        </Box>
                        <Button
                            size="sm"
                            variant="outline"
                            aria-label={t(view.dir === "asc" ? "admin.onlinePlayers.sort.asc" : "admin.onlinePlayers.sort.desc")}
                            title={t(view.dir === "asc" ? "admin.onlinePlayers.sort.asc" : "admin.onlinePlayers.sort.desc")}
                            onClick={() => setView((v) => ({ ...v, dir: v.dir === "asc" ? "desc" : "asc" }))}
                        >
                            {view.dir === "asc" ? <FiArrowUp /> : <FiArrowDown />}
                        </Button>
                    </HStack>

                    <Stack direction="row" justify="space-between" align="center" gap="2" wrap="wrap">
                        <Text fontSize="sm" color="fg.muted" fontVariantNumeric="tabular-nums">
                            {plural("admin.analytics.playersCount", total)}
                            {" · "}
                            {t("admin.onlinePlayers.summary", { filtered: filtered.length, total: data.players.length })}
                        </Text>
                        {filtersActive && (
                            <Button size="xs" variant="ghost" onClick={() => update({ ...DEFAULT_VIEW, sort: view.sort, dir: view.dir })}>
                                {t("admin.onlinePlayers.filter.reset")}
                            </Button>
                        )}
                    </Stack>
                    {total > data.shown && (
                        <Text fontSize="xs" color="fg.muted">{t("admin.analytics.playersCapped", { shown: data.shown })}</Text>
                    )}

                    {filtered.length === 0 ? (
                        <EmptyState
                            icon={FiSearch}
                            title={t("admin.onlinePlayers.noMatch.title")}
                            description={t("admin.onlinePlayers.noMatch.description")}
                            compact
                        />
                    ) : (
                        <>
                            <Box hideBelow="md">
                                <PlayersTable rows={shownRows} view={view} onSort={onSort} />
                            </Box>
                            <VStack hideFrom="md" align="stretch" gap="2">
                                {shownRows.map((p) => <PlayerCard key={rowKey(p)} player={p} />)}
                            </VStack>
                            {filtered.length > visible && (
                                <Button size="sm" variant="outline" alignSelf="center" onClick={() => setVisible((n) => n + PAGE_SIZE)}>
                                    {t("admin.onlinePlayers.showMore", { n: Math.min(PAGE_SIZE, filtered.length - visible) })}
                                </Button>
                            )}
                        </>
                    )}

                    <AnonymousSummary data={data} />
                </VStack>
            )}
        </SectionCard>
    )
}
