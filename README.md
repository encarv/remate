**[Play now](https://encarv.com/remate/)** in your browser, on a computer. On a phone you can watch a match.

![Remate, 6v6 indoor volleyball: a hitter meets the ball above the net in front of a full hall](docs/cover.jpg)

# Remate Volleyball

A 6v6 indoor volleyball game that runs in the browser. *Remate* is Spanish for a spike. You play a full match against the computer, with serves, rallies, rotation, a libero and sets to 25.

You run to where the ball will land, press early to get set, and point where it should go. A good pass lets your setter play anyone. A bad one leaves him two choices, and the other team knows it.

The game is not finished. I am building it in public, so expect rough edges and changes.

![A rally in the hall](docs/match.jpg)

## Grab a controller

![What each button does, on a controller and on a keyboard](docs/controller.svg)

A spike is one press, as the arrow on the floor turns green: on time it is hard, early or late it is soft. As the setter waits for the ball, L1 and R1 together send your centre up for a quick one, R1 the player behind the setter, L1 the one in between. R2 is the piston: the centre jumps, and the player on 2 attacks from right behind him, like a pipe but from the front row. Wait for the referee's whistle to serve. A serve is held, and let go on red. Hold it too long and you lose the serve. On defence L1 and R1 pick your blocker, once more brings the middle to help, and both together is a triple block. They jump when you do.

On a keyboard, the game shows you the keys instead. The buttons follow the play:

| | ✕ Space | □ J | △ K | ○ L | L1 R | R1 F | R2 G |
|---|---|---|---|---|---|---|---|
| Serve | safe | float | jump | | | | |
| Pass | pass | | | straight over the net | | | |
| Set | medium | medium | short | high | call the wing across | call the player behind you | piston, behind the middle |
| Attack | hard | placed | tip | | | | |
| Block | jump | | | | blocker on the left | blocker on the right | |

## While you are there

- Send the middle hitter in as a fake. If their blocker jumps with him, your wing hits against one man fewer. Do it every time and they stop believing you.
- Throw a point away and listen to your coach.
- Win a great point and look at your bench. One of them has a towel.
- Read the sponsor boards. None of these companies exist, and most of them should not.

## Run it

You need Python 3, or any other small web server, and a connection.

```
python3 -m http.server 8765
```

Then open http://127.0.0.1:8765/. Add `?auto` to the address to watch the computer play both sides. `node tests/rules.test.mjs` checks the rules.

## Licence and credits

The code is under the [MIT licence](LICENSE), so you can use it, change it and share it if you keep the notice.

[Three.js](https://threejs.org) draws it (MIT licence). The bodies and clothes are from [MakeHuman](https://static.makehumancommunity.org/) and the sounds are [listed here](assets/sounds/CREDITS.md), all CC0. Some of the movement data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
