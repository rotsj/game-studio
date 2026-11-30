# Read the green

Switchback Links is a precision golf game about selecting a club, reading surfaces and recovering from a poor lie. Each shot starts at the ball’s actual resting position. Pull direction covers a full circle and pull distance controls power. A fixed 60 Hz simulation advances only during ball motion; pause, notes and backgrounding freeze it.

The 48-hole campaign spans six eight-hole landscapes: fairway, sand, water, ice, side banks and wind fields. Tee/cup positions, zones, wind strength and moving bar geometry vary. Every hole also has a different alternate tee. Cup capture requires a ball within 11 units of the cup at speed no greater than 2.1; there is no snapping from across the course.

## Club choices

- Draw: a gentle curve and long rolling range.
- Punch: low speed and strong friction for short placement.
- Bank: retains more speed on the visible side rails.
- Skip: one continuous water-band crossing; a second crossing fails.
- Brake: strong stopping power for an approach.
- Windcut: resists crosswind forces.

Draw, Punch and Bank are owned initially. Skip costs 18 tokens, Brake 26 and Windcut 34. A three-slot bag allows only different owned clubs. Active rounds retain their starting bag. Gold/silver/clay awards are 3/2/1 tokens, and a better medal pays only the difference. Standard and alternate tees have independent awards. Repeated equal scores do not farm currency.

## Progress and replay

Finishing a career hole opens the next and stores the best strokes. Forty-eight cups reach a campaign-completion screen. The scorecard toggles standard/alternate tees and records both. A six-hole UTC daily uses standard tees and a starter bag independent of purchased clubs; only total strokes after all six are recorded, and daily play does not bypass career locks. Precision improvements, alternate lines and club tradeoffs support replay; playtime/retention claims require human testing.

The application owns its Canvas renderer, rules, audio, versioned session schema, offline worker and dependencies. Test planners predict normal shots and simulate the same tick function. Browser playthroughs use actual drag input, club selection and bank/retry buttons; there is no mutation-based win hook. Read-only diagnostics return cloned state.
