// Take a reproducible gameplay snapshot through the existing public rule functions.
import {
  makeChart,
  turn,
  suggestedTurn,
  trace,
  districts,
} from "../../../game-portfolio/games/01-tideglass/src/game.ts";
let chart = makeChart(50);
const moves = [];
for (let i = 0; i < 2; i++) {
  moves.push(suggestedTurn(chart));
  chart = turn(chart, moves.at(-1));
}
console.log(
  JSON.stringify({
    chart,
    flow: trace(chart),
    moves,
    title: districts[5].name,
  }),
);
