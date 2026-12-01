import { lazy, Suspense, type ComponentType } from "react"
import { useWinterMode } from "./winterMode"

// Own chunk: nothing of the snow ships in the entry bundle, and with winter
// off the import never even starts. The chunk is NOT in the service worker's
// precache, so an installed PWA opened offline may fail to load it — that
// must cost the snow, never the app: a rejected `lazy` import would otherwise
// throw into the root ErrorBoundary.
const NoSnow: ComponentType = () => null
const SnowOverlay = lazy<ComponentType>(() => import("./SnowOverlay").catch(() => ({ default: NoSnow })))

/** Mount point (main.tsx). Renders nothing at all while winter mode is off. */
export default function WinterSnow() {
    const { on } = useWinterMode()
    if (!on) return null
    return (
        <Suspense fallback={null}>
            <SnowOverlay />
        </Suspense>
    )
}
