# Kite Fighting Game: Design

Status: approved 2026-12-29. After approval the owner set two more facts: most players are in India, and running the game must cost nothing. Items marked **(my call)** were not decided by the owner and can be changed.

## 1. What we are making and why

A real-time kite-fighting game in the browser. About 10 people share one live sky, cut each other's strings, and shout when it happens. People get in with one tap, or through a link from a friend, with nothing to install.

The moment the game exists for: you cut someone's kite, and everyone nearby sees it and hears you shout.

## 2. Goals

- 10 people in one sky (changed from 100 by the owner on 2026-12-29), in real time, on phones and laptops.
- From opening a link to flying in under 10 seconds on a normal 4G phone **(my call)**.
- Three ways in: Play now, invite link, private sky.
- Shout button for everyone. Live voice in private skies only.
- Four protections: mute, remove, bad-word filter for names, shout limit.

**Not in the first version:** accounts, saved history, computer-controlled kites, a shop, app store releases, live voice in public skies, player reporting.

**It has failed if** flying feels laggy, cuts feel random or unfair, or joining takes several steps.

## 3. What the player sees

### Start screen

    KITE FIGHT
    Name: [ Asha          ]
    [ PLAY NOW ]
    [ CREATE PRIVATE SKY ]

Opening a link shows the name box and one **Join** button. The name is remembered on that device.

### In the sky

Changed on 2026-12-29 at the owner's request: a first-person 3D view, inspired by the feel of Pipa Combate 4, with our own art and name.

            ◆ Ravi                      ◆ You
              \                        /
                \       ✨          /      ← strings cross
      ▟▙  ▟███▙   \   ▟▙       /  ▟██▙     3D city, sunset
     ▟███████████▙   \     /   ▟████████▙
                       🧵✋                  your hands and reel
     [ PULL ][ RELEASE ]                [ TUG ]

- **View (tuned 2026-12-29 from the owner's recording of Pipa Combate 4):** you stand on a rooftop inside a 360 photo. The camera follows your kite, so the kite stays near the middle and the city swings past. Letting string out takes the kite far away and makes it small. The string can be 720 units long (12 rooftops). Every screen shows the same width, 90 degrees **(my call)**.
- **Hands:** drawn by us in `tools/draw-hands.py`: a closed hand holds the string, an open one lets it run, and two hands pull it in.
- **Place (changed 2026-12-29):** the owner will supply a 360 photo of a real rooftop at sunset. Until then a free rooftop photo from Poly Haven (CC0) stands in.
- **Rivals:** each stands on the roof in front of you.
- **Kites:** the player picks one of 12 designs of our own before joining. They differ only in looks.
- **Cuts:** sparks, a small camera shake, and the loser's kite tumbling away.
- **Flying stays flat underneath:** all kites fly in one invisible sheet of sky that leans away from the rooftops. Strings therefore look crossed exactly when the rules say they are, for every player.
- Detail drops by itself on slower phones, but only while that makes the game faster.
- Other players are shown slightly in the past (under 0.1 seconds on a good connection, up to about 0.5 on a bad one), so their kites glide instead of stopping and jumping.
- A yellow tip marks your own kite's nose. New players see three short hints: Release, Tug, then how to cut.

A small map shows where the kites are across the whole sky. The ⚙ panel holds the player list, copy-link button, sound switch and, in private skies, the microphone switch. "Nearby" means within 10 rooftops, for seeing kites and for hearing shouts.

## 4. Joining

| Way in | What happens |
|---|---|
| **Play now** | You enter the busiest public sky that has space. If there is none, a new one opens. |
| **Invite link (public sky)** | You enter the same sky as your friend, on the free rooftop nearest to theirs. |
| **Private sky link** | Only people with the link can enter. Play now never sends anyone there. |

- Each sky holds 10 people. When it is full, a new sky opens.
- If a public invite link points to a sky that is full or closed, the player sees a message and a Play now button **(my call)**.
- If a private sky is full, the player sees "This sky is full" and a Try again button **(my call)**.
- A private sky closes 10 minutes after the last person leaves. After that its link stops working **(my call)**.
- If your connection drops, you have 20 seconds to come back with your score **(my call)**. Your kite cannot be cut during that time and is hidden from others. Built on 2026-12-29, ahead of step 4. Closing the page gives up the place at once.
- Skies live in memory only. Restarting the server ends all skies.

## 5. How the kite fight works

All numbers here are starting values to tune by playing **(my call)**.

**The sky:** a row of rooftops. Players stand on every second one. A string reaches about 12 rooftops to either side, so you mostly fight your neighbours. The two ends of the sky are plain edges. The row fills from the middle, unless an invite link places them near a friend.

**Flying (changed 2026-12-29 to be like a real fighter kite):**
- The kite's nose keeps turning by itself while the string is slack.
- **Tug** (tap): a short, sharp pull. The kite darts where its nose points, then the nose turns the other way.
- **Pull** (hold): the nose holds still, and the kite flies where it points while the string shortens.
- **Release** (hold): the string lengthens, and the wind carries the kite.
- Left alone, the kite settles downwind in the sky.
- On a computer, ⚙ chooses the mouse or on-screen buttons; the mouse is the default. Phones always use the buttons.
- Mouse: left click to tug, hold left or scroll down to pull, hold right or scroll up to release, press the wheel to shout. Keyboard: A to pull, S to tug, D to release, with the arrows, W and Space as well. Q to shout.
- A player with good timing can cross the sky in about 3 seconds with the wind and 7 against it.

**Wind:** one direction and strength for the whole sky. It changes smoothly every 20 to 40 seconds, and an arrow shows it.

**Cutting:**
1. Each string is a straight line from the rooftop to the kite and starts with 100 strength.
2. Crossing alone does no damage. Damage comes only from a string moving through Pull, Tug or Release, so every cut is something a player did.
3. The faster your string moves, the more your rival's string loses. All three count equally. A string that is itself moving takes half damage, so staying still is the weakest choice. A string at its shortest or longest limit counts as still.
4. A string at 0 snaps, and the player on the other side scores one cut.
5. If both snap in the same server step, both players score.
6. Every crossing counts at the same time. If several strings are crossing yours, the cut goes to the one that did the most damage in the last 2 seconds.
7. Strength refills slowly when nothing is crossing.

Crossing strings spark, make a scraping sound and show a strength bar, so a cut never feels random.

**After a cut:** your kite floats away for 3 seconds, then you return with a new one on the same rooftop. For the first 2 seconds a new kite cannot cut or be cut.

**Winning:** most cuts in 5 minutes. The winner is shown for 5 seconds, scores go back to zero, and play continues without stopping. Ties go to whoever reached the score first. Someone who joins midway starts at zero. If nobody made a cut, no winner is shown. There are no teams: friends can cut each other.

## 6. Shouting and voice

**Shout button (every sky):** tap for the last shout used, or tap the arrow beside it to choose from 8 Gujarati shouts, such as "Kapyo chhe!". Nearby players hear it and see a bubble over your kite. Shouting is always the player's choice; after a cut the button glows to invite one **(my call)**. Shouts are short recorded sounds, made on 2026-12-29 with a free computer voice trained on real Gujarati speakers. The owner can replace any of them with a real recording.

**Other sounds (added 2026-12-29):** when a kite is cut, a crowd calls "Kapyo chhe!"; the winner also hears a dhol and a paper horn, and the loser hears "Lapet lapet!". There is also wind, the reel, scraping strings, and far-off rooftop calls. A button turns all sound off. Built so far without mute-a-player or the "nearby" limit: with 10 players, everyone hears every shout, and far ones are quieter.

**Live voice (private skies only):** off until you switch the microphone on, then hold a button to talk. You hear only the players near your kite, up to the 8 closest **(my call)**. If voice fails, the game carries on without it.

## 7. Protections

These four were chosen by the owner. No others are included.

| Protection | How it behaves |
|---|---|
| **Mute** | Tap a player in the list. You stop hearing their voice and shouts and seeing their bubbles. Only you are affected, and it lasts until you leave that sky. |
| **Remove** | Only the creator of a private sky can do this. The removed player cannot rejoin that sky from the same browser. Without accounts, a different browser gets around it. |
| **Bad words in names** | Checked on the server against a word list in English and Hindi **(my call)**. A blocked name shows "Please choose another name". |
| **Shout limit** | One shout every 3 seconds, enforced by the server. The button shows the wait. |

The creator is recognised by a secret key saved in their browser, so they keep the Remove button after a refresh.

## 8. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| 1 | Everything by hand | Full control, but we write joining, room filling and reconnecting ourselves |
| **2** | **Browser game + Colyseus (chosen)** | Those parts are ready-made; we depend on one library |
| 3 | Unity or Godot | Best for detailed 3D and app stores, but a bigger download, so links open slowly |

Approach 2 was recommended and presented as the choice, because quick joining is central to the idea.

## 9. How it is built

- **Language:** JavaScript for both the browser and the server (Node).
- **Drawing:** Three.js, a free 3D library that runs in the browser. It replaced the flat canvas drawing.
- **Multiplayer:** Colyseus 0.18. One Colyseus room is one sky. `joinOrCreate` with `sortBy` handles Play now, `joinById` handles links, private rooms stay out of Play now, and `allowReconnection` handles dropped connections.
- **Voice:** LiveKit, one voice room per private sky. The server issues the access key only to players in that sky.
- **Storage:** none. No database.

**The server decides everything that matters.** Browsers send only button presses. The server moves the kites, checks crossings, counts cuts and sends results. The player's own kite moves instantly on their screen and is gently corrected by the server.

**Keeping it smooth:**
- The server steps 30 times a second and sends positions 15 times a second.
- With 10 kites in a sky, every player receives all of them.
- Colyseus can filter data per player (StateView), but its documentation warns that this is not optimised for large datasets. So kite positions go out as our own compact "nearby kites" messages, and Colyseus shared state carries only names, scores, wind and the timer.
- The server judges cuts from its own positions, without rewinding time for slow connections. The aim is a round trip under 100 ms for most players; step 2 is also played with 100 ms of added delay **(my call)**.
- Crossings are checked only between strings close enough to touch.

## 10. Build order

Each step ends with something that can be played or measured.

1. **One kite** that feels good to fly.
2. **Two players cutting strings.** Stop here and play it. If it is not fun, fix that before going on.
3. **A full sky with 10 players**, some of them simulated. Must meet the targets below.
4. **Joining:** Play now, invite links, private skies, reconnecting, name filter, Remove.
5. **Shouts, mute, shout limit, leaderboard, wind, sounds.**
6. **Put it online** and play with real people on phones.
7. **Live voice** in private skies. The game goes online without it at step 6, and no voice account is needed before this step.

**Targets for step 3 (my call):**
- 10 simulated players for 10 minutes with no disconnects, first on a development computer limited to 2 processors, then on the real free server at step 6.
- 95% of server steps finish within 15 ms.
- Each player receives no more than 30 KB per second.
- At least 50 frames per second on a mid-range Android phone.

**Tests:** automated tests for string crossing, wear, scoring, joining rules and the four protections. The full-sky simulation is kept as a script and run again before each release.

## 11. Running it for free

The owner requires zero running cost. Most players are in India. Limits were read from the official pages on 2026-12-29 unless marked.

| Need | Free choice | Limit |
|---|---|---|
| Game server | Oracle Cloud Always Free, home region Mumbai or Hyderabad | 2 Arm processors and 12 GB memory. Free machines can be out of stock, and Oracle may take back idle ones. The home region cannot be changed later (not checked). Sign-up normally asks for a bank card (not checked). |
| Live voice | LiveKit Cloud free plan | 5,000 player-minutes a month, 100 people connected. When used up, voice is off until the next month and the game carries on. |
| Web address | A free subdomain with a free https certificate | Not a custom name such as kitefight.com |
| Shout sounds | Made with Piper and its Gujarati voice, from Google's Gujarati speech recordings (CC BY-SA 4.0) | Must be credited |

**If Oracle has no free machine:** for planned play sessions, run the server on the owner's own computer through a free Cloudflare quick tunnel. It works only while that computer is on, the link changes each time, and Cloudflare offers it for testing only. Render's free plan is the last resort: its nearest location is Singapore, and it sleeps after 15 minutes without players and takes about a minute to wake.

**What free does not give:** guaranteed uptime, a custom web address, unlimited voice, or proven room for several full skies at once. The number of full skies one free server can hold is measured in step 3 and again on the real server in step 6.

**Traffic:** measured at about 23 KB per second per player with 10 in a sky, which is roughly 600 GB a month for one sky that is full day and night.

**If money is available later:** a DigitalOcean server is $12 to $18 a month, and the LiveKit Ship plan is $50 a month for 150,000 player-minutes.

## 12. Constraints

- Zero running cost. No paid service is used without the owner's decision.
- No source file over 1,000 lines and no file over 1 MB in the project.
- Works on current Chrome, Safari, Firefox and Edge, on phones and laptops.
- Phones are played in landscape **(my call)**. With auto-rotate off the game turns itself, and a button fills the screen, or explains how where the browser does not allow it. Phones have the same settings button as computers: play by touching the sky (left side tug and pull, right side release), which is the start setting by the owner's choice, or with the buttons.
- Microphones work only over a secure (https) address, so the online version needs one.

## 13. Known risks

- **Fun:** the controls and cutting may need several rounds of tuning. Step 2 exists for this.
- **Empty skies:** without computer-controlled kites, Play now is dull when few people are online. Launching with a planned event would help.
- **A full sky over real mobile internet is unproven** until step 6.

## 14. Left to the builder

Folder layout, message format, exact art, tuning values, test tools, and how the browser smooths movement.
