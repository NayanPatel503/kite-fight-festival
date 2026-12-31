# Kite Fight

A kite-fighting game in the browser, with two ways to play:

- **Festival:** alone against computer flyers. Six stages, each with its own place and a number of kites to cut. Clearing one opens the next, and your browser remembers it.
- **Multiplayer:** up to 10 people share a sky in real time, in rounds against the clock. Most cuts wins, then a new round begins.

Before flying you pick one of 24 kites and one of 3 strings. Racers are quick but wear sooner, Tukkals are slow but hard to cut, and Patangs are in between. Saddi lasts long, Sharp manja cuts fast and snaps fast, and Manja is in between.

## Play

Needs Node 24.

    npm install
    npm start

Open http://localhost:2567 in two windows, or on two devices.

**On a phone:** connect it to the same Wi-Fi as this computer and open `http://<computer's address>:2567`. On Linux, `hostname -I` shows the address. Hold the phone upright. Tap to turn and swipe vertically to control the line.

There is one flight controller. The game stays upright on phones and uses a centred portrait view on desktop.

| Action | Mouse | Keyboard | Phone |
|---|---|---|---|
| Spin to aim | Click | S or Space | Tap the sky |
| Release line | Scroll up | D or ↓ | Swipe up and hold |
| Pull toward the yellow tip | Scroll down | A, W or ↑ | Swipe down and hold |
| Run for a falling kite, or go back | Run for it | R | Run for it |
| While running | The mouse steers, a click jumps | Space jumps | Drag to steer, Jump |
| Zoom | In Settings | Z | In Settings |

Fly straight across a rival's string and you are in a pench: neither string can pass through the other. A fast swoop bites at once. Then pull away, let go for a moment, and pull again. A long pull goes blunt, and the word beside the knot tells you when to let go. The white bar is your string, the red one theirs. The upper kite gets out by flying up, the lower one by flying down.

A cut kite floats down onto a roof. Run over the roofs and jump the lanes to catch it before it is gone. A caught kite counts as much as a cut one. While you run nobody can cut yours. In multiplayer the first to reach it keeps it.

Open Settings for zoom, sound, full screen, and a list of the flight gestures and shortcuts. The list of cuts appears for a moment whenever it changes.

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

## Change the settings

Open `/admin`, for example http://localhost:2567/admin. There you choose the multiplayer view, how many minutes a round lasts (5 at first) and, for each stage, how many kites to cut, how many rivals fly, how skilled they are and how hard the wind blows. Changes count from the next game that someone starts, and new minutes from the next round.

The first time the server starts it prints a password for this page. Change it on the page itself. If you forget it, stop the server, delete the `password` part from `settings.json`, and start again: a new one is printed.

## Test

    npm test

To play with a slow connection, add delay. 100 gives a round trip of about 102 ms:

    LAG_MS=100 npm start

## Tune the feel

Flight numbers are in `shared/flight.js`, cutting numbers are at the top of `shared/fight.js`, and running and falling kites are in `shared/loot.js`. The town's houses are in `shared/town.js`, and what stands on them in `client/town.js`.

The design and build plan are in `docs/superpowers/`.

## Change the photo of a place

Each stage in `shared/stages.js` names its `photo`: four pictures and a small one in `client/photos/`. Both tools take a brightness and a warmth, where 1 changes nothing.

- A wide photo of a city (needs Python with Pillow and numpy). A photo of 90 or 180 degrees is mirrored to fill the circle. The numbers are the degrees it covers and the height of its horizon, from 0 at the top to 1 at the bottom: `python3 tools/wrap-photo.py city.jpg sunset 180 0.4`
- A full 360 photo, twice as wide as it is tall (needs Pillow). The first number says which part is straight ahead: `python3 tools/cut-photo.py my-roof.jpg 0.5 1 1 sunset`. This one does not make the small picture.

## Credits

Photos, changed to fill the whole sky and recoloured, and shared under the same licence, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/):

- Jaipur Sunset and Jaipur Dusk: [Jaipur evening kites 2011](https://commons.wikimedia.org/wiki/File:Jaipur_evening_kites_2011.jpg) by Sfu, Wikimedia Commons.
- Kutch: [Picturise](https://commons.wikimedia.org/wiki/File:Picturise.jpg) by Hardik Senghani, Wikimedia Commons.
- Pink City Bazaar and Uttarayan Night: [Jaipur, panorama centra města](https://commons.wikimedia.org/wiki/File:Jaipur,_panorama_centra_m%C4%9Bsta.jpg) by Aktron, Wikimedia Commons.

Surat: [Cable Bridge Surat India](https://commons.wikimedia.org/wiki/File:Cable_Bridge_Surat_India.jpg) by Pravega, Wikimedia Commons, public domain (CC0). `surat-small.webp` is a picture of the game itself, so remake it by hand after running the tool.

"Kapyo chhe", "Lapet" and "Kai po che" in `client/sounds/` are short pieces of two songs the owner added. Get the song makers' permission before making the game public.

Recordings from Freesound, public domain (CC0): the kite's paper is [Papers Flapping; Intense; 2](https://freesound.org/people/RossBell/sounds/389438/) by RossBell, and the string in the hand is [Rope - leash - slide](https://freesound.org/people/ValentinPetiteau/sounds/624488/) by ValentinPetiteau. Both were cut so that they repeat.
