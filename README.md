# Kite Fight

A real-time kite-fighting game in the browser. This first version is for two players per sky.

## Play

Needs Node 24.

    npm install
    npm start

Open http://localhost:2567 in two windows, or on two devices.

**On a phone:** connect it to the same Wi-Fi as this computer and open `http://<computer's address>:2567`. On Linux, `hostname -I` shows the address. Hold the phone sideways.

| Action | Keyboard | Phone |
|---|---|---|
| Steer | Left and right arrows | ◀ ▶ |
| Pull | W | Pull |
| Release | S | Release |

Cross your rival's string, then pull or release to cut it. A still string takes the most damage.

## Test

    npm test

To play with a slow connection, add delay. 100 gives a round trip of about 102 ms:

    LAG_MS=100 npm start

## Tune the feel

Flight numbers are in `shared/flight.js`, and cutting numbers are at the top of `shared/fight.js`.

The design and build plan are in `docs/superpowers/`.
