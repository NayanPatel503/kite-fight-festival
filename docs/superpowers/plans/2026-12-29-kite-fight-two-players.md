# Two-Player Kite Fight Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two people on phones or laptops fly kites in the same sky and cut each other's strings.

**Architecture:** Flight and fight rules are plain functions in `shared/`, used by both server and browser. The server runs them 30 times a second and decides every cut; the browser runs flight only for the player's own kite, so it responds at once, and is corrected by the server.

**Tech Stack:** Node 24, JavaScript modules, Colyseus 0.18, Express 5, browser canvas, `node:test`. No bundler.

**Spec:** `docs/superpowers/specs/2026-12-29-kite-game-design.md`

**Scope:** build steps 1 and 2 of the spec (section 10). The spec says to stop there and judge whether it is fun, and the answer can change the rules, so later steps get their own plans:
- Plan 2: 100-player sky and load test (step 3), including "most damage in the last 2 seconds" scoring
- Plan 3: joining, private skies, reconnecting, name filter, Remove (step 4)
- Plan 4: shouts, mute, shout limit, rounds, leaderboard, changing wind, sounds (step 5)
- Plan 5: going online for free (step 6)
- Plan 6: live voice (step 7)

## Global Constraints

- No source file over 1,000 lines and no file over 1 MB in the project.
- Works on current Chrome, Safari, Firefox and Edge, on phones and laptops. Phones are played in landscape.
- Zero running cost. No paid service is used without the owner's decision.
- Browsers send only button presses.
- Every screen shows the same width of view: 90 degrees.
- No protection beyond the four in spec section 7 is added without asking the owner.
- Commit messages carry no co-author line.

## Review Focus

1. The player switches app or tab while holding Pull: the button must let go, not stay stuck. (Task 4)
2. The rival leaves while strings are crossed: play continues, nobody scores, the place opens up. (Task 3)
3. A button message arrives empty or malformed: treat it as no buttons pressed; the sky keeps running. (Task 3)
4. Both strings snap in the same step: both players score. (Task 2)
5. The browser pauses for a long time, then resumes: the kite continues without a freeze or fast-forward. (Task 4)

## Files

| File | Responsibility |
|---|---|
| `shared/flight.js` | Sky measurements, making a kite, moving a kite |
| `shared/fight.js` | String crossing, wear, cuts, return after a cut |
| `server/sky.js` | One Colyseus room: players in, buttons in, positions out |
| `server/index.js` | Start the server and serve the browser files |
| `client/index.html` | Page, name box, buttons, styles |
| `client/input.js` | Keyboard and touch to button state |
| `client/draw.js` | Draw the sky on the canvas |
| `client/main.js` | Connect, predict own kite, run the frame loop |
| `test/*.test.js` | One test file per tested module |

---

### Task 1: A kite that flies

**Files:** Create `package.json`, `.gitignore`, `shared/flight.js`, `test/flight.test.js`

**Interfaces (produces):**
- `DT = 1/30`, `ROOF_GAP = 60`, `ROOFS = 100`, `VIEW_WIDTH = 1200`, `MIN_LEN = 80`, `MAX_LEN = 480`, `MAX_REEL = 140`
- `newKite({ id, name, roof }) -> kite` with `{ id, name, roof, a: 0, va: 0, len: 200, reel: 0, str: 100, score: 0, down: 0, safe: 2, crossed: false, input: {} }`
- `roofX(kite) -> number`: `roof * ROOF_GAP`
- `kitePos(kite) -> { x, y }`: `y` is height above the roofs
- `stepKite(kite, wind, dt = DT) -> void`: changes the kite in place

`a` is the string's angle from straight up in radians, positive to the right. `reel` is string speed: negative for Pull, positive for Release. `input` is `{ left, right, pull, release }`.

- [ ] **Step 1: Set up the project.** Run `git init`. In `package.json`: `"type": "module"`, `"private": true`, scripts `"start": "node server/index.js"` and `"test": "node --test"`. `.gitignore` contains `node_modules`.

- [ ] **Step 2: Write the failing tests**

```js
const fly = (kite, input, seconds, wind = 0) => {
  kite.input = input;
  for (let i = 0; i < Math.round(seconds * 30); i++) stepKite(kite, wind);
  return kitePos(kite);
};
const kite = (over) => Object.assign(newKite({ id: 'a', name: 'A', roof: 0 }), over);

test('pull makes a leaning kite climb while its string shortens', () => {
  const k = kite({ a: Math.PI / 3, len: 300 });
  const { y } = fly(k, { pull: true }, 1);
  assert.ok(y > 160);
  assert.ok(k.len < 200);
});
test('release lets the wind carry the kite much further than idling', () => {
  const idle = fly(kite(), {}, 1, 1).x;
  const released = fly(kite(), { release: true }, 1, 1).x;
  assert.ok(idle > 0);
  assert.ok(released > idle * 3);
});
test('left and right steer', () => {
  assert.ok(fly(kite(), { left: true }, 1).x < 0);
  assert.ok(fly(kite(), { right: true }, 1).x > 0);
});
test('a string at either limit counts as still', () => {
  const short = kite(); fly(short, { pull: true }, 10);
  assert.deepEqual([short.len, short.reel], [80, 0]);
  const long = kite(); fly(long, { release: true }, 10);
  assert.deepEqual([long.len, long.reel], [480, 0]);
});
test('a kite never goes below the roofs', () => {
  assert.ok(fly(kite(), { right: true, release: true }, 10, 1).y > 0);
});
```

- [ ] **Step 3: Run `npm test`.** Expected: FAIL, `shared/flight.js` not found.

- [ ] **Step 4: Implement `shared/flight.js`.** These numbers were tried in a simulation and pass the tests:

```js
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export function stepKite(k, wind, dt = DT) {
  const { left, right, pull, release } = k.input;
  const wanted = (!!release - !!pull) * MAX_REEL;
  k.reel += clamp(wanted - k.reel, -350 * dt, 350 * dt);
  k.len = clamp(k.len + k.reel * dt, MIN_LEN, MAX_LEN);
  if (k.len === MIN_LEN || k.len === MAX_LEN) k.reel = 0;
  const pulling = Math.max(0, -k.reel) / MAX_REEL;
  const releasing = Math.max(0, k.reel) / MAX_REEL;
  const turn = (!!right - !!left) * 1.4
    + wind * (0.15 + 0.35 * releasing)
    - clamp(k.a / 0.1, -1, 1) * 0.9 * pulling;
  k.va += (turn - k.va) * Math.min(1, dt * 5);
  k.a = clamp(k.a + k.va * dt, -1.4, 1.4);
  if (Math.abs(k.a) === 1.4) k.va = 0;
}
```

- [ ] **Step 5: Run `npm test`.** Expected: 5 pass.
- [ ] **Step 6: Commit** `git add -A && git commit -m "add kite flight rules and design docs"`

---

### Task 2: Cutting strings

**Files:** Create `shared/fight.js`, `test/fight.test.js`

**Interfaces:**
- Consumes: everything `shared/flight.js` produces
- Produces: `stringsCross(kiteA, kiteB) -> boolean`; `stepFight(kites, dt = DT) -> [{ by, cut }]`, an array of kite ids for cuts made in this step. It changes `str`, `score`, `crossed`, `down` and `safe` in place.

**Values:** `WEAR = 80` strength a second at full string speed, halved when the losing string is itself moving. `REFILL = 10` a second when not crossed, up to 100. After a cut `down = 3` seconds. On return the kite has the starting values for `a, va, len, reel, str`, with `safe = 2` seconds and its score kept. Kites with `down > 0` or `safe > 0` neither cut nor get cut.

- [ ] **Step 1: Write the failing tests**

```js
// A leans across B's string
const pair = () => {
  const a = Object.assign(newKite({ id: 'a', name: 'A', roof: 0 }), { a: 1, len: 300, safe: 0 });
  const b = Object.assign(newKite({ id: 'b', name: 'B', roof: 3 }), { len: 300, safe: 0 });
  return [a, b];
};
const run = (kites, seconds) => {
  const cuts = [];
  for (let i = 0; i < Math.round(seconds * 30); i++) cuts.push(...stepFight(kites));
  return cuts;
};

test('crossing is detected both ways round', () => {
  const [a, b] = pair();
  assert.equal(stringsCross(a, b), true);
  assert.equal(stringsCross(b, a), true);
  a.a = -1;
  assert.equal(stringsCross(a, b), false);
});
test('two still strings do no damage', () => {
  const kites = pair(); run(kites, 5);
  assert.deepEqual(kites.map((k) => k.str), [100, 100]);
  assert.equal(kites[0].crossed, true);
});
for (const reel of [140, -140]) test(`a string moving at ${reel} cuts a still one`, () => {
  const kites = pair(); kites[0].reel = reel;
  assert.deepEqual(run(kites, 1.4), [{ by: 'a', cut: 'b' }]);
  assert.equal(kites[0].score, 1);
  assert.equal(kites[0].str, 100);
});
test('both strings snapping in one step scores for both', () => {
  const kites = pair(); kites.forEach((k) => { k.reel = 140; });
  assert.equal(run(kites, 1.4).length, 0);
  assert.equal(run(kites, 1.4).length, 2);
  assert.deepEqual(kites.map((k) => k.score), [1, 1]);
});
test('a cut kite returns after 3 seconds and is safe for 2', () => {
  const kites = pair(); kites[0].reel = 140; run(kites, 1.4);
  run(kites, 2.5); assert.ok(kites[1].down > 0);
  run(kites, 1); assert.equal(kites[1].down, 0); assert.equal(kites[1].str, 100);
  assert.ok(kites[1].safe > 0);
  assert.equal(run(kites, 1).length, 0); assert.equal(kites[1].str, 100);
});
test('strength refills when nothing is crossing', () => {
  const kites = pair(); kites[0].a = -1; kites[1].str = 50; run(kites, 1);
  assert.ok(Math.abs(kites[1].str - 60) < 0.01);
});
```

- [ ] **Step 2: Run `npm test`.** Expected: the fight tests FAIL, `shared/fight.js` not found.
- [ ] **Step 3: Implement `shared/fight.js`.** `stringsCross` is a standard two-segment test from `(roofX, 0)` to `kitePos`. In `stepFight`, count down timers first, add up damage for all pairs, and only then apply it, so neither player gains from their place in the list. If several kites damage one string, the one doing most damage in that step gets the cut.
- [ ] **Step 4: Run `npm test`.** Expected: all pass.
- [ ] **Step 5: Commit** `git commit -am "add string cutting rules"` after `git add shared test`

---

### Task 3: Two players in one sky

**Files:** Create `server/sky.js`, `server/index.js`, `test/sky.test.js`; modify `package.json`

**Interfaces:**
- Consumes: `newKite`, `stepKite`, `stepFight`
- Produces:
  - `server/index.js` exports `server` and listens on `process.env.PORT || 2567`
  - Room name `sky`; join option `{ name }`
  - Browser sends `input`: `{ left, right, pull, release }`
  - Browser receives `sky` 15 times a second: `{ wind, kites }`, where each kite has every `newKite` field except `input`. A player's own kite has `id === room.sessionId`.
  - Browser receives `cut`: `{ by, cut }`
  - Web paths: `/` for `client/`, `/shared/` for `shared/`, `/colyseus.js` for `node_modules/@colyseus/sdk/dist/colyseus.js` (defines the global `Colyseus`)

- [ ] **Step 1: Install** `npm i colyseus@0.18.12 @colyseus/sdk@0.18.11 express@5`
- [ ] **Step 2: Write the failing tests.** Set `process.env.PORT = '25670'` before a dynamic `import('../server/index.js')`; connect with `new Client('ws://localhost:25670')`; end with `after(() => server.gracefullyShutdown(false))`. Wait for messages, never for fixed times, with a 5 second limit per test.

```js
test('two players share a sky and a third gets a new one', /* r1.roomId === r2.roomId, r3.roomId !== r1.roomId */);
test('both players see both names', /* sky.kites names sorted equal ['Asha', 'Ravi'] */);
test('holding release lengthens my string', /* send input { release: true }; later own len > 200 */);
test('empty and malformed input means no buttons', /* send undefined, null, 'x', { pull: {} } then {}; sky messages keep arriving */);
test('when a player leaves, their kite goes, scores stay, and the place opens', /* one kite left, score 0; next joiner gets same roomId */);
```

- [ ] **Step 3: Run `npm test`.** Expected: the sky tests FAIL, `server/index.js` not found.
- [ ] **Step 4: Implement `server/sky.js`** as `export class Sky extends Room` with `maxClients = 2`. Players take rooftop 48, or 51 if 48 is taken. `wind` is a constant 1. `setSimulationInterval` at `1000 / 30` steps every kite with `down === 0`, then calls `stepFight`, broadcasts each cut, and broadcasts `sky` on every second step. Input is stored as four booleans read with optional chaining and `=== true`.
- [ ] **Step 5: Implement `server/index.js`** with `defineServer({ rooms: { sky: defineRoom(Sky) }, express: (app) => ... })` and `await server.listen(port)`. If `LAG_MS` is set, call `server.simulateLatency(Number(process.env.LAG_MS))`.
- [ ] **Step 6: Run `npm test`.** Expected: all pass and the process exits by itself.
- [ ] **Step 7: Commit** `git add -A && git commit -m "add two-player sky server"`

---

### Task 4: The game on screen

**Files:** Create `client/index.html`, `client/input.js`, `client/draw.js`, `client/main.js`, `test/client.test.js`

**Interfaces:**
- Consumes: Task 3's messages and web paths; `stepKite`, `kitePos`, `roofX`, `DT`, `VIEW_WIDTH` from `/shared/flight.js`
- Produces:
  - `input.js`: `watchInput(target, buttons, onChange) -> void`. `target` is `window`; `buttons` is `{ left, right, pull, release }` of elements; `onChange(input)` runs only when the state changes.
  - `draw.js`: `draw(ctx, { kites, me, wind, sparks }) -> void`
  - `main.js`: `stepsFor(elapsedSeconds) -> number`: whole 1/30 steps to run now, never more than 5. Leftover time is carried over, except after a pause that hits the cap, when it is dropped. Browser start-up code runs only when `document` exists, so the test can import the file.

- [ ] **Step 1: Write the failing tests** using plain `EventTarget` objects as `target` and buttons

```js
test('arrow keys steer, W pulls, S releases', /* keydown KeyW -> { left:false, right:false, pull:true, release:false } */);
test('holding a key does not repeat onChange', /* two keydown KeyW -> one call */);
test('two buttons can be held at once', /* pointerdown on right and pull -> both true */);
test('losing focus lets go of everything', /* keydown KeyW, then blur on target -> all false */);
test('a cancelled touch lets go', /* pointerdown then pointercancel on pull -> pull false */);
test('a long pause does not fast-forward', () => {
  assert.equal(stepsFor(60), 5);
  assert.equal(stepsFor(0), 0);
});
```

- [ ] **Step 2: Run `npm test`.** Expected: the client tests FAIL, files not found.
- [ ] **Step 3: Implement `client/input.js`.** Use `event.code` for keys and pointer capture for touch, so a finger sliding off a button still lets go correctly.
- [ ] **Step 4: Implement `client/index.html`.** Name box (`maxlength="16"`, remembered in `localStorage`), a Play button, a full-screen canvas, and Left, Right, Pull and Release as real `<button>` elements at least 64 px tall with `touch-action: none` and text selection off. Load `/colyseus.js` before `main.js`. On an upright phone, show "Turn your phone sideways".
- [ ] **Step 5: Implement `client/draw.js`.** Scale so 1200 units fill the width, with the player's own kite centred. Draw a sunset sky, rooftops, strings, coloured diamond kites with names, a wind arrow, both scores, and a strength bar beside any crossed kite. Draw sparks where strings cross. A cut kite drifts off with the wind for its 3 seconds, and a safe kite is half transparent. Redraw at the right size after a resize or rotation.
- [ ] **Step 6: Implement `client/main.js`.** Run `stepKite` on the player's own kite, and move each value 10% of the way to the server's on every `sky` message. If the string length differs by more than 60, or `down` has just changed, copy the server's values. Draw the rival smoothly between the last two messages. Show "Waiting for another player" when alone, and "Connection lost" with a Play again button when the connection ends.
- [ ] **Step 7: Run `npm test`.** Expected: all pass.
- [ ] **Step 8: Check it in a browser.** Run `npm start` and open `http://localhost:2567` in two windows. Confirm that both kites appear in both windows, all controls work by keyboard and by button, a cut shows the same result in both, the score rises, and the console has no errors.
- [ ] **Step 9: Commit** `git add -A && git commit -m "add playable two-player game"`

---

### Task 4B: First-person 3D view

Added 2026-12-29 after the owner asked for 3D like Pipa Combate 4. Replaces `client/draw.js`; the rules, controls and server messages do not change.

**Files:** Create `client/space.js` (where things are in 3D), `client/view.js` (camera, effects, frame), `client/city.js` (sky and city), `client/kite3d.js` (kites, strings, people, hands), `test/space.test.js`. Modify `client/main.js`, `client/index.html`, `server/index.js`, `test/sky.test.js`. Delete `client/draw.js`.

**Interfaces:**
- `space.js`: `toWorld(x, y) -> { x, y, z }`, a straight-line mapping onto a leaning sheet; `crossingPoint(kiteA, kiteB) -> { x, y }` in sky units; `cameraPose(roofX, kitePos) -> { x, y, z, yaw, pitch }`; `H_FOV = 90` degrees
- `view.js`: `createView(canvas) -> { draw({ kites, me, wind, dt }), cut(kiteId) }`

- [ ] **Step 1:** Install `three`, serve its build folder at `/three/`, and add an import map to the page.
- [ ] **Step 2:** Write failing tests: a crossing point lies on both strings in 3D; for every string angle and length, the player's kite and hands stay in view on an 844 x 330 phone.
- [ ] **Step 3:** Implement `space.js`, then the city, kites and view.
- [ ] **Step 4:** `npm test`; expected: all pass. Play it in two browsers and check phone and laptop screenshots, a cut, a rival leaving and an empty console.

---

### Task 4C: Ten players, Jodhpur, real kite flying, kite picker

Added and built on 2026-12-29 after the owner asked for a game closer to Pipa Combate 4 with about 10 players. It replaces the city in Task 4B, the left and right controls in Tasks 1 and 4, and the two-player limit in Task 3. The spec holds the current rules.

---

### Task 5: Is it fun?

**Files:** Modify values in `shared/flight.js` and `shared/fight.js` only if play shows a need; create `README.md`

- [ ] **Step 1: Write `README.md`** with how to install, start, test, play from a phone on the same Wi-Fi (`http://<computer's address>:2567`), and test with delay.
- [ ] **Step 2: Measure the delay setting.** Start with `LAG_MS=100` and read the round trip with `room.ping((ms) => console.log(ms))` in the browser. Adjust `LAG_MS` until it reads about 100 ms, and record that value in the README.
- [ ] **Step 3: The owner plays** with another person, on two phones, for at least 10 minutes: first without delay, then with it.
- [ ] **Step 4: Ask the owner:** Did the kite go where you wanted? When you were cut, did you know why? Did either of you shout? Did you want another go?
- [ ] **Step 5: Tune and replay** until the owner says it is fun. If a rule changes, update the spec and its test together. Run `npm test`; expected: all pass.
- [ ] **Step 6: Commit** `git add -A && git commit -m "tune kite feel and add readme"`

Do not start Plan 2 until the owner says yes.
