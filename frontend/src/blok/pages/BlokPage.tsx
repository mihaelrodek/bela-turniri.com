import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { Box, Button, Dialog, HStack, IconButton, Portal, Text, VStack } from "@chakra-ui/react"
import { FiArrowRight, FiPlus, FiRotateCcw, FiSave, FiShare2, FiX } from "react-icons/fi"

import ConfirmDialog from "../../components/ConfirmDialog"
import { CONTENT_STICKY_TOP } from "../../components/navChrome"
import { useAuth } from "../../auth/authContextValue"
import { useDocumentHead } from "../../hooks/useDocumentHead"
import { usePlural, useTranslation } from "../../i18n"
import { publicOrigin } from "../../site"
import { SHORT_LANDSCAPE } from "../../utils/shortLandscape"
import { TABLET, useTablet } from "../../utils/tablet"
import { FOLD_WIDE, TABLETOP, useFoldWide, usePosture } from "../../utils/formFactor"
import { useShortLandscape } from "../../hooks/useShortLandscape"
import { showError, showSuccess, toaster } from "../../toaster"
import { fetchTournamentDetails } from "../../api/tournaments"
import { linkWriteToken, revokeMyBlokLink } from "../blokLinkApi"
import { blokShareUrl, createBlokShare, revokeBlokShare } from "../blokHistoryApi"
import { ACTION_BAR_BOTTOM, ACTION_BAR_GAP, ACTION_BAR_RESERVE } from "../actionBar"
import { blokActions, emptyGame, isRecordableGame, useBlok } from "../store"
import type { Suit } from "@bela/engine"
import { randomSuit } from "../../game/util/cards"
import { BLOK_SIDES, creditedDeclarationTotals, type BlokDeclarationsRule, type BlokRound, type BlokSide } from "../types"
import { resolveMatchGames, resolveNextDealer } from "../../utils/tournamentRules"
import BelotCelebration from "../components/BelotCelebration"
import BlokHeader from "../components/BlokHeader"
import BlokLinkDialog from "../components/BlokLinkDialog"
import BlokLinkStrip from "../components/BlokLinkStrip"
import BlokLinkSuggestion from "../components/BlokLinkSuggestion"
import BlokMenu, { RenameDialog, TargetDialog } from "../components/BlokMenu"
import BlokSeriesGames from "../components/BlokSeriesGames"
import BlokSummary from "../components/BlokSummary"
import DealerTracker from "../components/DealerTracker"
import EntryPanel from "../components/EntryPanel"
import RoundEntrySheet from "../components/RoundEntrySheet"
import RoundsList from "../components/RoundsList"
import { saveSessionNow } from "../components/useBlokHistoryUpload"
import { useBlokLiveUpload } from "../components/useBlokLiveUpload"
import { finalizeBlokLink, submitFinalBlokLink, useBlokLinkSync } from "../components/useBlokLinkSync"
import { sidePalette, useSideNames } from "../components/blokSide"
import { useLiveTournament } from "../components/useLiveTournament"
import { dealerAt, sideOfDealerSeat } from "../dealer"
import { liveEntryFor, type EntryState } from "../entryState"
import { keyframes } from "@emotion/react"
import { FiLink2 } from "react-icons/fi"
import { useKeyboardOpen } from "../../platform/useKeyboardOpen"
import { isNative } from "../../platform"
import { nativeShare } from "../../platform/nativeIo"

/** The live link button's icon breathes a little — it says "a tournament is
 *  running" without being a second thing to read (2026-10-03, owner). */
const linkPulse = keyframes`
    0%, 100% { transform: scale(1); opacity: 1; }
    50% { transform: scale(1.22); opacity: 0.65; }
`

/* ──────────────────────────────────────────────────────────────────────────
   BlokPage (/blok) — the scorepad's only screen.

   Everything about this page assumes the phone is lying flat on a table next
   to the cards, in a bar, at night, and that the person tapping it is also
   playing. That is the whole rationale for the layout:

     - The two "who called this deal" buttons are pinned to the bottom of the
       viewport on mobile and are the largest targets on screen. Adding a deal
       is the ONLY thing this page is for; it must never require a scroll.
     - Those buttons are `position: fixed` rather than sticky-in-grid. A
       sticky grid item cannot travel, because its grid area is exactly as
       tall as it is — it would simply sit at the end of the list. Fixed costs
       a reserved `pb` on the scroller (below) and buys a bar that is always
       under the thumb. On md+ the bar is gone and the desktop layout puts
       the same buttons in the left column, in flow, where a mouse is.
     - `/blok` hides the mobile tab bar (routing's hidden-list), so this bar
       reaches the viewport bottom itself. The home-indicator safe area and a
       small breathing gap are padding INSIDE its painted surface. Z-index 940
       still sits below the cookie banner (950) and the navbar (1000), the
       ladder the rest of the app already uses.
     - ON A PHONE THE PAGE ITSELF DOES NOT SCROLL — DECISION (2026-09-08),
       user report. The score card used to be `position: sticky` inside a page
       that scrolled as a whole, which on a real phone meant deal rows sliding
       UNDER a translucent card and the end-of-game panel arriving on top of
       the link strip. Sticky is a compromise between "pinned" and "scrolls
       away", and this screen wants neither halfway. So the mobile column is
       given an exact height (`100dvh` minus the chrome above it and minus the
       fixed action bar below it) and made a two-row grid: the score card in
       row one, and a row-two box that is the ONLY scroller on the page
       (`minmax(0, 1fr)` + `minH="0"` + `overflowY="auto"` — a `1fr` track
       whose item has a min-content floor grows instead of scrolling, which is
       the whole trick). `overscroll-behavior: contain` stops a flick at the
       end of the list from dragging the document behind it.

       What is INSIDE that scroller is a deliberate choice, not an accident of
       markup: the deal list and the end-of-game summary scroll together, the
       score card and the link strip stay pinned. The strip is one line and
       lives in the card because a link is a fact about the board; the summary
       is a verdict, an undo, a three-row breakdown and a full-width button —
       roughly a third of a phone screen — and pinning it would leave the deal
       list a couple of rows tall at exactly the moment there is most of it to
       read back. Pinning everything is what the user's screenshot was of.

   The desktop layout is not the phone stretched: on md+ the page becomes two
   columns — a fixed-width scoreboard rail (totals, actions, verdict) beside a
   wide deal history. A 6xl-wide row of two 7xl numbers with a 20-row list
   underneath would be unreadable, and the history is the part that actually
   wants the extra width. There the page scrolls normally and the score card
   goes back to being `position: sticky` at `CONTENT_STICKY_TOP` — a mouse has
   a wheel, a desktop window is tall, and nothing about that layout was broken.

   State: everything comes from `useBlok()` (localStorage, no network, no
   auth). Anything derivable is derived HERE and never stored — see BLOK.md §2
   — which is why the declaration and štiglja tallies below are `useMemo` over
   `game.rounds` rather than fields on the game.
   ────────────────────────────────────────────────────────────────────── */

/** Navbar + the app Container's own `py={6}`, so the mobile column can be
 *  told to fill exactly the space that is left. `--nav-h` (index.css) is
 *  NAVBAR_H.base here, and the 40 px bar on a phone held sideways. */
const PAGE_CHROME = "calc(var(--nav-h) + 48px + var(--safe-top))"

/* ── EVERY SCREEN SHAPE GETS A FIXED-HEIGHT BOARD (2026-10-12, owner) ──────
   "Skršeno" on tablets, foldables and phones held sideways. Three shapes now:

     - PHONE PORTRAIT (base, also a fold's cover screen and an unfolded fold
       held upright, ~690 px): the column described in the header above —
       score card, one scroller, the fixed MI / VI bar.
     - WIDE (md+: tablets either way round, an unfolded fold on its side,
       desktop): two columns, and the page no longer scrolls either. It used
       to, with only the score card sticky, so after twenty deals the MI / VI
       buttons had scrolled away with the rail on exactly the devices that are
       held like a phone. Now the rail is score card (scrolls inside itself if
       it ever has to) / verdict (takes what is left) / buttons (pinned to the
       rail's foot, under the thumb), and the deal history scrolls on its own
       on the right.
     - SHORT LANDSCAPE (a phone on its side, 667–932 × 375–430): the same two
       columns even below md. The fixed bottom bar would have eaten 140 of
       ~290 px and left the deal list a sliver (on a 667 px phone it was
       literally zero rows), so the buttons move into the rail as on a tablet,
       and the verdict shares the right-hand scroller with the deals, because
       a 290 px rail has no room for a third block.

   The rail is capped at a share of the width so a narrow landscape phone
   still leaves the history a readable column. */
const RAIL_COLUMNS = "minmax(0, min(25rem, 48%)) minmax(0, 1fr)"
const RAIL_AREAS = `"head list" "summary list" "actions list"`
/** Score card as tall as it needs up to what is there, the verdict the rest,
 *  the buttons their own height at the bottom. `minmax(0, max-content)` is
 *  what lets the card shrink (and scroll inside) instead of pushing the
 *  buttons out of the board when the games panel is open on a short screen. */
const RAIL_ROWS = "minmax(0, max-content) minmax(0, 1fr) auto"
/** Short landscape: half and half — the score's four digits need the width. */
const SL_COLUMNS = "minmax(0, 1fr) minmax(0, 1fr)"

/* ── TABLET: RESULTS ON ONE SIDE, THE DEAL BEING TYPED ON THE OTHER ────────
   (2026-10-28, owner: "s jedne strane rezultati, s druge trenutni upis
   runde"). An iPad or an Android tablet, either way up (`useTablet()`,
   `utils/tablet.ts`), has the width for both at once, so the pad stops
   being a sheet that covers the list: the LEFT column is the results —
   score card, then the deal history filling the rest (the verdict instead
   of it once a game is won) — and the RIGHT column is the entry — the
   "Sljedeći dijeli" strip, then `EntryPanel`, the very same form the sheet
   shows on a phone, always open. The MI + / VI + buttons are gone there:
   the caller chips at the top of the form are that choice, and the panel
   preselects the side that calls first (the seat after the dealer) when the
   dealer strip is on. After a win the panel gives way to the Undo / Next
   game pair in the same place. The board keeps its exact height; only the
   history (left) and the middle of the form (right) scroll.

   The right column is 24–30 rem (384–480 px), and never more than 45 % of
   the board, so an 834 px iPad still gives the score card ~400 px; on a
   1376 px landscape screen the history simply gets roomier. Decided in JS
   (the modal sheet must not mount beside the inline panel), styled with
   `[TABLET]` blocks where a css block is all it takes. Phones, desktops and
   a phone on its side (`SHORT_LANDSCAPE`) are untouched by any of it. */
const TABLET_COLUMNS = "minmax(0, 1fr) minmax(24rem, min(30rem, 45%))"
const TABLET_AREAS = `"head entry" "list entry"`
const TABLET_ROWS = "minmax(0, max-content) minmax(0, 1fr)"

/* ── TABLETOP / FLEX MODE (2026-10-29, owner; docs/FOLDABLES.md §4) ──────
   Half-opened with the hinge across: ONE column split at the hinge. Top
   segment = score card, 12 px, the deals list (scrolls); a row the size
   of the hinge band; bottom segment = the action bar (dealer strip + MI+ /
   VI+) in flow, vertically centred — or the inline `EntryPanel` when that
   segment is ≥ `TT_INLINE_MIN` px tall on a tablet / fold-wide screen. The
   bottom row is sized from the viewport (`100dvh − --fold-segment-end-top`
   less the container padding under the board), so the top rows end on the
   hinge whatever the chrome above the board is. */
const TT_COLUMNS = "minmax(0, 1fr)"
const TT_INLINE_MIN = 480
const ttAreas = (inline: boolean) => `"head" "." "list" "." "${inline ? "entry" : "actions"}"`
const ttRows = (below: number) =>
    `minmax(0, max-content) 12px minmax(0, 1fr) var(--fold-height, 0px) calc(100dvh - var(--fold-segment-end-top, 50dvh) - ${below}px)`

/** Height of the bottom segment under a horizontal hinge, px, resolved from
 *  `--fold-segment-end-top` (px from the Android plugin / the dev override,
 *  `env()` on the web) through a probe; 0 when not `active`. */
function useBottomSegment(active: boolean): number {
    const [height, setHeight] = useState(0)
    useLayoutEffect(() => {
        if (!active) {
            setHeight(0)
            return
        }
        const probe = document.createElement("div")
        probe.setAttribute("aria-hidden", "true")
        probe.style.cssText = "position:fixed;left:0;width:0;height:0;visibility:hidden;pointer-events:none;top:var(--fold-segment-end-top, 100vh)"
        document.body.appendChild(probe)
        const read = () => setHeight(Math.max(0, Math.round(window.innerHeight - probe.getBoundingClientRect().top)))
        read()
        window.addEventListener("resize", read)
        // The plugin rewrites the variables on <html> without a resize.
        const observer = new MutationObserver(read)
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ["style"] })
        return () => {
            window.removeEventListener("resize", read)
            observer.disconnect()
            probe.remove()
        }
    }, [active])
    return height
}

/** The big action buttons step down a little when the rail is short. */
const ACTION_BUTTON_CSS = { [SHORT_LANDSCAPE]: { h: "3rem" } }

/* The fixed action bar's geometry now lives in `../actionBar` — the active-game
   dock has to clear it too, and two components guessing the same number is how
   they end up on top of each other. */

const EMPTY_TALLY: Record<BlokSide, number> = { us: 0, them: 0 }

/* ── FINISHING AN ACTION ON THE OTHER SIDE OF A LOGIN ──────────────────────
   ONE action on this page needs an account: "Podijeli" (BLOK-HISTORY.md §5.2).
   A guest who taps it is sent to `/prijava` — through the app's own mechanism,
   `?next=<same-origin path>`, which `LoginPage` validates with `pickSafeNext`
   and navigates back to — and the intent rides along IN that path as a query
   parameter.

   "Nova igra" is NOT one of them any more (§5.6): it closes the series, and a
   guest's close works locally and says once, quietly, that history is kept for
   signed-in players. Sending somebody to a login screen at the moment they are
   putting their phone away is exactly what that sentence exists instead of.

   Why in the path rather than in localStorage or in router state: the login
   round trip can involve a Google popup, a page reload, a password reset in a
   second tab. The URL is the only carrier that survives all of them and that
   cannot leak into an unrelated visit — and `pickSafeNext` already guarantees
   it is our own path. The value is consumed and stripped on arrival (below),
   so a reload or a back button never fires the action a second time.

   These are internal route vocabulary, not user-facing strings, so they are
   Croatian in code exactly like `/turniri` and `/prijava` are. */
const RESUME_PARAM = "radnja"
const RESUME_SHARE = "podijeli"
const RESUME_NEW_GAME = "nova-igra"

export default function BlokPage() {
    const { t } = useTranslation()
    const tp = usePlural()
    const {
        game,
        totals,
        perRound,
        winner,
        seriesWins,
        seriesWinner,
        addRound,
        updateRound,
        removeRound,
        undoLast,
        rename,
        setTarget,
        setSeriesTarget,
        setGameEndRule,
        applyTournamentSettings,
        startLinkedGame,
        setDealerSetup,
        setDealDirection,
        setNewGameDealer,
        setShowDealer,
        setShareEnabled,
        newGame,
        discardCurrent,
        archive,
        resetSession,
        pendingSessions,
        rejectedSessions,
        link,
        setLink,
        clearLink,
        share,
        setShare,
    } = useBlok()

    /* Auth touches three things on this page and nothing else: linking to a
       table (BLOK-LINK.md §3.1), saving the series to the profile and sharing
       a link to it (BLOK-HISTORY.md §5.1/§5.2). Everything a blok is FOR —
       typing deals, reading the score, starting the next game — works signed
       out, which is the whole point of it.

       `loading` matters because of the resume-after-login effect below: for a
       frame or two after a real sign-in the SDK has not restored the user yet,
       and acting on `signedIn === false` in that window would silently skip
       the very action the login was for. */
    const { user, loading: authLoading } = useAuth()
    const signedIn = user !== null
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()

    // `game.names` starts empty and a rename can reset it back to empty — an
    // empty name means "use the translated default", so every DISPLAY of a
    // name goes through this, and only the rename dialog sees the raw values.
    const names = useSideNames(game.names)

    useDocumentHead({
        title: t("blok.seo.title"),
        description: t("blok.seo.description"),
        canonical: `${publicOrigin}/blok`,
    })

    const [entry, setEntry] = useState<EntryState>({ mode: "closed" })
    /* The tablet board (see `TABLET_COLUMNS`). Both hooks are read
       unconditionally; a phone on its side is never a tablet by the queries
       themselves (max-height 560 vs min-height 640) — the guard is for the
       dev override in `utils/tablet.ts`, which forces "tablet" in any
       window. */
    const isTablet = useTablet()
    const shortLandscape = useShortLandscape()
    /* Fold-wide (2026-10-29, owner): a 640–767 px Fold inner screen gets
       the `md` rail + history board (modal entry kept). Tabletop: the split
       board above; `tablet` then means only "the inline form is mounted". */
    const foldWide = useFoldWide()
    const tabletop = usePosture() === "tabletop" && !shortLandscape
    const bottomSegment = useBottomSegment(tabletop)
    const tabletGrid = isTablet && !shortLandscape && !tabletop
    const tablet = tabletGrid || (tabletop && bottomSegment >= TT_INLINE_MIN && (isTablet || foldWide))
    /** Bumped whenever the inline form must start over — after Spremi,
     *  Odustani and a delete — because on a tablet "closed" is not a state
     *  the form can be in (it is always on screen) and a fresh deal after a
     *  fresh deal has the same `EntryState`. Part of `EntryPanel`'s key. */
    const [formEpoch, setFormEpoch] = useState(0)
    const [renameOpen, setRenameOpen] = useState(false)
    const [renameFocus, setRenameFocus] = useState<BlokSide>("us")
    const [targetOpen, setTargetOpen] = useState(false)
    const [linkOpen, setLinkOpen] = useState(false)
    const liveTournament = useLiveTournament(true)

    /* How much room the fixed action bar actually takes, measured. The bar's
       height is not a constant we control: it holds two localised labels and
       gained a whole second row, and every pixel of error here becomes a
       phantom scroll in the deal list — the list scrolled even with a screen
       to spare, because the reserve below it was bigger than the bar. */
    /* Whether the score card's games panel is open. It lives HERE rather than
       in `BlokHeader` because opening it makes the score card taller, and the
       verdict card below has to give the room back — see `compact` on
       `BlokSummary` (2026-09-09, user request). */
    const [gamesOpen, setGamesOpen] = useState(false)
    const actionBarRef = useRef<HTMLDivElement | null>(null)
    // Native only (always false on the web — see the hook). The bar is
    // `position: fixed` to the viewport bottom; `Keyboard.resize: "body"`
    // (capacitor.config.ts) moves the INPUT above the keyboard but does not
    // move a fixed element, so without this it would float on top of the
    // very field the keyboard just opened for.
    const keyboardOpen = useKeyboardOpen()
    const [barReserve, setBarReserve] = useState<string>(ACTION_BAR_RESERVE)

    /* The chrome above (and the container padding below) the board, MEASURED
       (2026-10-12, owner). `PAGE_CHROME` is the arithmetic for today's navbar
       and Container, and stays as the first-paint value; but the navbar now
       changes height and stickiness with the screen's shape, and any guess
       that is off by a few pixels turns into a page that scrolls by exactly
       that much — the one thing this layout exists to prevent. The board's
       own document offset plus the page container's bottom padding is the
       real number on every device, whatever the chrome turns into. */
    const boardRef = useRef<HTMLDivElement | null>(null)
    const [chrome, setChrome] = useState<string>(PAGE_CHROME)
    /** The container padding under the board, px (part of `chrome`). */
    const [chromeBelow, setChromeBelow] = useState(24)
    useLayoutEffect(() => {
        const el = boardRef.current
        if (!el) return
        const measure = () => {
            const top = el.getBoundingClientRect().top + window.scrollY
            const container = el.closest(".app-page-container") ?? el.parentElement
            const below = container ? parseFloat(getComputedStyle(container).paddingBottom) || 0 : 0
            const next = `${Math.max(0, Math.round(top + below))}px`
            setChrome((prev) => (prev === next ? prev : next))
            setChromeBelow(Math.round(below))
        }
        measure()
        window.addEventListener("resize", measure)
        window.addEventListener("orientationchange", measure)
        // The navbar can change height without the window doing so (a banner,
        // a font swap); the body resizing is the one signal that covers it.
        // Re-measuring is idempotent, so the board's own height change does
        // not loop.
        const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure)
        observer?.observe(document.body)
        return () => {
            window.removeEventListener("resize", measure)
            window.removeEventListener("orientationchange", measure)
            observer?.disconnect()
        }
    }, [])
    const boardHeight = `calc(100dvh - ${chrome})`
    useEffect(() => {
        const el = actionBarRef.current
        if (!el || typeof ResizeObserver === "undefined") return
        const apply = () => {
            // The bar's own bottom offset is CSS (safe-area inset + gap), so
            // it stays symbolic; only its height is measured.
            setBarReserve(`calc(${ACTION_BAR_BOTTOM} + ${Math.ceil(el.getBoundingClientRect().height)}px)`)
        }
        apply()
        const observer = new ResizeObserver(apply)
        observer.observe(el)
        return () => observer.disconnect()
    }, [])
    /** A request to the profile is in flight — the save, or the save that a
     *  share has to do first. One flag, because they are never both running:
     *  every entry point checks it before starting. */
    const [busy, setBusy] = useState(false)
    // Read inside async callbacks, where the `busy` closure is a frame old and
    // two fast taps would otherwise both get past the check.
    const busyRef = useRef(false)

    // One slot for whichever destructive action is awaiting a "Potvrdi".
    // Kept as a discriminated union rather than four booleans so two
    // confirmations can never be open at once.
    const [pending, setPending] = useState<
        | { kind: "deleteRound"; round: BlokRound }
        | { kind: "deleteGame" }
        | { kind: "unlink"; uuid: string }
        | { kind: "newGame" }
        | null
    >(null)

    /* The score push (BLOK-LINK.md §3.3, §6.1). What travels is the SERIES
       score — the same "2 : 0" the card shows above the point totals, because
       a tournament match is scored in games — read one layer above the store,
       so nothing in the deal path can ever wait on it. A deal is saved and
       painted, and only then does this notice a game was won. With no approved
       link it starts no timers and opens no sockets. */
    useBlokLinkSync({
        link,
        seriesWins,
        seriesDecided: seriesWinner !== null,
        // A linked tournament match becomes final only after the player taps
        // "Spremi i pošalji". Until then even a decided 2:0/2:1 is merely the
        // latest provisional score and can still be corrected on this device.
        finalizeWhenDecided: false,
        sessionId: game.sessionId,
        // NOT a switch that silences the hook any more (BLOK-LINK.md §7): a
        // link can be made and driven with no account, and what keeps a
        // kitchen-table blok off the network is simply having no link. Sign-in
        // still decides the two things it is genuinely needed for — saving the
        // series to the profile, and reading status through `/blok-links/mine`.
        signedIn,
    })

    /* The history upload is NOT mounted here any more — `src/blok/BlokOutbox.tsx`
       runs it app-wide (wired in `App.tsx`), because "retry when the blok is
       next opened" is the wrong trigger for a queue whose whole purpose is to
       survive evenings offline: the network returning and the account signing
       in both happen somewhere else in the app. This page only READS the queue
       now, to say how many series are waiting (`pendingSessions` /
       `rejectedSessions` below). Two mounts would be worse than one — see that
       file. */

    /* Keeping the shared record CURRENT (BLOK-HISTORY.md §5.7). The record used
       to move twice — at "Nova igra" and, for a linked table, once a game — so
       anyone reading `/blok/z/{token}` was watching a snapshot. While somebody
       could be reading, every change goes up, debounced.

       "Could be reading" is: a live share token, or an approved table link
       (whose organiser reads the very same record under the same token —
       BLOK-LINK.md §6.2). Plus an account, because the endpoint writes to a
       profile. With none of that this hook is inert and the blok makes exactly
       as many requests as it did before: none. */
    useBlokLiveUpload({
        game,
        archive,
        enabled: signedIn && (share?.token != null || link?.status === "APPROVED"),
    })

    /* Derived tallies — never stored (BLOK.md §2). */
    const declarations = useMemo(() => {
        const acc: Record<BlokSide, number> = { ...EMPTY_TALLY }
        for (const round of game.rounds) {
            const credited = creditedDeclarationTotals(round.declarations, round.stiglja)
            for (const side of BLOK_SIDES) acc[side] += credited[side]
        }
        return acc
    }, [game.rounds])

    const stiglje = useMemo(() => {
        const acc: Record<BlokSide, number> = { ...EMPTY_TALLY }
        for (const round of game.rounds) {
            if (round.stiglja) acc[round.stiglja] += 1
        }
        return acc
    }, [game.rounds])

    /* What closing this series would actually file — the number "Nova igra"
       has to name, because a promise the player cannot check is not a
       confirmation (§5.6).

       `filedGames` counts only games with a WINNER, through the very predicate
       the payload builder uses, so the sentence and the upload can never
       disagree. `unfinishedCurrent` is the other half of the same truth: a
       game being played right now is thrown away rather than filed, and that
       has to be said before the tap, not discovered afterwards. */
    const filedGames = useMemo(() => {
        let count = isRecordableGame(game) ? 1 : 0
        for (const archived of archive) {
            if (archived.sessionId === game.sessionId && isRecordableGame(archived)) count += 1
        }
        return count
        // `game` whole, not `game.rounds.length` + `game.sessionId`: the
        // predicate reads the deals, the target and the end rule, and an edit
        // to any of them can move this number.
    }, [game, archive])

    const unfinishedCurrent = game.rounds.length > 0 && !isRecordableGame(game)

    /* Enabled whenever there is anything at all to close — including a game
       still in progress, which "Nova igra" discards. On a pad with nothing on
       it the item would only mint a new session id, which is not a thing
       anybody asked for. */
    const canNewGame = filedGames > 0 || unfinishedCurrent

    /* The FINISHED games of this series, oldest first — what the chevron under
       the divider opens (§5.4). Filtered by `sessionId` on purpose: the archive
       can still hold games of a previous series that is waiting to upload, and
       those belong to a different evening. The game in progress is deliberately
       absent — it is the scoreboard directly above this panel. */
    const seriesGames = useMemo(
        () =>
            archive
                .filter((g) => g.sessionId === game.sessionId && g.rounds.length > 0)
                .sort((a, b) => a.createdAt - b.createdAt),
        [archive, game.sessionId],
    )

    /* As soon as a game is won, its deals leave the active list and appear
       behind the score card's history chevron. The game remains current in
       storage until "Sljedeća partija", which keeps undo exact: correcting
       the deciding deal simply makes it active again. */
    const visibleSeriesGames = useMemo(
        () => winner ? [...seriesGames, game] : seriesGames,
        [seriesGames, winner, game],
    )

    const openAdd = useCallback((caller: BlokSide) => {
        setEntry({ mode: "add", caller })
    }, [])

    /* ── THE TABLET'S ALWAYS-OPEN FORM (2026-10-28, owner) ──────────────────
       `entry` is the sheet's state machine and keeps its "closed" value; on a
       tablet a closed entry simply MEANS a fresh deal, seeded with the side
       that is on turn to call: in bela the player after the dealer calls
       first, so while the dealer strip is on — the one place that seat is on
       screen — the chips preselect that side; with the strip off there is
       nothing to derive from and MI is the seed. The seed is only an initial
       value: the chips in the form own it from there, and because it is not
       part of the form's key, correcting the dealer mid-deal cannot wipe the
       typed points.

       An edit survives only while its deal still exists: on a tablet the
       list stays live under the open form, so a long press elsewhere can
       delete the very deal being edited — then this is a fresh deal again,
       and Spremi must ADD rather than update a row that is gone. */
    const defaultCaller: BlokSide = game.showDealer
        ? sideOfDealerSeat(dealerAt(game.dealer.first, game.dealDirection, game.rounds.length + 1))
        : "us"
    /* `entry` itself may point at a deal that has since vanished (long-press
       delete, undo, new game, a remote sync). Every consumer reads this
       normalised value, never the raw state: the sheet sees such an edit as
       "closed" (it must not pop open by itself when a tablet is flattened or a
       fold closes, nor save into a row that is gone), the inline form as a
       fresh deal. */
    const liveEntry = useMemo<EntryState>(() => liveEntryFor(entry, game.rounds), [entry, game.rounds])
    const inlineEntry = useMemo<Exclude<EntryState, { mode: "closed" }>>(
        () => (liveEntry.mode === "closed" ? { mode: "add", caller: defaultCaller } : liveEntry),
        [liveEntry, defaultCaller],
    )
    /** What the form on screen is actually doing — the sheet's `entry` on a
     *  phone or a desktop, the derived inline state on a tablet. */
    const activeEntry: EntryState = tablet ? inlineEntry : liveEntry

    /* Odustani, and the sheet's backdrop / Escape / swipe: closed, and a
       fresh form next time it is seen. */
    const closeEntry = useCallback(() => {
        setEntry({ mode: "closed" })
        setFormEpoch((n) => n + 1)
    }, [])

    /* The belot burst (BLOK.md §1.2). Fired on SAVE, not on the tap that
       selects the belot: until Spremi nothing has happened yet — the sheet
       writes nothing before it, and Odustani is one tap away — and a burst
       over a deal that was then cancelled would be celebrating a game that is
       still being played. The blok never learns which eight cards they were,
       so the show gets a suit rolled here, in the handler. `BelotCelebration`
       itself decides how much of it moves (reduced motion stands still). */
    const [celebrateBelot, setCelebrateBelot] = useState<Suit | null>(null)
    const stopCelebrating = useCallback(() => setCelebrateBelot(null), [])

    const onEntrySave = useCallback(
        (round: Omit<BlokRound, "id">) => {
            if (activeEntry.mode === "edit") updateRound(activeEntry.round.id, round)
            else addRound(round)
            setEntry({ mode: "closed" })
            setFormEpoch((n) => n + 1)
            // An edit that ADDS a belot celebrates too: the game has just been
            // won, whichever way the deal got there.
            if (round.belot !== null) setCelebrateBelot(randomSuit())
        },
        [activeEntry, addRound, updateRound],
    )

    /* Delete-from-inside-the-sheet: the long press that deletes a row from
       `RoundsList` has no keyboard or screen-reader equivalent, so this is
       what makes deletion reachable at all without a pointer.

       `onDelete` means "the user has ALREADY confirmed" — `RoundEntrySheet`
       holds its own `ConfirmDialog` and only calls back after it (BLOK.md
       §3.2, ISPRAVAK). So this deletes straight away. Staging the page's own
       `deleteRound` confirmation here asked twice, and the second prompt's
       "Odustani" cancelled the DELETE while the sheet was already gone —
       which read as the delete having silently failed. The page-level
       confirmation still exists for the deal list's long press, where there
       is no sheet to hold a dialog. */
    const onEntryDelete = useCallback(() => {
        if (activeEntry.mode !== "edit") return
        removeRound(activeEntry.round.id)
        setEntry({ mode: "closed" })
        setFormEpoch((n) => n + 1)
    }, [activeEntry, removeRound])

    /* Breaking a link is two things that must not be conflated: telling the
       server (so the organiser stops seeing an approved phone that is gone)
       and forgetting it locally. The local half runs unconditionally —
       `revokeMyBlokLink` silences 404/409 because both mean "already gone",
       and a network failure must not leave the player stuck with a strip they
       cannot dismiss. The server half is fire-and-forget for the same reason. */
    /* A link was just REQUESTED (picker or one-tap offer). Nothing about the
       blok changes yet (2026-10-03, owner): the link is only stored, flagged
       `pendingStart`. The game switch happens when the ORGANISER APPROVES, in
       the two effects below — a rejected request therefore changes nothing. */
    const handleLinked = useCallback(
        (next: Parameters<typeof setLink>[0]) => {
            setLink({ ...next, pendingStart: true })
        },
        [setLink],
    )

    /* APPROVED → close the old series and start a fresh one for the table.
       `startLinkedGame` is one store write that archives the old game exactly
       like "Nova igra" (`resetSession`), mints a new sessionId, empties the
       names, restores default settings, and consumes `link.pendingStart` —
       that persisted flag is the once-only guard, so reloads and repeated
       status polls cannot wipe a game in progress. It covers both ways to
       become approved (the poll flips a PENDING link; a link created already
       APPROVED) and a reopened app that finds an approved, unstarted link.
       Waits for auth to settle: `signedIn` decides whether the old series is
       queued for upload, and acting on a not-yet-restored session would
       treat a signed-in player as a guest. */
    useEffect(() => {
        if (authLoading || link === null || link.status !== "APPROVED" || !link.pendingStart) return
        startLinkedGame(signedIn)
    }, [authLoading, link, signedIn, startLinkedGame])

    /* The fresh linked game still needs the tournament's agreements. One public
       GET; on failure it is retried every 30 s (and on the next load) until it
       lands — the new game is never wiped again, and `applyTournamentSettings`
       clears `settingsPending` so it applies exactly once. If the link ends
       first, the effect simply stops (the defaults are already in place).
       Applied: target, prolaz/dosta, deal direction, the declarations rule
       (`declarationsEnabled`/`allowBela`: all / belaOnly / off) and the series
       length `rules.matchGames` (default 2) and who deals the next game
       (`rules.nextDealer` → `newGameDealer`). The store marks them
       tournament-owned, so the link ending restores the defaults. */
    const settingsPending = link !== null && link.status === "APPROVED" && !link.pendingStart && link.settingsPending === true
    const tournamentUuid = link?.tournamentUuid ?? ""
    useEffect(() => {
        if (!settingsPending || tournamentUuid === "") return
        let cancelled = false
        const attempt = () => {
            void fetchTournamentDetails(tournamentUuid, { silent: true })
                .then((tournament) => {
                    if (cancelled) return
                    const live = blokActions.read().current?.link
                    if (!live || live.tournamentUuid !== tournamentUuid || !live.settingsPending) return
                    const declarationsRule: BlokDeclarationsRule =
                        tournament.declarationsEnabled === false
                            ? tournament.allowBela === true
                                ? "belaOnly"
                                : "off"
                            : "all"
                    applyTournamentSettings({
                        ...(tournament.targetScore ? { target: tournament.targetScore } : {}),
                        ...(tournament.gameEndRule === "prolaz" || tournament.gameEndRule === "dosta"
                            ? { gameEndRule: tournament.gameEndRule }
                            : {}),
                        ...(tournament.dealDirection === "right" || tournament.dealDirection === "left"
                            ? { dealDirection: tournament.dealDirection }
                            : {}),
                        declarationsRule,
                        seriesTarget: resolveMatchGames(tournament.rules),
                        newGameDealer: resolveNextDealer(tournament.rules) === "WINNER" ? "winner" : "next",
                    })
                    showSuccess(t("blok.link.settingsApplied"))
                })
                .catch(() => {
                    /* offline or a blip: the interval asks again */
                })
        }
        attempt()
        const id = window.setInterval(attempt, 30_000)
        return () => {
            cancelled = true
            window.clearInterval(id)
        }
    }, [settingsPending, tournamentUuid, applyTournamentSettings, t])

    const unlink = useCallback(
        (uuid: string) => {
            // The write token goes with it when there is one: with no account
            // it is the only thing that identifies this phone as the one that
            // asked (BLOK-LINK.md §7.1), and without it the server would have
            // to refuse — leaving the organiser looking at an approved table
            // whose phone has walked away.
            const token = link !== null && link.uuid === uuid ? linkWriteToken(link) : null
            void revokeMyBlokLink(uuid, token).catch(() => { /* already gone, or offline */ })
            clearLink()
        },
        [link, clearLink],
    )

    /* ── SIGN-IN, AND COMING BACK TO FINISH ───────────────────────────────
       The app's own handoff, not a private one: `/prijava?next=<path>`, which
       `RequireAuth` and the axios 401 interceptor both emit and which
       `LoginPage` validates through `pickSafeNext` before navigating back. The
       only thing added here is the action, carried inside that same path. */
    const goSignIn = useCallback(
        (action: string) => {
            navigate(`/prijava?next=${encodeURIComponent(`/blok?${RESUME_PARAM}=${action}`)}`)
        },
        [navigate],
    )

    /* Hand a URL to the OS share sheet where there is one — that is the phone
       lying on the table — and to the clipboard everywhere else. What is shared
       is a LINK now, not a line of text (§5.2): a scoreline pasted into a chat
       is a dead number, while `/blok/z/{token}` opens the whole logbook, deals
       and declarations and all, for somebody who was not at the table. */
    const shareUrl = useCallback(
        async (url: string) => {
            if (isNative) {
                // Inside the Capacitor WebView `navigator.share` is missing
                // (Android) or opens a bare web sheet (iOS), which is how the
                // app used to fall through to the clipboard on the one device
                // that most wants the real sheet. `Share.share` reaches the OS
                // share sheet; a dismissal rejects, same no-op as below. Same
                // branch as pages/tournament/ShareActions.tsx.
                const Share = await nativeShare()
                try {
                    await Share.share({ title: t("blok.title"), url, dialogTitle: t("blok.title") })
                } catch {
                    /* user dismissed the sheet — not an error */
                }
                return
            }
            // `navigator.share` is not in every DOM lib build — narrow through a
            // minimal local shape instead of casting to `any` (same trick as
            // pages/tournament/ShareActions.tsx).
            const nav =
                typeof navigator !== "undefined"
                    ? (navigator as Navigator & {
                        share?: (d: { title: string; url: string }) => Promise<void>
                    })
                    : null
            if (nav?.share) {
                try {
                    await nav.share({ title: t("blok.title"), url })
                } catch {
                    /* user dismissed the sheet — not an error */
                }
                return
            }
            try {
                await navigator.clipboard.writeText(url)
                showSuccess(t("common.clipboard.copied"))
            } catch {
                showError(t("common.clipboard.copyFailed"))
            }
        },
        [t],
    )

    /* ── "Podijeli" — §5.2 ────────────────────────────────────────────────
       Save, then token, then the share sheet. The save is not optional: a link
       to a record that does not exist yet is a 404, and the whole point of the
       link is that it shows what is on the pad right now.

       The token is asked for separately from the record's `uuid` and is never
       derived from it: records exist without their owner ever agreeing to
       publish them, so guessing a `uuid` must reveal nothing. If the save
       already carried a token back, that one is used and no second request is
       made. */
    const shareSeries = useCallback(async () => {
        if (busyRef.current) return
        busyRef.current = true
        setBusy(true)
        try {
            const record = await saveSessionNow(game.sessionId)
            if (record === null) {
                toaster.create({
                    id: "blok-share-empty",
                    type: "info",
                    title: t("blok.share.nothing"),
                    duration: 4000,
                })
                return
            }
            const token = record.shareToken ?? (await createBlokShare(record.uuid))
            if (token === null) {
                showError(t("blok.share.failed"))
                return
            }
            setShare({ sessionId: game.sessionId, uuid: record.uuid, token })
            await shareUrl(blokShareUrl(token))
        } catch {
            showError(t("blok.share.failed"))
        } finally {
            busyRef.current = false
            setBusy(false)
        }
    }, [game.sessionId, setShare, shareUrl, t])

    /**
     * Stop sharing: the token dies, the record on the profile does not.
     *
     * Reached only by turning "Omogući dijeljenje" OFF in "Postavke" (§3.3.3);
     * the menu item this used to hang off is gone. The caller is what enforces
     * the exception — a LINKED series is published for the organiser under this
     * same token (BLOK-LINK.md §6.2) and is never revoked here.
     */
    const unshare = useCallback(async () => {
        if (share === null) return
        try {
            await revokeBlokShare(share.uuid)
        } catch {
            showError(t("blok.share.stopFailed"))
            return
        }
        // The uuid is KEPT: the record is still there and still savable — only
        // the public door closed.
        setShare({ ...share, token: null })
        showSuccess(t("blok.share.stopped"))
    }, [share, setShare, t])

    /* A guest gets sent to sign in and comes back to the same tap. */
    const onShareTap = useCallback(() => {
        if (!signedIn) {
            goSignIn(RESUME_SHARE)
            return
        }
        void shareSeries()
    }, [signedIn, goSignIn, shareSeries])

    /* ── Back from the login page ─────────────────────────────────────────
       The parameter is consumed exactly once and stripped from the URL in the
       same pass — before the action runs, so a reload mid-upload cannot fire a
       second one — and `replace` keeps it out of the back stack. A guest who
       lands here with the parameter (they cancelled the sign-in) simply gets a
       clean `/blok`: no toast, no nagging, which is the rule for everything
       account-shaped in this screen. */
    const resumedRef = useRef(false)
    useEffect(() => {
        if (authLoading || resumedRef.current) return
        const action = searchParams.get(RESUME_PARAM)
        if (action === null) return
        resumedRef.current = true
        navigate("/blok", { replace: true })
        if (!signedIn) return
        if (action === RESUME_SHARE) void shareSeries()
        if (action === RESUME_NEW_GAME) setPending({ kind: "newGame" })
    }, [authLoading, signedIn, searchParams, navigate, shareSeries])

    /* ── "NOVA IGRA" — it CLOSES the series (BLOK-HISTORY.md §2.2, §5.6) ───
       Three lines, and the shape of them is the feature:

         - the local close runs FIRST and unconditionally. It is one
           localStorage write; the screen is empty in the same frame whether
           the phone is on Wi-Fi, on a dying 3G cell, or in a cellar. Nothing
           here is awaited, because a scorepad that waits on a server to clear
           itself is not the scorepad this app promised.
         - `signedIn` decides only whether the series is KEPT for upload. For a
           guest nothing is kept, nothing is queued and not one request leaves
           the device — the one quiet line below is the whole difference, and
           it is a statement, not a login prompt: BLOK.md's "works without an
           account" is not something to nag about at the moment somebody is
           putting their phone away.
         - a game that was never won goes in the bin with everything else, and
           the confirmation said so before this ran (§5.6, `resetSession`).

       The upload itself belongs to `useBlokHistoryUpload`, mounted app-wide by
       `BlokOutbox`, which sees the new `pendingSessions` entry on the very next
       render — this page is a subscriber to the same module store, so that is
       true whether or not the player stays on /blok. A failure there deletes
       nothing and retries; that is why the local half can be unconditional.

       The one thing that has to happen BEFORE a generic close is the final
       score (BLOK-LINK.md §6.1): the same write that closes the series drops
       the link, so afterwards there is nothing left to send from.
       `finalizeBlokLink` is fire-and-forget and no-ops when there is no
       approved link, so this legacy close stays instantaneous offline. The
       completed tournament flow below instead awaits "Spremi i pošalji" and
       resets only after the organiser accepts the result. */
    const onCloseSeries = useCallback((save: boolean) => {
        finalizeBlokLink(link, seriesWins, game.sessionId, signedIn, save && signedIn)
        resetSession(save && signedIn)
        setPending(null)
    }, [link, seriesWins, game.sessionId, resetSession, signedIn])

    const saveAndStartNewGame = useCallback(() => {
        if (!signedIn) {
            setPending(null)
            goSignIn(RESUME_NEW_GAME)
            return
        }
        onCloseSeries(true)
    }, [signedIn, goSignIn, onCloseSeries])

    const linkedSeriesComplete = link?.status === "APPROVED" && seriesWinner !== null

    const saveAndSendLinkedResult = useCallback(async () => {
        if (!linkedSeriesComplete || link === null || busyRef.current) return
        busyRef.current = true
        setBusy(true)
        try {
            await submitFinalBlokLink(link, seriesWins, game.sessionId, signedIn)
            // The tournament series is now recorded. Start a completely clean
            // local scorepad: 0:0 points, 0:0 games, no table link, and the
            // product defaults (1001 / prolaz and the other default rules).
            blokActions.resetSession(signedIn, { fresh: emptyGame() })
            setPending(null)
            showSuccess(t("blok.link.finish.success"))
        } catch {
            // Keep every point, game and the table link in place. The player
            // can retry the same final write when the connection recovers.
            showError(t("blok.link.finish.failed"))
        } finally {
            busyRef.current = false
            setBusy(false)
        }
    }, [linkedSeriesComplete, link, seriesWins, game.sessionId, signedIn, t])

    const confirmPending = useCallback(() => {
        if (!pending) return
        switch (pending.kind) {
            case "deleteRound":
                removeRound(pending.round.id)
                break
            case "deleteGame":
                // Not `newGame()`: that one ARCHIVES, which is the opposite of
                // what "obriši igru" promises. One write, names and target kept.
                discardCurrent()
                break
            case "unlink":
                unlink(pending.uuid)
                break
            case "newGame":
                return
        }
        setPending(null)
    }, [pending, removeRound, discardCurrent, unlink])

    const confirmCopy = useMemo(() => {
        switch (pending?.kind) {
            case "deleteRound":
                return { title: t("blok.round.delete"), body: t("blok.confirm.deleteRound") }
            case "deleteGame":
                return { title: t("blok.menu.delete"), body: t("blok.confirm.deleteGame") }
            case "unlink":
                return { title: t("blok.link.unlink"), body: t("blok.link.confirmUnlink") }
            case "newGame":
                return { title: "", body: "" }
            default:
                return { title: "", body: "" }
        }
    }, [pending, t])

    const newGameDescription = linkedSeriesComplete
        ? t("blok.link.finish.description", { us: seriesWins.us, them: seriesWins.them })
        : filedGames === 0
            ? t("blok.newGame.confirmNothing")
            : t(signedIn ? "blok.newGame.confirmSignedIn" : "blok.newGame.confirmSignedOut", {
                games: tp("blok.newGame.games", filedGames),
            }) + (unfinishedCurrent ? ` ${t("blok.newGame.confirmUnfinished")}` : "")

    /* The two big buttons carry the side NAMES, and a renamed side is the
       whole reason anyone renames one — "Perhaj i G…" defeats the feature.
       So the label wraps to a second line and the type steps down once the
       longer of the two names gets long — the same idea as `BlokHeader`'s
       name label, stepped on the same number but with sizes of its own,
       because these buttons are much wider than a header column. A single
       word too long even for two lines breaks and then clamps with an
       ellipsis; the full name is still spoken (`aria-label`) and still in the
       tooltip. */
    const nameLength = Math.max(names.us.length, names.them.length)
    const actionFontSize =
        nameLength > 18
            ? { base: "sm", md: "xs" }
            : nameLength > 11
                ? { base: "md", md: "sm" }
                : { base: "lg", md: "md" }

    const actionBar = (
        <VStack gap="2" w="100%">
            {/* Optional since 2026-09-08 (BLOK.md §3.3.2), ON by default. The
                bar's height is MEASURED (see `barReserve` above), so dropping
                the strip shrinks the reserve under the deal list by itself —
                there is no constant here to keep in step. */}
            {game.showDealer ? (
                <DealerTracker
                    setup={game.dealer}
                    direction={game.dealDirection}
                    roundCount={game.rounds.length}
                    onChange={setDealerSetup}
                    onDirectionChange={setDealDirection}
                />
            ) : null}
            {/* WHEN THE GAME IS WON THE BAR CHANGES WHAT IT OFFERS
                (2026-09-09, user request).

                MI / VI type the next deal, and once a side has won there is no
                next deal to type — the two things anybody wants are "go back"
                and "go on". They take the same two boxes, in the same two
                places, so the thumb does not have to move: undo where MI was,
                the next game where VI was. It is also what finally makes the
                arrow under the summary point at something. */}
            {winner ? (
                <HStack className="fold-split-actions" gap={{ base: "2.5", md: "3" }} w="100%">
                    <Button
                        flex="1"
                        minW="0"
                        size="lg"
                        h={{ base: "3.5rem", md: "3.25rem" }}
                    css={ACTION_BUTTON_CSS}
                        px={{ base: "2", md: "3" }}
                        fontSize={actionFontSize}
                        fontWeight="bold"
                        lineHeight="1.15"
                        whiteSpace="normal"
                        variant="outline"
                        colorPalette="gray"
                        /* Spelled out rather than left to the recipe
                           (2026-09-09, reported): on the light theme the grey
                           outline all but vanished against the page and the
                           button read as loose text beside a solid one. A
                           panel fill and an explicit border make it a box in
                           both themes. */
                        bg="bg.panel"
                        borderColor="border.emphasized"
                        disabled={game.rounds.length === 0}
                        onClick={undoLast}
                    >
                        <FiRotateCcw />
                        <Box as="span" minW="0" textAlign="center" wordBreak="break-word" lineClamp={2}>
                            {t("blok.round.undoLast")}
                        </Box>
                    </Button>
                    <Button
                        flex="1"
                        minW="0"
                        size="lg"
                        h={{ base: "3.5rem", md: "3.25rem" }}
                    css={ACTION_BUTTON_CSS}
                        px={{ base: "2", md: "3" }}
                        fontSize={actionFontSize}
                        fontWeight="bold"
                        lineHeight="1.15"
                        whiteSpace="normal"
                        colorPalette="brand"
                        onClick={seriesWinner !== null ? () => setPending({ kind: "newGame" }) : newGame}
                    >
                        <Box as="span" minW="0" textAlign="center" wordBreak="break-word" lineClamp={2}>
                            {t(
                                linkedSeriesComplete
                                    ? "blok.link.finish.action"
                                    : seriesWinner !== null
                                        ? "blok.menu.newGame"
                                        : "blok.winner.nextGame",
                            )}
                        </Box>
                        <FiArrowRight />
                    </Button>
                </HStack>
            ) : tablet ? null : (
            /* Not on a tablet: the caller chips at the top of the always-open
               form are this choice (see `TABLET_COLUMNS`). */
            <HStack className="fold-split-actions" gap={{ base: "2.5", md: "3" }} w="100%">
                {BLOK_SIDES.map((side) => (
                    <Button
                    key={side}
                    flex="1"
                    minW="0"
                    size="lg"
                    h={{ base: "3.5rem", md: "3.25rem" }}
                    css={ACTION_BUTTON_CSS}
                    px={{ base: "2", md: "3" }}
                    fontSize={actionFontSize}
                    fontWeight="bold"
                    lineHeight="1.15"
                    // The button recipe is `white-space: nowrap`; without this
                    // the label below can never take a second line.
                    whiteSpace="normal"
                    colorPalette={sidePalette(side)}
                    onClick={() => openAdd(side)}
                    // The face of the button is just the side's name; what it
                    // MEANS is "this side called the next deal", which is the
                    // one fact the two words on it cannot carry on their own.
                    aria-label={t("blok.round.addFor", { side: names[side] })}
                    title={t("blok.round.calledBy", { side: names[side] })}
                >
                    <Box
                        as="span"
                        minW="0"
                        textAlign="center"
                        wordBreak="break-word"
                        lineClamp={2}
                    >
                        {names[side]}
                    </Box>
                    <FiPlus />
                    </Button>
                ))}
            </HStack>
            )}
        </VStack>
    )

    return (
        <>
            <Box
                ref={boardRef}
                className="fold-two-pane-grid"
                display="grid"
                gap={{ base: "3", md: "5" }}
                // STRETCH everywhere: the scrollers are `minmax(0, 1fr)` /
                // `minmax(0, max-content)` tracks and have to fill them.
                // `start` would collapse a row back to its content and there
                // would be nothing to scroll inside.
                alignItems="stretch"
                /* In JS rather than a `[TABLET]` block (2026-10-28): the
                   template must agree with WHICH children are mounted — the
                   entry column exists only when `tablet` does. */
                gridTemplateColumns={tabletop
                    ? TT_COLUMNS
                    : tabletGrid ? TABLET_COLUMNS : foldWide ? RAIL_COLUMNS : { base: "minmax(0, 1fr)", md: RAIL_COLUMNS }}
                // Mobile: two rows — the fixed score card, then everything
                // that scrolls. `minmax(0, 1fr)` (not plain `1fr`) is what
                // lets that row be SHORTER than its content, which is the
                // precondition for the box inside it to scroll at all.
                // Desktop keeps the scoreboard, the buttons and the verdict
                // together in the left rail, because there the history is a
                // column of its own rather than the thing you scroll past.
                /* On md the verdict sits BETWEEN the score and the controls
                   (2026-09-09, user request). It used to come after them, and
                   with the buttons now in the action bar its two arrows —
                   "prethodne partije" up at the score card, "započni novu
                   igru" down at the controls — both pointed the wrong way. */
                gridTemplateAreas={tabletop
                    ? ttAreas(tablet)
                    : tabletGrid ? TABLET_AREAS : foldWide ? RAIL_AREAS : { base: `"head" "list"`, md: RAIL_AREAS }}
                gridTemplateRows={tabletop
                    ? ttRows(chromeBelow)
                    : tabletGrid ? TABLET_ROWS : foldWide ? RAIL_ROWS : { base: "auto minmax(0, 1fr)", md: RAIL_ROWS }}
                // EXACT height, not a minimum, on every shape (2026-10-12):
                // the page must not scroll, only the boxes inside it. `pb` is
                // inside that height (border-box), so on a phone it reserves
                // the fixed action bar's strip at the bottom.
                h={boardHeight}
                /* MEASURED, not assumed. `ACTION_BAR_RESERVE` is a constant
                   guess at the bar's height, and the bar has since grown a
                   second row ("Sljedeći dijeli"), so the guess was too small
                   one day and too big the next — and either way the deal list
                   scrolled by exactly the difference even when everything fit
                   on screen. `barReserve` is the bar's real height plus its
                   offset, updated by a ResizeObserver, with the constant kept
                   only as the value used for the first paint. */
                pb={{ base: barReserve, md: "0" }}
                css={{
                    [SHORT_LANDSCAPE]: {
                        gap: "3",
                        gridTemplateColumns: SL_COLUMNS,
                        gridTemplateAreas: RAIL_AREAS,
                        gridTemplateRows: RAIL_ROWS,
                        pb: "0",
                    },
                    // Fold-wide: the `md` board, no fixed bar (2026-10-29).
                    [FOLD_WIDE]: { gap: "5", pb: "0" },
                    // No fixed bar on a tablet, so nothing to reserve for.
                    [TABLET]: { pb: "0" },
                    // Tabletop: rows carry the gaps; the bar is in flow.
                    [TABLETOP]: { gap: "0", pb: "0" },
                }}
            >
                {/* The score stays under the navbar even if mobile Safari
                    scrolls the document chrome in addition to the intended
                    inner list. The fixed-height mobile grid already keeps it
                    out of that list's scroll flow; sticky also covers the
                    outer document scroll seen on real devices. */}
                <Box
                    gridArea="head"
                    position={{ base: "sticky", md: "relative" }}
                    top={{ base: CONTENT_STICKY_TOP.base, md: "auto" }}
                    zIndex={5}
                    /* In the rail (md+, short landscape) the card is a track
                       of a fixed-height board and nothing scrolls past it, so
                       it is not sticky; if the games panel makes it taller
                       than the rail has room for, it scrolls inside itself
                       and the buttons below it stay where they are. */
                    minH="0"
                    overflowY={{ base: "visible", md: "auto" }}
                    overscrollBehavior="contain"
                    css={{
                        [SHORT_LANDSCAPE]: { position: "relative", top: "auto", overflowY: "auto" },
                        [FOLD_WIDE]: { position: "relative", top: "auto", overflowY: "auto" },
                        [TABLETOP]: { position: "relative", top: "auto", overflowY: "auto" },
                    }}
                >
                    <BlokHeader
                        names={names}
                        totals={totals}
                        target={game.target}
                        seriesTarget={game.seriesTarget}
                        gameEndRule={game.gameEndRule}
                        seriesWins={seriesWins}
                        onRename={(side) => {
                            setRenameFocus(side)
                            setRenameOpen(true)
                        }}
                        /* Top-LEFT, opposite the menu (§5.2). Painted in the
                           brand palette once a link exists, so "is this shared"
                           is answerable at a glance instead of by tapping —
                           and the title says which state it is in, because
                           colour alone must never be the carrier.

                           Offered only while "Omogući dijeljenje" is on
                           (§3.3.3). Off, the corner is simply empty — the card
                           draws nothing at all for an absent slot — rather than
                           holding a disabled button that advertises a feature
                           by refusing it. */
                        share={
                            game.shareEnabled ? (
                                <IconButton
                                    aria-label={t(share?.token ? "blok.share.again" : "blok.share.action")}
                                    title={t(share?.token ? "blok.share.again" : "blok.share.action")}
                                    size="sm"
                                    variant="ghost"
                                    rounded="full"
                                    colorPalette={share?.token ? "brand" : undefined}
                                    color={share?.token ? "brand.fg" : undefined}
                                    loading={busy}
                                    onClick={onShareTap}
                                >
                                    <FiShare2 />
                                </IconButton>
                            ) : null
                        }
                        /* The chevron exists only when there is something
                           behind it: on the first game of a series there are no
                           finished games and a control pointing at an empty
                           panel is worse than no control. */
                        liveLink={
                            liveTournament && (link === null || link.status === "REJECTED" || link.status === "REVOKED") ? (
                                <Button
                                    size="xs"
                                    variant="subtle"
                                    colorPalette="green"
                                    rounded="full"
                                    onClick={() => setLinkOpen(true)}
                                >
                                    <Box as="span" display="inline-flex" animation={`${linkPulse} 1.8s ease-in-out infinite`}>
                                        <FiLink2 />
                                    </Box>
                                    {t("blok.link.liveButton")}
                                </Button>
                            ) : undefined
                        }
                        openGames={gamesOpen}
                        onGamesOpenChange={setGamesOpen}
                        games={
                            visibleSeriesGames.length > 0 ? (
                                <BlokSeriesGames games={visibleSeriesGames} />
                            ) : null
                        }
                        strip={
                            link ? (
                                <BlokLinkStrip
                                    link={link}
                                    usName={names.us}
                                    themName={names.them}
                                    onUnlink={() => setPending({ kind: "unlink", uuid: link.uuid })}
                                    // A dead link has nothing left to lose, so
                                    // dismissing it needs no confirmation.
                                    onDismiss={clearLink}
                                />
                            ) : (
                                /* No link — then, and only then, the blok may
                                   offer the table the player is already sitting
                                   at (BLOK-LINK.md §8). It renders nothing
                                   whenever the offer does not apply, which is
                                   almost always, and makes no request at all
                                   without an account. */
                                <BlokLinkSuggestion
                                    signedIn={signedIn}
                                    sessionId={game.sessionId}
                                    onLinked={handleLinked}
                                />
                            )
                        }
                        menu={
                            <BlokMenu
                                canDelete={game.rounds.length > 0}
                                // Only while a tournament is live (2026-10-03, owner): with none running
                                // there is nothing to link to, so the item is not offered at all.
                                canLink={liveTournament && (link === null || link.status === "REJECTED" || link.status === "REVOKED")}
                                onLink={() => setLinkOpen(true)}
                                canNewGame={canNewGame}
                                onNewGame={() => setPending({ kind: "newGame" })}
                                onTarget={() => setTargetOpen(true)}
                                onDelete={() => setPending({ kind: "deleteGame" })}
                            />
                        }
                    />
                </Box>

                {/* THE ONLY SCROLLER ON A PHONE.
                    On base this is the "list" row: a flex column holding the
                    deals and, once a game is over, the summary under them —
                    BLOK.md §3.1's order, and both of them scroll together
                    (see the file header for why the summary is not pinned).
                    On md+ it becomes `display: contents`, which dissolves the
                    wrapper entirely so its two children go back to being
                    direct items of the page grid and land in their own
                    "list" / "summary" areas. One render tree, two layouts, no
                    duplicated markup. */}
                <Box
                    gridArea="list"
                    minW="0"
                    // Short landscape keeps the phone's flex scroller even
                    // past md: its rail has no room for the verdict, so the
                    // verdict scrolls on the right with (instead of) the deals.
                    display={{ base: "flex", md: "contents" }}
                    // A tablet too (2026-10-28): its left column has one
                    // "list" area for the history AND the verdict, exactly
                    // like a phone, so the wrapper is the scroller again.
                    css={{
                        [SHORT_LANDSCAPE]: { display: "flex" },
                        [FOLD_WIDE]: { display: "contents" },
                        [TABLET]: { display: "flex" },
                        [TABLETOP]: { display: "flex" },
                    }}
                    flexDirection="column"
                    gap="3"
                    minH="0"
                    overflowY="auto"
                    overflowX="hidden"
                    // A flick past the end of the deals must not start
                    // dragging the document (or the PWA's pull-to-refresh)
                    // behind it.
                    overscrollBehavior="contain"
                >
                    {/* `flexShrink="0"` so the two of them stack to their full
                        height and the wrapper scrolls, instead of the flex
                        column squeezing them to fit. A no-op on md, where
                        these are grid items. */}
                    <Box
                        gridArea="list"
                        minW="0"
                        flexShrink="0"
                        /* On md+ this IS the history column (its wrapper is
                           `display: contents` there), so it is the scroller. */
                        minH={{ base: "auto", md: "0" }}
                        overflowY={{ base: "visible", md: "auto" }}
                        overscrollBehavior={{ md: "contain" }}
                        css={{
                            [SHORT_LANDSCAPE]: { minH: "auto", overflowY: "visible" },
                            [FOLD_WIDE]: { minH: "0", overflowY: "auto", overscrollBehavior: "contain" },
                            [TABLET]: { minH: "auto", overflowY: "visible" },
                            [TABLETOP]: { minH: "auto", overflowY: "visible", overscrollBehavior: "auto" },
                        }}
                    >
                        {/* THE OUTBOX, SAID ONCE AND QUIETLY.

                            Two facts, at most two lines, at the top of the deal
                            list — where the eye already is and where nothing
                            has to move to make room. Not a toast: a toast is an
                            event, and "still waiting" is a state that can last
                            three days; not a banner either, because the thing
                            it describes needs no decision from anybody.

                            It lives HERE rather than in `BlokSeriesGames` (its
                            old home), which is behind the chevron AND only
                            rendered once the series has a finished game — so
                            immediately after "Nova igra", the one moment the
                            queue is guaranteed to be full, the line could not
                            be seen at all.

                            The second line is the one nobody wants to write:
                            the server refused those series for good, they are
                            not being retried, and their games are still on this
                            phone. Saying so is the alternative to a spinner
                            that never ends or an evening that quietly
                            evaporates. */}
                        {pendingSessions.length > 0 ? (
                            <Text fontSize="xs" /* was 2xs (10px) — 2026-10-14, HIG review */ color="fg.muted" mb="2">
                                {tp("blok.archive.pending", pendingSessions.length)}
                            </Text>
                        ) : null}
                        {rejectedSessions.length > 0 ? (
                            <Text fontSize="xs" /* was 2xs (10px) — 2026-10-14, HIG review */ color="orange.fg" mb="2">
                                {tp("blok.archive.rejected", rejectedSessions.length)}
                            </Text>
                        ) : null}
                        {!winner ? (
                            <RoundsList
                                rounds={game.rounds}
                                outcomes={perRound}
                                names={names}
                                target={game.target}
                                onEdit={(round) => setEntry({ mode: "edit", round })}
                                onDelete={(round) => setPending({ kind: "deleteRound", round })}
                            />
                        ) : null}
                    </Box>

                    {winner ? (
                        /* THE CARD FILLS WHAT IS LEFT (2026-09-09, user
                           request). Content-sized, it ended halfway up the
                           screen with a field of empty page under it, and the
                           "započni novu igru" arrow pointed into that nothing
                           instead of at the buttons in the bar. `flex="1"`
                           here plus `h="100%"` inside stretches it to the
                           floor of the scroller — which is exactly where the
                           action bar begins — so the arrow lands on the thing
                           it names and nothing has to scroll to see it.
                           `minH="0"` keeps the flex child able to shrink on a
                           short phone rather than forcing the scrollbar back. */
                        /* `1 0 auto` (2026-10-12): it still grows to the
                           floor, but never squeezes BELOW its content — on a
                           short screen the card used to shrink and its last
                           rows spilled out through its own border; now the
                           scroller scrolls instead. On md+ it is the rail's
                           middle track and scrolls inside itself. */
                        <Box
                            gridArea="summary"
                            flex="1 0 auto"
                            minH={{ base: "auto", md: "0" }}
                            overflowY={{ base: "visible", md: "auto" }}
                            display="flex"
                            css={{
                                [SHORT_LANDSCAPE]: { minH: "auto", overflowY: "visible" },
                                [FOLD_WIDE]: { minH: "0", overflowY: "auto" },
                                [TABLET]: { minH: "auto", overflowY: "visible" },
                                [TABLETOP]: { minH: "auto", overflowY: "visible" },
                            }}
                        >
                            <BlokSummary
                                winner={winner}
                                names={names}
                                totals={totals}
                                declarations={declarations}
                                stiglje={stiglje}
                                seriesWinner={seriesWinner}
                                linked={link?.status === "APPROVED"}
                                /* The score card above just grew by three
                                   rows; this gives the height back so the
                                   whole screen still fits without scrolling. */
                                compact={gamesOpen}
                                /* The same list the score card's chevron
                                   opens, so the arrow can only point up at
                                   something that is actually there. */
                                reviewableGames={visibleSeriesGames.length}
                            />
                        </Box>
                    ) : null}
                </Box>

                {tablet ? (
                    /* THE ENTRY COLUMN (2026-10-28, owner — see
                       `TABLET_COLUMNS`): the dealer strip, then the form
                       filling the rest; after a win the Undo / Next game
                       pair takes the strip's row and the form is gone — a
                       finished game takes no more deals. The bar is skipped
                       entirely when it would be empty, so the panel starts
                       at the top of the column. */
                    <Box
                        gridArea="entry"
                        minW="0"
                        minH="0"
                        display="flex"
                        flexDirection="column"
                        gap="3"
                    >
                        {!winner ? (
                            <EntryPanel
                                formKey={`${inlineEntry.mode}:${inlineEntry.mode === "edit" ? inlineEntry.round.id : "new"}:${formEpoch}`}
                                caller={inlineEntry.mode === "edit" ? inlineEntry.round.caller : inlineEntry.caller}
                                names={game.names}
                                target={game.target}
                                declarationsRule={game.declarationsRule}
                                initial={inlineEntry.mode === "edit" ? inlineEntry.round : null}
                                onCancel={closeEntry}
                                onSave={onEntrySave}
                                onDelete={inlineEntry.mode === "edit" ? onEntryDelete : undefined}
                            />
                        ) : null}
                        {/* "Dijeli sljedeći" UNDER the pad (2026-10-29, owner: "imalo
                            bi više smisla da piše dolje") — it is about the deal
                            after the one being typed. */}
                        {game.showDealer || winner ? actionBar : null}
                    </Box>
                ) : (
                    /* Desktop: the same buttons, in flow, in the scoreboard rail.
                       Hidden on base, where the fixed bar below takes over. */
                    <Box
                        gridArea="actions"
                        display={{ base: "none", md: "block" }}
                        css={{
                            [SHORT_LANDSCAPE]: { display: "block" },
                            [FOLD_WIDE]: { display: "block" },
                            // Tabletop: the bottom segment, centred.
                            [TABLETOP]: { display: "flex", flexDirection: "column", justifyContent: "center", minH: "0" },
                        }}
                    >
                        {actionBar}
                    </Box>
                )}
            </Box>

            {/* Mobile: the painted surface reaches the screen edge. Its
                internal bottom padding clears the home indicator and keeps
                the controls at the same comfortable height. */}
            <Box
                className="fold-mobile-action-bar"
                display={{ base: keyboardOpen ? "none" : "block", md: "none" }}
                // A phone on its side has the buttons in the rail instead;
                // a tablet has the form itself (and is past `md` anyway —
                // this covers the dev override in a narrow window).
                css={{
                    [SHORT_LANDSCAPE]: { display: "none" },
                    [FOLD_WIDE]: { display: "none" },
                    [TABLET]: { display: "none" },
                    [TABLETOP]: { display: "none" },
                    paddingBottom: `calc(var(--chakra-spacing-3) + ${ACTION_BAR_GAP} + var(--safe-bottom))`,
                    paddingInlineStart: "max(var(--chakra-spacing-3), var(--safe-left))",
                    paddingInlineEnd: "max(var(--chakra-spacing-3), var(--safe-right))",
                }}
                ref={actionBarRef}
                position="fixed"
                left="0"
                right="0"
                bottom={ACTION_BAR_BOTTOM}
                zIndex={940}
                layerStyle="glass.bar"
                borderTopWidth="1px"
                borderColor="border.glass"
                boxShadow="sticky"
                px="3"
                pt="2.5"
            >
                {actionBar}
            </Box>

            <BelotCelebration suit={celebrateBelot} onDone={stopCelebrating} />

            {/* Never beside the tablet's inline panel: two forms would be two
                keyboard listeners and two places for the same deal. */}
            {!tablet ? (
                <RoundEntrySheet
                    open={liveEntry.mode !== "closed"}
                    caller={liveEntry.mode === "edit" ? liveEntry.round.caller : liveEntry.mode === "add" ? liveEntry.caller : "us"}
                    names={game.names}
                    // A belot is worth THIS game's target, so the sheet has to know
                    // it to draw the Σ it is about to save (BLOK.md §1.2).
                    target={game.target}
                    declarationsRule={game.declarationsRule}
                    initial={liveEntry.mode === "edit" ? liveEntry.round : null}
                    onCancel={closeEntry}
                    onSave={onEntrySave}
                    // Only when editing an existing deal — adding one has nothing
                    // to delete yet.
                    onDelete={liveEntry.mode === "edit" ? onEntryDelete : undefined}
                />
            ) : null}

            <RenameDialog
                open={renameOpen}
                names={game.names}
                focusSide={renameFocus}
                onCancel={() => setRenameOpen(false)}
                onSave={(next) => {
                    for (const side of BLOK_SIDES) {
                        if (next[side] !== game.names[side]) rename(side, next[side])
                    }
                    setRenameOpen(false)
                }}
            />

            {/* One dialog, six settings: the points target, how a single game
                ends ("dosta" / "prolaz"), how many won games take the series,
                whether the "Sljedeći dijeli" strip shows, which way the deal
                goes round the table, and whether this blok offers sharing at
                all. All six are written on the CURRENT game, and all six are
                then inherited by every following game of the session — see
                `store.ts`. */}
            <TargetDialog
                open={targetOpen}
                target={game.target}
                seriesTarget={game.seriesTarget}
                gameEndRule={game.gameEndRule}
                showDealer={game.showDealer}
                newGameDealer={game.newGameDealer}
                dealDirection={game.dealDirection}
                shareEnabled={game.shareEnabled}
                // Drives one sentence only: the record of a linked table stays
                // public whatever the switch says (BLOK-LINK.md §6.2).
                linked={link !== null}
                onClose={() => setTargetOpen(false)}
                /* SAVED ON THE TAP, not on a button (2026-09-09, user
                   request). The dialog has no "Spremi": every control writes
                   through here the moment it is touched, and the X is only a
                   way out of a screen whose work is already done.

                   That is safe here because the blok's store IS the save —
                   `localStorage`, synchronously, with no network in the path.
                   A phone with no signal keeps every setting; the series is
                   pushed to the profile later by the outbox
                   (`useBlokHistoryUpload`) and to a linked table by
                   `useBlokLinkSync`, exactly as the deals already are. */
                onChange={(next) => {
                    if (next.target !== undefined) setTarget(next.target)
                    if (next.seriesTarget !== undefined) setSeriesTarget(next.seriesTarget)
                    if (next.gameEndRule !== undefined) setGameEndRule(next.gameEndRule)
                    if (next.showDealer !== undefined) setShowDealer(next.showDealer)
                    // Through the store rather than as a plain field write: it
                    // is the one setting here whose change can move something
                    // else (who deals now), and `setDealDirection` is where
                    // that decision lives — BLOK.md §3.3.2.
                    if (next.dealDirection !== undefined) setDealDirection(next.dealDirection)
                    // Only read when the NEXT game is built, so unlike the
                    // direction it has no sequence to re-derive here.
                    if (next.newGameDealer !== undefined) setNewGameDealer(next.newGameDealer)
                    if (next.shareEnabled !== undefined) {
                        setShareEnabled(next.shareEnabled)
                        /* TURNING SHARING OFF REVOKES THE TOKEN — with ONE
                           exception, and it is the whole reason this is a
                           condition rather than a line (§3.3.3).

                           A series linked to a tournament table is published
                           for the organiser under this very token
                           (BLOK-LINK.md §6.2): the bracket's "vidi zapisnik"
                           is `/blok/z/{token}`, the same string. Revoking it
                           here would break a link the player agreed to when
                           they asked for the table, and would break it for
                           somebody who is not even in this room. So a live
                           `game.link` spares the token; the switch then only
                           hides the button, and the dialog says so. */
                        if (!next.shareEnabled && share?.token != null && link === null) {
                            void unshare()
                        }
                    }
                }}
            />

            <BlokLinkDialog
                open={linkOpen}
                signedIn={signedIn}
                sessionId={game.sessionId}
                onClose={() => setLinkOpen(false)}
                onLinked={handleLinked}
            />

            <ConfirmDialog
                open={pending !== null && pending.kind !== "newGame"}
                title={confirmCopy.title}
                description={confirmCopy.body}
                /* Red for the ones that only take something away. "Nova igra"
                   SAVES before it clears (§5.6), and a red button on the action
                   that files an evening would be telling the player the
                   opposite of what it does — the sentence above it is what
                   carries the consequence there. */
                destructive={pending?.kind !== "newGame"}
                confirmLabel={
                    pending?.kind === "unlink"
                        ? t("blok.link.unlink")
                        : pending?.kind === "newGame"
                            ? t("blok.menu.newGame")
                            : t("common.delete")
                }
                onConfirm={confirmPending}
                onCancel={() => setPending(null)}
            />

            <Dialog.Root
                open={pending?.kind === "newGame"}
                onOpenChange={(event) => { if (!event.open) setPending(null) }}
                placement="center"
                role="alertdialog"
            >
                <Portal>
                    <Dialog.Backdrop />
                    <Dialog.Positioner>
                        <Dialog.Content maxW={{ base: "calc(100% - 2rem)", md: "md" }} rounded="2xl">
                            <Dialog.Header pb="2">
                                <HStack justify="space-between" align="center" w="full" gap="3">
                                    <Dialog.Title>
                                        {t(linkedSeriesComplete ? "blok.link.finish.title" : "blok.menu.newGame")}
                                    </Dialog.Title>
                                    <Dialog.CloseTrigger asChild>
                                        <IconButton
                                            aria-label={t("common.close")}
                                            variant="ghost"
                                            size="sm"
                                            flexShrink={0}
                                        >
                                            <FiX />
                                        </IconButton>
                                    </Dialog.CloseTrigger>
                                </HStack>
                            </Dialog.Header>
                            <Dialog.Body pt="1" pb="5">
                                <Dialog.Description color="fg.muted" lineHeight="1.55">
                                    {newGameDescription}
                                </Dialog.Description>
                            </Dialog.Body>
                            <Dialog.Footer pt="0">
                                <VStack gap="3" w="full">
                                    <Button
                                        w="full"
                                        minH="3.5rem"
                                        size="lg"
                                        colorPalette="brand"
                                        disabled={filedGames === 0}
                                        loading={busy}
                                        onClick={linkedSeriesComplete ? saveAndSendLinkedResult : saveAndStartNewGame}
                                    >
                                        <FiSave />
                                        {t(linkedSeriesComplete ? "blok.link.finish.action" : "blok.newGame.saveAndContinue")}
                                    </Button>
                                    {!linkedSeriesComplete ? (
                                        <Button
                                            w="full"
                                            minH="3.5rem"
                                            size="lg"
                                            variant="outline"
                                            colorPalette="gray"
                                            bg="bg.panel"
                                            borderColor="border.emphasized"
                                            onClick={() => onCloseSeries(false)}
                                        >
                                            {t("blok.newGame.continueWithoutSaving")}
                                            <FiArrowRight />
                                        </Button>
                                    ) : null}
                                </VStack>
                            </Dialog.Footer>
                        </Dialog.Content>
                    </Dialog.Positioner>
                </Portal>
            </Dialog.Root>
        </>
    )
}
