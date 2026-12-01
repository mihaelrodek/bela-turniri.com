import type { Chapter } from "./types"
import { BelaSlide, CompareAsk, FindAsk, FourSlide, SeqSlide, WhatSlide, WhoScoresSlide } from "./declarationsSlides"

export const DECLARATIONS: Chapter = {
    id: "zvanja",
    title: "game.learn.decl.title",
    blurb: "game.learn.chapter.zvanja.blurb",
    slides: [
        { id: "what", title: "game.learn.decl.whatTitle", Body: WhatSlide },
        { id: "seq", title: "game.learn.decl.seqTitle", Body: SeqSlide },
        { id: "four", title: "game.learn.decl.name.four", Body: FourSlide },
        { id: "bela", title: "game.learn.decl.belaTitle", Body: BelaSlide },
        { id: "who", title: "game.learn.decl.whoTitle", Body: WhoScoresSlide },
        { id: "askFind", title: "game.learn.quickCheck", asks: true, Body: FindAsk },
        { id: "askCompare", title: "game.learn.quickCheck", asks: true, Body: CompareAsk },
    ],
}
