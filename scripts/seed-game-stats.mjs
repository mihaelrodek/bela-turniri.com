#!/usr/bin/env node
/*
 * DEV ONLY — fill the LOCAL backend with made-up online games for one account,
 * so the profile's "Statistika igranja" has something to show.
 *
 *   node scripts/seed-game-stats.mjs <firebase-uid> [count]
 *
 * Posts through the same internal endpoint the game server uses
 * (POST /api/internal/game-results) with the dev token from
 * application.properties, so every rule runs exactly as in production:
 * a mix of games against people (guests), against demo people and against
 * bots, spread over the last six months.
 *
 * Refuses anything but localhost. To remove the seeded games again:
 *   docker exec bela-postgres psql -U mrodek -d bela-turniri.com -c \
 *     "delete from game_results where id in (select game_result_id from game_result_players where player_name = 'seed')"
 */

const uid = process.argv[2]
const count = Number(process.argv[3] ?? 40)
const base = process.env.API_BASE ?? "http://localhost:8085/api"
const token = process.env.GAME_RESULTS_TOKEN ?? "dev-secret-change-me"

if (!uid) {
    console.error("usage: node scripts/seed-game-stats.mjs <firebase-uid> [count]")
    process.exit(1)
}
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(base)) {
    console.error(`refusing to seed a non-local backend: ${base}`)
    process.exit(1)
}

const TARGETS = [501, 501, 701, 1001, 1001, 163]
const pick = (list) => list[Math.floor(Math.random() * list.length)]

function seat(seatNo, kind, seatUid = null) {
    return {
        seat: seatNo,
        team: seatNo % 2 === 0 ? "A" : "B",
        uid: seatUid,
        isBot: kind === "BOT" || kind === "DEMO",
        isGuest: kind === "GUEST",
        name: seatNo === 0 ? "seed" : `${kind.toLowerCase()}${seatNo}`,
        kind,
    }
}

let ok = 0
for (let i = 0; i < count; i++) {
    // 60 % people, 20 % demo people, 20 % bots
    const roll = Math.random()
    const opponent = roll < 0.6 ? "GUEST" : roll < 0.8 ? "DEMO" : "BOT"
    const partner = Math.random() < 0.5 ? "GUEST" : "BOT"
    const target = pick(TARGETS)
    const won = Math.random() < 0.58
    const winnerScore = target + Math.floor(Math.random() * 120)
    const loserScore = Math.floor(target * (0.35 + Math.random() * 0.55))
    const daysAgo = Math.floor(Math.random() * 180)
    const playedAt = new Date(Date.now() - daysAgo * 86_400_000 - Math.floor(Math.random() * 86_400_000))

    const body = {
        resultId: crypto.randomUUID(),
        playedAt: playedAt.toISOString(),
        targetScore: target,
        winnerTeam: won ? "A" : "B",
        scoreA: won ? winnerScore : loserScore,
        scoreB: won ? loserScore : winnerScore,
        dealsCount: target === 163 ? 3 : 4 + Math.floor(Math.random() * 8),
        // As the game server reports it (§8.1): eligible when both teams hold a
        // real person. Team A always has this account, so it turns on the
        // opponents. Demo people are NOT people to the server.
        eligible: opponent === "GUEST",
        players: [seat(0, "PLAYER", uid), seat(1, opponent), seat(2, partner), seat(3, opponent)],
    }
    const res = await fetch(`${base}/internal/game-results`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Internal-Token": token },
        body: JSON.stringify(body),
    })
    if (res.ok) ok++
    else console.error(`game ${i + 1}: HTTP ${res.status} ${await res.text()}`)
}
console.log(`seeded ${ok}/${count} games for ${uid}`)
