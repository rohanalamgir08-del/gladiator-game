/* Raw material for worlds: regions, the established schools and their lore, backgrounds and names. All provisional. */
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
     editors   who hosts the games at each level and gives the verdict: [name, what they reward], a taste
               in engine.js. The local one presides in every town of the region
     lean      attributes that run a little higher there
     towns     six with an established school, then towns for the great arenas and for a school of the player's */
  const REGIONS=[
    {id:'Aurelia',desc:'The imperial capital and its prestigious old schools.',standing:1,ready:1,promise:0,lean:['power','iq'],arenas:{local:'{town} Court',provincial:'Laurel Grounds',grand:'Marble Crown',imperial:'Colosseum'},
      editors:{local:['Tullia Lentul','skill'],provincial:['Marcus Drusus','force'],grand:['Livia Castellan','courage'],imperial:['Quintus Severan','skill']},
      towns:list('Aurel Castra Portia Velium Marcella Ostara Lavinia Tiburna Cornelia Falerna'),
      first:list('Cassia Marcus Livia Titus Octavia Lucan Valeria Septim Aelius Junia Corvin Flavia Decimus Silvia Rufus Marcia Varro Tullia Galen Sabina Quintus Claudia Brutus Vesta'),
      last:list('Valerius Corvo Aurel Marcellan Drusus Serrano Gallus Varian Crestus Albin Lucarno Severan Maro Tiberan Vitalis Ferro Castellan Lentul Pontius Regulan Horatian Sabel Vero Calvus')},
    {id:'Sareth',desc:'A southern trading land, proud of its paired blades, nets and unusual arms.',standing:0,ready:0,promise:0,lean:['speed','dexterity'],arenas:{local:'{town} Market Ring',provincial:'Salt Bowl',grand:'Arena of Sails'},
      editors:{local:['Kasim Saltmar','courage'],provincial:['Neferu Halcyon','skill'],grand:['Rashad Palmyr','force']},
      towns:list('Sarat Quayra Meshar Zahir Olbana Tamrit Nahira Kessab Dumar Safra'),
      first:list('Zaira Amun Nadir Selma Kasim Imani Tariq Neferu Jabari Samira Idris Layth Ashar Yasmen Omari Dalila Rashad Zuri Khepri Farah Menes Halima Sefu Anit'),
      last:list('Quay Saffran Dune Amberly Zahar Meshari Saltmar Oryx Taminder Palmyr Sirocco Halcyon Nazar Coppersmith Jessamy Marid Tamar Khalan Ibex Lotan Basar Sunder Oud Rahal')},
    {id:'Vardania',desc:'A hard frontier province whose raw talents are often overlooked.',standing:-1,ready:-3,promise:3,lean:['strength','endurance'],arenas:{local:'{town} Palisade',provincial:'Timber Ring',grand:'Winter Fort'},
      editors:{local:['Hilda Ashdown','force'],provincial:['Osric Hearth','courage'],grand:['Ingrid Fell','skill']},
      towns:list('Varhold Brannoc Stonmark Grauven Ulfgard Tarnwick Eisholt Rudnark Falkmoor Hollen'),
      first:list('Brann Hilda Torvald Sigrun Osric Ragna Wulfric Edda Garrik Yrsa Halvar Freya Ansgar Runa Eskil Thyra Bryn Gunnar Astrid Leif Ingrid Oswin Greta Conall'),
      last:list('Stonehand Frost Greywolf Ironwood Harrow Winterborn Thane Ravensmoor Oakshield Hearth Blackwater Hollin Marrow Boarson Cairn Fell Stormcrow Highmoor Ashdown Tarn Longstride Wulfgar Birch Kell')},
    {id:'Thessara',desc:'An eastern land known for patient, technical schools.',standing:0,ready:0,promise:1,lean:['dexterity','iq'],arenas:{local:'{town} Steps',provincial:'Olive Terrace',grand:'Bowl of Echoes'},
      editors:{local:['Linos Kyrios','skill'],provincial:['Daphne Argyros','courage'],grand:['Damon Kastor','force']},
      towns:list('Thessa Korinna Delphara Myrene Ephyra Nikaia Kalydra Argessa Pylora Leukas'),
      first:list('Lysander Thea Nikos Daphne Andros Phoebe Kleon Xanthe Damon Ariadne Pyrros Kalliope Leandros Ione Theron Melina Stavros Eudora Linos Zoe Hektor Galatea Orestes Myrto'),
      last:list('Kallis Therakis Lyros Argyros Petrakos Myron Xenakis Doukas Kyrios Selinos Alkaios Pallas Melanthos Delios Euandros Phaidros Kastor Lykos Nereus Zephyros Theodorou Aetos Damaris Philon')}
  ];
  // Additional names are deliberately distinct by region; the original pools stay in circulation.
  // These are fictional in-world cultures, not a reconstruction of historical naming rules.
  const NAMES={
    Aurelia:{
      male:'Aemilian Agrippa Appius Atticus Augustus Caelian Caius Cato Celsus Cinna Claudius Cornelius Crispus Darius Drusus Faustus Felix Festus Flavian Gaius Hadrian Horatius Iulius Julian Justus Laelius Livius Longinus Lucius Magnus Marius Maximin Nerva Octavian Ovid Paullus Petronius Priscus Remus Romanus Salvius Scaeva Seneca Silvan Sosius Tacitus Tiberius Valens Vibius',
      female:'Aemilia Agrippina Albina Antonia Aquila Aurelia Caecilia Caelia Camilla Carina Celsa Clara Cornelia Crispina Decima Domitia Drusilla Fabia Faustina Felicia Floriana Fulvia Hadriana Helena Honoria Iulia Lavinia Licinia Lucretia Lucilla Marcella Maxima Minervina Nerilla Octaviana Paulina Petronia Prisca Romana Rufina Severina Tertia Ulpia Valentina Vibia Vitellia',
      last:'Atilian Aquilius Aurelan Balbus Bassian Bellator Caelianus Camillus Carinus Cassian Celer Claudian Cotta Crispian Curian Decian Domitian Fabius Falco Faustian Felician Flavian Florus Fulvius Gracchan Hadrianus Herennius Honoratus Iulian Justian Laevinus Licinian Longus Lucillian Lupus Magnian Manlius Marian Maxentian Messalian Nason Nerian Octavian Pacatian Paetian Palladius Paternus Petronian Placidus Pompeian Priscian Proculus Rufian Sabellian Saturnian Scipion Silvanus Sulpician Tarquinian Terentian Ulpian Valerian Vespasian Vettius Victorinus Vinician'},
    Sareth:{
      male:'Adil Ahmar Akil Amin Anwar Asim Ayman Aziz Badr Bahir Basel Bashir Dahan Darim Fadil Farid Fathi Ghali Hadi Hakim Harun Hasan Hatem Hazim Ishaq Jalal Jamil Jawad Kamal Karim Khaled Latif Malik Marwan Mazin Munir Nabhan Nasir Numan Qadir Qasim Rami Rayan Riad Safir Salim Shadi Suhail Tahir Tamim Waleed Yamin Zayd Ziyad',
      female:'Adira Afra Aisha Alima Amal Amira Anisa Aziza Bahira Basma Dalia Dania Dina Fadia Fara Fariha Habiba Hala Hana Hania Hessa Huda Inaya Jamila Karima Khadija Lamia Layan Leila Lina Maha Malika Mariam Maya Mina Nadia Nahla Naila Nasima Nura Rania Raya Reem Rima Safia Sahar Salma Sana Soraya Talia Yasira Zahra Zayna',
      last:'Adaran Ahmar Alwan Ambari Ankar Aram Ashari Azmar Bahram Basri Baylan Beshar Darzi Dhamar Durani Faran Feroz Ghassan Hadari Hamdan Harkan Harazi Hazar Ibrani Iskar Jassir Jaziri Juman Kadari Kafren Kalsar Kandari Kharim Khoran Maisar Malek Mandari Marazi Masran Mazari Mersan Nadari Nahram Nahrin Nasran Nayari Nimar Ordan Qadari Qamar Qasran Radan Rahmani Ravash Rihani Sabari Sahlan Sakhri Sarafi Shamal Sharan Shiraz Simari Sufari Talar Tamari Tazir Zafari Zaydan Zerwan'},
    Vardania:{
      male:'Aldric Alrik Arvid Balen Beric Bjorn Brand Einar Eldric Eirik Falk Fenrik Folke Geir Gorm Grim Gudrik Hakon Harald Hrolf Hroth Ivar Jarl Jorund Keld Knut Kolvar Leoric Magnus Njal Oddar Olaf Orm Oskar Ragnar Rasmus Rurik Sigurd Skald Sten Stig Sven Taran Thoren Torsten Trygve Ulf Valdar Varg Vidar Viggo Wulf Yngvar',
      female:'Adel Aelva Alva Anja Arna Asa Asdis Asta Bera Birna Dagny Disa Eira Elin Embla Eydis Frida Gerda Gerd Isla Jorunn Kara Katla Liv Maera Maja Nanna Olva Rannveig Rika Roska Sanna Sif Signe Sigrid Solveig Sunniva Svea Tora Tove Turid Unna Valdis Vigdis Ylva Ylvi Yngra',
      last:'Alder Ashfell Bearclaw Birchwood Bjarnson Blackpine Blakemoor Broadfell Coldbrook Crowmere Dale Eastfold Eikson Elkwood Emberfell Falkson Farholt Fenmarch Flint Folden Forestholm Frostmere Galdar Gormson Grimhall Hafnar Hailstone Halfdan Hardwick Havenshield Hrafnson Hult Ironfell Jarnson Kaldvik Karlsun Keldson Langholt Leafholm Lindar Loften Mirkwood Mornfell Northmere Oakenfell Ormsen Rannor Redbrook Rimeholt Rorikson Sandholm Sigvar Skeld Skjorn Snowmere Stoneridge Strand Sund Tarnson Thornfell Torsen Valdsen Vintermark Voss Westfold Wick Wyrmholt'},
    Thessara:{
      male:'Adonis Adrastos Aeson Agathon Aias Alexandros Alkander Anaxos Apollon Ariston Basilios Chariton Chrysanthos Cleon Damianos Deimos Dorion Eirenos Epandros Eryx Evander Heron Iason Isidoros Kallias Kosmas Kratos Lakon Leon Leonidas Lykander Makarion Menandros Milon Nestor Olynthos Orion Pankros Pelion Perseus Philemon Phokas Sokrates Solon Thales Theon Timon Xenon Zeno',
      female:'Aella Agatha Althea Amara Anassa Andromeda Antea Anthea Arete Artemis Astraia Berenike Charis Chloe Clea Damaris Danae Delia Despina Dione Eirene Elara Electra Erato Eryne Euanthe Gaia Harmonia Hestia Iliana Irene Ianthe Kallista Kleio Korinna Kyra Laia Leda Lysandra Medea Nerea Nika Nyssa Olympia Phaedra Philia Selene Thalia Theano Xenia',
      last:'Achaion Adranos Agelaios Akrides Alexiou Amphion Andron Antiphos Ariston Arkadios Asterion Athanou Atreion Baros Basilides Bion Charon Chrysos Damaskos Demetrios Dorian Drakon Eirenios Erythros Galanis Helikon Herakles Heronidis Ikaros Ioneos Istrios Kallion Karpos Keleos Keryon Kimon Kleides Korax Kouris Kreonides Lakonides Leonis Lydios Makedon Mavros Menaios Miletos Myrion Naukles Nestorides Okeanos Olympos Orpheos Palaios Pankrates Phaion Pharos Phileas Pylades Rhexos Rhodios Sideris Solonides Spyridon Stathis Telamon Thalassos Theonides Timaios Xanthos Zenonides'}
  };
  for(const r of REGIONS){
    const n=NAMES[r.id];
    r.extraMale=list(n.male);r.extraFemale=list(n.female);
    r.last=[...new Set([...r.last,...list(n.last)])];
  }
  // A small separate pool for arrivals from across the sea. They register in a local region.
  const OVERSEAS={id:'Across the sea',male:list('Aren Ardash Arvan Belen Daren Darvan Elian Eran Farzan Ilyan Jahan Kavan Kian Maran Navid Oran Ravan Soren Taran Varin Veyran Zaran'),female:list('Alara Anara Anwen Arina Darya Elara Elin Esra Farina Ivara Jaina Jora Liora Maika Mira Nasrin Neria Nivara Ravia Saira Selin Vanya Zaria'),last:list('Avaran Barakai Daravan Elvani Eravan Farsani Galvaran Hanari Istravan Jorani Kavaran Kestari Laranis Maravai Navaran Orvani Ravari Sarevan Tavarani Vardesai Zoravan')};
  const MARKET_ORIGINS={trial:'Provincial trial',patron:'Patron recommendation',foreign:'Overseas arrival'};
  /* The established schools. Name, home, founding story and tradition are the same in every world;
     each world leaves one out of every region, so two of its three pairs of old enemies are always there, and
     the simulated years decide who is rich, ruined or champion.
     favours is the class a school likes to raise, and foe the school it has never forgiven. */
  const school=(id,name,region,town,founded,favours,foe,story)=>({id:'s-'+id,name,region,town,founded,favours,foe:'s-'+foe,story});
  const SCHOOLS=[
    school('laurel','School of the Laurel','Aurelia','Aurel',96,'bulwark','lion','Founded by the retired champion Aelius Marcellan, who planted a laurel for every fighter he freed. The garden still stands behind the yard.'),
    school('lion','House of the Lion','Aurelia','Castra',121,'secutor','laurel','Built by a family of grain merchants who wanted the loudest box in the arena and ended up owning the people in it. It has never learned to lose quietly.'),
    school('bronzegate','School of the Bronze Gate','Aurelia','Portia',138,'hoplomachus','dawn','Its gate was cast from the armor of forty defeated rivals. New fighters pass under it once, and are told whose armor it was.'),
    school('barracks','The Old Barracks','Aurelia','Velium',109,'secutor','ironoath','A legion wintered here and never came back for its bunks. Veterans took the place over, and drill is still called at dawn.'),
    school('dawn','House of the Dawn','Aurelia','Marcella',201,'thraex','bronzegate','Octavia Vitalis sold her jewels to open it after her brother was cheated of a verdict. The house keeps its own record of every editor.'),
    school('ironoath','School of the Iron Oath','Aurelia','Ostara',174,'bulwark','barracks','Every fighter swears on the same iron ring never to yield while a teammate watches. The ring is worn almost through.'),
    school('blacksail','House of the Black Sail','Sareth','Sarat',133,'vanguard','tide','A captain who lost three ships in one winter staked the fourth on a net fighter, and won. The black sail hangs over the sand.'),
    school('tide','School of the Tide','Sareth','Quayra',151,'vanguard','blacksail','Its yard floods twice a year, so its fighters learn their footwork in water. They say dry sand feels like flying.'),
    school('twomoons','House of the Two Moons','Sareth','Meshar',167,'dimachaerus','scorpion','Twin sisters, Neferu and Anit Oryx, fought with paired blades and shared one name in the records. Nobody ever proved which of them had lost.'),
    school('scorpion','House of the Scorpion','Sareth','Zahir',145,'dimachaerus','twomoons','Caravan guards opened it to settle arguments for money. It has a long memory and a short list of friends.'),
    school('salt','The Salt Company','Sareth','Olbana',188,'thraex','lantern','Salt workers bought their own contracts together and never stopped sharing the purse. Every fighter still votes on the head trainer.'),
    school('lantern','House of the Lantern','Sareth','Tamrit',212,'hoplomachus','salt','Matches were once held here at night, for travellers who crossed the desert by the stars. The old lamps are lit for every farewell.'),
    school('redyard','The Red Yard','Vardania','Grauven',179,'secutor','quarry','The clay of the yard stains everything, and its fighters never wash it off before a match. The poorest school to have raised a grand champion, or so it claims.'),
    school('wolf','School of the Wolf','Vardania','Ulfgard',128,'dimachaerus','boar','Garrik Greywolf trained orphans of the border wars in his own barn. They are sent out in pairs, and come home in pairs.'),
    school('boar','School of the Boar','Vardania','Brannoc',142,'bulwark','wolf','It began as a hunting lodge, and still judges a newcomer by how they stand when something runs at them.'),
    school('quarry','The White Quarry','Vardania','Stonmark',193,'thraex','redyard','Convicts cut the stone for the Colosseum here. The last block was never delivered: their school is built around it.'),
    school('frost','The Frost Circle','Vardania','Varhold',160,'hoplomachus','spear','Its fighters train outdoors through the winter, inside a ring of standing stones older than the empire. Visitors usually ask to leave early.'),
    school('spear','House of the Broken Spear','Vardania','Tarnwick',115,'hoplomachus','frost','Named for the spear with which its founder, Hilda Thane, won a match after it had snapped. Both halves hang over the door.'),
    school('marble','The Marble Court','Thessara','Thessa',102,'hoplomachus','serpent','A school of rhetoric that began to teach its students to defend their opinions. It still believes that the better argument wins.'),
    school('serpent','House of the Serpent','Thessara','Delphara',147,'vanguard','marble','Its physicians cured a governor, who paid with a yard and forty contracts. No school brings back more fighters whom others had given up.'),
    school('falcon','School of the Falcon','Thessara','Korinna',156,'thraex','thorn','Phoebe Lykos watched falcons for a year before she taught a single lesson. Patience is on the wall in letters as tall as a man.'),
    school('thorn','School of the Thorn','Thessara','Myrene',183,'dimachaerus','falcon','Founded by fighters who had been thrown out of the School of the Falcon. The reasons are different every time they are told.'),
    school('longhall','The Long Hall','Thessara','Nikaia',126,'secutor','bull','Every fighter who ever trained here has a shield on its walls, whatever their record. The hall has been made longer six times.'),
    school('bull','House of the Bull','Thessara','Ephyra',119,'bulwark','longhall','The strongest child of the harvest fair was once offered a place here for life. The fair is still held, and so is the offer.')
  ];
  // What is told about the time before careful records were kept.
  const LEGENDS=[
    ['Before 90','Fights are held at funerals and harvests, on any flat ground. The winners are remembered and the rules are not.'],
    ['Year 96','Aelius Marcellan opens a school in Aurel and frees any fighter who wins ten matches. Within a generation every region has schools of its own.'],
    ['Year 131','The provinces agree on six classes, so that a bet in Sarat means the same as a bet in Varhold.'],
    ['Year 158','The Colosseum opens in Aurelia. It takes twenty-two years and most of the white stone of Vardania to build.'],
    ['Year 204','An editor is caught selling verdicts. Since then, whoever hosts the games has to give the reason aloud before the palm changes hands.'],
    ['Year 243','The Quiet Years: war on the frontier empties the arenas, and a third of the schools close for good.'],
    ['Year 262','The four levels of the arena are drawn up, so that a fighter from any village can climb to the capital by winning.'],
    ['Year 270','The arena clerks begin the Great Register. Every match from here on is written down.']
  ];
  /* Lives before the arena. ages are when they start, up are attributes that run higher, skills are
     disciplines they bring, traits and hidden are natures that fit, and share is how common they are:
     a number, or one for each region with {any} for the rest. {town} is a town of their region. */
  const BACKGROUNDS={
    arenaborn:{name:'Arena-born',share:{Aurelia:26,any:14},ages:[18,18],up:['dexterity'],skills:['awareness','control'],traits:['prodigy','quick','specialist'],hidden:['loyal'],line:'Grew up among the fighters of {town} and could hold a guard before learning to read.'},
    volunteer:{name:'Volunteer',share:{Aurelia:24,any:20},ages:[18,21],up:['iq'],skills:['control'],traits:['showman','driven','quick'],hidden:['ambitious'],line:'Signed on in {town} of their own free will, to the horror of a respectable family.'},
    farmhand:{name:'Farmhand',share:20,ages:[18,21],up:['strength'],skills:['conditioning'],traits:['steady','patient'],hidden:['hardy','loyal'],line:'Worked the fields near {town} until a scout saw them carry a calf over a wall.'},
    soldier:{name:'Soldier',share:{Vardania:22,any:13},ages:[22,27],up:['endurance'],skills:['defense','conditioning'],traits:['steady','adaptive','veteran'],hidden:['hardy'],line:'Served on the frontier, left the legion at {town}, and could not settle to quiet work.'},
    convict:{name:'Convict',share:13,ages:[20,26],up:['power'],skills:['defense'],traits:['impulsive','driven'],hidden:['restless'],line:'Sentenced in {town} for something they do not discuss. The arena was the shorter term.'},
    hunter:{name:'Hunter',share:{Vardania:24,any:6},ages:[19,24],up:['speed'],skills:['awareness','footwork'],traits:['patient','adaptive'],hidden:['late','hardy'],line:'Lived off the woods above {town}, and still moves as if something might hear.'},
    performer:{name:'Performer',share:{Sareth:24,any:7},ages:[18,23],up:['speed'],skills:['footwork'],traits:['showman','impulsive'],hidden:['restless','ambitious'],line:'Danced and tumbled for coins in the squares of {town} before trying it with a blade.'},
    scholar:{name:'Scholar',share:{Thessara:18,any:4},ages:[20,25],up:['iq'],skills:['awareness','defense'],traits:['adaptive','patient'],hidden:['late'],line:'Came from {town} to study the arena, and concluded that one learns more from inside.'},
    dockhand:{name:'Dockhand',share:{Sareth:16,any:6},ages:[19,24],up:['resilience'],skills:['conditioning','control'],traits:['steady','driven'],hidden:['loyal'],line:'Loaded ships at {town}, and settled so many disputes there that somebody began to sell seats.'},
    // Only for women, who come to the open market; see ABROAD in world.js.
    abroad:{name:'Fought abroad',share:0,ages:[24,30],up:['iq'],skills:['awareness'],traits:['adaptive','driven','veteran'],hidden:['hardy','ambitious'],line:'Made a name in arenas across the sea, and landed at {town} with their own sword and no wish to start again at the bottom.'},
    // Only for those who knock at the player's gate; see gate.js. {was} is what they did before.
    captive:{name:'Prisoner of war',share:0,ages:[21,29],up:['endurance'],skills:['defense'],traits:['steady','driven','veteran'],hidden:['hardy'],line:'Was a {was} beyond the border until the war came. The magistrate of {town} passed the sentence.'},
    debtor:{name:'Debtor',share:0,ages:[24,33],up:['iq'],skills:['conditioning'],traits:['driven','patient'],hidden:['hardy'],line:'Was a {was} in {town}, until one bad winter took everything.'},
    stranger:{name:'Stranger',share:0,ages:[23,30],up:['dexterity'],skills:['footwork'],traits:['showman','impulsive'],hidden:['restless'],line:'Came by way of {town}, and claims to have been a {was} in the east.'},
    heir:{name:'Senator’s child',share:0,ages:[18,21],up:['iq'],skills:['control'],traits:['driven','patient'],hidden:['late'],line:'Grew up in a villa above {town}, as a {was}, and had never carried anything heavier than a scroll.'},
    child:{name:'Fighter’s child',share:0,ages:[18,23],up:['dexterity'],skills:['awareness'],traits:['driven','impulsive'],hidden:['ambitious','loyal'],line:'Grew up in {town}, in a house with a helmet over the door that nobody was allowed to touch.'}
  };
  // Attributes that suit each class, used for newcomers and by rival trainers.
  /* The character of every school, which follows from its story: its taste (see TASTES in schools.js), and
     how warmly the public thinks of it when nothing special has happened, 0 to 100. */
  const CHARACTER=Object.fromEntries(Object.entries({
    laurel:['youth',64],lion:['show',26],bronzegate:['loyal',36],barracks:['proven',50],dawn:['clever',60],ironoath:['local',62],
    blacksail:['loyal',46],tide:['youth',60],twomoons:['show',66],scorpion:['proven',28],salt:['local',68],lantern:['outcast',62],
    redyard:['youth',70],wolf:['local',62],boar:['strong',48],quarry:['outcast',38],frost:['loyal',32],spear:['proven',58],
    marble:['clever',36],serpent:['outcast',44],falcon:['youth',54],thorn:['show',32],longhall:['loyal',60],bull:['strong',68]
  }).map(([id,[taste,warmth]])=>['s-'+id,{taste,warmth}]));
  return {REGIONS,SCHOOLS,CHARACTER,LEGENDS,BACKGROUNDS,OVERSEAS,MARKET_ORIGINS};
});
