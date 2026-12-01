import type { Chapter } from "./types"
import { CallAsk, HowSlide, LengthSlide, MusAsk, MusSlide, PassSlide, WhatToCallSlide } from "./biddingSlides"

export const BIDDING: Chapter = {
    id: "adut",
    title: "game.learn.bid.title",
    blurb: "game.learn.chapter.adut.blurb",
    slides: [
        { id: "how", title: "game.learn.bid.howTitle", Body: HowSlide },
        { id: "what", title: "game.learn.bid.whatTitle", Body: WhatToCallSlide },
        { id: "length", title: "game.learn.bid.lengthTitle", Body: LengthSlide },
        { id: "pass", title: "game.learn.bid.passTitle", Body: PassSlide },
        { id: "mus", title: "game.learn.bid.musTitle", Body: MusSlide },
        { id: "askCall", title: "game.learn.quickCheck", asks: true, Body: CallAsk },
        { id: "askMus", title: "game.learn.quickCheck", asks: true, Body: MusAsk },
    ],
}
