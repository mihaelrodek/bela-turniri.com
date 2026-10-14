import { useBreakpointValue } from "@chakra-ui/react"
import { DESIGN } from "../../designFlags"

/** True where a dialog should be a real bottom sheet (2026-10-14, design
 *  review): a phone, i.e. below Chakra's `sm` (480 px) — the same line the
 *  game dialogs already drew for "sheet vs centred card" (2026-10-12, owner:
 *  an opened foldable or a portrait iPad mini keeps the card). Off entirely
 *  when `DESIGN.nativeSheets` is. Measured on the first render (`ssr: false`)
 *  so a phone never mounts the dialog first and swaps. */
export function usePhoneSheet(): boolean {
    const phone = useBreakpointValue({ base: true, sm: false }, { ssr: false }) ?? false
    return DESIGN.nativeSheets && phone
}
