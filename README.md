# Kite Fight

A real-time kite-fighting game in the browser. Up to 10 players share a sky.

## Play

Needs Node 24.

    npm install
    npm start

Open http://localhost:2567 in two windows, or on two devices.

**On a phone:** connect it to the same Wi-Fi as this computer and open `http://<computer's address>:2567`. On Linux, `hostname -I` shows the address. Hold the phone sideways.

| Action | Keyboard | Phone |
|---|---|---|
| Tug: dart where the nose points | Space | Tug |
| Pull | W or ↑ | Pull |
| Release | S or ↓ | Release |
| Shout, once every 3 seconds | Q | The shout button; ▴ to choose another |

The kite's nose keeps turning. Tug when it points where you want to go. Cross a rival's string, then pull, tug or release to cut it. A still string takes the most damage.

## Test

    npm test

To play with a slow connection, add delay. 100 gives a round trip of about 102 ms:

    LAG_MS=100 npm start

## Tune the feel

Flight numbers are in `shared/flight.js`, and cutting numbers are at the top of `shared/fight.js`.

The design and build plan are in `docs/superpowers/`.

## Credits

City photo: [Brahmani Puri, Jodhpur](https://commons.wikimedia.org/wiki/File:Jodhpur-Mehrangarh_Fort-29-Brahmani_Puri-20131011.jpg) by Daniel Villafruela, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), resized and split in two. The versions in `client/photos/` are under the same licence.

Voices in `client/sounds/`: made with [Piper](https://github.com/OHF-Voice/piper1-gpl) and its `gu_IN-google-medium` voice, which was trained on [Google's Gujarati speech recordings](https://openslr.org/78/), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). To use a real voice instead, replace the MP3 file and keep its name.
