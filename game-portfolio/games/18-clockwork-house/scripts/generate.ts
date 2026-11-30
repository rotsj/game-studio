import { writeFileSync } from 'node:fs';
import { newGame, solve, WINGS, type Room, type GuardKind } from '../src/rules.ts';
const hash = (n: number) => {
  let x = n | 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return (x ^ (x >>> 16)) >>> 0;
};
const rooms: Room[] = [],
  audit = [];
for (let wing = 0; wing < 6; wing++)
  for (let level = 0; level < 10; level++) {
    let found = false;
    const id = wing * 10 + level;
    for (let attempt = 0; attempt < 250 && !found; attempt++) {
      let seed = hash(5003 + id * 271 + attempt * 733);
      const rnd = (n: number) => {
        seed = hash(seed + 17);
        return seed % n;
      };
      const open: number[] = [];
      for (let y = 1; y <= 7; y++) for (let x = 1; x <= 5; x++) if (y !== 4) open.push(y * 7 + x);
      const gateX = 1 + rnd(5),
        gate = 28 + gateX;
      open.push(gate);
      const bottom = open.filter((n) => Math.floor(n / 7) >= 5),
        top = open.filter((n) => Math.floor(n / 7) <= 3);
      const pick = (list: number[], except: number[] = []) => {
        const a = list.filter((n) => !except.includes(n));
        return a[rnd(a.length)];
      };
      const start = 50,
        exit = 12,
        key = pick(wing >= 2 ? top : bottom, [start, exit]),
        crate = wing === 0 || wing === 5 ? pick(bottom, [start, key]) : -1,
        plate = crate >= 0 ? pick(bottom, [start, key, crate]) : -1,
        lever =
          wing === 1 || wing === 3 || wing === 5 ? pick(bottom, [start, key, crate, plate]) : -1,
        relic = pick(top, [exit, key]);
      const forbidden = [start, exit, key, crate, plate, lever, relic, gate, gate - 7, gate + 7];
      for (let n = 0; n < 2 + (level % 3); n++) {
        const cell = pick(open, forbidden);
        if (cell !== undefined) {
          open.splice(open.indexOf(cell), 1);
          forbidden.push(cell);
        }
      }
      const upper = wing === 3 || (wing === 5 && level >= 5);
      let lift = -1,
        actualExit = exit;
      if (upper) {
        lift = pick(bottom.filter(n=>open.includes(n)), [start, crate, plate, key, lever]);
        for (let y = 1; y <= 7; y++) open.push(63 + y * 7 + 3);
        for (let x = 1; x <= 5; x++) {
          open.push(63 + Math.floor(lift / 7) * 7 + x);
          open.push(63 + 7 + x);
        }
        actualExit = 75;
        open.push(lift + 63);
      }
      const room: Room = {
        id,
        wing,
        name: `${WINGS[wing]} ${level + 1}`,
        open: [...new Set(open)],
        start,
        exit: actualExit,
        key,
        relic,
        crate,
        plate,
        gate,
        lever,
        lift,
        gateRule:
          wing === 0
            ? 'plate'
            : wing === 1
              ? 'clock'
              : wing === 3
                ? 'lever'
                : wing === 5
                  ? 'both'
                  : 'none',
        gears: wing === 1 ? [pick(top.filter(n=>open.includes(n)), [key, relic, exit])] : [],
        shadows: open.filter((n) => ((n % 7) + Math.floor(n / 7)) % 2 === 0),
        bell: wing >= 4 ? pick(top.filter(n=>open.includes(n)), [key, relic, exit]) : -1,
        guards: [],
        par: 0,
      };
      if (wing === 2 || wing >= 4) {
        const kinds: GuardKind[] =
          wing === 2
            ? ['patrol', 'sentry', 'lantern']
            : wing === 4
              ? ['listener', 'hunter']
              : ['patrol', 'sentry', 'listener', 'lantern', 'hunter'];
        const kind = kinds[level % kinds.length];
        const row = 1 + rnd(3);
        const segments:number[][]=[[]];
        for(let x=1;x<=5;x++) {const n=row*7+x;if(room.open.includes(n))segments.at(-1)!.push(n);else segments.push([])}
        const line=segments.sort((a,b)=>b.length-a.length)[0];
        if(line.length<3)continue;
        const path=[...line,...line.slice(1,-1).reverse()];
        room.guards = [
          {
            kind,
            path:
              kind === 'listener'
                ? [gate]
                : kind === 'sentry'
                  ? [path[Math.floor(path.length / 2)]]
                  : path,
            start: rnd(kind === 'listener' || kind === 'sentry' ? 1 : path.length),
            facing: rnd(4),
          },
        ];
      }
      const route = solve(newGame(room), id >= 55 ? 160000 : 65000);
      if (
        route &&
        route.length >= 12 + Math.floor(level / 3) &&
        solve(newGame(room, 'workshop'), 220000, true) &&
        !rooms.some(
          (r) =>
            r.open.join(',') === room.open.join(',') &&
            r.crate === room.crate &&
            r.key === room.key,
        )
      ) {
        room.par = route.length;
        rooms.push(room);
        audit.push({ id, attempt, solution: route, par: route.length });
        console.log(id, route.length, attempt);
        writeFileSync('src/rooms.json', JSON.stringify(rooms));
        writeFileSync('evidence/room-routes.json', JSON.stringify(audit, null, 2));
        found = true;
      }
    }
    if (!found) throw new Error(`No room ${id}`);
  }
writeFileSync('src/rooms.json', JSON.stringify(rooms));
writeFileSync('evidence/room-routes.json', JSON.stringify(audit, null, 2));
