import {
  fresh,
  play,
  endTurn,
  route,
  reward,
  cards,
  bossPattern,
  intent,
  preview,
  turnLimit,
} from "../../../game-portfolio/games/04-bramble-atlas/src/rules.ts";
let run = fresh(392);
for (const action of [
  "rose",
  "briar",
  "end",
  "skip",
  "shelter",
  "rose",
  "briar",
  "skip",
  "shelter",
]) {
  run =
    action === "end"
      ? endTurn(run)
      : action === "skip"
        ? reward(run, "skip")
        : action === "shelter"
          ? route(run, "shelter")
          : play(run, action);
}
if (
  run.encounter !== 2 ||
  bossPattern(run) !== "ROOT TYRANT" ||
  run.hand.slice(0, 3).join() !== "fern,briar,moss"
)
  throw Error("Representative encounter changed; review its mapping");
console.log(
  JSON.stringify({
    guardian: bossPattern(run),
    intent: intent(run),
    foe: run.foe,
    spirit: run.spirit,
    guard: run.guard,
    energy: run.energy,
    dusk: turnLimit(run) - run.turn + 1,
    hand: run.hand,
    cards: run.hand.slice(0, 3).map((id) => cards.find((c) => c.id === id)),
    forecast: preview(run, "fern"),
  }),
);
