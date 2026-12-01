import type { Chapter } from "./types"
import { DeclarationAsk, DeclarationSlide, EndSlide, EqualSlide, FallAsk, PassedSlide, StigljaSlide, TotalSlide } from "./scoringSlides"

export const SCORING: Chapter = {
    id: "bodovanje",
    title: "game.learn.score.title",
    blurb: "game.learn.chapter.bodovanje.blurb",
    slides: [
        { id: "total", title: "game.learn.score.totalTitle", Body: TotalSlide },
        { id: "passed", title: "game.learn.score.passTitle", Body: PassedSlide },
        { id: "equal", title: "game.learn.score.fallTitle", Body: EqualSlide },
        { id: "decl", title: "game.learn.score.declTitle", Body: DeclarationSlide },
        { id: "stiglja", title: "game.learn.score.stigljaTitle", Body: StigljaSlide },
        { id: "askFall", title: "game.learn.quickCheck", asks: true, Body: FallAsk },
        { id: "askDecl", title: "game.learn.quickCheck", asks: true, Body: DeclarationAsk },
        { id: "end", title: "game.learn.score.endTitle", Body: EndSlide },
    ],
}
