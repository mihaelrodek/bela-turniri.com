import type { Holiday } from "./holidayGreeting"
import { cue, type Cue, type Palette, type Scene } from "./sceneKit"
import { christmasScene } from "./christmasScene"
import { newYearScene } from "./newYearScene"

/* ──────────────────────────────────────────────────────────────────────────
   TIMELINES — when each beat of the opening starts and how long it takes,
   in seconds from the moment the greeting appears. Change the numbers here
   to retime a scene; the scenes and the text reveal in `HolidayOverlay`
   read every cue by id. Keep each table in start order (unit-tested).

   After the last cue the scene settles into its idle state (snow, twinkle
   and shooting stars / calmer fireworks and drifting confetti) until the
   greeting closes (auto-close 14 s).
   ────────────────────────────────────────────────────────────────────── */

export const CHRISTMAS_TIMELINE: readonly Cue[] = [
    { id: "sky", start: 0.0, dur: 0.8 }, //       night sky fades in
    { id: "stars", start: 0.1, dur: 1.8 }, //     stars appear one by one
    { id: "moon", start: 0.2, dur: 1.0 }, //      the moon rises a little and brightens
    { id: "clouds", start: 0.3, dur: 1.2 }, //    thin moonlit clouds fade in and drift
    { id: "hills", start: 0.4, dur: 0.9 }, //     three snowfield layers slide up (parallax)
    { id: "forest", start: 0.6, dur: 0.8 }, //    fir forests on the far and middle hills
    { id: "snow", start: 0.6, dur: 1.4 }, //      snowfall fades in
    { id: "windows", start: 0.9, dur: 1.6 }, //   village windows light up one by one
    { id: "tree", start: 1.0, dur: 0.9 }, //      the tree grows in from the trunk up
    { id: "smoke", start: 1.4, dur: 1.0 }, //     chimney smoke starts to rise
    { id: "lights", start: 1.8, dur: 0.8 }, //    fairy lights, bulb by bulb, bottom to top
    { id: "star", start: 2.6, dur: 0.5 }, //      the star ignites (burst, then breathing glow)
    { id: "title", start: 3.0, dur: 0.6 }, //     title rises in
    { id: "shimmer", start: 3.3, dur: 0.9 }, //   one gold shimmer across the title
    { id: "body", start: 3.5, dur: 0.5 }, //      body text fades in
    { id: "button", start: 3.9, dur: 0.4 }, //    "Zatvori" last
    { id: "shooting", start: 5.0, dur: 0.8 }, //  first shooting star (then every 5–9 s)
]

export const NEW_YEAR_TIMELINE: readonly Cue[] = [
    { id: "sky", start: 0.0, dur: 0.6 }, //       night sky fades in
    { id: "skyline", start: 0.0, dur: 0.9 }, //   town silhouette slides up
    { id: "cannons", start: 0.3, dur: 0.1 }, //   two confetti cannons fire from the bottom corners
    { id: "rockets", start: 0.6, dur: 0.1 }, //   fireworks begin: one rocket every 0.6–1.1 s
    { id: "year", start: 1.2, dur: 0.9 }, //      the year pops in digit by digit
    { id: "drift", start: 1.4, dur: 0.1 }, //     a light steady confetti fall from the top, with the cards
    { id: "title", start: 2.0, dur: 0.6 }, //     greeting line rises in
    { id: "shimmer", start: 2.3, dur: 0.9 }, //   one gold shimmer across it
    { id: "body", start: 2.5, dur: 0.5 }, //      body text
    { id: "button", start: 2.9, dur: 0.4 }, //    "Zatvori"
    { id: "calm", start: 6.0, dur: 0.1 }, //      fireworks slow to one every 1.1–1.8 s
]

export { cue, progress, type Cue, type Scene } from "./sceneKit"

export function timelineOf(holiday: Holiday): readonly Cue[] {
    return holiday === "christmas" ? CHRISTMAS_TIMELINE : NEW_YEAR_TIMELINE
}

/** When the opening is over: the end of the last cue of the text reveal. */
export function settleTime(timeline: readonly Cue[]): number {
    const b = cue(timeline, "button")
    return b.start + b.dur
}

export function createScene(holiday: Holiday, pal: Palette): Scene {
    return holiday === "christmas" ? christmasScene(pal, CHRISTMAS_TIMELINE) : newYearScene(pal, NEW_YEAR_TIMELINE)
}
