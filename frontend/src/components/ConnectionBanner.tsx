import { Box, Button, HStack, Text } from "@chakra-ui/react"
import { FiWifiOff } from "react-icons/fi"
import { useOfflineQueue, type QueuedOp } from "../hooks/useOfflineQueue"
import { usePlural, useTranslation } from "../i18n"
import type { PairShort } from "../types/pairs"
import type { RoundLocal } from "../utils/tournamentMatch"

/** At most this many waiting changes are spelled out; the rest is "+N". */
const MAX_LISTED = 4

/* ──────────────────────────────────────────────────────────────────────────
   ConnectionBanner — the LOUD counterpart to SyncIndicator (2026-12-12, owner).

   An organiser who lost the connection without noticing kept typing results:
   they showed in the bracket (the offline queue paints them at once), but the
   pairs come from the server, so the loser had no loss on the Parovi tab and
   no "Kupi život" — and nothing said why. The quiet pill was not enough.

   Shown, in red, above every section while:
     - the device reports no connection, or
     - writes are waiting and the last send got no answer at all (Wi-Fi with
       no internet behind it — `navigator.onLine` stays true there), or
     - writes are waiting and the queue gave up retrying.
   A queue that is merely draining shows nothing: no flash on a normal save.
   Organiser only — nobody else queues anything.
   ────────────────────────────────────────────────────────────────────── */
export default function ConnectionBanner({ tournamentUuid, alias, rounds, pairById }: {
    tournamentUuid?: string
    /** The tournament's other id. Ops are filed under whatever id their caller
     *  had — the route's slug for scores, the real uuid for drink bills — so
     *  the list has to look under both. */
    alias?: string
    /** For naming what is waiting: "Rezultat: A – B", "Kotizacija: A". */
    rounds: RoundLocal[]
    pairById: Map<number, PairShort>
}) {
    const { pending: underRoute, pendingCount, online, stuck, unreachable, syncing, retryNow } = useOfflineQueue(tournamentUuid)
    const { pending: underAlias } = useOfflineQueue(alias && alias !== tournamentUuid ? alias : undefined)
    const pending = [...underRoute, ...underAlias].sort((a, b) => a.createdAt - b.createdAt)
    const { t } = useTranslation()
    const plural = usePlural()

    /* What each waiting change IS (2026-12-12, owner). One line per table or
       pair — five drinks on one bill are one "Račun" line. An op whose match
       or pair is not on screen falls back to its generic name. */
    const matchLabel = (matchId: number): string | null => {
        for (const r of rounds) {
            const m = r.matches.find((x) => x.id === matchId)
            if (!m) continue
            const name = (id?: number | null, given?: string | null) =>
                given ?? (id ? pairById.get(id)?.name : undefined) ?? "—"
            return m.pair2Id ? `${name(m.pair1Id, m.pair1Name)} – ${name(m.pair2Id, m.pair2Name)}` : name(m.pair1Id, m.pair1Name)
        }
        return null
    }
    const describe = (op: QueuedOp): string => {
        if (op.kind === "pairPaid") {
            const name = pairById.get(op.payload.pairId)?.name
            return name ? `${t("tournament.sync.banner.op.pairPaid")}: ${name}` : t("tournament.sync.op.pairPaid")
        }
        const who = matchLabel(op.payload.matchId)
        if (!who) return t(`tournament.sync.op.${op.kind}`)
        return `${t(op.kind === "matchScore" ? "tournament.sync.banner.op.score" : "tournament.sync.banner.op.bill")}: ${who}`
    }
    const lines = Array.from(new Set(pending.map(describe)))
    const listed = lines.slice(0, MAX_LISTED)

    const waiting = pendingCount > 0
    if (online && !(waiting && (unreachable || stuck))) return null

    return (
        <HStack
            role="alert"
            mb="4"
            gap="3"
            align="center"
            wrap="wrap"
            bg="red.solid"
            color="red.contrast"
            rounded="l3"
            px={{ base: "3", md: "4" }}
            py="3"
            shadow="sm"
        >
            <Box flexShrink={0}><FiWifiOff size={22} /></Box>
            <Box flex="1" minW="12rem">
                <Text fontSize="sm" fontWeight="bold">
                    {t("tournament.sync.banner.title")}
                </Text>
                <Text fontSize="sm">
                    {waiting
                        ? t("tournament.sync.banner.pending", { pending: plural("tournament.sync.banner.count", pendingCount) })
                        : t("tournament.sync.banner.idle")}
                </Text>
                {listed.length > 0 && (
                    <Box as="ul" mt="1.5" pl="4" fontSize="sm" fontWeight="semibold" listStyleType="disc">
                        {listed.map((line) => <Box as="li" key={line}>{line}</Box>)}
                        {lines.length > listed.length && (
                            <Box as="li">{t("tournament.sync.banner.more", { n: lines.length - listed.length })}</Box>
                        )}
                    </Box>
                )}
            </Box>
            <Button
                size="sm"
                flexShrink={0}
                bg="bg.panel"
                color="fg"
                _hover={{ bg: "bg.muted" }}
                loading={syncing}
                onClick={retryNow}
            >
                {t("tournament.sync.retry")}
            </Button>
        </HStack>
    )
}
