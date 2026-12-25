// The licences of everything in the game that somebody else made. Their terms ask for these texts to travel with it.
import band from './assets/music/LICENSE.txt?raw';
import sounds from './assets/sfx/LICENSE.txt?raw';
import fonts from './assets/fonts/OFL.txt?raw';
import analytics from '../node_modules/gameanalytics/LICENSE?raw';

export const LICENCES: [string, string][] = [
  ['Instruments of the soundtrack', band],
  ['Recorded sounds', sounds],
  ['Fonts', fonts],
  ['GameAnalytics SDK', analytics],
];
