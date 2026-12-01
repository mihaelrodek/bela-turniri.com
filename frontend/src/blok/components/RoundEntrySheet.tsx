import { useEffect, useState } from "react"
import { Drawer, Portal } from "@chakra-ui/react"
import { BottomSheet, SheetFallback } from "../../components/sheet/AdaptiveSheet"
import { usePhoneSheet } from "../../components/sheet/usePhoneSheet"
import { useShortLandscape } from "../../hooks/useShortLandscape"
import type { BlokDeclarationsRule, BlokRound, BlokSide } from "../types"
import EntryForm from "./EntryForm"
import { LANDSCAPE_CLASS, STEP_VARS, stepFor } from "./entryLayout"

/* ──────────────────────────────────────────────────────────────────────────
   RoundEntrySheet — the "upis podjele" bottom sheet (BLOK.md §3.2).

   One screen, one thumb. Top to bottom it is: the two side cards (what you
   are about to write down), the zvanja block, the trump picker, and the pad.
   The cards and the pad are PINNED — only the middle scrolls — because the
   two of them are the loop the person at the table is actually in: tap a
   digit, look up, check the number.

   ── Why the fall is rendered, not just saved ──────────────────────────────
   The one thing a paper blok cannot do is tell you the caller went down. So
   this sheet shows the deal AFTER the pad rule, live: the moment the entered
   points make `C > O` false, the caller's Σ drops to 0, it gets the PAD mark,
   and the opponent's Σ jumps to the whole deal. That is the feature. It is
   also why the arithmetic is NOT in this file — `scoreManualDeal` in
   `@bela/engine` (BLOK.md §5, tested there) computes both what is shown and
   what is saved, so the preview and the stored round cannot disagree.

   ── Belot: the deal that is not played — ADDED 2026-09-08 ─────────────────
   The `Štiglja` control is now two halves, `Štiglja` and `Belot` (BLOK.md
   §1.2) — and since 2026-09-08 those two halves share ONE cell of the
   declarations grid, so the block is 3 × 2 and the pair no longer takes a row
   of its own (`DeclarationChips`, where the type-size trade is spelled out).
   A belot is eight cards of one suit: the hand is never played and the
   side that showed it takes the GAME, so the sheet fixes the card points at
   0/0, disables the pad and the declaration buttons, and shows the game's
   TARGET as that side's Σ — 1001 on the default game, 501 on a game to 501,
   which is why `target` is a prop here at all. Štiglja and belot clear each
   other: `scoreManualDeal` refuses a deal carrying both, and it is right to.

   ── One number, two cards ─────────────────────────────────────────────────
   Only ONE card-points number is ever typed. The other side is `162 − x` by
   definition (252/0 with a štiglja), so the sheet keeps a single string of
   digits plus which side it belongs to. Tapping the other card moves the
   entry there and seeds it with the value that side was already showing; the
   next digit REPLACES that seed rather than appending to it (`pristine`),
   which is how a calculator behaves and is the only reading that does not
   silently produce "725" from a tap and a keystroke.

   ── State lives in `EntryForm` (its own file since 2026-10-28), not here ──
   The form is `lazyMount`/`unmountOnExit` under the drawer, so every open
   mounts it fresh and `useState` initialisers ARE the reset. No effect has to
   watch `open`/`initial` and copy props into state, which is where this kind
   of component usually grows its stale-value bugs. `handleClear` (the Očisti
   key) is the same initialisers written out once more — see it there. The
   same form is hosted inline by `EntryPanel` on a tablet (BLOK.md §3.1), and
   the fit steps / class names both hosts share live in `entryLayout.ts`.

   ── Deleting the deal from in here ────────────────────────────────────────
   `onDelete` is passed only when `initial` is set, i.e. only while editing an
   existing deal, and it renders a trash action in the footer. The deal list
   also offers a long-press shortcut on the row, but a long-press has no
   keyboard and no screen-reader equivalent, so this button is the accessible
   route and not a duplicate.

   THE CONFIRMATION IS OWNED HERE, OVER THE OPEN SHEET — FIXED 2026-09-08.
   It used to close the sheet and hand the intent to the page's own
   ConfirmDialog, which meant tapping "Odustani" on that dialog threw the
   person out of the deal they were editing: the cancel button undid their
   edit session instead of undoing the delete. So the sheet renders its own
   `ConfirmDialog` (never `confirm()` — project rule) and calls `onDelete()`
   only once the user has confirmed; `onDelete` therefore now means "already
   confirmed, just delete".

   Nesting a Dialog inside a Drawer is safe in Chakra v3 and this is why:
   both are the SAME Ark/zag dialog machine, so opening the confirm pushes it
   onto the shared dismissable layer stack above the drawer. That stack does
   three things we depend on. (1) It writes `--layer-index: 1` on the confirm
   and the dialog recipe's z-index is `calc(zIndex.modal + var(--layer-index))`
   — so the confirm paints above the drawer, whose recipe is a flat
   `zIndex.modal`, without anyone hard-coding a number. (2) Escape is handled
   `if (!layerStack.isTopMost(node)) return`, so it dismisses only the confirm
   and leaves the sheet standing. (3) The drawer's interact-outside excludes
   targets `isInNestedLayer`, and every layer below a pointer-blocking one
   gets `pointer-events: none`, so neither the confirm's backdrop nor its
   buttons can close the drawer underneath.
   ────────────────────────────────────────────────────────────────────── */

/** The phone sheet's own chrome: the 20 px grabber row plus the 8 px of page
 *  left above the sheet (2026-10-14, design review). */
const SHEET_CHROME_PX = 28

/** Left-pane gutters: the notch side gets the safe-area inset, the inner edge
 *  (next to the pad) only a small gap. */
const LEFT_PANE = {
    paddingInlineStart: "max(var(--chakra-spacing-4), var(--safe-left))",
    paddingInlineEnd: "var(--chakra-spacing-2)",
}

const LANDSCAPE_CSS = {
    ...STEP_VARS.xs,
    "--blok-entry-control-h": "44px",
    "--blok-card-fs": "28px",
    "--blok-key-gap": "6px",
    "--blok-btn-mt": "8px",
    "--blok-foot-pb": "10px",
    "--blok-body-py": "10px",
    /* Four rows of keys + gaps + the 44 px button row + paddings fill the
       height; whatever is left is shared by the keys, between the xs size and
       the roomy one. */
    "--blok-key-h": "clamp(36px, calc((100dvh - 100px - var(--safe-bottom)) / 4), 60px)",
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
    gridTemplateRows: "auto auto minmax(0, 1fr)",
    overflow: "hidden",
    [`& > .${LANDSCAPE_CLASS.header}`]: { gridColumn: "1", gridRow: "1", ...LEFT_PANE },
    [`& > .${LANDSCAPE_CLASS.cards}`]: { gridColumn: "1", gridRow: "2", ...LEFT_PANE },
    [`& > .${LANDSCAPE_CLASS.body}`]: {
        gridColumn: "1",
        gridRow: "3",
        minHeight: "0",
        overflowY: "auto",
        overscrollBehavior: "contain",
        ...LEFT_PANE,
    },
    [`& > .${LANDSCAPE_CLASS.footer}`]: {
        gridColumn: "2",
        gridRow: "1 / -1",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        minHeight: "0",
        overflowY: "auto",
        paddingTop: "calc(var(--blok-body-py) + var(--safe-top))",
        paddingInlineStart: "var(--chakra-spacing-2)",
        borderInlineStartWidth: "1px",
        borderColor: "border.subtle",
    },
}

/** Visible height in CSS px, live (toolbar show/hide, rotation, resize). */
function useVisibleHeight(): number {
    const read = () => {
        if (typeof window === "undefined") return 900
        const full = Math.round(window.visualViewport?.height ?? window.innerHeight)
        // Tabletop posture (2026-10-29, owner; docs/FOLDABLES.md §4): the
        // sheet is pinned to the BOTTOM segment (foldable.css), so the fit
        // step must be picked from that half, not the whole screen.
        const root = document.documentElement
        if (root.dataset.foldState === "half-opened" && root.dataset.foldOrientation === "horizontal") {
            const endTop = Number.parseFloat(root.style.getPropertyValue("--fold-segment-end-top")) || 0
            if (endTop > 0 && endTop < full) return full - endTop
        }
        return full
    }
    const [height, setHeight] = useState(read)
    useEffect(() => {
        const update = () => setHeight(read())
        update()
        const vv = window.visualViewport
        vv?.addEventListener("resize", update)
        window.addEventListener("resize", update)
        window.addEventListener("orientationchange", update)
        const posture = new MutationObserver(update)
        posture.observe(document.documentElement, { attributes: true, attributeFilter: ["data-fold-state", "data-fold-orientation", "style"] })
        return () => {
            vv?.removeEventListener("resize", update)
            window.removeEventListener("resize", update)
            window.removeEventListener("orientationchange", update)
            posture.disconnect()
        }
    }, [])
    return height
}

export default function RoundEntrySheet({
    open,
    caller,
    names,
    target,
    initial,
    onCancel,
    onSave,
    onDelete,
    declarationsRule = "all",
}: {
    open: boolean
    /** Who called this deal, as the sheet was OPENED — the "MI +" / "VI +"
     *  button for a new deal, the stored `caller` when editing one. It only
     *  seeds the toggle in the header; from there the user owns it. */
    caller: BlokSide
    names: Record<BlokSide, string>
    /** The game's points target — what a belot awards (BLOK.md §1.2). Read
     *  only on a belot deal, but always passed: the sheet does not get to
     *  guess 1001 on a game played to 501. */
    target: number
    /** An existing round when editing, `null` when adding. */
    initial: BlokRound | null
    onCancel: () => void
    onSave: (round: Omit<BlokRound, "id">) => void
    /** Provided only when editing an existing deal. Renders the delete action
     *  in the footer. Called ONLY after the user confirmed in the sheet's own
     *  ConfirmDialog — it means "delete now", not "ask about deleting". */
    onDelete?: () => void
    /** Which declarations the table plays with (2026-10-03): "all", "belaOnly"
     *  (only the 20) or "off" (no Zvanja section). Offering only — scoring of
     *  what is already in a deal is untouched. */
    declarationsRule?: BlokDeclarationsRule
}) {
    const landscape = useShortLandscape()
    /* A real bottom sheet on a portrait phone (2026-10-14, design review,
       Faza 2): a grabber, swipe down = Odustani, in and out through the
       bottom edge — and ONLY the grabber drags (`contentDraggable={false}`),
       so a swipe across the pad can never throw away the typed points
       (motion-review F4). It stops short of the status bar like every iOS
       sheet; the grabber row and that gap (~28 px) come off the height the
       fit steps below measure, so the pad still sizes itself to what is
       really there. A phone on its side and every ≥ sm screen keep the
       Chakra drawer exactly as it was. `DESIGN.nativeSheets` off → as before. */
    const phoneSheet = usePhoneSheet() && !landscape
    const step = stepFor(useVisibleHeight() - (phoneSheet ? SHEET_CHROME_PX : 0))
    const form = (
        <EntryForm
            caller={caller}
            names={names}
            target={target}
            initial={initial}
            onCancel={onCancel}
            onSave={onSave}
            onDelete={onDelete}
            declarationsRule={declarationsRule}
        />
    )
    if (phoneSheet) {
        return (
            <BottomSheet
                kind="drawer"
                open={open}
                // Backdrop tap, Escape and a swipe down all mean Odustani.
                onOpenChange={(next) => { if (!next) onCancel() }}
                contentDraggable={false}
                contentProps={{
                    h: "calc(100dvh - var(--safe-top) - 8px)",
                    // The footer pays for the home indicator itself (below).
                    pb: "0",
                    "data-step": step,
                    css: {
                        ...STEP_VARS[step],
                        ...(step === "xxs"
                            ? { overflowY: "auto", "& [data-part='body']": { flex: "none", overflow: "visible" } }
                            : {}),
                    },
                }}
            >
                {form}
            </BottomSheet>
        )
    }
    return (
        <Drawer.Root
            open={open}
            placement="bottom"
            lazyMount
            unmountOnExit
            onOpenChange={(details) => {
                // Backdrop click and Escape both land here; the sheet has no
                // draft worth keeping, so they mean the same thing as Odustani.
                if (!details.open) onCancel()
            }}
        >
            <Portal>
                <Drawer.Backdrop backdropFilter="blur(4px)" />
                <Drawer.Positioner>
                    <Drawer.Content
                        /* The drawer recipe is NOT in system.ts's glass
                           slot-recipe overrides (dialog/menu/popover are), and
                           its stock `bg.panel` is 61% translucent with no blur
                           — the page would read straight through the scores.
                           The layer style is the same treatment every dialog
                           in the app already gets. */
                        layerStyle="glass.panel"
                        h={landscape ? "100dvh" : { base: "100dvh", md: "auto" }}
                        maxH="100dvh"
                        maxW={landscape ? "100%" : { base: "100%", md: "520px" }}
                        mx="auto"
                        roundedTop={landscape ? "0" : { base: "0", md: "l3" }}
                        data-step={landscape ? "landscape" : step}
                        css={
                            landscape
                                ? LANDSCAPE_CSS
                                : {
                                      ...STEP_VARS[step],
                                      // Too short for pinned cards + pad and not
                                      // landscape (a split-screen window): the
                                      // sheet scrolls as one.
                                      ...(step === "xxs"
                                          ? { overflowY: "auto", "& [data-part='body']": { flex: "none", overflow: "visible" } }
                                          : {}),
                                  }
                        }
                    >
                        <SheetFallback kind="drawer">{form}</SheetFallback>
                    </Drawer.Content>
                </Drawer.Positioner>
            </Portal>
        </Drawer.Root>
    )
}

