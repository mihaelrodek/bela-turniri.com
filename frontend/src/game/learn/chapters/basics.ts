import type { Chapter } from "./types"
import { FollowAsk, FollowShow, FollowTrumpShow, PlainShow, TableSlide, TrickAsk, TrickShow, TrickTrumpShow, TrumpPairAsk, TrumpPointsAsk, TrumpShow } from "./basicsSlides"
import SuitsSlide from "../SuitsSlide"

export const BASICS: Chapter = {
    id: "osnove",
    title: "game.learn.chapter.osnove",
    blurb: "game.learn.chapter.osnove.blurb",
    slides: [
        { id: "table", title: "game.learn.basics.table", Body: TableSlide },
        { id: "suits", title: "game.learn.suits.title", asks: true, Body: SuitsSlide },
        { id: "plain", title: "game.learn.plain.title", Body: PlainShow },
        { id: "trump", title: "game.learn.trump.title", Body: TrumpShow },
        { id: "trumpPair", title: "game.learn.quickCheck", asks: true, Body: TrumpPairAsk },
        { id: "trumpPoints", title: "game.learn.quickCheck", asks: true, Body: TrumpPointsAsk },
        { id: "trick", title: "game.learn.trick.title", Body: TrickShow },
        { id: "trickTrump", title: "game.learn.basics.trickTrump", Body: TrickTrumpShow },
        { id: "trickAsk", title: "game.learn.quickCheck", asks: true, Body: TrickAsk },
        { id: "follow", title: "game.learn.follow.title", Body: FollowShow },
        { id: "followTrump", title: "game.learn.basics.followTrump", Body: FollowTrumpShow },
        { id: "followAsk", title: "game.learn.quickCheck", asks: true, Body: FollowAsk },
    ],
}
