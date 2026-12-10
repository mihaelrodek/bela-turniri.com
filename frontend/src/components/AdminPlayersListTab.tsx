import { useEffect, useMemo, useState } from "react"
import {
    Badge,
    Box,
    Button,
    Card,
    Flex,
    HStack,
    IconButton,
    Input,
    Spinner,
    Stack,
    Text,
    VStack,
} from "@chakra-ui/react"
import { Link as RouterLink } from "react-router-dom"
import { FiArrowDown, FiArrowUp, FiExternalLink, FiSearch } from "react-icons/fi"
import { adminListAllUsers, type AdminUserDto } from "../api/admin"
import { useTranslation, type TKey } from "../i18n"
import { formatDateTime, intlTag } from "../utils/format"
import { rankByQuery } from "../utils/search"
import SegmentedControl from "./SegmentedControl"

/**
 * Admin-only "Popis igrača" tab on the profile page: every registered user
 * with the date the account was created, the last sign-in and the last
 * activity, a link to the public profile, and search, filters and sorting.
 *
 * The three dates come from Firebase Auth (the backend has no column for
 * them), so they are missing when the backend runs without a service
 * account — the list then still works, minus the date sorts and filters.
 * "Last activity" is the last token refresh, which moves on ordinary use;
 * "last sign-in" moves only when the person signs in again.
 *
 * Everything is filtered and sorted client-side against the loaded list: it
 * is in the low hundreds. Past a few thousand, move it to the server.
 */

type SortKey = "name" | "created" | "lastSignIn" | "lastActive"
type ActivityFilter = "all" | "active7" | "active30" | "inactive"
/** Firebase provider ids; `all` = no filter. */
type ProviderFilter = "all" | "google.com" | "apple.com" | "password"

const DAY_MS = 24 * 60 * 60 * 1000

const SORT_FIELD: Record<Exclude<SortKey, "name">, "createdAt" | "lastSignInAt" | "lastActiveAt"> = {
    created: "createdAt",
    lastSignIn: "lastSignInAt",
    lastActive: "lastActiveAt",
}

/** Brand names are not translated; the password provider is. */
const PROVIDER_LABEL: Record<string, string> = {
    "google.com": "Google",
    "apple.com": "Apple",
}

function time(iso: string | null | undefined): number | null {
    if (!iso) return null
    const ms = new Date(iso).getTime()
    return Number.isNaN(ms) ? null : ms
}

/** When the account was last seen: token refresh, else the last sign-in. */
function lastSeen(u: AdminUserDto): number | null {
    return time(u.lastActiveAt) ?? time(u.lastSignInAt)
}

/** "prije 3 dana" / "3 days ago" in the active locale. */
function relative(iso: string | null | undefined, locale: string, now: number): string | null {
    const ms = time(iso)
    if (ms == null) return null
    const diff = ms - now
    const abs = Math.abs(diff)
    const [value, unit]: [number, Intl.RelativeTimeFormatUnit] =
        abs < 60 * 60 * 1000 ? [diff / (60 * 1000), "minute"]
            : abs < DAY_MS ? [diff / (60 * 60 * 1000), "hour"]
                : abs < 30 * DAY_MS ? [diff / DAY_MS, "day"]
                    : abs < 365 * DAY_MS ? [diff / (30 * DAY_MS), "month"]
                        : [diff / (365 * DAY_MS), "year"]
    try {
        return new Intl.RelativeTimeFormat(intlTag(locale), { numeric: "auto" }).format(Math.round(value), unit)
    } catch {
        return null
    }
}

export default function AdminPlayersListTab() {
    const { t, locale } = useTranslation()
    const [users, setUsers] = useState<AdminUserDto[] | null>(null)
    const [loading, setLoading] = useState(false)
    const [search, setSearch] = useState("")
    const [sortKey, setSortKey] = useState<SortKey>("name")
    const [descending, setDescending] = useState(false)
    const [activity, setActivity] = useState<ActivityFilter>("all")
    const [provider, setProvider] = useState<ProviderFilter>("all")
    // One "now" per load, so the relative times and the activity windows
    // agree with each other and the render stays pure.
    const [now, setNow] = useState(() => Date.now())

    useEffect(() => {
        let cancelled = false
        setLoading(true)
        adminListAllUsers()
            .then((rows) => {
                if (cancelled) return
                setUsers(rows)
                setNow(Date.now())
            })
            .catch(() => { /* http interceptor surfaces the toast */ })
            .finally(() => { if (!cancelled) setLoading(false) })
        return () => { cancelled = true }
    }, [])

    const hasDates = useMemo(() => !!users?.some((u) => u.createdAt || u.lastSignInAt || u.lastActiveAt), [users])

    const visible = useMemo(() => {
        if (!users) return []
        let rows = users
        if (activity !== "all") {
            rows = rows.filter((u) => {
                const seen = lastSeen(u)
                const age = seen == null ? Infinity : now - seen
                if (activity === "active7") return age <= 7 * DAY_MS
                if (activity === "active30") return age <= 30 * DAY_MS
                return age > 30 * DAY_MS
            })
        }
        if (provider !== "all") rows = rows.filter((u) => u.providers?.includes(provider))

        const q = search.trim()
        // A typed query ranks by match quality; the chosen sort applies
        // only on top of an explicit (non-default) choice.
        if (q) rows = rankByQuery(rows, q, (u) => [u.displayName, u.slug])
        if (q && sortKey === "name" && !descending) return rows

        const sign = descending ? -1 : 1
        const collator = new Intl.Collator(intlTag(locale), { sensitivity: "base" })
        return [...rows].sort((a, b) => {
            if (sortKey === "name") return sign * collator.compare(a.displayName ?? "", b.displayName ?? "")
            const field = SORT_FIELD[sortKey]
            const x = time(a[field])
            const y = time(b[field])
            // Accounts without the date go last in either direction.
            if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1
            return sign * (x - y)
        })
    }, [users, search, sortKey, descending, activity, provider, now, locale])

    function chooseSort(key: SortKey) {
        if (key === sortKey) {
            setDescending((d) => !d)
            return
        }
        setSortKey(key)
        // Names read A→Ž, dates newest first.
        setDescending(key !== "name")
    }

    const dateCell = (label: TKey, iso: string | null | undefined) => (
        <Box minW="0">
            <Text fontSize="2xs" color="fg.muted" textTransform="uppercase" letterSpacing="wide" hideFrom="lg">
                {t(label)}
            </Text>
            <Text fontSize="sm" truncate>{relative(iso, locale, now) ?? "—"}</Text>
            {iso && <Text fontSize="xs" color="fg.muted" truncate>{formatDateTime(iso)}</Text>}
        </Box>
    )

    const columns = { base: "minmax(0, 1fr)", lg: "minmax(0, 1.5fr) repeat(3, minmax(0, 1fr)) auto" }

    return (
        <Card.Root variant="outline" rounded="l3" borderColor="border.emphasized" shadow="sm">
            <Card.Body p={{ base: "4", md: "6" }}>
                <Stack gap="3">
                    <Box>
                        <Text fontSize="lg" fontWeight="semibold">{t("admin.playersList.heading")}</Text>
                        <Text fontSize="sm" color="fg.muted">{t("admin.playersList.description")}</Text>
                    </Box>

                    <Box position="relative">
                        <Box
                            position="absolute"
                            left="3"
                            top="50%"
                            transform="translateY(-50%)"
                            color="fg.muted"
                            pointerEvents="none"
                        >
                            <FiSearch />
                        </Box>
                        <Input
                            pl="9"
                            placeholder={t("admin.playersList.search.placeholder")}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            aria-label={t("admin.playersList.search.placeholder")}
                        />
                    </Box>

                    {/* Filters, then sorting. Each control scrolls sideways
                        on its own on a phone rather than wrapping its pills. */}
                    {hasDates && (
                        <Flex gap="2" wrap="wrap" align="center">
                            <Box maxW="full" overflowX="auto">
                                <SegmentedControl<ActivityFilter>
                                    ariaLabel={t("admin.playersList.filter.activity.label")}
                                    value={activity}
                                    onChange={setActivity}
                                    segments={[
                                        { key: "all", label: t("admin.playersList.filter.all") },
                                        { key: "active7", label: t("admin.playersList.filter.active7") },
                                        { key: "active30", label: t("admin.playersList.filter.active30") },
                                        { key: "inactive", label: t("admin.playersList.filter.inactive") },
                                    ]}
                                />
                            </Box>
                            <Box maxW="full" overflowX="auto">
                                <SegmentedControl<ProviderFilter>
                                    ariaLabel={t("admin.playersList.filter.provider.label")}
                                    value={provider}
                                    onChange={setProvider}
                                    segments={[
                                        { key: "all", label: t("admin.playersList.filter.provider.all") },
                                        { key: "google.com", label: PROVIDER_LABEL["google.com"] },
                                        { key: "apple.com", label: PROVIDER_LABEL["apple.com"] },
                                        { key: "password", label: t("admin.playersList.filter.provider.password") },
                                    ]}
                                />
                            </Box>
                        </Flex>
                    )}
                    {hasDates && (
                        <HStack gap="2">
                            <Text fontSize="xs" color="fg.muted" flexShrink={0}>{t("admin.playersList.sort.label")}</Text>
                            <Box minW="0" overflowX="auto">
                                <SegmentedControl<SortKey>
                                    ariaLabel={t("admin.playersList.sort.label")}
                                    value={sortKey}
                                    onChange={chooseSort}
                                    segments={[
                                        { key: "name", label: t("admin.playersList.sort.name") },
                                        { key: "created", label: t("admin.playersList.sort.created") },
                                        { key: "lastSignIn", label: t("admin.playersList.sort.lastSignIn") },
                                        { key: "lastActive", label: t("admin.playersList.sort.lastActive") },
                                    ]}
                                />
                            </Box>
                            <IconButton
                                size="xs"
                                variant="outline"
                                rounded="full"
                                flexShrink={0}
                                aria-label={descending ? t("admin.playersList.sort.desc") : t("admin.playersList.sort.asc")}
                                title={descending ? t("admin.playersList.sort.desc") : t("admin.playersList.sort.asc")}
                                onClick={() => setDescending((d) => !d)}
                            >
                                {descending ? <FiArrowDown /> : <FiArrowUp />}
                            </IconButton>
                        </HStack>
                    )}

                    {loading ? (
                        <HStack py="4" justify="center"><Spinner size="sm" /></HStack>
                    ) : users == null ? (
                        <Text fontSize="sm" color="fg.muted">{t("admin.playersList.loading.error")}</Text>
                    ) : (
                        <>
                            {!hasDates && (
                                <Text fontSize="xs" color="fg.muted">{t("admin.playersList.noDates")}</Text>
                            )}
                            <Text fontSize="xs" color="fg.muted">
                                {visible.length !== users.length
                                    ? t("admin.playersList.summary", { filteredCount: visible.length, totalCount: users.length })
                                    : t("admin.playersList.summary.all", { totalCount: users.length })}
                            </Text>

                            {visible.length === 0 ? (
                                <Text fontSize="sm" color="fg.muted">{t("admin.playersList.empty")}</Text>
                            ) : (
                                <VStack align="stretch" gap="0" borderWidth="1px" borderColor="border.subtle" rounded="l2" overflow="hidden">
                                    {/* Column heads only where the row is one line. */}
                                    <Box
                                        hideBelow="lg"
                                        display="grid"
                                        gridTemplateColumns={columns}
                                        gap="4"
                                        px="3"
                                        py="2"
                                        bg="bg.muted"
                                        fontSize="2xs"
                                        fontWeight="semibold"
                                        color="fg.muted"
                                        textTransform="uppercase"
                                        letterSpacing="wide"
                                    >
                                        <Text>{t("admin.playersList.sort.name")}</Text>
                                        <Text>{t("admin.playersList.col.created")}</Text>
                                        <Text>{t("admin.playersList.col.lastSignIn")}</Text>
                                        <Text>{t("admin.playersList.col.lastActive")}</Text>
                                        {/* Keeps the action column as wide as its buttons. */}
                                        <Box visibility="hidden" h="0" overflow="hidden" aria-hidden="true">
                                            <Button size="sm" variant="outline" tabIndex={-1}>
                                                <FiExternalLink /> {t("admin.playersList.openProfileButton")}
                                            </Button>
                                        </Box>
                                    </Box>
                                    {visible.map((u) => (
                                        <Box
                                            key={u.userUid}
                                            display="grid"
                                            gridTemplateColumns={columns}
                                            alignItems="center"
                                            gap={{ base: "2", lg: "4" }}
                                            px="3"
                                            py="2.5"
                                            borderTopWidth="1px"
                                            borderColor="border.subtle"
                                            _first={{ borderTopWidth: "0" }}
                                            _hover={{ bg: "bg.muted" }}
                                        >
                                            <Box minW="0">
                                                <HStack gap="2" minW="0">
                                                    <Text fontSize="sm" fontWeight="medium" truncate>
                                                        {u.displayName || t("admin.playersList.userFallback")}
                                                    </Text>
                                                    {u.providers?.map((id) => (
                                                        <Badge key={id} size="xs" variant="outline" flexShrink={0}>
                                                            {PROVIDER_LABEL[id]
                                                                ?? (id === "password" ? t("admin.playersList.filter.provider.password") : id)}
                                                        </Badge>
                                                    ))}
                                                </HStack>
                                                {u.slug && (
                                                    <Text fontSize="xs" color="fg.muted" truncate>
                                                        {t("admin.playersList.userProfile", { slug: u.slug })}
                                                    </Text>
                                                )}
                                            </Box>

                                            {/* Three dates: columns on desktop,
                                                one labelled row on a phone. */}
                                            {hasDates ? (
                                                <Box
                                                    display="grid"
                                                    gridColumn={{ lg: "span 3" }}
                                                    gridTemplateColumns="repeat(3, minmax(0, 1fr))"
                                                    gap={{ base: "2", lg: "4" }}
                                                >
                                                    {dateCell("admin.playersList.col.created", u.createdAt)}
                                                    {dateCell("admin.playersList.col.lastSignIn", u.lastSignInAt)}
                                                    {dateCell("admin.playersList.col.lastActive", u.lastActiveAt)}
                                                </Box>
                                            ) : (
                                                <Box gridColumn={{ lg: "span 3" }} hideBelow="lg" />
                                            )}

                                            {/* A profile without a slug (legacy
                                                import not yet backfilled) cannot
                                                be linked, but its row still shows. */}
                                            <Flex justify={{ base: "flex-start", lg: "flex-end" }}>
                                                {u.slug ? (
                                                    <Button asChild size="sm" variant="outline">
                                                        <RouterLink to={`/profil/${u.slug}`}>
                                                            <FiExternalLink /> {t("admin.playersList.openProfileButton")}
                                                        </RouterLink>
                                                    </Button>
                                                ) : (
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        colorPalette="gray"
                                                        disabled
                                                        title={t("admin.playersList.slugMissing")}
                                                    >
                                                        {t("admin.playersList.slugMissing.button")}
                                                    </Button>
                                                )}
                                            </Flex>
                                        </Box>
                                    ))}
                                </VStack>
                            )}
                        </>
                    )}
                </Stack>
            </Card.Body>
        </Card.Root>
    )
}
