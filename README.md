# Kite Fight

A real-time kite-fighting game in the browser. Up to 10 players share a sky.

## Play

Needs Node 24.

    npm install
    npm start

Open http://localhost:2567 in two windows, or on two devices.

**On a phone:** connect it to the same Wi-Fi as this computer and open `http://<computer's address>:2567`. On Linux, `hostname -I` shows the address. Play it sideways. This also works with auto-rotate off: the game turns itself. The corner button next to the sound fills the screen. iPhones do not allow that, so there the button explains Share, then Add to Home Screen. The ⚙ button switches between the buttons and touching the sky: tap the left side to tug, hold it to pull, hold the right side to release.

| Action | Mouse | Keyboard | Buttons |
|---|---|---|---|
| Tug: dart where the nose points | Left click | S or Space | Tug |
| Pull | Hold left, or scroll down | A, W or ↑ | Pull |
| Release | Hold right, or scroll up | D or ↓ | Release |
| Shout, once every 3 seconds | Press the wheel | Q | The shout button; ▴ to choose another |

The ⚙ button at the top right chooses between playing with the mouse and with buttons on the screen. The keys work either way. Phones start with touching the sky, and can change to buttons there too.

The kite's nose keeps turning. Tug when it points where you want to go. Cross a rival's string, then pull, tug or release to cut it. A still string takes the most damage.

## Play with friends outside your Wi-Fi

This uses Cloudflare Tunnel. It is free and needs no account. The game still runs on this computer, so keep the computer awake.

**Start**

1. Open a terminal and start the game. Skip this if it is already running.

       cd ~/kite-multiplayer-game
       npm start

2. Open a second terminal and start the link:

       cloudflared tunnel --url http://localhost:2567

3. Look for an address like `https://some-words-here.trycloudflare.com` in that terminal. Open it yourself first. A new address can take up to about 15 minutes to work.
4. When it opens, send it to your friends.

Keep both terminals open while you play.

**Stop**

- Close the link: press `Ctrl+C` in the second terminal. The address stops working for everyone.
- Close the game too: press `Ctrl+C` in the first terminal.
- If the terminal is already closed, `pkill cloudflared` closes the link.

Good to know:

- Every start gives a new address. The old one never comes back.
- Anyone who has the address can play, so stop the link when you are done.
- If `cloudflared` is missing, get it from https://github.com/cloudflare/cloudflared/releases.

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
