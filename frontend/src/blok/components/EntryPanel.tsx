import { useLayoutEffect, useRef, useState } from "react"
import { Box } from "@chakra-ui/react"
import { SheetInline } from "../../components/sheet/AdaptiveSheet"
import { useTranslation } from "../../i18n"
import type { BlokDeclarationsRule, BlokRound, BlokSide } from "../types"
import EntryForm from "./EntryForm"
import { STEP_VARS, type SheetStep } from "./entryLayout"

/* ──────────────────────────────────────────────────────────────────────────
   EntryPanel — the deal-entry form, always on screen (2026-10-28, owner:
   "s jedne strane rezultati, s druge trenutni upis runde"; BLOK.md §3.1).

   On a tablet the pad does not pop up over the list: it IS the right-hand
   column of the board, an opaque card in the flow of the page (in-flow
   material is `bg.panel`, never glass — DESIGN-PRINCIPLES §5), and the same
   `EntryForm` the sheet shows on a phone renders inside it under
   `SheetInline`, so there is no dialog, no backdrop and no Escape to
   depend on.

   ── Fresh after every deal ────────────────────────────────────────────────
   The form's `useState` initialisers are its reset (EntryForm's header
   note), and the sheet gets them for free by unmounting. Here the page
   passes `formKey` — `<mode>:<round id | new>:<epoch>` — and bumps the epoch
   after Spremi, Odustani and a delete, so the form remounts exactly when
   the sheet would have closed. The key deliberately does NOT carry the
   seeded caller: the page derives it from the dealer strip, and a tap on
   that strip mid-deal must not wipe the typed points.

   ── Sized to the height that is really there ──────────────────────────────
   The card is content-sized (the keypad follows the trump row — a card
   stretched to the column left a hole between them), but it may never be
   taller than the room its column has below the dealer strip: that room is
   measured (column bottom − card top) and a ResizeObserver turns it into
   one of the sheet's own fit steps (`STEP_VARS` — keys, controls, gaps,
   paddings); `flex: 0 1 auto` + `minH: 0` let it shrink and scroll inside
   when even the smallest step does not fit. The thresholds
   sit lower than `stepFor`'s: the sheet keeps slack for a browser toolbar
   that may still drop in, while this height is measured and final, so each
   step starts just above what that step's content needs (xl ≈ 800 px with
   the edit heading). The keys stay at 56 px on every iPad either way up;
   a short Android tablet on its side steps down rather than scrolling the
   pad out of reach. Below `xxs` the whole card scrolls, as the sheet does.
   ────────────────────────────────────────────────────────────────────── */

function panelStepFor(height: number): SheetStep {
    if (height >= 840) return "xl"
    if (height >= 740) return "lg"
    if (height >= 670) return "md"
    if (height >= 600) return "sm"
    if (height >= 480) return "xs"
    return "xxs"
}

export default function EntryPanel({
    formKey,
    caller,
    names,
    target,
    initial,
    onCancel,
    onSave,
    onDelete,
    declarationsRule,
}: {
    /** Changes whenever the form must start over — see the header note. */
    formKey: string
    caller: BlokSide
    names: Record<BlokSide, string>
    target: number
    initial: BlokRound | null
    onCancel: () => void
    onSave: (round: Omit<BlokRound, "id">) => void
    onDelete?: () => void
    declarationsRule: BlokDeclarationsRule
}) {
    const { t } = useTranslation()
    const ref = useRef<HTMLDivElement | null>(null)
    const [step, setStep] = useState<SheetStep>("xl")
    useLayoutEffect(() => {
        const el = ref.current
        if (!el || typeof ResizeObserver === "undefined") return
        const column = el.parentElement
        const apply = () => {
            const top = el.getBoundingClientRect().top
            const bottom = (column ?? el).getBoundingClientRect().bottom
            const next = panelStepFor(bottom - top)
            setStep((prev) => (prev === next ? prev : next))
        }
        apply()
        const observer = new ResizeObserver(apply)
        observer.observe(el)
        if (column) observer.observe(column)
        return () => observer.disconnect()
    }, [])

    return (
        <Box
            ref={ref}
            flex="0 1 auto"
            minH="0"
            minW="0"
            display="flex"
            flexDirection="column"
            overflow="hidden"
            bg="bg.panel"
            rounded="l3"
            borderWidth="1px"
            borderColor="border.subtle"
            shadow="sm"
            data-step={step}
            css={{
                ...STEP_VARS[step],
                // The card touches no screen edge, so the form's safe-area
                // terms (home indicator under the footer, cutouts beside the
                // gutters) are zero inside it.
                "--safe-bottom": "0px",
                "--safe-left": "0px",
                "--safe-right": "0px",
                ...(step === "xxs"
                    ? { overflowY: "auto", "& [data-part='body']": { flex: "none", overflow: "visible" } }
                    : {}),
            }}
        >
            <SheetInline kind="drawer">
                <EntryForm
                    key={formKey}
                    caller={caller}
                    names={names}
                    target={target}
                    initial={initial}
                    onCancel={onCancel}
                    onSave={onSave}
                    onDelete={onDelete}
                    declarationsRule={declarationsRule}
                    // The list's row tooltip already calls this "Uredi podjelu";
                    // the panel says the same while that deal is loaded.
                    heading={initial ? t("blok.round.edit") : undefined}
                />
            </SheetInline>
        </Box>
    )
}
