import {variantProducts} from './catalog-variants.mjs';

// Default mounted weapons only. Swappable tripod mounts intentionally have no fixed ammunition.
// Fire engines use water for extinguishing fires and are not listed as combat vehicles.
const mortar = 'Mortero (HE, metralla, bengala e incendiaria)';
const flame = 'Flame Ammo';
const purity = '250 mm Purity';
const fireRocket = '4C-Fire Rocket';
const heRocket = '3C-High Explosive Rocket';
const aaShell = '950-70b AA (70 mm)';

export const smallAmmo = Object.freeze({
  jester:'Shatter Missile',
  gallant:'30 mm',
  ironhide:'40 mm',
  devittMmr:mortar,
  highwayman:'14,5 mm + 12,7 mm',
  outlaw:'40 mm + 7,92 mm',
  firebrand:flame,
  chieftain:`${purity} + 12,7 mm`,
  thornfall:'ARC/RPG + 7,92 mm',
  lordscar:'94,5 mm',
  vesta:flame,
  ixion:'30 mm',
  spatha:'40 mm',
  ranseur:'RPG + 12,7 mm',
  pelekys:'68 mm',
  vulcan:flame,
  kranesca:'40 mm',
  ballista:purity,
  talos:'75 mm',
  skycaller:fireRocket,
  squire:heRocket,
  waspNest:fireRocket,
  hadesNet:heRocket,
  retiarius:heRocket,
  deioneus:fireRocket,
  spitfire:'7,92 mm',
  duncansCoin:'14,5 mm',
  freeman:'40 mm',
  gravekeeper:'ARC/RPG',
  highlander:'7,92 mm',
  wildJack:flame,
  bolas:aaShell,
  blinder:'68 mm',
  scarTwin:'7,92 mm',
  rampart:'68 mm',
  starbreaker:'94,5 mm',
  stockade:'75 mm',
  stinger:'7,92 mm',
  speartip:'7,92 mm',
  cestus:'14,5 mm',
  percutio:'14,5 mm',
  gemini:'RPG',
  icarus:'RPG',
  zeal:aaShell,
  peltast:mortar,
  smelter:'40 mm',
  doru:'12,7 mm',
  ruptura:'75 mm',
  alekto:'250 mm Fury',
  stygianBolt:'94,5 mm',
});

export const smallAmmoSources = Object.freeze([
  'https://foxhole.wiki.gg/wiki/Armament',
  ...Object.keys(smallAmmo).map(id => variantProducts[id].source),
]);
