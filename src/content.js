/* All game content. Balance numbers live here. */
const RES = {
  cr:{n:'Credits',s:'CR',c:'#c9ab6b'}, metal:{n:'Metals',s:'MET',c:'#a9b0b8'}, ice:{n:'Water ice',s:'H₂O',c:'#84a9ba'},
  sci:{n:'Science',s:'SCI',c:'#8fae8b'}, he3:{n:'Helium-3',s:'He-3',c:'#a89bb9'}, am:{n:'Antimatter',s:'p̄',c:'#bd8f9b'}
};

/* pow: positive = generates power, negative = consumes */
const ZONES = [
  {id:'earth',n:'Earth',req:null},{id:'leo',n:'Low Earth Orbit',req:'leo'},{id:'moon',n:'The Moon',req:'moon'},
  {id:'mars',n:'Mars',req:'mars'},{id:'sun',n:'Mercury & Sun',req:'mercury'},{id:'jup',n:'Jupiter system',req:'jupiter'},
  {id:'sat',n:'Saturn system',req:'saturn'},{id:'ice',n:'Ice giants & beyond',req:'uranus'}
];
const FAC = [
  {id:'radio',z:'earth',n:'Ground Station',d:'Deep Space Network dishes sell telemetry time.',cost:{cr:15},g:1.13,out:{cr:1},pow:0,up:['Ka-band receivers','70 m dish','Arrayed antennas']},
  {id:'solar',z:'earth',n:'Solar Farm',d:'Feeds the grid: boosts all production.',cost:{cr:120},g:1.14,out:{},pow:10,up:['Sun trackers','Multi-junction cells','Perovskite tandem']},
  {id:'lab',z:'earth',n:'Research Lab',d:'Produces science for the tech tree.',cost:{cr:90},g:1.15,out:{sci:0.25},pow:-1,up:['Clean rooms','Supercomputer','AI co-investigator']},
  {id:'factory',z:'earth',n:'Rocket Factory',d:'Builds launch vehicles for paying customers.',cost:{cr:600},g:1.14,out:{cr:9},pow:-2,up:['Friction stir welding','3D-printed engines','Reusable boosters']},
  {id:'sats',z:'leo',n:'Satellite Constellation',d:'Internet and Earth imaging from orbit.',cost:{cr:5e3},g:1.14,out:{cr:60},pow:-1,up:['Laser crosslinks','Hyperspectral imagers','Phased arrays']},
  {id:'orblab',z:'leo',n:'Microgravity Lab',d:'Experiments impossible on the ground.',cost:{cr:1.2e4},g:1.15,out:{sci:2.5},pow:-3,up:['Cold Atom Lab','Protein crystal bay','Automated racks']},
  {id:'regolith',z:'moon',n:'Regolith Excavator',d:'Digs ilmenite and anorthite from the maria.',cost:{cr:2e4},g:1.14,out:{metal:2},pow:-4,up:['Molten regolith electrolysis','Autonomous haulers','Sintered roads']},
  {id:'icedrill',z:'moon',n:'Polar Ice Drill',d:'Shackleton crater, permanently shadowed ice.',cost:{cr:3e4,metal:40},g:1.14,out:{ice:1},pow:-4,up:['Heated augers','Sublimation tents','Crater-rim beaming']},
  {id:'fission',z:'moon',n:'Surface Fission Reactor',d:'Kilopower-class reactor. Works through lunar night.',cost:{cr:4e4,metal:150},g:1.16,out:{},pow:70,up:['Stirling converters','HALEU fuel','Brayton cycle']},
  {id:'colony',z:'mars',n:'Martian Settlement',d:'A town in Jezero crater.',cost:{cr:8e5,metal:2e3,ice:800},g:1.16,out:{cr:2500,sci:18},pow:-12,up:['Lava tube housing','Local bricks','Self-governance']},
  {id:'sabatier',z:'mars',n:'Sabatier Plant',d:'CO₂ plus hydrogen makes methane and water.',cost:{cr:5e5,metal:1500},g:1.15,out:{ice:14},pow:-8,up:['Nickel catalyst','MOXIE stacks','Cryo-cooler loop']},
  {id:'marsmine',z:'mars',n:'Hematite Mine',d:'Iron oxide everywhere you look.',cost:{cr:9e5,ice:1200},g:1.15,out:{metal:25},pow:-8,up:['Carbonyl refining','Ore rail','Robot foremen']},
  {id:'mirror',z:'sun',n:'Solar Collector Swarm',d:'Mirrors near Mercury. A first step to a Dyson swarm.',cost:{cr:2.5e7,metal:6e4},g:1.15,out:{},pow:600,up:['Thin-film reflectors','Self-replication','Power beaming']},
  {id:'forge',z:'sun',n:'Mercury Foundry',d:'Sun-powered smelting of the densest crust around.',cost:{cr:4e7,metal:5e4},g:1.15,out:{metal:220},pow:-40,up:['Mass driver','Vacuum casting','Nanolattice']},
  {id:'europa',z:'jup',n:'Europa Cryobot',d:'Melts through the ice shell toward the ocean.',cost:{cr:9e7,metal:2e5},g:1.16,out:{ice:160,sci:220},pow:-60,up:['Radioisotope heat','Tethered submersible','Ocean sonar']},
  {id:'ganymede',z:'jup',n:'Ganymede Exchange',d:'Trade hub shielded by its own magnetic field.',cost:{cr:2e8,metal:3e5},g:1.16,out:{cr:9e4},pow:-50,up:['Tether catapult','Free port','Jovian bourse']},
  {id:'titan',z:'sat',n:'Titan Refinery',d:'Lakes of liquid methane and ethane.',cost:{cr:8e8,metal:1e6,ice:5e5},g:1.16,out:{cr:3e5,ice:600},pow:-90,up:['Cryo pipelines','Aerial tankers','Polymer synthesis']},
  {id:'scoop',z:'sat',n:'Atmosphere Skimmer',d:'Skims helium-3 from the gas giants.',cost:{cr:2e9,metal:2e6},g:1.17,out:{he3:0.6},pow:-120,up:['Magnetic nozzle intake','Isotope sieve','Balloon stations']},
  {id:'darklab',z:'ice',n:'Heliopause Observatory',d:'Listens to interstellar space, like Voyager.',cost:{cr:1.5e10,metal:1e7},g:1.17,out:{sci:6e3},pow:-150,up:['Solar gravity lens','Kilometre baseline','Neutrino array']},
  {id:'antifac',z:'ice',n:'Antimatter Factory',d:'The most expensive substance that exists.',cost:{cr:5e10,metal:3e7,he3:500},g:1.18,out:{am:0.05},pow:-900,up:['Penning trap banks','Laser cooling','Magnetic bottles']}
];
const MILES = [10,25,50,100,150,200,300,400];

/* Destinations. au = mean distance from Sun (planets) · real = typical one-way flight · t = game seconds */
const MISSIONS = [
  {id:'karman',n:'Kármán Line',sub:'First suborbital hop · 100 km',real:'4 minutes',t:15,eng:0,cost:{cr:200},sci:10,fact:'The Kármán line, 100 km up, is the common boundary of space.'},
  {id:'leo',n:'Low Earth Orbit',sub:'ISS altitude · about 400 km',real:'9 minutes to orbit',t:45,eng:0,after:'karman',cost:{cr:2500},sci:60,fact:'The ISS circles Earth about every 93 minutes at 7.7 km/s.'},
  {id:'moon',n:'The Moon',sub:'384,400 km',real:'3 days',t:150,eng:0,after:'leo',cost:{cr:2.5e4},sci:250,fact:'Apollo 11 landed on 20 July 1969. Artemis II flew crew around the Moon in April 2026.'},
  {id:'neo',n:'Near-Earth Asteroids',sub:'Bennu, Ryugu, Eros · opens mining',real:'about 2 years',t:240,eng:1,after:'moon',cost:{cr:1.2e5,metal:200},sci:900,fact:'OSIRIS-REx returned about 121 g of asteroid Bennu to Earth in 2023.'},
  {id:'mars',n:'Mars',sub:'1.52 AU',real:'about 7 months',t:480,eng:1,after:'neo',cost:{cr:8e5,metal:1500,ice:600},sci:4e3,fact:'Olympus Mons on Mars stands about 22 km high.'},
  {id:'belt',n:'Main Asteroid Belt',sub:'2.1–3.3 AU · Ceres, Vesta, Psyche',real:'about 1.5 years',t:600,eng:2,after:'mars',cost:{cr:6e6,metal:1e4,ice:5e3},sci:2e4,fact:'NASA’s Dawn orbited both Vesta and Ceres. The Psyche probe is due at its metal-rich namesake in 2029.'},
  {id:'mercury',n:'Mercury',sub:'0.39 AU · solar industry',real:'about 7 years',t:720,eng:2,after:'belt',cost:{cr:4e7,metal:6e4,ice:2e4},sci:8e4,fact:'BepiColombo needed nine planetary flybys to brake into Mercury orbit.'},
  {id:'jupiter',n:'Jupiter',sub:'5.2 AU',real:'about 5 years',t:1200,eng:3,after:'mercury',cost:{cr:2.5e8,metal:4e5,ice:2e5},sci:4e5,fact:'Europa Clipper launched in 2024 and reaches Jupiter in 2030.'},
  {id:'saturn',n:'Saturn',sub:'9.5 AU',real:'about 7 years',t:1800,eng:3,after:'jupiter',cost:{cr:2e9,metal:3e6,ice:1.5e6},sci:2e6,fact:'Titan has rain, rivers and seas made of methane and ethane.'},
  {id:'uranus',n:'Uranus',sub:'19.2 AU',real:'8.5 years (Voyager 2)',t:2400,eng:4,after:'saturn',cost:{cr:1.5e10,metal:2e7,ice:1e7,he3:200},sci:1e7,fact:'Voyager 2 is still the only spacecraft to visit Uranus, in 1986.'},
  {id:'neptune',n:'Neptune',sub:'30.1 AU',real:'12 years (Voyager 2)',t:2700,eng:4,after:'uranus',cost:{cr:5e10,metal:6e7,ice:3e7,he3:800},sci:3e7,fact:'Winds on Neptune exceed 2,000 km/h.'},
  {id:'pluto',n:'Pluto & Kuiper Belt',sub:'39.5 AU average',real:'9.5 years (New Horizons)',t:3000,eng:4,after:'neptune',cost:{cr:1.2e11,metal:1.5e8,he3:2e3},sci:8e7,fact:'New Horizons passed Pluto in July 2015 and Arrokoth on 1 January 2019.'},
  {id:'helio',n:'Heliopause',sub:'about 120 AU',real:'35 years (Voyager 1)',t:3600,eng:4,after:'pluto',cost:{cr:4e11,metal:4e8,he3:6e3},sci:3e8,fact:'Voyager 1 entered interstellar space in August 2012.'},
  {id:'oort',n:'Inner Oort Cloud',sub:'2,000+ AU',real:'centuries with chemical rockets',t:5400,eng:5,after:'helio',cost:{cr:4e12,metal:3e9,he3:4e4,am:20},sci:2e9,fact:'The Oort cloud may reach 100,000 AU, more than a third of the way to Proxima.'}
];

/* speed = fraction of light speed for interstellar flight */
const ENGINES = [
  {n:'Methalox chemical',d:'Raptor-class. Good to the Moon.',cost:null},
  {n:'Hydrolox upper stage',d:'RL10 family, high efficiency.',cost:{cr:6e4,metal:80},tech:'p1'},
  {n:'Ion drive',d:'NEXT-C gridded xenon thruster.',cost:{cr:2.5e6,metal:6e3},tech:'p2'},
  {n:'Nuclear thermal',d:'Heritage of NERVA, twice chemical efficiency.',cost:{cr:8e7,metal:1.5e5,ice:5e4},tech:'p3'},
  {n:'VASIMR plasma',d:'Variable-thrust magnetoplasma rocket.',cost:{cr:4e9,metal:6e6,ice:3e6},tech:'p4'},
  {n:'Fusion drive',d:'Daedalus-style. About 10% of light speed.',cost:{cr:8e11,metal:8e8,he3:8e3},tech:'p5',speed:0.1},
  {n:'Antimatter drive',d:'Beamed-core annihilation. Half light speed.',cost:{cr:3e13,metal:2e10,he3:2e5,am:400},tech:'p6',speed:0.5}
];
const MODULES = [
  {id:'hull',n:'Hull',d:'+5% all production per level',cost:{cr:3e3},g:3.6,eff:{all:0.05}},
  {id:'hab',n:'Habitat ring',d:'+1 crew berth per level',cost:{cr:8e3},g:6,max:9,eff:{slots:1}},
  {id:'reactor',n:'Reactor core',d:'+15% grid energy per level',cost:{cr:5e3},g:3.4,eff:{power:0.15}},
  {id:'cargo',n:'Cargo bay',d:'+10% mining yield, +1 h offline cap',cost:{cr:1e4},g:4.5,max:16,eff:{mine:0.1,cap:1}},
  {id:'nav',n:'Navigation',d:'Missions 5% faster per level',cost:{cr:2e4},g:5,max:10,eff:{speed:0.05}},
  {id:'comms',n:'Laser comms',d:'+15% science per level',cost:{cr:1.5e4},g:4,eff:{sci:0.15}}
];

const STATIONS = [
  {id:'iss',n:'Orbital Station',at:'leo',eff:{sci:0.10,cr:0.08},txt:'+10% science, +8% credits per module',base:{cr:6e3},g:2.4,
    mods:['Zarya','Unity','Zvezda','Destiny','Canadarm2','Harmony','Columbus','Kibō','Tranquility','Cupola']},
  {id:'gate',n:'Lunar Gateway',at:'moon',eff:{speed:0.04,metal:0.10},txt:'+10% metals, missions 4% faster per module',base:{cr:6e4,metal:150},g:2.6,
    mods:['Power & Propulsion Element','HALO','Lunar I-Hab','ESPRIT refueller','Canadarm3','Crew & Science Airlock']},
  {id:'ares',n:'Ares Base',at:'mars',eff:{ice:0.12,sci:0.08},txt:'+12% water ice, +8% science per module',base:{cr:1.5e6,metal:3e3},g:3,
    mods:['Inflatable habitat','Greenhouse','MOXIE array','Rover depot','Radiation shelter','Ascent pad','Clinic','Ares University']},
  {id:'ceres',n:'Ceres Depot',at:'belt',eff:{mine:0.15},txt:'+15% asteroid mining per module',base:{cr:1.5e7,metal:3e4},g:3,
    mods:['Docking truss','Ore refinery','Water electrolyser','Drone hangar','Mass driver','Occator city','Spin ring']},
  {id:'titanst',n:'Titan Outpost',at:'saturn',eff:{he3:0.15,all:0.05},txt:'+15% helium-3, +5% everything per module',base:{cr:5e9,metal:8e6},g:3.2,
    mods:['Lander pad','Methane tank farm','Dragonfly hangar','Cryo laboratory','He-3 relay','Orange sky dome']}
];

STATIONS.push(
  {id:'venus',n:'Venus Cloud City',at:'mercury',eff:{sci:0.12,cr:0.08},txt:'+12% science, +8% credits per module',base:{cr:3e8,metal:4e5},g:3,
    mods:['Aerostat hull','Gondola laboratory','Acid scrubbers','Sky farm','Docking ring','Solar sails']},
  {id:'caloris',n:'Caloris Works',at:'mercury',eff:{metal:0.15,power:0.1},txt:'+15% metals, +10% grid energy per module',base:{cr:1.5e8,metal:2e5},g:3,
    mods:['Sunshade','Regolith smelter','Polar ice tap','Mass driver','Mirror yard','Foundry hall']},
  {id:'callisto',n:'Callisto Base',at:'jupiter',eff:{ice:0.12,cr:0.10},txt:'+12% water ice, +10% credits per module',base:{cr:2e9,metal:3e6},g:3,
    mods:['Radiation vault','Ice mine','Europa relay','Tether anchor','Trade dock','Deep radar']},
  {id:'miranda',n:'Miranda Station',at:'uranus',eff:{he3:0.2,all:0.03},txt:'+20% helium-3, +3% everything per module',base:{cr:3e11,metal:5e8},g:3,
    mods:['Cryo dock','He-3 tanker','Verona Rupes laboratory','Aerostat probe','Relay dish','Fuel depot']},
  {id:'triton',n:'Triton Station',at:'neptune',eff:{all:0.06},txt:'+6% everything per module',base:{cr:1e12,metal:2e9},g:3,
    mods:['Geyser tap','Nitrogen plant','Storm observatory','Deep antenna','Retrograde dock','Ark yard']},
  {id:'sputnik',n:'Sputnik Planitia Outpost',at:'pluto',eff:{am:0.2,sci:0.15},txt:'+20% antimatter, +15% science per module',base:{cr:4e12,metal:8e9},g:3,
    mods:['Nitrogen ice rig','Charon tether','Kuiper telescope','Antimatter trap','Long relay','Interstellar dock']}
);
/* Where each base is, listed outward from the Sun. au = distance from the Sun */
const BASES = [
  {st:'caloris',body:'Mercury',au:0.39},{st:'venus',body:'Venus',au:0.72},{st:'iss',body:'Earth orbit',au:1},{st:'gate',body:'Moon',au:1},
  {st:'ares',body:'Mars',au:1.52},{st:'ceres',body:'Ceres',au:2.77},{st:'callisto',body:'Jupiter',au:5.2},{st:'titanst',body:'Saturn',au:9.54},
  {st:'miranda',body:'Uranus',au:19.2},{st:'triton',body:'Neptune',au:30.1},{st:'sputnik',body:'Pluto',au:39.5}
];

/* Real bodies. km = mean diameter. y = yield per drone per second */
const ROCKS = [
  {id:'eros',n:'433 Eros',t:'S-type',km:16.8,au:1.46,at:'neo',slots:8,y:{metal:0.8,cr:40}},
  {id:'bennu',n:'101955 Bennu',t:'B-type',km:0.49,au:1.13,at:'neo',slots:5,y:{ice:0.8,sci:0.3}},
  {id:'ryugu',n:'162173 Ryugu',t:'C-type',km:0.9,au:1.19,at:'neo',slots:6,y:{ice:0.6,metal:0.4}},
  {id:'ceres',n:'1 Ceres',t:'C-type dwarf planet',km:939,au:2.77,at:'belt',slots:30,y:{ice:8,sci:1}},
  {id:'vesta',n:'4 Vesta',t:'V-type basalt',km:525,au:2.36,at:'belt',slots:20,y:{metal:7,cr:300}},
  {id:'pallas',n:'2 Pallas',t:'B-type',km:511,au:2.77,at:'belt',slots:15,y:{ice:5,metal:4}},
  {id:'hygiea',n:'10 Hygiea',t:'C-type',km:433,au:3.14,at:'belt',slots:15,y:{ice:7,sci:2}},
  {id:'psyche',n:'16 Psyche',t:'M-type metal',km:222,au:2.92,at:'belt',slots:20,y:{metal:18,cr:1500}},
  {id:'hektor',n:'624 Hektor',t:'Jupiter trojan',km:225,au:5.2,at:'jupiter',slots:25,y:{ice:90,sci:60}},
  {id:'chiron',n:'2060 Chiron',t:'Centaur',km:210,au:13.7,at:'saturn',slots:25,y:{ice:250,he3:0.04}},
  {id:'arrokoth',n:'486958 Arrokoth',t:'Cold classical KBO',km:18,au:44.6,at:'pluto',slots:30,y:{sci:2500,he3:0.15}}
];
const DRONE = {cost:{cr:4e4,metal:60},g:1.09};

/* Tech tree: six branches, six tiers */
const TIERC = [15,250,4e3,8e4,3e6,8e7];
const BRANCHES = [
  {id:'p',n:'Propulsion',t:[['RL10 cryogenics','Unlocks hydrolox engine',{}],['Electric propulsion','Unlocks ion drive',{speed:.05}],['Fission rockets','Unlocks nuclear thermal',{speed:.05}],['Magnetoplasma','Unlocks VASIMR',{speed:.05}],['Inertial fusion','Unlocks fusion drive',{speed:.05}],['Matter–antimatter','Unlocks antimatter drive',{speed:.1}]]},
  {id:'i',n:'Industry',t:[['Lean manufacturing','+25% credits',{cr:.25}],['Robotics','+30% metals',{metal:.3}],['Additive manufacturing','Facilities and drones 8% cheaper',{cheap:.08}],['Swarm mining','+50% mining',{mine:.5}],['Molecular assembly','+100% metals',{metal:1}],['Von Neumann probes','+100% everything',{all:1}]]},
  {id:'l',n:'Life support',t:[['Water recovery','+25% water ice',{ice:.25}],['Space farming','+1 crew berth',{slots:1}],['Radiation shielding','+10% everything',{all:.1}],['Closed ecosystem','+75% water ice',{ice:.75}],['Cryosleep','Voyages 25% faster',{voyage:.25}],['Longevity','+2 crew berths, crew 30% stronger',{slots:2,crewx:.3}]]},
  {id:'c',n:'Computing',t:[['Flight software','+1 to manual launch yield',{tap:1}],['Autonomy','Offline output +15%',{off:.15}],['Deep learning','+40% science',{sci:.4}],['Autonomous fleet','Offline output +20%',{off:.2}],['Quantum computing','+100% science',{sci:1}],['Superintelligent ops','Offline output +15%',{off:.15,all:.25}]]},
  {id:'e',n:'Energy',t:[['Better batteries','+10% grid energy',{power:.1}],['GaAs photovoltaics','+20% grid energy',{power:.2}],['Compact reactors','+25% grid energy',{power:.25}],['Helium-3 handling','+50% helium-3',{he3:.5}],['Aneutronic fusion','+40% grid energy, +50% helium-3',{power:.4,he3:.5}],['Zero-point theory','+100% antimatter',{am:1}]]},
  {id:'x',n:'Exploration',t:[['Telemetry','+25% science',{sci:.25}],['Gravity assists','Missions 10% faster',{speed:.1}],['Sample return','+25% mining',{mine:.25}],['Aerocapture','Missions 10% faster',{speed:.1}],['Exoplanet imaging','Colony bonuses +25%',{colx:.25}],['First contact protocols','Colony bonuses +50%',{colx:.5}]]}
];

const ROLES = [
  {id:'cmd',n:'Commander',k:'all',m:0.5,t:'everything'},{id:'eng',n:'Engineer',k:'metal',m:2,t:'metals'},
  {id:'sci',n:'Astrophysicist',k:'sci',m:2,t:'science'},{id:'geo',n:'Geologist',k:'mine',m:2,t:'mining'},
  {id:'pil',n:'Pilot',k:'speed',m:0.5,t:'mission speed'},{id:'bot',n:'Botanist',k:'ice',m:2,t:'water ice'},
  {id:'nuc',n:'Nuclear physicist',k:'he3',m:2,t:'helium-3'},{id:'pao',n:'Mission director',k:'cr',m:2,t:'credits'}
];
const RARITY = [{n:'Specialist',p:.04,w:60,c:'#8b929c'},{n:'Veteran',p:.08,w:28,c:'#7e9cb8'},{n:'Elite',p:.15,w:10,c:'#a293b5'},{n:'Legend',p:.30,w:2,c:'#c49a5a'}];
const FIRST = ['Ada','Mei','Tomasz','Amara','Diego','Yuki','Priya','Lars','Zofia','Kofi','Elena','Ravi','Noor','Mateo','Ingrid','Chidi','Sakura','Jonas','Leila','Pavel','Aiyana','Marek','Hana','Omar'];
const LAST = ['Okafor','Tanaka','Nowak','Reyes','Lindqvist','Iyer','Haddad','Kowalska','Mensah','Petrov','Silva','Novak','Kim','Moreau','Begay','Zielińska','Schmidt','Rossi','Nguyen','Alvarez'];

const ARK = [
  {n:'Spine truss',d:'A kilometre of carbon lattice.',cost:{cr:3e11,metal:5e8}},
  {n:'Spin habitat',d:'Rotating ring, one comfortable g.',cost:{cr:8e11,metal:1.2e9,ice:5e8}},
  {n:'Dust shield',d:'At 0.1c a grain of dust hits like a grenade.',cost:{cr:1.5e12,metal:3e9,ice:1e9}},
  {n:'Cryo bay',d:'Ten thousand sleepers.',cost:{cr:3e12,ice:2e9,sci:4e8},tech:'l5'},
  {n:'Fusion core',d:'The heart of the Ark.',cost:{cr:6e12,metal:5e9,he3:2e4}}
];

const PERKS = [
  {id:'seed',n:'Seed funding',d:'Start each new era with 100K credits per level',c:2,g:2,max:6},
  {id:'auto',n:'Launch autopilot',d:'+1 automatic launch per second per level',c:3,g:2,max:5},
  {id:'night',n:'Night shift',d:'+4 h offline cap per level',c:4,g:2,max:4},
  {id:'cheap',n:'Flight heritage',d:'Facilities and drones 5% cheaper per level',c:5,g:2.2,max:6},
  {id:'fast',n:'Known trajectories',d:'Missions 10% faster per level',c:5,g:2.2,max:5},
  {id:'vet',n:'Astronaut corps',d:'Keep your crew when starting a new era',c:8,g:1,max:1},
  {id:'mind',n:'Institutional memory',d:'Keep propulsion tech and engines up to nuclear',c:15,g:1,max:1}
];

const FACTS = [
  'Light from the Sun takes about 8 minutes 20 seconds to reach Earth.','A day on Venus is longer than its year.',
  'Neutron-star matter is so dense a teaspoon would weigh billions of tonnes.','Saturn’s average density is lower than water.',
  'JWST observes from around the Sun–Earth L2 point, 1.5 million km away.','Voyager 1 carries a golden record with sounds of Earth.',
  'Proxima Centauri is too faint to see without a telescope.','TRAPPIST-1 is only slightly larger than Jupiter.',
  'Ceres holds a large share of all the mass in the asteroid belt.','Footprints on the Moon can last millions of years.',
  '‘Oumuamua, seen in 2017, was the first known interstellar visitor.','Barnard’s Star moves across our sky faster than any other star.',
  'Io is the most volcanically active body in the Solar System.','51 Pegasi b’s discovery earned a share of the 2019 Nobel Prize in Physics.'
];

/* Pacing: later zones and destinations get progressively dearer. Tuned with tools/sim.js. */
const PACE = (typeof process !== 'undefined' && process.env.PACE) ? JSON.parse(process.env.PACE) : {zone:3,g1:4.5,g2:1.6,grow:0.03,late:8,time:2};
(() => {
  const mul = (c, k) => { for (const r in c) c[r] *= k; };
  const zi = id => ZONES.findIndex(z => z.id === id);
  const curve = i => Math.pow(PACE.g1, Math.min(i, 7)) * Math.pow(PACE.g2, Math.max(0, i - 7));
  FAC.forEach(f => { mul(f.cost, Math.pow(PACE.zone, zi(f.z))); f.g = +(f.g + PACE.grow).toFixed(3); });
  MISSIONS.forEach((m, i) => { mul(m.cost, curve(Math.max(0, i - 1))); if (i >= 3) m.t = Math.round(m.t * PACE.time); });
  ENGINES.forEach((e, i) => e.cost && mul(e.cost, curve(i * 2)));
  ARK.forEach(a => mul(a.cost, PACE.late));
  mul(ENGINES[6].cost, 0.12);
})();
