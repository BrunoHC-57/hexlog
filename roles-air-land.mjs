// Display labels for Foxhole game vehicles, not equipment outside the game.
// Community shorthand is paired with verified in-game roles and ammo.
export const airLandRoles = Object.freeze({
  // Heavy Tank Assembly
  lance: 'BT · 75 mm',
  flood: 'BT · 75 mm',
  hasta: 'BTD · 94,5 mm',
  sarissa: 'SPG · 150 mm',
  stain: 'SPG · 150 mm',
  lampades: 'AA · cohetes Ogre + 68 mm',
  veilcleave: 'AA · cohetes Ogre + 40 mm',
  juggernaut: 'BT · 75 mm + lanzallamas',
  ares: 'SHT · 2 × 75 mm',
  predator: 'SHT · 94,5 mm',

  // Aircraft Assembly
  siren: 'Torpedero · Tenta',
  manowar: 'Torpedero · Tenta',
  myrmidon: 'Bombardero en picado',
  blindSilver: 'Caza · 20 mm',
  harbinger: 'Caza · 20 mm + 14,5 mm',
  harpy: 'Caza pesado · 14,5 mm + 20 mm',
  whiteRaven: 'Caza anfibio · 20 mm',
  wyvern: 'Avión de ataque con cohetes',
  pegasus: 'Transporte · paracaidistas y carga',
  zealot: 'Transporte · paracaidistas y carga',
  tzykalia: 'Bombardero pesado',
  welkinrive: 'Bombardero pesado',
})

export const airLandRoleSources = Object.freeze([
  // Equipment facts and official classifications.
  'https://foxhole.wiki.gg/wiki/Land_Vehicles',
  'https://foxhole.wiki.gg/wiki/Armament',
  'https://foxhole.wiki.gg/wiki/Aircraft',
  'https://www.foxholegame.com/post/devblog-update-66',
  'https://www.foxholegame.com/post/update-68-release-notes',
  // Examples of community shorthand (not the authority for game stats).
  'https://www.reddit.com/r/foxholegame/comments/1smb0xu/ares_rework/',
  'https://www.reddit.com/r/foxholegame/comments/1csrt3g/',
  'https://www.reddit.com/r/foxholegame/comments/1vq122s/can_someone_explain_to_me_why_the_spg_warden_has/',
  'https://www.reddit.com/r/foxholegame/comments/1y4w42y/is_the_siren_kinda_not_just_a_better_manowar/',
])
