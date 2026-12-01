import { lazy, Suspense, type ComponentType } from "react"
import type { WinterCardArtProps } from "./WinterCardArt"

/* The only part of the winter card art that is bundled with the cards: a
   lazy boundary. The art itself (`WinterCardArt`, `vectorWinter`, the
   measured `rasterWinterData`) is a separate chunk, fetched the first time a
   card renders with winter mode on — the summer path never downloads it.

   A failed import (offline, chunk not precached) must never reach the
   table's ErrorBoundary: it resolves to "no winter dress" instead, and the
   card renders exactly as it does with the mode off. */
const WinterCardArt = lazy(
    (): Promise<{ default: ComponentType<WinterCardArtProps> }> =>
        import("./WinterCardArt").catch(() => ({ default: () => null })),
)

export default function WinterCardLayer(props: WinterCardArtProps) {
    return (
        <Suspense fallback={null}>
            <WinterCardArt {...props} />
        </Suspense>
    )
}
