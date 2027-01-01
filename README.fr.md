<div align="center">

[English](README.md) • [Español](README.es.md) • [Français](README.fr.md)

<a href="https://encarv.com/remate/"><img src="docs/cover.jpg" alt="Remate, volley en salle à 6 contre 6 : un attaquant frappe le ballon au-dessus du filet devant une salle pleine" width="100%"></a>

# Remate Volleyball

Un jeu de volley en salle, à 6 contre 6, qui tourne dans le navigateur. *Remate* veut dire « smash » en espagnol.<br>
Vous jouez un match complet contre l'ordinateur, avec services, échanges, rotation, libéro et sets en 25 points.

<a href="https://encarv.com/remate/"><img src="docs/play-fr.svg" alt="Jouer" width="260"></a>

Gratuit dans votre navigateur, à la manette ou au clavier. Sur téléphone, on regarde un match. Le jeu est en anglais.

[![Latest version](https://img.shields.io/github/v/release/encarv/remate?label=version&color=0a1630)](https://github.com/encarv/remate/releases)
[![Last commit](https://img.shields.io/github/last-commit/encarv/remate?color=0a1630)](https://github.com/encarv/remate/commits/main)
[![Made with Three.js](https://img.shields.io/badge/made_with-Three.js-0a1630)](https://threejs.org)
[![AGPL-3.0 licence](https://img.shields.io/badge/licence-AGPL--3.0-0a1630)](LICENSE)

[Manette](#prenez-une-manette) • [Clavier](#ou-jouez-au-clavier) • [Astuces](#pendant-que-vous-y-êtes) • [La suite](#la-suite) • [Installer](#le-lancer-sur-votre-ordinateur) • [Licence](#licence-et-crédits)

<img src="docs/rally.webp" alt="Le central saute en leurre et trois contreurs montent avec lui, puis le joueur en poste 2 arrive derrière et smashe par-dessus, au ralenti, et l'équipe s'enlace" width="100%">

<sub>Filmé dans le jeu avec des caméras de télévision. Le contre à trois est mis en scène pour la vidéo.</sub>

</div>

Vous courez là où le ballon va tomber, vous appuyez tôt pour être en place et vous visez l'endroit où il doit aller. Après une bonne réception, votre passeur peut servir tout le monde. Après une mauvaise, il lui reste deux choix, et l'autre équipe le sait.

Le jeu n'est pas terminé. Je le construis en public, attendez-vous donc à des défauts et à des changements.

Voici ce que vous voyez en jouant.

![Le match vu par la caméra du joueur, derrière l'équipe à domicile](docs/match.jpg)

## Prenez une manette

![Ce que fait chaque bouton de la manette](docs/controller.svg)

Un smash se joue en un seul appui, quand la flèche au sol devient verte. À temps, il est puissant. Trop tôt ou trop tard, il est mou. Pendant que le passeur attend le ballon, L1 et R1 ensemble envoient votre central sur une fixe, R1 le joueur derrière le passeur et L1 celui qui vient s'intercaler. R2, c'est le piston. Le central saute et le joueur en poste 2 attaque juste derrière lui, comme une pipe mais depuis la ligne avant. Pour servir, attendez le sifflet de l'arbitre. Maintenez le bouton et relâchez dans le rouge. Si vous attendez trop, vous perdez le service. En défense, L1 et R1 choisissent votre contreur, un autre appui fait venir le central en aide, et les deux ensemble donnent un contre à trois. Ils sautent quand vous sautez.

## Ou jouez au clavier

![Ce que fait chaque touche](docs/keyboard.svg)

Le jeu vous montre les touches dès que vous en pressez une. Il regarde la position de la touche, donc sur un clavier français vous courez avec ZQSD.

## Choisissez votre drapeau

Choisissez votre pays sur l'écran d'accueil et l'équipe enfile ses couleurs. Vous jouez pour ce pays, avec son hymne avant le match, et vous avez une carte à partager.

## Pendant que vous y êtes

- Envoyez le central en leurre. Si leur contreur saute avec lui, votre ailier attaque face à un homme de moins. Si vous le faites à chaque fois, ils n'y croient plus.
- Donnez un point et écoutez votre entraîneur.
- Gagnez un très beau point et regardez votre banc. L'un d'eux a une serviette.
- Lisez les panneaux des sponsors. Aucune de ces entreprises n'existe, et la plupart ne devraient pas.

## La suite

- Des caméras plus proches de l'action.
- Une fixe plus rapide au centre, avec le passeur et l'attaquant en l'air en même temps.

Dites-moi ce que vous ajouteriez dans [What should I build next?](https://github.com/encarv/remate/discussions/19) Vous pouvez écrire en français.

## Le lancer sur votre ordinateur

Il vous faut Python 3, ou un autre petit serveur web, et une connexion à internet.

```
python3 -m http.server 8765
```

Ouvrez ensuite http://127.0.0.1:8765/. Ajoutez `?auto` à l'adresse pour regarder l'ordinateur jouer des deux côtés. `node tests/rules.test.mjs` vérifie les règles.

## Licence et crédits

Copyright (C) 2026 [encarv](https://github.com/encarv). Le code est sous [licence AGPL-3.0](LICENSE). Vous pouvez l'utiliser, le modifier et le partager. Si vous publiez votre propre version, en ligne aussi, vous partagez son code sous la même licence. Le nom et le logo Remate n'en font pas partie, donnez donc les vôtres à votre version. La version 0.1 est sortie sous licence MIT et la garde.

[Three.js](https://threejs.org) le dessine (licence MIT). Les corps et les vêtements viennent de [MakeHuman](https://static.makehumancommunity.org/). Les têtes des joueurs viennent de [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), modifiées ([licence MIT](ROCKETBOX-LICENSE)). Les sons sont [dans cette liste](assets/sounds/CREDITS.md), presque tous en CC0 ou dans le domaine public. Les drapeaux sont ceux de [flag-icons](https://github.com/lipis/flag-icons) (licence MIT). Some of the movement data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
