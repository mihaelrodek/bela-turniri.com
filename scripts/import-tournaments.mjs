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
 *   --commit       actually create / update; without it nothing is sent
 *   --update       also push CHANGES to tournaments that were already imported
 *   --mark-synced  record the file as it stands as "what is on the server", send nothing
 *   --only <text>  limit the run (and --mark-synced) to entries whose name contains
 *                  <text>, case-insensitive; the others stay as they are for a later run
 *
 * Re-running is safe: every created tournament is recorded in
 * `<dir>/imported.json` (per API base) and its uuid is written back into
 * tournaments.json as `"id"`, which is what ties an entry to its tournament
 * from then on — so the name and the date can be edited too.
 *
 * Updating: edit the entry (or swap its poster file) and run with
 * `--update --commit`. Only entries whose content differs from what this
 * script last sent are touched: the fields go through PUT /tournaments/{id}
 * (a FULL replace with the entry's values — anything changed by hand on the
 * site in a field the file also sets is overwritten), a changed poster
 * through POST /tournaments/{id}/poster.
 */
import { createHash } from "node:crypto"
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
const update = args.includes("--update")
const markSynced = args.includes("--mark-synced")
function fail(msg) {
    console.error(msg)
    process.exit(1)
}

// A bare `--only` (or one followed by another flag) must not silently mean
// "everything" or filter on the next flag's name.
const onlyRaw = flag("--only")
if (args.includes("--only") && (!onlyRaw || onlyRaw.startsWith("--"))) {
    fail("--only treba tekst iz naziva turnira, npr. --only arteria")
}
const only = onlyRaw?.toLowerCase()
const wanted = (p) => !only || p.body.name.toLowerCase().includes(only)

if (!email && !markSynced) {
    fail("Usage: node import-tournaments.mjs --as <email> [--dir <path>] [--api <url>] [--update] [--commit]")
}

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
const KNOWN = new Set(["id", "name", "startAt", "location", "poster", ...PASS_THROUGH])
const sha = (data) => createHash("sha256").update(data).digest("hex")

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
    // An imported tournament may have passed since; only a NEW one must be ahead.
    if (!entry.id && new Date(startAt).getTime() < Date.now()) {
        throw new Error(`${where}: "startAt" je u prošlosti (${entry.startAt})`)
    }
    let posterPath = null
    if (entry.poster) {
        posterPath = resolve(dir, entry.poster)
        if (!existsSync(posterPath)) throw new Error(`${where}: nema plakata ${posterPath}`)
        if (!MIME[extname(posterPath).toLowerCase()]) throw new Error(`${where}: plakat mora biti .jpg, .png ili .webp`)
    }
    const body = { name, startAt, location: entry.location?.trim() || null, status: "DRAFT" }
    for (const k of PASS_THROUGH) if (entry[k] !== undefined) body[k] = entry[k]
    return {
        entry,
        id: typeof entry.id === "string" && entry.id ? entry.id : null,
        key: `${name}|${startAt}`,
        body,
        posterPath,
        bodyHash: sha(JSON.stringify(body)),
        posterHash: posterPath ? sha(readFileSync(posterPath)) : null,
    }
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

const saveLog = () => writeFileSync(logPath, JSON.stringify(log, null, 2) + "\n")
/** Write the uuids back so an entry stays tied to its tournament when renamed or moved. */
const saveManifest = () => writeFileSync(manifestPath, JSON.stringify(entries, null, 4) + "\n")

/** The log record of an entry: by its `id`, else by the name|date it was created under. */
function recordOf(p) {
    if (p.id) return Object.values(done).find((r) => r.uuid === p.id) ?? null
    return done[p.key] ?? null
}
for (const p of prepared) {
    p.record = recordOf(p)
    if (p.id && !p.record) problems.push(`"${p.body.name}": id ${p.id} nije u imported.json za ${api}`)
    // Imported before ids were written back: adopt the uuid now.
    if (!p.id && p.record?.uuid) {
        p.id = p.record.uuid
        p.entry.id = p.record.uuid
    }
}
if (problems.length) fail("Popravi tournaments.json:\n  " + problems.join("\n  "))

if (markSynced) {
    for (const p of prepared) {
        if (!p.record || !wanted(p)) continue
        p.record.bodyHash = p.bodyHash
        p.record.posterHash = p.posterHash
    }
    saveLog()
    saveManifest()
    console.log(`Označeno kao usklađeno: ${prepared.filter((p) => p.record && wanted(p)).length} turnira (${api}).`)
    process.exit(0)
}

const todo = prepared.filter((p) => !p.record && wanted(p))
const changed = !update ? [] : prepared.filter((p) => p.record && wanted(p)).map((p) => ({
    ...p,
    bodyChanged: p.record.bodyHash !== p.bodyHash,
    posterChanged: p.posterHash !== null && p.record.posterHash !== p.posterHash,
})).filter((p) => p.bodyChanged || p.posterChanged)

console.log(`API: ${api}\nKao: ${email}\nU datoteci: ${prepared.length}, već uneseno: ${prepared.filter((p) => p.record).length}, novih: ${todo.length}${update ? `, za izmjenu: ${changed.length}` : ""}\n`)
for (const p of todo) {
    console.log(`  + ${p.body.name} — ${p.body.startAt} — ${p.body.location ?? "(bez lokacije)"} — ${p.posterPath ? basename(p.posterPath) : "bez plakata"}`)
}
for (const p of changed) {
    const what = [p.bodyChanged ? "podaci" : null, p.posterChanged ? `plakat ${basename(p.posterPath)}` : null].filter(Boolean).join(" + ")
    console.log(`  ~ ${p.body.name} — ${p.body.startAt} — ${what}`)
}
if (todo.length === 0 && changed.length === 0) process.exit(0)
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

const auth = { Authorization: `Bearer ${token}`, "X-Locale": "hr" }

function posterForm(p) {
    const fd = new FormData()
    const type = MIME[extname(p.posterPath).toLowerCase()]
    fd.append("poster", new Blob([readFileSync(p.posterPath)], { type }), basename(p.posterPath))
    return fd
}

async function send(p, method, path, init) {
    const res = await fetch(`${api}${path}`, { method, ...init, headers: { ...auth, ...init.headers } })
    const text = await res.text()
    if (!res.ok) {
        console.error(`\n✗ ${p.body.name}: ${method} ${path} → HTTP ${res.status} ${text.slice(0, 400)}`)
        console.error("Stajem ovdje. Već obrađeni su zapisani u imported.json; ispravi pa pokreni ponovno.")
        process.exit(1)
    }
    return text ? JSON.parse(text) : {}
}

let created = 0
for (const p of todo) {
    const fd = p.posterPath ? posterForm(p) : new FormData()
    fd.append("data", JSON.stringify(p.body))
    const t = await send(p, "POST", "/tournaments/multipart", { body: fd })
    done[p.key] = {
        slug: t.slug ?? null, uuid: t.uuid ?? null, at: new Date().toISOString(),
        bodyHash: p.bodyHash, posterHash: p.posterHash,
    }
    if (t.uuid) p.entry.id = t.uuid
    saveLog()
    saveManifest()
    created += 1
    console.log(`✓ ${p.body.name} → /turniri/${t.slug ?? t.uuid}`)
    // The server geocodes each new location through Nominatim (1 request/second).
    await sleep(1500)
}

/* PUT replaces every field, so the ones the entry leaves out get the same
   defaults the "Novi turnir" form sends rather than nulls. `status` is not
   sent: the lifecycle endpoints own it. */
const UPDATE_DEFAULTS = {
    details: null, maxPairs: null, entryPrice: 0, repassagePrice: 0, repassageSecondPrice: null,
    repassageUntil: null, targetScore: 1001, gameEndRule: "prolaz", dealDirection: "right",
    declarationsEnabled: true, allowBela: true, contactName: null, contactPhone: null,
    rewardType: null, rewardFirst: null, rewardSecond: null, rewardThird: null,
}

let updated = 0
for (const p of changed) {
    let slug = p.record.slug
    if (p.bodyChanged) {
        const { status: _status, ...fields } = p.body
        const t = await send(p, "PUT", `/tournaments/${p.id}`, {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...UPDATE_DEFAULTS, ...fields }),
        })
        slug = t.slug ?? slug
        p.record.bodyHash = p.bodyHash
        p.record.slug = slug
        saveLog()
    }
    if (p.posterChanged) {
        await send(p, "POST", `/tournaments/${p.id}/poster`, { body: posterForm(p) })
        p.record.posterHash = p.posterHash
        saveLog()
    }
    p.record.updatedAt = new Date().toISOString()
    saveLog()
    updated += 1
    console.log(`✓ izmijenjen ${p.body.name} → /turniri/${slug ?? p.id}`)
    await sleep(1500)
}
console.log(`\nUneseno: ${created}, izmijenjeno: ${updated}.`)
process.exit(0)
