import {
  courses,
  initial,
  step,
  gateX,
} from "../../../game-portfolio/games/05-countercurrent/src/rules.ts";
let r = initial(0, 0, "dart");
for (let i = 0; i < 80; i++) r = step(r, 0);
const c = courses[r.course];
console.log(
  JSON.stringify({
    name: c.name,
    r,
    gates: c.gates.map((g) => ({ ...g, x: gateX(r, g) })),
    rocks: c.rocks,
    timeLeft: c.timeLimit - r.time,
  }),
);
