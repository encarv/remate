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
[![AGPL-3.0 licence](https://img.shields.io/badge/licence-AGPL--3.0-0a1630)](LICENSE)

[Controller](#grab-a-controller) • [Keyboard](#or-play-on-the-keyboard) • [Tips](#while-you-are-there) • [Coming next](#coming-next) • [Run it](#run-it) • [Licence](#licence-and-credits)

<img src="docs/rally.webp" alt="The centre jumps as a fake and three blockers go up with him, then the player on 2 comes from behind and smashes over them, in slow motion, and the team hugs" width="100%">

<sub>Filmed in the game from TV angles. The triple block is staged for the clip.</sub>

</div>

You run to where the ball will land, press early to get set, and point where it should go. A good pass lets your setter play anyone. A bad one leaves him two choices, and the other team knows it.

The game is not finished. I am building it in public, so expect rough edges and changes.

This is what you see as you play.

![The match from the camera of the player, behind the home team](docs/match.jpg)

## Grab a controller

![The basics on a controller](docs/controller.svg)

Hit when the arrow on the floor turns green.

## Or play on the keyboard

![The basics on a keyboard](docs/keyboard.svg)

The game shows you the keys as soon as you touch one. It reads where a key sits, so on a French keyboard you run with ZQSD.

## Learn the plays

Quick sets, fakes and the triple block are in [How to play](docs/how-to-play/), with a picture of each. The game has them too, under Tutorial.

## Claim your flag

Pick your country on the home screen and the team puts on its colours. You play as that country, with its anthem before the match, and you get a card to share.

## While you are there

- Send the middle hitter in as a fake. If their blocker jumps with him, your wing hits against one man fewer. Do it every time and they stop believing you.
- Throw a point away and listen to your coach.
- Win a great point and look at your bench. One of them has a towel.
- Read the sponsor boards. None of these companies exist, and most of them should not.

## Coming next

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

Copyright (C) 2026 [encarv](https://github.com/encarv). The code is under the [AGPL-3.0 licence](LICENSE). You can use it, change it and share it. If you publish your own version, online included, you share its code under the same licence. The Remate name and logo are not part of it, so give your version its own. Version 0.1 came out under MIT and stays so.

[Three.js](https://threejs.org) draws it (MIT licence). The bodies and clothes are from [MakeHuman](https://static.makehumancommunity.org/). The players' heads are from [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), modified ([MIT licence](ROCKETBOX-LICENSE)). The sounds are [listed here](assets/sounds/CREDITS.md), nearly all CC0 or public domain. The flags are [flag-icons](https://github.com/lipis/flag-icons) (MIT licence). Some of the movement data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
