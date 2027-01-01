<div align="center">

[English](README.md) • [Español](README.es.md) • [Français](README.fr.md)

<a href="https://encarv.com/remate/"><img src="docs/cover.jpg" alt="Remate, voleibol 6 contra 6 en cancha: un atacante golpea el balón por encima de la red en un pabellón lleno" width="100%"></a>

# Remate Volleyball

Un juego de voleibol de sala, 6 contra 6, que corre en el navegador.<br>
Juegas un partido completo contra la computadora, con saques, peloteos, rotación, líbero y sets a 25.

<a href="https://encarv.com/remate/"><img src="docs/play-es.svg" alt="Jugar ahora" width="260"></a>

Gratis en tu navegador, con control o con teclado. En el teléfono puedes ver un partido. El juego está en inglés.

[![Latest version](https://img.shields.io/github/v/release/encarv/remate?label=version&color=0a1630)](https://github.com/encarv/remate/releases)
[![Last commit](https://img.shields.io/github/last-commit/encarv/remate?color=0a1630)](https://github.com/encarv/remate/commits/main)
[![Made with Three.js](https://img.shields.io/badge/made_with-Three.js-0a1630)](https://threejs.org)
[![AGPL-3.0 licence](https://img.shields.io/badge/licence-AGPL--3.0-0a1630)](LICENSE)

[Control](#juega-con-un-control) • [Teclado](#o-con-el-teclado) • [Trucos](#ya-que-estás-aquí) • [Lo que viene](#lo-que-viene) • [Instalarlo](#para-correrlo-en-tu-computadora) • [Licencia](#licencia-y-créditos)

<img src="docs/rally.webp" alt="El central salta de señuelo y tres bloqueadores suben con él, luego el jugador en 2 llega por detrás y remata por encima de todos, en cámara lenta, y el equipo se abraza" width="100%">

<sub>Filmado en el juego con cámaras de televisión. El triple bloqueo está preparado para el video.</sub>

</div>

Corres hacia donde va a caer el balón, presionas temprano para estar listo y apuntas adonde debe ir. Con una buena recepción, tu acomodador puede jugar con cualquiera. Con una mala le quedan dos opciones, y el otro equipo lo sabe.

El juego no está terminado. Lo estoy construyendo en público, así que vas a encontrar detalles por pulir y cambios.

Esto es lo que ves cuando juegas.

![El partido desde la cámara del jugador, detrás del equipo local](docs/match.jpg)

## Juega con un control

![Lo que hace cada botón del control](docs/controller.svg)

Un remate es un solo toque, cuando la flecha del piso se pone verde. A tiempo sale fuerte, antes o después sale suave. Mientras el acomodador espera el balón, L1 y R1 juntos mandan a tu central a una rápida, R1 al jugador detrás del acomodador y L1 al que entra en medio. R2 es el pistón. El central salta y el jugador en 2 ataca justo detrás de él, como un pipe pero desde la línea de adelante. Para sacar, espera el silbato del árbitro. Mantienes el botón y sueltas en rojo. Si lo aguantas demasiado, pierdes el saque. En defensa, L1 y R1 escogen a tu bloqueador, otro toque trae al central a ayudar y los dos juntos hacen un triple bloqueo. Saltan cuando tú saltas.

## O con el teclado

![Lo que hace cada tecla](docs/keyboard.svg)

El juego te enseña las teclas en cuanto tocas una. Se fija en dónde está la tecla, así que en un teclado francés corres con ZQSD.

## Reclama tu bandera

Elige tu país en la pantalla de inicio y el equipo se viste con sus colores. Juegas con ese país, con su himno antes del partido, y te llevas una tarjeta para compartir.

## Ya que estás aquí

- Manda al central de señuelo. Si el bloqueador salta con él, tu punta ataca contra un hombre menos. Si lo haces siempre, dejan de creerte.
- Regala un punto y escucha a tu entrenador.
- Gana un gran punto y mira tu banco. Uno de ellos tiene una toalla.
- Lee los anuncios. Ninguna de esas empresas existe, y la mayoría no debería.

## Lo que viene

- Cámaras que se acercan más a la jugada.
- Una rápida más rápida por el centro, con el acomodador y el atacante en el aire a la vez.

Dime qué añadirías en [What should I build next?](https://github.com/encarv/remate/discussions/19) Puedes escribir en español.

## Para correrlo en tu computadora

Necesitas Python 3, o cualquier otro servidor web pequeño, y conexión a internet.

```
python3 -m http.server 8765
```

Después abre http://127.0.0.1:8765/. Añade `?auto` a la dirección para ver a la computadora jugar por los dos lados. `node tests/rules.test.mjs` comprueba las reglas.

## Licencia y créditos

Copyright (C) 2026 [encarv](https://github.com/encarv). El código tiene la [licencia AGPL-3.0](LICENSE). Puedes usarlo, cambiarlo y compartirlo. Si publicas tu propia versión, también en línea, compartes su código con la misma licencia. El nombre y el logo de Remate no están incluidos, así que ponle los tuyos. La versión 0.1 salió con licencia MIT y la conserva.

Lo dibuja [Three.js](https://threejs.org) (licencia MIT). Los cuerpos y la ropa son de [MakeHuman](https://static.makehumancommunity.org/). Las cabezas de los jugadores son de [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), modificadas ([licencia MIT](ROCKETBOX-LICENSE)). Los sonidos están [en esta lista](assets/sounds/CREDITS.md), casi todo CC0 o de dominio público. Las banderas son de [flag-icons](https://github.com/lipis/flag-icons) (licencia MIT). Some of the movement data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
