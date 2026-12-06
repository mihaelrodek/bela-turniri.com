"use client"
import * as React from "react"
import { ThemeProvider, useTheme } from "next-themes"
import { DESIGN } from "./designFlags"

// `useColorMode` / `useColorModeValue` live in the sibling `color-mode-hooks.ts`
// now — react-refresh/only-export-components wants a file that exports a
// component to export ONLY components, and mixing hooks in here broke fast
// refresh for ColorModeProvider. Importers: see that file.

/** THEME.md `--canvas`: dark (#1c1d20) and "Pergament" (#F7F2E9), the
 *  `bg.canvas` values in src/system.ts; the light one also matches
 *  manifest.webmanifest's background_color. Kept here (not imported from
 *  system.ts) because that file is a Chakra system config, not a small
 *  constant module — pulling it in for two hex strings would drag the whole
 *  theme build into this tiny component. */
const THEME_COLOR_DARK = "#1c1d20"
const THEME_COLOR_LIGHT = "#F7F2E9"

/**
 * Keeps the browser's own chrome (Android status bar/task-switcher card,
 * Safari's URL bar tint) matching the app's ACTUAL live theme.
 *
 * index.html ships a light `<meta name="theme-color">` for the first paint,
 * before any JS runs. Once mounted, this writes a second, dynamic meta that
 * follows the actual saved app mode. Browsers use the LAST matching
 * `theme-color` meta in document order, so this one wins from mount onward
 * and updates live on every toggle.
 */
function ThemeColorSync() {
    const { theme, systemTheme } = useTheme()
    const current = theme === "system" ? systemTheme : theme

    React.useEffect(() => {
        const color = current === "dark" ? THEME_COLOR_DARK : THEME_COLOR_LIGHT
        let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"][data-dynamic]')
        if (!meta) {
            meta = document.createElement("meta")
            meta.setAttribute("name", "theme-color")
            meta.setAttribute("data-dynamic", "true")
            document.head.appendChild(meta)
        }
        meta.setAttribute("content", color)
    }, [current])

    return null
}

export function ColorModeProvider({ children }: { children: React.ReactNode }) {
    /* 2026-10-14, design review (look-review.md Ekran 8, dark-mode.md "avoid
       an app-specific appearance setting … they may think your app is
       broken"): with `DESIGN.systemTheme` a visitor with NOTHING stored
       follows the OS, and the switch gains a third choice, "Sustav". A
       stored "light"/"dark" (localStorage "theme", or the profile through
       ThemeSync) is untouched and still wins. index.html's pre-paint script
       makes the same call. The comment below is the flag-off behaviour. */
    if (DESIGN.systemTheme) {
        /* 2026-12-06, owner: the default is LIGHT for everyone again — a
           visitor with nothing stored no longer follows the OS. "Sustav"
           stays a choice (enableSystem) for whoever picks it, and a stored
           "light"/"dark"/"system" still wins. index.html makes the same call. */
        return (
            <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
                <ThemeColorSync />
                {children}
            </ThemeProvider>
        )
    }
    // Light is the app's default on first visit, ignoring the OS preference.
    // Users can still toggle to dark via the theme control in the navbar;
    // their choice persists in localStorage on this device
    // (next-themes) and, once signed in, syncs to the profile itself
    // (see ThemeSync.tsx / api/userMe.ts's updateColorMode) so it follows
    // them to another browser or device too. `enableSystem={false}` keeps
    // the OS preference from silently overriding either the default or a
    // saved choice.
    return (
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
            <ThemeColorSync />
            {children}
        </ThemeProvider>
    )
}
