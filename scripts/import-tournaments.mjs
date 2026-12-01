#!/usr/bin/env node
/**
 * Bulk-create announced tournaments, posters included, through the same API
 * the "Novi turnir" wizard uses (POST /api/tournaments/multipart) — so the
 * validation, slug, geocoding and poster downscaling are exactly the app's.
 *
 * Setup (once): `cd scripts && npm install`, and scripts/service-account.json
 * (see set-admin.mjs). The Firebase web API key is read from frontend/.env
 * (VITE_FIREBASE_API_KEY) or from FIREBASE_API_KEY.
 *
 * Input: a folder with `tournaments.json` and the poster files next to it
 * (default scripts/tournaments-import/, see tournaments.example.json there):
 *
 *   [{
 *     "name": "Božićni turnir Varaždin",        required
 *     "startAt": "2026-12-20 18:00",            required, Zagreb local time
 *     "location": "Caffe bar X, Varaždin",
 *     "poster": "plakati/varazdin.jpg",         relative to the folder
 *     "details": "…", "maxPairs": 32, "entryPrice": 20,
 *     "repassagePrice": 10, "repassageSecondPrice": null,
 *     "repassageUntil": "FINALS|SEMIFINALS|FIRST_ROUND",
 *     "targetScore": 1001, "gameEndRule": "prolaz|dosta",
 *     "dealDirection": "right|left", "declarationsEnabled": true, "allowBela": true,
 *     "contactName": "…", "contactPhone": "…",
 *     "rewardType": "FIXED|PERCENTAGE", "rewardFirst": 500, "rewardSecond": 200, "rewardThird": 100,
 *     "latitude": 46.3, "longitude": 16.33     optional pin; else the server geocodes `location`
 *   }]
 *
 * Usage:
 *   node import-tournaments.mjs --as <email>                    dry run against localhost
 *   node import-tournaments.mjs --as <email> --commit           create locally
 *   node import-tournaments.mjs --as <email> --api https://bela-turniri.com/api --commit
 *
 *   --as <email>   the Firebase user the tournaments are created as (the organiser shown on them)
 *   --dir <path>   input folder (default ./tournaments-import)
 *   --api <url>    API base (default http://localhost:8085/api)
 *   --commit       actually create; without it nothing is sent
 *
 * Re-running is safe: every created tournament is recorded in
 * `<dir>/imported.json` (per API base) and skipped next time.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { basename, dirname, extname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

import admin from "firebase-admin"

const __dirname = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const flag = (name) => {
    const i = args.indexOf(name)
    return i >= 0 ? args[i + 1] : undefined
}
const email = flag("--as")
const dir = resolve(process.cwd(), flag("--dir") ?? resolve(__dirname, "tournaments-import"))
const api = (flag("--api") ?? "http://localhost:8085/api").replace(/\/+$/, "")
const commit = args.includes("--commit")

function fail(msg) {
    console.error(msg)
    process.exit(1)
}

if (!email) fail("Usage: node import-tournaments.mjs --as <email> [--dir <path>] [--api <url>] [--commit]")

/* ───────────────────────── input ───────────────────────── */

const manifestPath = resolve(dir, "tournaments.json")
if (!existsSync(manifestPath)) fail(`Nema ${manifestPath} — kopiraj tournaments.example.json i popuni ga.`)
let entries
try {
    entries = JSON.parse(readFileSync(manifestPath, "utf8"))
} catch (e) {
    fail(`tournaments.json nije ispravan JSON: ${e.message}`)
}
if (!Array.isArray(entries) || entries.length === 0) fail("tournaments.json mora biti neprazan niz.")

const MIME = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" }

/** "2026-12-20 18:00" (Zagreb wall clock) → ISO with that day's real offset (+01:00 / +02:00). */
function zagrebIso(local) {
    const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/.exec(String(local).trim())
    if (!m) return null
    const [, y, mo, d, h, mi] = m.map(Number)
    const asUtc = Date.UTC(y, mo - 1, d, h, mi)
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Zagreb", hourCycle: "h23",
        year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    }).formatToParts(new Date(asUtc))
    const get = (t) => Number(parts.find((p) => p.type === t).value)
    const shown = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"))
    const offsetMin = Math.round((shown - asUtc) / 60000)
    const sign = offsetMin >= 0 ? "+" : "-"
    const abs = Math.abs(offsetMin)
    const pad = (n) => String(n).padStart(2, "0")
    return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
}

const PASS_THROUGH = [
    "details", "maxPairs", "entryPrice", "repassagePrice", "repassageSecondPrice", "repassageUntil",
    "targetScore", "gameEndRule", "dealDirection", "declarationsEnabled", "allowBela",
    "contactName", "contactPhone", "rewardType", "rewardFirst", "rewardSecond", "rewardThird",
    "latitude", "longitude",
]
const KNOWN = new Set(["name", "startAt", "location", "poster", ...PASS_THROUGH])

/** Validate one entry; returns { key, body, posterPath } or throws a readable message. */
function prepare(entry, index) {
    const where = `#${index + 1}${entry?.name ? ` "${entry.name}"` : ""}`
    if (typeof entry !== "object" || entry === null) throw new Error(`${where}: nije objekt`)
    const unknown = Object.keys(entry).filter((k) => !KNOWN.has(k))
    if (unknown.length) throw new Error(`${where}: nepoznata polja: ${unknown.join(", ")}`)
    const name = typeof entry.name === "string" ? entry.name.trim() : ""
    if (!name) throw new Error(`${where}: nedostaje "name"`)
    if (name.length > 200) throw new Error(`${where}: "name" je dulji od 200 znakova`)
    const startAt = zagrebIso(entry.startAt)
    if (!startAt) throw new Error(`${where}: "startAt" mora biti "GGGG-MM-DD HH:MM"`)
    if (new Date(startAt).getTime() < Date.now()) throw new Error(`${where}: "startAt" je u prošlosti (${entry.startAt})`)
    let posterPath = null
    if (entry.poster) {
        posterPath = resolve(dir, entry.poster)
        if (!existsSync(posterPath)) throw new Error(`${where}: nema plakata ${posterPath}`)
        if (!MIME[extname(posterPath).toLowerCase()]) throw new Error(`${where}: plakat mora biti .jpg, .png ili .webp`)
    }
    const body = { name, startAt, location: entry.location?.trim() || null, status: "DRAFT" }
    for (const k of PASS_THROUGH) if (entry[k] !== undefined) body[k] = entry[k]
    return { key: `${name}|${startAt}`, body, posterPath }
}

const prepared = []
const problems = []
entries.forEach((e, i) => {
    try {
        prepared.push(prepare(e, i))
    } catch (err) {
        problems.push(err.message)
    }
})
const seen = new Set()
for (const p of prepared) {
    if (seen.has(p.key)) problems.push(`duplikat u datoteci: ${p.key}`)
    seen.add(p.key)
}
if (problems.length) fail("Popravi tournaments.json:\n  " + problems.join("\n  "))

const logPath = resolve(dir, "imported.json")
const log = existsSync(logPath) ? JSON.parse(readFileSync(logPath, "utf8")) : {}
const done = (log[api] ??= {})

const todo = prepared.filter((p) => !done[p.key])
console.log(`API: ${api}\nKao: ${email}\nU datoteci: ${prepared.length}, već uneseno: ${prepared.length - todo.length}, za unos: ${todo.length}\n`)
for (const p of todo) {
    console.log(`  • ${p.body.name} — ${p.body.startAt} — ${p.body.location ?? "(bez lokacije)"} — ${p.posterPath ? basename(p.posterPath) : "bez plakata"}`)
}
if (todo.length === 0) process.exit(0)
if (!commit) {
    console.log("\nProbni prolaz: ništa nije poslano. Dodaj --commit za stvarni unos.")
    process.exit(0)
}

/* ───────────────────────── auth ───────────────────────── */

function firebaseApiKey() {
    if (process.env.FIREBASE_API_KEY) return process.env.FIREBASE_API_KEY
    try {
        const env = readFileSync(resolve(__dirname, "../frontend/.env"), "utf8")
        const m = /^VITE_FIREBASE_API_KEY=(.+)$/m.exec(env)
        if (m) return m[1].trim().replace(/^["']|["']$/g, "")
    } catch { /* fall through */ }
    fail("Nema Firebase API ključa: postavi FIREBASE_API_KEY ili VITE_FIREBASE_API_KEY u frontend/.env.")
}

let serviceAccount
try {
    serviceAccount = JSON.parse(readFileSync(resolve(__dirname, "service-account.json"), "utf8"))
} catch {
    fail("Nema scripts/service-account.json (Firebase Console → Project Settings → Service accounts).")
}
admin.initializeApp({ credential: admin.credential.cert(serviceAccount) })

/** A real ID token for `email`, the same kind the SPA sends. */
async function idTokenFor(userEmail) {
    const user = await admin.auth().getUserByEmail(userEmail)
    const custom = await admin.auth().createCustomToken(user.uid)
    const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${firebaseApiKey()}`,
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token: custom, returnSecureToken: true }),
        },
    )
    const json = await res.json()
    if (!res.ok || !json.idToken) throw new Error(`Firebase prijava nije uspjela: ${JSON.stringify(json.error ?? json)}`)
    return json.idToken
}

/* ───────────────────────── create ───────────────────────── */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const token = await idTokenFor(email).catch((e) => fail(e.message))

let created = 0
for (const p of todo) {
    const fd = new FormData()
    fd.append("data", JSON.stringify(p.body))
    if (p.posterPath) {
        const type = MIME[extname(p.posterPath).toLowerCase()]
        fd.append("poster", new Blob([readFileSync(p.posterPath)], { type }), basename(p.posterPath))
    }
    const res = await fetch(`${api}/tournaments/multipart`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "X-Locale": "hr" },
        body: fd,
    })
    const text = await res.text()
    if (!res.ok) {
        console.error(`\n✗ ${p.body.name}: HTTP ${res.status} ${text.slice(0, 400)}`)
        console.error("Stajem ovdje. Već uneseni su zapisani u imported.json; ispravi pa pokreni ponovno.")
        process.exit(1)
    }
    const t = JSON.parse(text)
    done[p.key] = { slug: t.slug ?? null, uuid: t.uuid ?? null, at: new Date().toISOString() }
    writeFileSync(logPath, JSON.stringify(log, null, 2) + "\n")
    created += 1
    console.log(`✓ ${p.body.name} → /turniri/${t.slug ?? t.uuid}`)
    // The server geocodes each new location through Nominatim (1 request/second).
    await sleep(1500)
}
console.log(`\nUneseno: ${created}.`)
process.exit(0)
