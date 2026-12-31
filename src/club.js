// The home club and its sponsors, all invented: everything in the hall that carries a name. Pictures are in assets/logos/.
// The boards: a background, then a logo of assets/logos/, or the words, the small line under them, their ink and their font.
export const SPONSORS = [
  ['#f4f4f0', 'weekly-shrug.svg'],
  ['#b3141d', 'MAYBE AIRLINES', 'we might get there', '#ffffff', 'italic 900 100px "Avenir Next", "Helvetica Neue", sans-serif'],
  ['#0a1c4a', 'almost-live.svg'],
  ['#ff3d95', 'grand-oups.svg'],
  ['#17191e', 'LEG DAY TOMORROW', 'a gym, eventually', '#f6c915', '900 108px "Avenir Next Condensed", "Helvetica Neue", sans-serif'],
  ['#f4f4f0', 'OUCH! TAPE', 'official fingers of the league', '#b3141d', '900 112px "Avenir Next", "Helvetica Neue", sans-serif'],
  ['#0b0c0f', 'channel.svg'],
];
// Painted on the floor behind their end line, left then right: the logo, the width and height it fits in, and how much taller it is drawn.
export const FLOOR = [['weekly-shrug.svg', 300, 80, 1.55], ['grand-oups.svg', 250, 90, 1.4]];
export const SIGN = 'BREATHE'; // seven letters
export const COACH = { who: 'coach_stand', wear: { hair: 0xd8b48a } }; // a figure of bench.glb
// What he shouts, by how the point went.
export const SHOUTS = {
  big: ['Did you SEE that?!', 'Frame that one!', 'My mother will hear about this!', 'Woo! Somebody open a window!'],
  serve: ['The court is the wooden part!', 'Over the net, UNDER the moon!', 'That serve needed a passport!'],
  out: ['Inside the lines, please!', 'Great hit! Wrong address!', 'Who are we aiming at, the press?!'],
  stuffed: ['AROUND the wall, not through it!', 'That block read your diary!', 'Tip it! TIP IT!'],
  ace: ['Somebody touch it! ANYBODY!', 'Feet! They go under you!', 'Are we waiting for a bus?!'],
  fault: ["That's in the rules NOW?!", 'Come ON, people!', 'Even my grandma knows that one!'],
};
