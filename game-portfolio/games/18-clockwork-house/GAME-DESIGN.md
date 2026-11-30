# The Clockwork House — game design

The Clockwork House is an original, turn-based stealth puzzle played as a small 3D dollhouse. A beat passes only after the courier acts, so each move is a readable commitment rather than a reflex test.

## Campaign and goals

The campaign has 60 authored rooms: ten in each of six wings—The Service Halls, Brass Gallery, Sleepless Ward, Upper Works, Listening Rooms, and Last Mechanism. Find the brass key and reach the exit. The Memory Workshop reuses those same 60 room layouts with a stricter goal: collect both key and hidden memory before exiting. It is a challenge route, not another bank of generated rooms.

Three stars are possible in a room: escape, recover its memory, and escape without rewinds or hints. The full map therefore totals 180 stars. The daily room deterministically selects one entry from the existing 60-room bank using the calendar date; it does not claim infinite new content.

## Systems

- Push crates onto brass plates to hold plate gates open.
- Pull adjacent switches; clock gates open only during their beat window, and later gates can require both lever and plate.
- Ride powered lifts between the floor and the upper works.
- Open the lamp to collect keys and memories; close it in shadow to narrow ordinary sight.
- Ring a bell to draw a Listener; waits intentionally advance the room.
- Rewind restores the full snapshot: player, crate, key/memory, lamp, beat, bell, and guard state.

Five keeper types create distinct planning problems: Patrol follows a route; Sentry rotates; Listener investigates noise or bell; Lamplighter exposes nearby shadows; Hunter follows a lit lamp and loses the pursuit when it is closed.

## Solvability and hints

The generator rejects a candidate whenever its normal route or its workshop memory route is unsolvable. Stored routes provide an independently replayable proof for every one of the 60 rooms in both modes. The in-game hint uses a bounded worker search from the current state and is terminated whenever the player acts or leaves the room.

## Interaction

The action pad supplies four moves, wait, interact/lift, lamp, bell, rewind, and hint. The design is portrait-first: no keyboard, precision drag, or real-time response is required.
