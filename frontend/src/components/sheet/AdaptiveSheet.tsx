import { createContext, useContext } from "react"
import type { ReactNode } from "react"
import { Dialog, Drawer, Portal, chakra, useSlotRecipe } from "@chakra-ui/react"
import type { HTMLChakraProps, SystemStyleObject } from "@chakra-ui/react"
import { Drawer as ArkDrawer } from "@ark-ui/react/drawer"
import { keyframes } from "@emotion/react"
import { useGamePrefs } from "../../game/hooks/useGamePrefs"
import { usePrefersReducedMotion } from "../../game/hooks/usePrefersReducedMotion"

/* ──────────────────────────────────────────────────────────────────────────
   AdaptiveSheet — a REAL bottom sheet on a phone, the existing centred
   dialog (or Chakra drawer) everywhere else (2026-10-14, design review,
   Faza 2 item 1; motion-review.md F4, look-review.md Ekran 4/5/7).

   Chakra 3.37's `Drawer` is the dialog machine under another recipe: no
   grabber, no drag, no snap points. Ark 5.39 — already in the tree as
   Chakra's own dependency, now declared in package.json at the same exact
   version — ships `@ark-ui/react/drawer` (zag `@zag-js/drawer`): swipe to
   dismiss with a velocity threshold, snap points, a grabber. It is unstyled,
   so this file is its one skin.

   The call site renders its content ONCE, built from the parts below
   (`SheetHeader`, `SheetBody`, `SheetFooter`, `SheetTitle`,
   `SheetCloseTrigger`), and chooses the frame:

       const parts = <>…<SheetBody>…</SheetBody>…</>
       return phone
           ? <BottomSheet open … >{parts}</BottomSheet>
           : <Dialog.Root …>…<Dialog.Content>{parts}</Dialog.Content>…</Dialog.Root>

   Inside a `BottomSheet` the parts are plain styled elements with the SAME
   slot styles the recipe gives `Dialog.Header` & co. (read from the theme
   with `useSlotRecipe`, so a recipe change in system.ts reaches both), and
   the title/close trigger are Ark's, so the sheet is labelled; they keep
   the `data-part` names, so `[data-part='body']` selectors still match. Anywhere
   else they ARE `Dialog.Header` & co. — or `Drawer.*` under
   `<SheetFallback kind="drawer">` — so the ≥ sm dialogs render exactly
   what they rendered before. The content never changes; only the frame.

   Motion: in from the bottom edge and out the same way (motion-review §7),
   the Vaul curve `cubic-bezier(0.32, 0.72, 0, 1)` the blok sheet already
   used. A swipe-dismiss scales its exit by `--drawer-swipe-strength` (zag:
   0.1–1 from the release velocity), so a flick leaves fast and a slow drag
   eases out. Reduced motion — the OS setting OR the game's own "Smanji
   animacije" — is a 150 ms cross-fade, not a cut (motion-review F7).

   A THIRD HOST, NO FRAME AT ALL (2026-10-28, owner — the blok's tablet entry
   panel, BLOK.md §3.1): under `<SheetInline>` the parts are the same plain
   elements they are inside a `BottomSheet`, with the same slot styles, and
   the title is a plain `h2`. Nothing needs a dialog machine, so there is no
   Escape, no backdrop and no close trigger — the content is in the flow of
   the page and the call site renders its own way out (Odustani).
   ────────────────────────────────────────────────────────────────────── */

type SheetKind = "dialog" | "drawer"

type SheetContext =
    | { sheet: true; styles: Record<string, SystemStyleObject>; inline?: boolean }
    | { sheet: false; kind: SheetKind }

const Ctx = createContext<SheetContext>({ sheet: false, kind: "dialog" })

const EASE = "cubic-bezier(0.32, 0.72, 0, 1)"

/* Module scope, one iteration each (game/DESIGN.md: nested `@keyframes` in a
   `css` prop do not always register). The end of the way in and the start of
   the way out are the drawer's own live offset, so a sheet resting on a snap
   point — or released mid-drag — moves from where it IS. */
const SHEET_IN = keyframes({
    from: { transform: "translate3d(0, 100%, 0)" },
    to: { transform: "translate3d(0, var(--drawer-translate-y, 0px), 0)" },
})
const SHEET_OUT = keyframes({
    from: { transform: "translate3d(0, var(--drawer-translate-y, 0px), 0)" },
    to: { transform: "translate3d(0, 100%, 0)" },
})
const FADE_IN = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
const FADE_OUT = keyframes({ from: { opacity: 1 }, to: { opacity: 0 } })

const ArkPositioner = chakra(ArkDrawer.Positioner)
const ArkContent = chakra(ArkDrawer.Content)
const ArkBackdrop = chakra(ArkDrawer.Backdrop)
const ArkGrabber = chakra(ArkDrawer.Grabber)
const ArkGrabberIndicator = chakra(ArkDrawer.GrabberIndicator)
const ArkTitle = chakra(ArkDrawer.Title)

/** Under a Chakra `Drawer` instead of a `Dialog`: the parts render `Drawer.*`. */
export function SheetFallback({ kind, children }: { kind: SheetKind; children: ReactNode }) {
    return <Ctx.Provider value={{ sheet: false, kind }}>{children}</Ctx.Provider>
}

/** The slot styles the ≥ sm frame of `kind` would give its parts, read from
 *  the theme so a recipe change in system.ts reaches every host. */
function useSheetStyles(kind: SheetKind): Record<string, SystemStyleObject> {
    const recipe = useSlotRecipe({ key: kind })
    return recipe(
        (kind === "dialog"
            ? { placement: "bottom", scrollBehavior: "inside" }
            : { placement: "bottom" }) as never,
    ) as Record<string, SystemStyleObject>
}

/** In the flow of the page, no frame (2026-10-28, owner): the parts render
 *  as plain boxes with the recipe's slot styles, the title as a plain `h2`.
 *  The container the call site puts around them decides the geometry — it
 *  should be a flex column with `minH="0"` so `SheetBody` can scroll. */
export function SheetInline({ kind = "dialog", children }: { kind?: SheetKind; children: ReactNode }) {
    const styles = useSheetStyles(kind)
    return <Ctx.Provider value={{ sheet: true, inline: true, styles }}>{children}</Ctx.Provider>
}

export interface BottomSheetProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    children: ReactNode
    /** Whose slot styles the parts take — the recipe the ≥ sm frame uses. */
    kind?: SheetKind
    /** Heights the sheet rests at (fractions of the viewport, or px/rem
     *  strings), smallest first. Default: one, the content's own height. */
    snapPoints?: Array<number | string>
    defaultSnapPoint?: number | string
    /** False: only the grabber drags (the blok pad — a swipe across the keys
     *  must never throw away the typed points). */
    contentDraggable?: boolean
    /** Extra styles / props on the sheet surface (height, step variables …). */
    contentProps?: Omit<HTMLChakraProps<"div">, "draggable"> & Record<`data-${string}`, string | undefined>
}

export function BottomSheet({
    open,
    onOpenChange,
    children,
    kind = "dialog",
    snapPoints,
    defaultSnapPoint,
    contentDraggable = true,
    contentProps,
}: BottomSheetProps) {
    const styles = useSheetStyles(kind)
    const [prefs] = useGamePrefs()
    const reduced = usePrefersReducedMotion() || prefs.reduceMotion
    const strength = "var(--drawer-swipe-strength, 1)"

    return (
        <ArkDrawer.Root
            open={open}
            onOpenChange={(details) => onOpenChange(details.open)}
            snapPoints={snapPoints}
            defaultSnapPoint={defaultSnapPoint}
            swipeDirection="down"
            // A little under zag's 700 px/s: a relaxed thumb flick on a phone
            // measures ~500–600 (motion-review F4).
            swipeVelocityThreshold={500}
            lazyMount
            unmountOnExit
        >
            <Portal>
                <ArkBackdrop
                    position="fixed"
                    inset="0"
                    bg="blackAlpha.500"
                    css={{
                        "--sheet-z-index": "zIndex.modal",
                        zIndex: "calc(var(--sheet-z-index) + var(--layer-index, 0) - 1)",
                        // Follows the finger while dragging: the dim lifts as
                        // the sheet goes down.
                        opacity: "calc(1 - var(--drawer-swipe-progress, 0))",
                        "&[data-state=open]": { animation: `${FADE_IN} ${reduced ? "150ms" : "400ms"} ease-out` },
                        "&[data-state=closed]": {
                            animation: `${FADE_OUT} ${reduced ? "150ms" : `calc(320ms * ${strength})`} ease-in forwards`,
                        },
                    }}
                />
                <ArkPositioner
                    position="fixed"
                    inset="0"
                    display="flex"
                    alignItems="flex-end"
                    justifyContent="center"
                    css={{
                        "--sheet-z-index": "zIndex.modal",
                        zIndex: "calc(var(--sheet-z-index) + var(--layer-index, 0))",
                        overscrollBehaviorY: "none",
                    }}
                >
                    <ArkContent
                        draggable={contentDraggable}
                        position="relative"
                        display="flex"
                        flexDirection="column"
                        w="100%"
                        maxW="100%"
                        // Never under the status bar: an iOS sheet always
                        // leaves a strip of the page above it.
                        maxH="calc(100dvh - var(--safe-top) - 8px)"
                        outline="0"
                        roundedTop="2xl"
                        roundedBottom="0"
                        layerStyle="glass.panel"
                        boxShadow="lg"
                        textStyle="sm"
                        // The last thing on the sheet pays for the home
                        // indicator / gesture bar.
                        pb="var(--safe-bottom)"
                        {...contentProps}
                        css={[
                            {
                                touchAction: contentDraggable ? "pan-y" : undefined,
                                transition: reduced ? "none" : `transform 450ms ${EASE}`,
                                "&[data-state=open]": {
                                    animation: reduced ? `${FADE_IN} 150ms ease-out` : `${SHEET_IN} 450ms ${EASE}`,
                                },
                                "&[data-state=closed]": {
                                    animation: reduced
                                        ? `${FADE_OUT} 150ms ease-in forwards`
                                        : `${SHEET_OUT} calc(340ms * ${strength}) ${EASE} forwards`,
                                },
                            },
                            ...(Array.isArray(contentProps?.css) ? contentProps.css : contentProps?.css ? [contentProps.css] : []),
                        ]}
                    >
                        {/* The grabber is the drag handle the eye looks for;
                            the sheet itself drags too unless the call site
                            says otherwise. Hidden from assistive tech: every
                            sheet has its own labelled close/cancel button. */}
                        <ArkGrabber
                            aria-hidden="true"
                            flexShrink={0}
                            display="flex"
                            justifyContent="center"
                            alignItems="center"
                            h="20px"
                            cursor="grab"
                            _active={{ cursor: "grabbing" }}
                        >
                            <ArkGrabberIndicator w="36px" h="5px" rounded="full" bg="border.emphasized" />
                        </ArkGrabber>
                        <Ctx.Provider value={{ sheet: true, styles }}>{children}</Ctx.Provider>
                    </ArkContent>
                </ArkPositioner>
            </Portal>
        </ArkDrawer.Root>
    )
}

type PartProps = HTMLChakraProps<"div">

function mergeCss(base: SystemStyleObject | undefined, css: PartProps["css"]) {
    return [base ?? {}, ...(Array.isArray(css) ? css : css ? [css] : [])]
}

export function SheetHeader(props: PartProps) {
    const ctx = useContext(Ctx)
    if (ctx.sheet) {
        // The grabber already sits above: the header's top padding shrinks
        // by its height so the title does not drift down the sheet. Inline
        // there is no grabber, so the recipe's own padding stands.
        const base = ctx.inline ? ctx.styles.header : { ...ctx.styles.header, pt: "2" }
        return <chakra.div data-part="header" {...props} css={mergeCss(base, props.css)} />
    }
    return ctx.kind === "drawer" ? <Drawer.Header {...props} /> : <Dialog.Header {...props} />
}

export function SheetBody(props: PartProps) {
    const ctx = useContext(Ctx)
    if (ctx.sheet) {
        return (
            <chakra.div
                data-part="body"
                {...props}
                css={mergeCss({ ...ctx.styles.body, overflowY: "auto", overscrollBehavior: "contain", minH: "0" }, props.css)}
            />
        )
    }
    return ctx.kind === "drawer" ? <Drawer.Body {...props} /> : <Dialog.Body {...props} />
}

export function SheetFooter(props: PartProps) {
    const ctx = useContext(Ctx)
    if (ctx.sheet) return <chakra.div data-part="footer" {...props} css={mergeCss(ctx.styles.footer, props.css)} />
    return ctx.kind === "drawer" ? <Drawer.Footer {...props} /> : <Dialog.Footer {...props} />
}

export function SheetTitle(props: HTMLChakraProps<"h2">) {
    const ctx = useContext(Ctx)
    if (ctx.sheet) {
        // Ark's title needs Ark's drawer around it; inline a heading is a heading.
        if (ctx.inline) return <chakra.h2 data-part="title" {...props} css={mergeCss(ctx.styles.title, props.css)} />
        return <ArkTitle {...props} css={mergeCss(ctx.styles.title, props.css)} />
    }
    return ctx.kind === "drawer" ? <Drawer.Title {...props} /> : <Dialog.Title {...props} />
}

/** `asChild` only, like every call site today: wraps the given button. */
export function SheetCloseTrigger({ children }: { children: ReactNode }) {
    const ctx = useContext(Ctx)
    // Inline there is nothing to close: the button is rendered as it is and
    // its own `onClick` (if any) is all it does.
    if (ctx.sheet) return ctx.inline ? children : <ArkDrawer.CloseTrigger asChild>{children}</ArkDrawer.CloseTrigger>
    return ctx.kind === "drawer"
        ? <Drawer.CloseTrigger asChild>{children}</Drawer.CloseTrigger>
        : <Dialog.CloseTrigger asChild>{children}</Dialog.CloseTrigger>
}
