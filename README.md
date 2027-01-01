<div align="center">

[English](README.md) • [Español](README.es.md) • [Français](README.fr.md)

<a href="https://encarv.com/remate/"><img src="docs/cover.jpg" alt="Remate, 6v6 indoor volleyball: a hitter meets the ball above the net in front of a full hall" width="100%"></a>

# Remate Volleyball

A 6v6 indoor volleyball game that runs in the browser. *Remate* is Spanish for a spike.<br>
You play a full match against the computer, with serves, rallies, rotation, a libero and sets to 25.

<a href="https://encarv.com/remate/"><img src="docs/play.svg" alt="Play now" width="260"></a>

Free in your browser, with a controller or a keyboard. On a phone you can watch a match.

[![Latest version](https://img.shields.io/github/v/release/encarv/remate?label=version&color=0a1630)](https://github.com/encarv/remate/releases)
[![Last commit](https://img.shields.io/github/last-commit/encarv/remate?color=0a1630)](https://github.com/encarv/remate/commits/main)
[![Made with Three.js](https://img.shields.io/badge/made_with-Three.js-0a1630)](https://threejs.org)
[![MIT licence](https://img.shields.io/badge/licence-MIT-0a1630)](LICENSE)

[Controller](#grab-a-controller) • [Keyboard](#or-play-on-the-keyboard) • [Tips](#while-you-are-there) • [Coming next](#coming-next) • [Run it](#run-it) • [Licence](#licence-and-credits)

<img src="docs/rally.webp" alt="The centre jumps as a fake and three blockers go up with him, then the player on 2 comes from behind and smashes over them, in slow motion, and the team hugs" width="100%">

<sub>Filmed in the game from TV angles. The triple block is staged for the clip.</sub>

</div>

You run to where the ball will land, press early to get set, and point where it should go. A good pass lets your setter play anyone. A bad one leaves him two choices, and the other team knows it.

The game is not finished. I am building it in public, so expect rough edges and changes.

This is what you see as you play.

![The match from the camera of the player, behind the home team](docs/match.jpg)

## Grab a controller

![What each button of a controller does](docs/controller.svg)

A spike is one press, as the arrow on the floor turns green: on time it is hard, early or late it is soft. As the setter waits for the ball, L1 and R1 together send your centre up for a quick one, R1 the player behind the setter, L1 the one in between. R2 is the piston: the centre jumps, and the player on 2 attacks from right behind him, like a pipe but from the front row. Wait for the referee's whistle to serve. A serve is held, and let go on red. Hold it too long and you lose the serve. On defence L1 and R1 pick your blocker, once more brings the middle to help, and both together is a triple block. They jump when you do.

## Or play on the keyboard

![What each key does](docs/keyboard.svg)

The game shows you the keys as soon as you touch one. It reads where a key sits, so on a French keyboard you run with ZQSD.

## While you are there

- Send the middle hitter in as a fake. If their blocker jumps with him, your wing hits against one man fewer. Do it every time and they stop believing you.
- Throw a point away and listen to your coach.
- Win a great point and look at your bench. One of them has a towel.
- Read the sponsor boards. None of these companies exist, and most of them should not.

## Coming next

- Both teams sing their anthem, and a coin toss decides the serve and the side.
- A tutorial takes you through the advanced plays one at a time.
- New serves, with topspin and a short one that drops in front of the receivers.
- Cameras that come closer to the play.
- A faster quick set in the middle, with the setter and the hitter in the air together.

Tell me what you would add in [What should I build next?](https://github.com/encarv/remate/discussions/19)

## Run it

You need Python 3, or any other small web server, and a connection.

```
python3 -m http.server 8765
```

Then open http://127.0.0.1:8765/. Add `?auto` to the address to watch the computer play both sides. `node tests/rules.test.mjs` checks the rules.

## Licence and credits

The code is under the [MIT licence](LICENSE), so you can use it, change it and share it if you keep the notice.

[Three.js](https://threejs.org) draws it (MIT licence). The bodies and clothes are from [MakeHuman](https://static.makehumancommunity.org/) and the sounds are [listed here](assets/sounds/CREDITS.md), all CC0. Some of the movement data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
