# Kite Fight

A real-time kite-fighting game in the browser. Up to 10 players share a sky.

## Play

Needs Node 24.

    npm install
    npm start

Open http://localhost:2567 in two windows, or on two devices.

**On a phone:** connect it to the same Wi-Fi as this computer and open `http://<computer's address>:2567`. On Linux, `hostname -I` shows the address. Hold the phone sideways.

| Action | Mouse | Keyboard | Phone |
|---|---|---|---|
| Tug: dart where the nose points | Click the sky | S or Space | Tug, or tap the sky |
| Pull | Scroll down | A, W or ↑ | Pull |
| Release | Scroll up | D or ↓ | Release |
| Shout, once every 3 seconds | The shout button | Q | The shout button; ▴ to choose another |

The kite's nose keeps turning. Tug when it points where you want to go. Cross a rival's string, then pull, tug or release to cut it. A still string takes the most damage.

## Test

    npm test

To play with a slow connection, add delay. 100 gives a round trip of about 102 ms:

    LAG_MS=100 npm start

## Tune the feel

Flight numbers are in `shared/flight.js`, and cutting numbers are at the top of `shared/fight.js`.

The design and build plan are in `docs/superpowers/`.

## Change the rooftop photo

Use a 360 photo, twice as wide as it is tall. The number says which part is straight ahead: 0 is its left edge, 1 its right edge. Needs Python with Pillow.

```
python3 tools/cut-photo.py my-roof.jpg 0.5
```

## Credits

Rooftop photo: [Sunset JHB Central](https://polyhaven.com/a/sunset_jhbcentral) by Dimitrios Savva and Greg Zaal, Poly Haven, CC0. It stands in until the owner's own rooftop photo is ready.

Voices in `client/sounds/`: made with [Piper](https://github.com/OHF-Voice/piper1-gpl) and its `gu_IN-google-medium` voice, which was trained on [Google's Gujarati speech recordings](https://openslr.org/78/), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). To use a real voice instead, replace the MP3 file and keep its name.
