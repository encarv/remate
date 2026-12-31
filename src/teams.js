// The two clubs, both invented. Their colours are KIT in athletes.js, in the same order.
// The names on the shirts follow NUMBER: setter, outside, middle, opposite, outside, middle, libero.
export const TEAMS = [
  { name: 'Mistral', city: 'Marseille', country: 'France', flag: 'flag-fr.svg', crest: 'mistral.svg', squad: ['MOREAU', 'GARNIER', 'DELMAS', 'FONTAINE', 'CASTEL', 'LEFORT', 'PETIT'] },
  { name: 'Coqu\u00edes', city: 'Ponce', country: 'Puerto Rico', flag: 'flag-pr.svg', crest: 'coquies.svg', squad: ['RIVERA', 'COL\u00d3N', 'MALDONADO', 'ORTIZ', 'SANTIAGO', 'QUI\u00d1ONES', 'V\u00c9LEZ'] },
];
export const HOST = 1; // the club whose hall this is
// Which club a team of the match is, when team `home` plays at home. Team 0 is always the player's.
export const clubOf = (team, home) => (team === home ? HOST : 1 - HOST);
