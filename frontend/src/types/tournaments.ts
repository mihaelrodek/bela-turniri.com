import type { StoredRules } from "../utils/tournamentRules";

export type RewardType = "FIXED" | "PERCENTAGE";
export type RepassageUntil = "FINALS" | "SEMIFINALS" | "FIRST_ROUND";
export type TournamentStatus = "DRAFT" | "STARTED" | "FINISHED";
export type TournamentTargetScore = 501 | 701 | 1001;
export type TournamentGameEndRule = "prolaz" | "dosta";
export type TournamentDealDirection = "right" | "left";

export type TournamentCard = {
    id: number;                // UUID
    uuid: string;                // UUID
    /** Pretty URL slug, e.g. "1-bela-open-22-04-2026". Null on legacy rows. */
    slug?: string | null;
    name: string;
    location?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    bannerUrl?: string | null;
    startAt?: string | null;
    /** Real start instant (set when the tournament was started); null on old rows. */
    startedAt?: string | null;
    maxPairs?: number | null;
    entryPrice?: number | null;
    repassagePrice?: number | null;
    winnerName?: string | null;
    registeredPairs?: number | null;
    /** "DRAFT" | "STARTED" | "FINISHED" — STARTED is a tournament that is live right now. */
    status?: string | null;

    // Game rules — added 2026-09-22 so the listing card/row can show a
    // compact rules line (target score, end rule, declarations, bela, deal
    // direction) without a second fetch. Mirrors TournamentDetails; all
    // nullable, same as there.
    targetScore?: TournamentTargetScore | null;
    gameEndRule?: TournamentGameEndRule | null;
    dealDirection?: TournamentDealDirection | null;
    declarationsEnabled?: boolean | null;
    allowBela?: boolean | null;
};

/** How the organiser records a match: only who won, or the exact score. */
export type ScoreEntryMode = "WINNER" | "SCORE"

/** How the tournament is played (2026-12-12): "ROUNDS" = po kolima (the
 *  default), "GROUPS" = groups, then a knockout bracket. */
export type TournamentFormat = "ROUNDS" | "GROUPS"

/** What the organiser picks in the dialog before "Startaj turnir". */
export type StartChoice = {
    scoreEntry: ScoreEntryMode
    format: TournamentFormat
    /** GROUPS only. */
    groupCount?: number
    advancePerGroup?: number
    /** The organiser confirmed twice: start although some entry fees are not marked. */
    allowUnpaid?: boolean
}

export type TournamentDetails = {
    id: string; // UUID
    uuid: string;
    /** Pretty URL slug, e.g. "1-bela-open-22-04-2026". Null on legacy rows. */
    slug?: string | null;
    name: string;
    location?: string | null;
    /** Map pin — the one the organiser picked, else geocoded from `location`. */
    latitude?: number | null;
    longitude?: number | null;
    details?: string | null;
    startAt?: string | null;

    // NOTE: with resources table this might become derived; server may still expose it for now.
    bannerUrl?: string | null;

    entryPrice?: number | null;
    maxPairs?: number | null;
    pairsPublic?: boolean;
    registeredPairs?: number | null;
    status?: string | null;

    repassagePrice?: number | null;
    repassageSecondPrice?: number | null;
    repassageUntil?: RepassageUntil | null;

    targetScore?: TournamentTargetScore | null;
    gameEndRule?: TournamentGameEndRule | null;
    dealDirection?: TournamentDealDirection | null;
    declarationsEnabled?: boolean | null;
    allowBela?: boolean | null;
    /** "Pravila turnira" — sparse organiser edits; null/absent = global defaults. See utils/tournamentRules. */
    rules?: StoredRules | null;

    contactName?: string | null;
    contactPhone?: string | null;

    rewardType?: RewardType | null;
    rewardFirst?: number | null;
    rewardSecond?: number | null;
    rewardThird?: number | null;

    /**
     * When true the draw avoids repeat opponents (the "ne ponavljaj
     * protivnike" switch). Toggled via PATCH
     * /tournaments/{uuid}/preserve-matchmaking.
     */
    preserveMatchmaking?: boolean | null;

    /**
     * Result entry mode: "WINNER" = the organiser only marks the winning pair,
     * "SCORE" = exact scores. Set on start, changed via PATCH
     * /tournaments/{uuid}/score-entry. Absent (old cached payload) = "SCORE".
     */
    scoreEntry?: ScoreEntryMode | null;

    /** Absent (old cached payload) = "ROUNDS". The two counts come with "GROUPS" only. */
    format?: TournamentFormat | null;
    groupCount?: number | null;
    advancePerGroup?: number | null;

    additionalOptions?: string[];
    winnerName?: string | null;
    /** Silver-place pair name, set via PATCH /tournaments/{uuid}/podium. */
    secondPlaceName?: string | null;
    /** Bronze-place pair name, set via PATCH /tournaments/{uuid}/podium. */
    thirdPlaceName?: string | null;

    // Creator info — populated server-side from the verified Firebase ID token.
    createdByUid?: string | null;
    createdByName?: string | null;

    /**
     * Last write to the tournament row. There is no dedicated "finished at"
     * column, so this is what the details page uses to decide whether a
     * FINISHED tournament is recent enough to keep its live socket open
     * while the podium is being filled in.
     */
    updatedAt?: string | null;
};

export type CreateTournamentPayload = {
    // required
    name: string;

    // optional basics
    location?: string | null;
    // Pin picked on the map / from a suggestion. Omitted = server geocodes `location`.
    latitude?: number | null;
    longitude?: number | null;
    details?: string | null;
    startAt?: string | null;          // ISO with offset
    status?: TournamentStatus | null; // default DRAFT (server-side safe)

    // limits — optional; null means "no cap" ("Neodređeno" / ∞)
    maxPairs?: number | null;

    // pricing (renamed)
    entryPrice: number;              // not null, default 0
    repassagePrice: number;          // not null, default 0
    repassageSecondPrice?: number | null; // nullable

    repassageUntil?: RepassageUntil | null;

    // Game rules for every table at this tournament.
    targetScore?: TournamentTargetScore | null;
    gameEndRule?: TournamentGameEndRule | null;
    dealDirection?: TournamentDealDirection | null;
    declarationsEnabled?: boolean | null;
    allowBela?: boolean | null;
    /** "Pravila turnira" — sparse organiser edits; null/absent = global defaults. See utils/tournamentRules. */
    rules?: StoredRules | null;

    // contact
    contactName?: string | null;
    contactPhone?: string | null;

    // rewards
    rewardType?: RewardType | null;
    rewardFirst?: number | null;
    rewardSecond?: number | null;
    rewardThird?: number | null;

    // media via resources table (optional linkage at create time)
    resourceId?: number | null;
};
