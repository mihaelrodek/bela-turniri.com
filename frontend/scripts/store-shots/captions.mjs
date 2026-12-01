/* Captions per scene and store language — the table in
   docs/store/aso/app-store.md §8.2 (hr/en/de/sl) and google-play.md §6.3 (sr).
   ≤ 30 characters so they fit two lines on a 6.9" shot. `ui` is the app
   locale the screen is captured in: the app has no German, so the de
   listing shows the English UI under German captions. */
export const LANGS = {
    hr: { ui: "hr" },
    en: { ui: "en" },
    de: { ui: "en" },
    sl: { ui: "sl" },
    sr: { ui: "sr" },
}

export const CAPTIONS = {
    room:    { hr: "Kartaj s prijateljima online",  en: "Play Bela with your friends",   de: "Bela mit Freunden spielen",    sl: "Igraj belo s prijatelji",        sr: "Igraj belot sa drugarima" },
    table:   { hr: "Mađarice, kao za pravim stolom", en: "Real Hungarian-pattern cards",  de: "Echte ungarische Karten",      sl: "Prave madžarske karte",          sr: "Mađarice, kao za pravim stolom" },
    blok:    { hr: "Blok radi i bez interneta",      en: "Score pad that works offline",  de: "Punkteblock, auch offline",    sl: "Blok deluje brez interneta",     sr: "Blok radi i bez interneta" },
    bots:    { hr: "Fali četvrti? Dodaj bota",       en: "Missing a player? Add a bot",   de: "Einer fehlt? Bot dazu",        sl: "Manjka igralec? Dodaj bota",     sr: "Fali četvrti? Dodaj bota" },
    live:    { hr: "Bodovi na zaključanom zaslonu",  en: "Your score on the lock screen", de: "Spielstand am Sperrbildschirm", sl: "Točke na zaklenjenem zaslonu",  sr: "Rezultat u obaveštenju" },
    code:    { hr: "Privatna soba sa šifrom",        en: "Private rooms with a code",     de: "Private Räume mit Code",       sl: "Zasebna soba s kodo",            sr: "Privatna soba sa šifrom" },
    learn:   { hr: "Nauči belu u par minuta",        en: "Learn Bela in minutes",         de: "Bela in Minuten lernen",       sl: "Nauči se bele v nekaj minutah",  sr: "Nauči belot za par minuta" },
    profile: { hr: "Besplatno. Bez oglasa.",         en: "Free. No ads. No purchases.",   de: "Gratis. Ohne Werbung.",        sl: "Brezplačno. Brez oglasov.",      sr: "Besplatno. Bez reklama." },
}

/* Android's fifth shot is the notification, not a lock screen
   (google-play.md §6.3). */
export const ANDROID_CAPTIONS = {
    live: { hr: "Rezultat u obavijesti", en: "Your score in a notification", de: "Spielstand als Mitteilung", sl: "Rezultat v obvestilu", sr: "Rezultat u obaveštenju" },
}

/** Store order (app-store.md §8.2). */
export const ORDER = ["room", "table", "blok", "bots", "live", "code", "learn", "profile"]
