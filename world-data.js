/* Raw material for generated worlds: regions, towns, schools and names. All provisional. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.WorldData=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const list=x=>x.split(' ');
  /* standing  added to the level of the region's schools
     ready     added to a newcomer's starting attributes
     promise   added to a newcomer's potential
     arenas    where its events are held; {town} is a town with a school. See circuits.js
     lean      attributes that run a little higher there */
  const REGIONS=[
    {id:'Aurelia',desc:'The imperial capital and its prestigious old schools.',standing:1,ready:1,promise:0,lean:['power','iq'],arenas:{local:'{town} Court',provincial:'Laurel Grounds',grand:'Marble Crown',imperial:'Imperial Arena'},
      towns:list('Aurel Castra Portia Velium Marcella Ostara'),
      first:list('Cassia Marcus Livia Titus Octavia Lucan Valeria Septim Aelius Junia Corvin Flavia Decimus Silvia Rufus Marcia Varro Tullia Galen Sabina Quintus Claudia Brutus Vesta'),
      last:list('Valerius Corvo Aurel Marcellan Drusus Serrano Gallus Varian Crestus Albin Lucarno Severan Maro Tiberan Vitalis Ferro Castellan Lentul Pontius Regulan Horatian Sabel Vero Calvus')},
    {id:'Sareth',desc:'A southern trading land, proud of its paired blades, nets and unusual arms.',standing:0,ready:0,promise:0,lean:['speed','dexterity'],arenas:{local:'{town} Market Ring',provincial:'Salt Bowl',grand:'Arena of Sails'},
      towns:list('Sarat Quayra Meshar Zahir Olbana Tamrit'),
      first:list('Zaira Amun Nadir Selma Kasim Imani Tariq Neferu Jabari Samira Idris Layth Ashar Yasmen Omari Dalila Rashad Zuri Khepri Farah Menes Halima Sefu Anit'),
      last:list('Quay Saffran Dune Amberly Zahar Meshari Saltmar Oryx Taminder Palmyr Sirocco Halcyon Nazar Coppersmith Jessamy Marid Tamar Khalan Ibex Lotan Basar Sunder Oud Rahal')},
    {id:'Vardania',desc:'A hard frontier province whose raw talents are often overlooked.',standing:-1,ready:-3,promise:3,lean:['strength','endurance'],arenas:{local:'{town} Palisade',provincial:'Timber Ring',grand:'Winter Fort'},
      towns:list('Varhold Brannoc Stonmark Grauven Ulfgard Tarnwick'),
      first:list('Brann Hilda Torvald Sigrun Osric Ragna Wulfric Edda Garrik Yrsa Halvar Freya Ansgar Runa Eskil Thyra Bryn Gunnar Astrid Leif Ingrid Oswin Greta Conall'),
      last:list('Stonehand Frost Greywolf Ironwood Harrow Winterborn Thane Ravensmoor Oakshield Hearth Blackwater Hollin Marrow Boarson Cairn Fell Stormcrow Highmoor Ashdown Tarn Longstride Wulfgar Birch Kell')},
    {id:'Thessara',desc:'An eastern land known for patient, technical schools.',standing:0,ready:0,promise:1,lean:['dexterity','iq'],arenas:{local:'{town} Steps',provincial:'Olive Terrace',grand:'Bowl of Echoes'},
      towns:list('Thessa Korinna Delphara Myrene Ephyra Nikaia'),
      first:list('Lysander Thea Nikos Daphne Andros Phoebe Kleon Xanthe Damon Ariadne Pyrros Kalliope Leandros Ione Theron Melina Stavros Eudora Linos Zoe Hektor Galatea Orestes Myrto'),
      last:list('Kallis Therakis Lyros Argyros Petrakos Myron Xenakis Doukas Kyrios Selinos Alkaios Pallas Melanthos Delios Euandros Phaidros Kastor Lykos Nereus Zephyros Theodorou Aetos Damaris Philon')}
  ];
  // {town} is replaced; each name is used once per world.
  const SCHOOLS=['School of the Laurel','House of the Lion','The Red Yard','School of the Falcon','House of the Broken Spear','The {town} Yard','School of the Bronze Gate','House of the Bull','The Old Barracks','School of the Tide','House of the Two Moons','The {town} Company','School of the Wolf','House of the Serpent','The Marble Court','School of the Thorn','House of the Black Sail','The Long Hall','School of the Boar','House of the Dawn','The {town} Circle','School of the Iron Oath','House of the Scorpion','The White Quarry'];
  // Attributes that suit each class, used for newcomers and by rival trainers.
  const CLASS_LEAN={bulwark:['resilience','endurance'],vanguard:['speed','iq'],thraex:['dexterity','speed'],secutor:['endurance','speed'],dimachaerus:['power','strength'],hoplomachus:['dexterity','endurance']};
  // The path in each discipline that suits an aggressive fighter. The other suits a careful one.
  const BOLD_PATHS=['firstin','answering','faststart','opening','closering','rolling','press','drivepoint','flurry','haulin','moving'];
  return {REGIONS,SCHOOLS,CLASS_LEAN,BOLD_PATHS};
});
