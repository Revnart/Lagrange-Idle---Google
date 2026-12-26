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
  {id:'radio',z:'earth',n:'Ground Station',d:'Deep Space Network dishes sell telemetry time.',cost:{cr:15},g:1.13,out:{cr:1},pow:0,up:['Ka-band receivers','70 m dish','Arrayed antennas','Cryogenic LNAs','Optical ground relays']},
  {id:'solar',z:'earth',n:'Solar Farm',d:'Feeds the grid: boosts all production.',cost:{cr:120},g:1.14,out:{},pow:10,up:['Sun trackers','Multi-junction cells','Perovskite tandem','Bifacial panels','Rectenna receiving field']},
  {id:'lab',z:'earth',n:'Research Lab',d:'Produces science for the tech tree.',cost:{cr:90},g:1.15,out:{sci:0.25},pow:-1,up:['Clean rooms','Supercomputer','AI co-investigator','Centrifuge wing','Autonomous wet labs']},
  {id:'factory',z:'earth',n:'Rocket Factory',d:'Builds launch vehicles for paying customers.',cost:{cr:600},g:1.14,out:{cr:9},pow:-2,up:['Friction stir welding','3D-printed engines','Reusable boosters','Automated fairing line','Vertical mega-bay']},
  {id:'sats',z:'leo',n:'Satellite Constellation',d:'Internet and Earth imaging from orbit.',cost:{cr:5e3},g:1.14,out:{cr:60},pow:-1,up:['Laser crosslinks','Hyperspectral imagers','Phased arrays','Ion station-keeping','Edge-compute routers']},
  {id:'orblab',z:'leo',n:'Microgravity Lab',d:'Experiments impossible on the ground.',cost:{cr:1.2e4},g:1.15,out:{sci:2.5},pow:-3,up:['Cold Atom Lab','Protein crystal bay','Automated racks','Optical fiber furnace','Bioprinting module']},
  {id:'regolith',z:'moon',n:'Regolith Excavator',d:'Digs ilmenite and anorthite from the maria, with trace helium-3.',cost:{cr:2e4},g:1.14,out:{metal:2,he3:0.002},pow:-4,up:['Molten regolith electrolysis','Autonomous haulers','Sintered roads','Bucket-drum rovers','Electrostatic separators']},
  {id:'icedrill',z:'moon',n:'Polar Ice Drill',d:'Shackleton crater, permanently shadowed ice.',cost:{cr:3e4,metal:40},g:1.14,out:{ice:1},pow:-4,up:['Heated augers','Sublimation tents','Crater-rim beaming','Microwave corers','Cryo-tanker pipelines']},
  {id:'fission',z:'moon',n:'Surface Fission Reactor',d:'Kilopower-class reactor. Works through lunar night.',cost:{cr:4e4,metal:150},g:1.16,out:{},pow:70,up:['Stirling converters','HALEU fuel','Brayton cycle','Heat-pipe radiators','Molten-salt core']},
  {id:'colony',z:'mars',n:'Martian Settlement',d:'A town in Jezero crater.',cost:{cr:8e5,metal:2e3,ice:800},g:1.16,out:{cr:2500,sci:18},pow:-12,up:['Lava tube housing','Local bricks','Self-governance','Hydroponic domes','Subsurface metro']},
  {id:'sabatier',z:'mars',n:'Sabatier Plant',d:'CO₂ plus hydrogen makes methane and water.',cost:{cr:5e5,metal:1500},g:1.15,out:{ice:14},pow:-8,up:['Nickel catalyst','MOXIE stacks','Cryo-cooler loop','Solid-oxide stacks','Perchlorate scrubbers']},
  {id:'marsmine',z:'mars',n:'Hematite Mine',d:'Iron oxide everywhere you look.',cost:{cr:9e5,ice:1200},g:1.15,out:{metal:25},pow:-8,up:['Carbonyl refining','Ore rail','Robot foremen','Plasma arc smelters','Deep-shaft boreheads']},
  {id:'mirror',z:'sun',n:'Solar Collector Swarm',d:'Mirrors near Mercury. A first step to a Dyson swarm.',cost:{cr:2.5e7,metal:6e4},g:1.15,out:{},pow:600,up:['Thin-film reflectors','Self-replication','Power beaming','Statite hovering','Phase-locked swarm']},
  {id:'forge',z:'sun',n:'Mercury Foundry',d:'Sun-powered smelting of the densest crust around.',cost:{cr:4e7,metal:5e4},g:1.15,out:{metal:220},pow:-40,up:['Mass driver','Vacuum casting','Nanolattice','Solar crucibles','Electromagnetic rollers']},
  {id:'europa',z:'jup',n:'Europa Cryobot',d:'Melts through the ice shell toward the ocean.',cost:{cr:9e7,metal:2e5},g:1.16,out:{ice:160,sci:220},pow:-60,up:['Radioisotope heat','Tethered submersible','Ocean sonar','Acoustic ice-link','Hydrothermal vent probes']},
  {id:'ganymede',z:'jup',n:'Ganymede Exchange',d:'Trade hub shielded by its own magnetic field.',cost:{cr:2e8,metal:3e5},g:1.16,out:{cr:9e4},pow:-50,up:['Tether catapult','Free port','Jovian bourse','Customs clearinghouse','Orbital drydock']},
  {id:'titan',z:'sat',n:'Titan Refinery',d:'Lakes of liquid methane and ethane.',cost:{cr:8e8,metal:1e6,ice:5e5},g:1.16,out:{cr:3e5,ice:600},pow:-90,up:['Cryo pipelines','Aerial tankers','Polymer synthesis','Hydrocarbon crackers','Sub-zero LNG fleet']},
  {id:'scoop',z:'sat',n:'Atmosphere Skimmer',d:'Skims helium-3 from the gas giants.',cost:{cr:2e9,metal:2e6},g:1.17,out:{he3:0.6},pow:-120,up:['Magnetic nozzle intake','Isotope sieve','Balloon stations','Superconducting intakes','Ram-scoop tankers']},
  {id:'darklab',z:'ice',n:'Heliopause Observatory',d:'Listens to interstellar space, like Voyager.',cost:{cr:1.5e10,metal:1e7},g:1.17,out:{sci:6e3},pow:-150,up:['Solar gravity lens','Kilometre baseline','Neutrino array','Cryo-bolometer array','VLBI interferometry']},
  {id:'antifac',z:'ice',n:'Antimatter Factory',d:'The most expensive substance that exists.',cost:{cr:5e10,metal:3e7,he3:500},g:1.18,out:{am:0.05},pow:-900,up:['Penning trap banks','Laser cooling','Magnetic bottles','Positron accumulators','Anti-hydrogen lattice']}
];
const MILES = [10,25,50,100,150,200,300,400];

/* Pre-interstellar Base upgrades: one-time per-era purchases unlocked by destinations, facilities, drones or bases.
   All unlock between Earth and Heliopause (before interstellar voyages). Costs are fixed (not scaled by PACE). */
const BASEUP = [
  // Earth
  {id:'b_e1',cat:'Ops',n:'Flight telemetry center',d:'Sells live tracking feeds from every launch.',req:{fac:['radio',5]},cost:{cr:1.5e3},eff:{cr:.20}},
  {id:'b_e4',cat:'Ops',n:'Night-watch console',d:'Ground crews log steady shifts overnight.',req:{done:'karman'},cost:{cr:6e3},eff:{cap:2,off:.05}},
  {id:'b_e2',cat:'Industry',n:'Standardized fasteners',d:'Common tooling cuts part waste across every build.',req:{fac:['factory',2]},cost:{cr:1.2e4},eff:{cheap:.05}},
  {id:'b_e3',cat:'Grid',n:'Substation inverters',d:'Cleaner conversion lowers line loss across the base.',req:{fac:['solar',5]},cost:{cr:1.8e4},eff:{power:.25}},
  // Low Earth Orbit
  {id:'b_l1',cat:'Launch',n:'Pre-packed fairings',d:'Ready capsules cut turnaround between heavy launches.',req:{done:'leo'},cost:{cr:3.5e4},eff:{paycd:.10}},
  {id:'b_l2',cat:'Science',n:'University fellowships',d:'Visiting researchers boost every Earth and orbital lab.',req:{done:'leo',fac:['lab',10]},cost:{cr:5e4},eff:{sci:.25}},
  {id:'b_l3',cat:'Ops',n:'Radio-astronomy sweep',d:'Orbital receivers spot richer anomalies and solar flares.',req:{done:'leo',fac:['sats',5]},cost:{cr:8e4},eff:{sig:.35}},
  {id:'b_l4',cat:'Industry',n:'Orbital scaffolding',d:'Reusable trusses cut station and flagship upgrade costs.',req:{done:'leo',st:1},cost:{cr:1.2e5},eff:{modc:.08}},
  // The Moon
  {id:'b_m1',cat:'Industry',n:'Lunar ore conveyors',d:'Shared tracks keep regolith smelters fed continuously.',req:{done:'moon',fac:['regolith',5]},cost:{cr:8e5,metal:1.2e3},eff:{metal:.30}},
  {id:'b_m2',cat:'Industry',n:'Insulated cryo-depots',d:'Multi-layer foil prevents lunar water ice boil-off.',req:{done:'moon',fac:['icedrill',5]},cost:{cr:1.2e6,ice:600},eff:{ice:.30}},
  {id:'b_m4',cat:'Ops',n:'Modular crew quarters',d:'Expanded habitats open room for another specialist.',req:{done:'moon'},cost:{cr:1.5e6,metal:1.8e3},eff:{slots:1,crewx:.15}},
  {id:'b_m3',cat:'Grid',n:'Superconducting bus',d:'Permanently shadowed cables link lunar reactors cleanly.',req:{done:'moon',fac:['fission',2]},cost:{cr:1.8e6,metal:2.5e3},eff:{power:.30}},
  // Near-Earth Asteroids
  {id:'b_n1',cat:'Mining',n:'Reinforced drill bits',d:'Sintered carbide heads chew through rocky S-type ore.',req:{done:'neo',drones:1},cost:{cr:6e5,metal:1.2e3},eff:{mine:.50}},
  {id:'b_n2',cat:'Mining',n:'Survey transponder beacons',d:'Mapped anchor points fit more drones on every asteroid.',req:{done:'neo',drones:10},cost:{cr:8e6,metal:1.2e4},eff:{dslot:.25}},
  {id:'b_n3',cat:'Ops',n:'Deep-space telemetry pods',d:'Live course trims and extra return canisters on missions.',req:{done:'neo'},cost:{cr:1.2e7,metal:1.5e4},eff:{rew:.20,speed:.10}},
  {id:'b_n4',cat:'Launch',n:'Quick-turnaround gantries',d:'Automated propellant arms cycle heavy payloads faster.',req:{done:'neo'},cost:{cr:2e7,metal:2e4},eff:{paycd:.10}},
  // Mars
  {id:'b_ma2',cat:'Mining',n:'Autonomous ore haulers',d:'Dedicated tugs shuttle ore so drills never pause.',req:{done:'mars',drones:25},cost:{cr:2.5e8,metal:6e5,ice:3e5},eff:{mine:.60}},
  {id:'b_ma3',cat:'Ops',n:'Closed-loop greenhouses',d:'Fresh food sharpens teams and lowers training costs.',req:{done:'mars'},cost:{cr:3.5e8,ice:6e5},eff:{trainc:.15,crewx:.20}},
  {id:'b_ma1',cat:'Ops',n:'Martian transit hub',d:'Two inhabited worlds trade parts, data and propellant.',req:{done:'mars',fac:['colony',5]},cost:{cr:4e8,metal:8e5,ice:4e5},eff:{all:.20}},
  {id:'b_ma4',cat:'Industry',n:'Laser-sintered docks',d:'In-situ fabrication slashes hardware prices system-wide.',req:{done:'mars'},cost:{cr:6e8,metal:1.2e6},eff:{cheap:.05,modc:.08}},
  // Main Asteroid Belt
  {id:'b_b1',cat:'Mining',n:'Laser ablation cutters',d:'High-power beams slice dense nickel-iron asteroids.',req:{done:'belt',drones:50},cost:{cr:1.2e10,metal:2e7},eff:{mine:.75}},
  {id:'b_b3',cat:'Ops',n:'Zero-lag relay mesh',d:'Buffered local dispatchers keep operations running overnight.',req:{done:'belt'},cost:{cr:1.8e10,metal:2.5e7},eff:{cap:4,off:.05}},
  {id:'b_b2',cat:'Mining',n:'Tethered docking rings',d:'Spin-stabilized rings add safe berths on every rock.',req:{done:'belt',drones:60},cost:{cr:2.5e10,metal:4e7,ice:1.5e7},eff:{dslot:.25}},
  {id:'b_b4',cat:'Industry',n:'Belt consortium charter',d:'Bulk asteroid metals flood inner-system markets.',req:{done:'belt'},cost:{cr:3.5e10,metal:5e7,ice:2.5e7},eff:{cr:.35,metal:.35}},
  // Mercury & Sun
  {id:'b_me1',cat:'Grid',n:'Phase-locked microwave grid',d:'Inner-system collectors beam power across the ecliptic.',req:{done:'mercury',fac:['mirror',5]},cost:{cr:3e11,metal:5e8},eff:{power:.45}},
  {id:'b_me2',cat:'Industry',n:'Refractory smelting',d:'Ultra-hot solar kilns yield aerospace-grade alloys.',req:{done:'mercury',fac:['forge',5]},cost:{cr:5e11,metal:8e8},eff:{metal:.45,sci:.25}},
  {id:'b_me3',cat:'Ops',n:'Heliospheric beacon',d:'Stronger relays capture richer deep-space events.',req:{done:'mercury'},cost:{cr:6e11,metal:7e8},eff:{sig:.50,rew:.25}},
  // Jupiter
  {id:'b_j1',cat:'Grid',n:'Magnetospheric harvesters',d:'Electrodynamic tethers tap Jupiter’s magnetic field.',req:{done:'jupiter'},cost:{cr:1.2e13,metal:1.8e10},eff:{power:.50,all:.25}},
  {id:'b_j2',cat:'Science',n:'Deep-ice core labs',d:'Subsurface ocean samples unlock new cryochemistry.',req:{done:'jupiter',fac:['europa',5]},cost:{cr:1.8e13,ice:2.5e10},eff:{sci:.45,ice:.45}},
  {id:'b_j3',cat:'Mining',n:'Trojan swarm controllers',d:'Coordinated fleets harvest Jovian trojans nonstop.',req:{done:'jupiter',drones:100},cost:{cr:2.5e13,metal:3.5e10},eff:{mine:1}},
  // Saturn → Heliopause
  {id:'b_s1',cat:'Industry',n:'Cryo-isotope fractionators',d:'Multi-stage chillers strip far more He-3 from intake.',req:{done:'saturn',fac:['scoop',3]},cost:{cr:2e14,metal:3e11},eff:{he3:.50,ice:.35}},
  {id:'b_s2',cat:'Mining',n:'Ring-mining barges',d:'Heavy tenders add extra moorings and boost every rig.',req:{done:'saturn',drones:150},cost:{cr:3.5e14,metal:5e11},eff:{dslot:.25,mine:.75}},
  {id:'b_u1',cat:'Grid',n:'Cryogenic relay grid',d:'Ambient 60 K space runs superconductors effortlessly.',req:{done:'uranus'},cost:{cr:2e15,metal:2.5e12,he3:2e7},eff:{power:.60,he3:.40}},
  {id:'b_np1',cat:'Science',n:'Magnetic containment vaults',d:'Dual-trap storage slashes antimatter annihilation loss.',req:{done:'neptune',fac:['antifac',3]},cost:{cr:1.2e16,metal:1.5e13,he3:1.5e8},eff:{am:.60,sci:.45}},
  {id:'b_p1',cat:'Ops',n:'Kuiper relay ring',d:'An outer-system halo links every base before the stars.',req:{done:'pluto'},cost:{cr:4e16,metal:5e13,he3:5e8},eff:{speed:.15,all:.30}},
  {id:'b_h1',cat:'Ops',n:'Solar-system unification',d:'Every world from Mercury to Pluto rallies behind the Ark.',req:{done:'helio'},cost:{cr:1.8e17,metal:2e14,he3:2e9},eff:{all:.50,slots:1}}
];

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

/* Tech tree: six branches, six tiers — [name, desc, effects, unlockReq] */
const TIERC = [300,2e4,3e6,1e9,5e11,2e14];
const BRANCHES = [
  {id:'p',n:'Propulsion',t:[
    ['RL10 cryogenics','Unlocks the hydrolox upper-stage engine',{speed:.05},'moon'],
    ['Electric propulsion','Unlocks the gridded xenon ion drive',{speed:.08},'mars'],
    ['Fission rockets','Unlocks the nuclear thermal drive',{speed:.10},'mercury'],
    ['Magnetoplasma','Unlocks the VASIMR plasma drive',{speed:.12},'saturn'],
    ['Inertial fusion','Unlocks the fusion drive for the Oort cloud and stars',{voyage:.15},'helio'],
    ['Matter–antimatter','Unlocks the antimatter drive for distant stars',{voyage:.25},'oort']
  ]},
  {id:'i',n:'Industry',t:[
    ['Lean manufacturing','Streamlined launchpads and ground operations',{cr:.25}],
    ['Lunar robotics','Autonomous regolith smelters and haulers',{metal:.35},'moon'],
    ['Swarm mining','Coordinated prospectors across unlocked asteroids',{mine:.40},'neo'],
    ['Orbital 3D printing','In-space fabrication cuts construction costs',{cheap:.10,metal:.35},'belt'],
    ['Molecular assembly','Precision refineries across the outer system',{metal:.75,cheap:.08},'jupiter'],
    ['Von Neumann probes','Self-replicating factories scale every supply line',{all:1},'uranus']
  ]},
  {id:'l',n:'Life support',t:[
    ['Crew training','Long-duration conditioning sharpens astronaut teams',{crewx:.15,cr:.15},'leo'],
    ['Space farming','Hydroponic bays expand onboard crew quarters',{slots:1},'leo'],
    ['Water recovery','Closed-loop recycling cuts lunar and planetary ice loss',{ice:.35},'moon'],
    ['Radiation shielding','Regolith-lined habitats safeguard deep-space colonies',{ice:.50,all:.15},'mars'],
    ['Cryosleep','Required for the Ark’s cryo bay',{voyage:.25},'helio'],
    ['Longevity','Extended lifespans for multi-generation crews',{slots:2,crewx:.30},'helio']
  ]},
  {id:'c',n:'Computing',t:[
    ['Flight software','Tighter guidance improves manual launches and payloads',{tap:1}],
    ['Orbital autonomy','Crews work more efficiently while you are away',{off:.15},'leo'],
    ['Deep learning','Automated data analysis accelerates every lab',{sci:.40},'moon'],
    ['Autonomous fleet','Delay-tolerant AI handles interplanetary light lag',{off:.20},'mars'],
    ['Quantum computing','Exascale simulation across the Jovian network',{sci:1},'jupiter'],
    ['Superintelligent ops','Full-efficiency automation while you are away',{off:.15,all:.25},'saturn']
  ]},
  {id:'e',n:'Energy',t:[
    ['Better batteries','Higher storage density strengthens the power grid',{power:.15}],
    ['GaAs photovoltaics','High-efficiency solar arrays built for orbit',{power:.25},'leo'],
    ['Compact reactors','Modular fission cores keep running through lunar night',{power:.30},'moon'],
    ['Beamed power','Microwave relays distribute inner-system solar energy',{power:.45,cr:.25},'mercury'],
    ['Helium-3 extraction','Magnetic scoops and isotope sieves for gas-giant skimming',{he3:.60,power:.35},'saturn'],
    ['Antimatter containment','Penning traps and magnetic bottles boost antimatter yield',{am:1,he3:.50},'uranus']
  ]},
  {id:'x',n:'Exploration',t:[
    ['Deep-space telemetry','High-gain antennas return richer mission data',{sci:.25}],
    ['Gravity assists','Slingshot trajectories trim interplanetary flight times',{speed:.10},'moon'],
    ['Sample return','Spectroscopy targets the richest asteroid veins',{mine:.30,sci:.20},'neo'],
    ['Aerocapture','Atmospheric braking cuts fuel needs and transit time',{speed:.15},'mars'],
    ['Exoplanet imaging','Solar-gravity lenses scout promising colony worlds',{colx:.25,sci:.50},'helio'],
    ['First contact protocols','Interstellar trade and shared science across colonies',{colx:.50,all:.25},'col']
  ]}
];

const ROLES = [
  {id:'cmd',n:'Commander',k:'all',m:0.5,t:'everything'},{id:'eng',n:'Engineer',k:'metal',m:2,t:'metals'},
  {id:'sci',n:'Astrophysicist',k:'sci',m:2,t:'science'},{id:'geo',n:'Geologist',k:'mine',m:2,t:'mining'},
  {id:'pil',n:'Pilot',k:'speed',m:0.5,t:'mission speed'},{id:'bot',n:'Botanist',k:'ice',m:2,t:'water ice'},
  {id:'nuc',n:'Nuclear physicist',k:'he3',m:2,t:'helium-3'},{id:'pao',n:'Mission director',k:'cr',m:2,t:'credits'}
];
const RARITY = [{n:'Specialist',p:.04,w:60,c:'#8b929c'},{n:'Veteran',p:.08,w:28,c:'#7e9cb8'},{n:'Elite',p:.15,w:10,c:'#a293b5'},{n:'Legend',p:.30,w:2,c:'#c49a5a'}];
const FIRST_F = [
  'Ada','Mei','Amara','Yuki','Priya','Zofia','Elena','Noor','Ingrid','Sakura','Leila','Aiyana','Hana',
  'Ursula','Octavia','Margaret','Valentina','Sally','Mae','Samantha','Katherine','Emmy','Lise','Vera',
  'Henrietta','Jocelyn','Maria','Cecilia','Grace','Dorothy','Wanda','Klara','Irena','Agnieszka','Natalia',
  'Nadia','Aiko','Ananya','Layla','Freya','Astrid','Sora','Tessa','Clara','Mila','Svetlana','Camila','Sofia'
];
const FIRST_M = [
  'Tomasz','Diego','Lars','Kofi','Ravi','Mateo','Chidi','Jonas','Pavel','Marek','Omar','Kenji',
  'Stanisław','Arthur','Isaac','Frank','Philip','Ray','William','Robert','Ted','Arkady','Boris','Janusz',
  'Jacek','Yuri','Alexei','Sergei','Neil','Buzz','Michael','Chris','Carl','Edwin','Johannes','Stefan',
  'Mikołaj','Piotr','Krzysztof','Arjun','Tariq','Hiro','Wei','Jian','Marco','Lucas','Daniel','David'
];
const FIRST = [...FIRST_F, ...FIRST_M];
const LAST = [
  /* Subtle sci-fi book, film & TV character nods */
  'Holden','Nagata','Burton','Kamal','Draper','Miller','Avasarala','Ashford','Dawes',
  'Bowman','Poole','Floyd','Cooper','Brand','Romilly','Watney','Johanssen','Vogel',
  'Beck','Arroway','Donnelly','Kelvin','Snaut','Sartorius','Pirx','Tichy','Bregg',
  'Idaho','Halleck','Kynes','Yueh','Adama','Thrace','Roslin','Baltar','Agathon',
  'Washburne','Serra','Sheridan',['Ivanov','Ivanova'],'Garibaldi','Sinclair','Ripley',
  'Dallas','Bishop','Hicks','Deckard','Seldon','Hardin','Mallow','Picard','Sisko',
  'Janeway','Uhura','Burnham','O’Brien','Shepard','Alenko','Keyes','Halsey',
  'Baldwin','Cobb','Carter','O’Neill','Hammond','Kassad','Brawne','Silenus',
  /* International names */
  'Okafor','Tanaka','Nowak','Reyes','Lindqvist','Iyer','Haddad',['Kowalski','Kowalska'],'Mensah',
  ['Petrov','Petrova'],'Silva','Novak','Kim','Moreau','Begay',['Zieliński','Zielińska'],
  ['Wiśniewski','Wiśniewska'],['Kamiński','Kamińska'],['Dąbrowski','Dąbrowska'],
  ['Sokołowski','Sokołowska'],['Lewandowski','Lewandowska'],'Schmidt','Rossi','Nguyen','Alvarez',
  'Sato','Watanabe','Park','Patel','Bauer','Keller','Laurent','Moretti','Ferreira','Mendoza',
  'Osei','Diallo','Farah','Khoury','Luo','Shi','Ye','Nichols','Stevens','Reynolds','Banks'
];

/* The Ark is built in five stages; each stage has variants. The first variant is the default.
   m = mass (a design of 100 flies at the base time), cq = colony output, sp = specialisation strength,
   exc = expedition cost, fuel = helium-3 and antimatter cost, ice = ice cost, t = flight time (all multipliers except cq, sp). */
const ARK = [
  {n:'Spine truss',d:'A kilometre of carbon lattice.',cost:{cr:3e11,metal:5e8},opts:[
    {id:'lattice',n:'Carbon lattice',m:10},
    {id:'braced',n:'Braced spine',m:20,exc:0.85}]},
  {n:'Spin habitat',d:'Rotating ring, one comfortable g.',cost:{cr:8e11,metal:1.2e9,ice:5e8},opts:[
    {id:'crew',n:'Crew ring',m:20,cq:0.10},
    {id:'farm',n:'Farm ring',m:28,ice:0.5},
    {id:'compact',n:'Compact ring',m:10}]},
  {n:'Dust shield',d:'At 0.1c a grain of dust hits like a grenade.',cost:{cr:1.5e12,metal:3e9,ice:1e9},opts:[
    {id:'standard',n:'Standard shield',m:20},
    {id:'thick',n:'Thick ice shield',m:35,cq:0.20}]},
  {n:'Payload bay',d:'What the Ark carries to another sun.',cost:{cr:3e12,ice:2e9,sci:4e8},tech:'l5',opts:[
    {id:'cryo',n:'Cryo sleepers',m:30,cq:0.25},
    {id:'factory',n:'Factory hold',m:35,exc:0.75},
    {id:'science',n:'Science deck',m:25,sp:0.50}]},
  {n:'Fusion core',d:'The heart of the Ark.',cost:{cr:6e12,metal:5e9,he3:2e4},opts:[
    {id:'balanced',n:'Balanced drive',m:20},
    {id:'thrust',n:'High thrust',m:20,t:0.75,fuel:1.5},
    {id:'saver',n:'Fuel saver',m:20,fuel:0.5}]}
];

/* Pre-authorized contingencies on the outbound leg. Holding the nominal profile is always safe.
   t = change of base flight time, q = colony output, min = minutes of production on arrival,
   he3 = share of expedition Helium-3 spent from reserve margin.
   need: opt = an Ark variant, roles = a crew member of one of these roles. */
const VOY_EVENTS = [
  {id:'ism',code:'ISM-01',n:'Dense ISM filament',d:'Forward lidar detects a denser filament of micron-scale dust and neutral gas along the corridor. At relativistic speed, impact energy rises sharply.',choices:[
    {id:'throttle',n:'Throttle down',why:'Lower velocity reduces shield ablation while spectrometers sample the filament.',t:0.10,min:6},
    {id:'scoop',n:'Hold thrust & harvest',why:'Thick ice shield absorbs the increased flux while collectors capture plasma and grains.',min:8,need:{opt:'thick'}}]},
  {id:'thermal',code:'THM-02',n:'Radiator loop isolated',d:'A micrometeoroid punctured one heat-rejection loop. Remaining radiator panels operate closer to their thermal margin under nominal drive load.',choices:[
    {id:'derate',n:'Derate & weld loop',why:'Lower reactor power while drones seal the loop, keeping spare radiator capacity for the colony.',t:0.10,q:0.05},
    {id:'rebalance',n:'Reroute coolant load',why:'Shift heat rejection to standby panels on schedule and retain reserve hardware for landing.',q:0.05,need:{roles:['eng','nuc']}}]},
  {id:'rogue',code:'AST-03',n:'Rogue planetesimal wake',d:'Thermal IR tracks a cold, unlit planetesimal with a faint debris wake near the corridor. The primary trajectory stays clear.',choices:[
    {id:'probe',n:'Deploy survey probe',why:'A small trim burn widens the flyby window so a drop-probe can return close-range spectrometry.',t:0.12,min:10},
    {id:'tele',n:'Track from Science deck',why:'High-aperture optics resolve orbit and composition without leaving the nominal corridor.',min:10,need:{opt:'science',roles:['sci']}}]},
  {id:'gcr',code:'GCR-04',n:'Cosmic ray surge',d:'Outside the heliopause, interstellar magnetic shear weakens local shielding and elevates Galactic Cosmic Ray flux across the hull.',choices:[
    {id:'audit',n:'Storm-shelter cycle',why:'A brief low-power coast allows full cryo-vault diagnostics and water-shield rebalancing.',t:0.08,q:0.08},
    {id:'adapt',n:'Rebalance bio-shields',why:'Adjust organic and water shielding protocols during cruise without breaking the thrust schedule.',q:0.08,need:{opt:'farm',roles:['bot','cmd']}}]},
  {id:'margin',code:'PRP-05',n:'Propellant margin burn',d:'Trajectory is optimal for the budgeted fuel mass. Reserves currently sit above landing margin, allowing a steeper relativistic burn.',choices:[
    {id:'overburn',n:'Burn fuel reserve',why:'Spend extra Helium-3 margin to extend peak thrust and braking, shortening total transit.',t:-0.15,he3:0.25},
    {id:'trim',n:'Trim burn profile',why:'Tighten mixture and coast transition to trade a smaller Helium-3 reserve for faster arrival.',t:-0.10,he3:0.10,need:{roles:['pil','nuc']}}]}
];
const VOY_EVENT_AT = [0.3, 0.65];

/* Ark fuel tanks set the longest single jump (light-years). A jump starts at Sol or at a settled world.
   Tanks are part of the Ark, so a new era starts again from the first level. */
const TANKS = [
  {ly:8, n:'Base tanks'},
  {ly:12, n:'Twin tanks', cost:{cr:4e12,metal:4e9,he3:1e4}},
  {ly:16, n:'Cryogenic cluster', cost:{cr:2e13,metal:2e10,he3:4e4}},
  {ly:20, n:'Drop tank ring', cost:{cr:1e14,metal:1e11,he3:1.5e5}},
  {ly:27, n:'Magnetic confinement bunkers', cost:{cr:8e14,metal:6e11,he3:8e5}},
  {ly:35, n:'Deep-range reservoir', cost:{cr:6e15,metal:4e12,he3:4e6}}
];
/* Extra jump range when starting from a shipyard colony, or from one governed by a pilot */
const YARD_LY = 3, PILOT_LY = 2;
/* Beyond this distance there are no stepping stones: the expedition flies direct on antimatter */
const DEEP_LY = 1000;

/* Colonies (and Sol) closer than this trade with each other. A link opens after light has crossed the gap. */
const LINK_LY = 12;

/* Seconds of real time per year of one-way flight */
const VOY_SEC_PER_YEAR = 30;
/* Voyage profile, in shares of the flight time in the Sol frame: constant proper acceleration, coast, constant braking. The flip happens while coasting. */
const FB = {burn:0.35, coast:0.65, flipA:0.47, flipB:0.53};
/* Mean speed of the whole leg as a share of the cruise speed beta (in c), relativistic. */
const fbAvg = beta => { const g = 1 / Math.sqrt(1 - beta * beta); return 1 - 2 * FB.burn + 2 * FB.burn * (g - 1) / (g * beta * beta); };

/* Colony specialisations, computed per colony level from the real planets of the system */
const earthMasses = s => s.planets.reduce((a, p) => a + (p.m || 1), 0);
const SPECS = [
  {id:'mine',n:'Mining',why:'scales with total planet mass',eff:s => { const v = 0.10 + 0.05 * Math.log10(1 + earthMasses(s)); return {metal:v, ice:v}; }},
  {id:'sci',n:'Research',why:'scales with the number of planets',eff:s => ({sci:0.06 * s.planets.length})},
  {id:'trade',n:'Trade hub',why:'scales with the number of planets',eff:s => ({cr:0.05 * s.planets.length})},
  {id:'gas',n:'Gas harvest',why:'needs a giant planet',can:s => s.planets.some(p => p.m >= 14),eff:() => ({he3:0.25, am:0.15})},
  {id:'yard',n:'Shipyard',why:'faster Ark, best close to Sol',eff:s => ({voyage:s.ly <= 10 ? 0.06 : s.ly <= 20 ? 0.04 : 0.02})}
];

/* Ark payloads, one per specialisation, chosen before departure. crew = roles needed aboard your agency
   (every entry; a list inside an entry means any of them), skill = [id, rank], add = extra cost as a share of the flight
   (sciAdd = science per unit of flight cost). Balance later. */
const LOADOUTS = {
  mine:{n:'Mining rigs', crew:['geo','eng'], skill:['e2',3], add:{metal:0.5}},
  sci:{n:'Observatory', crew:['sci'], skill:['s2',3], sciAdd:4e8},
  trade:{n:'Trade post', crew:[['cmd','pao']], skill:['o1',3], add:{cr:0.5}},
  gas:{n:'Gas scoops', crew:['nuc'], skill:['e3',3], add:{he3:0.5}},
  yard:{n:'Orbital dock', crew:['eng','pil'], skill:['e8',3], add:{metal:0.3, he3:0.3}}
};

/* Legacy perks, bought with Legacy points; they survive every reset.
   c = first price, g = price growth per level, max = level cap.
   eff = bonus per level (same keys as tech and skills). Perks without eff are handled in engine.js. */
const PERK_CATS = [['era','New era start'],['launch','Launch and signals'],['ops','Missions and construction'],['yield','Production'],['team','Crew, training and Legacy']];
const PERKS = [
  {id:'seed',cat:'era',n:'Seed funding',d:'Start each new era with 100K credits per level',c:2,g:2,max:6},
  {id:'stock',cat:'era',n:'Mothballed stations',d:'Start each new era with 10 Ground Stations per level',c:4,g:2,max:5},
  {id:'pads',cat:'era',n:'Standing launch pads',d:'Keep your first three LAUNCH upgrades when starting a new era',c:12,g:1,max:1},
  {id:'vet',cat:'era',n:'Astronaut corps',d:'Keep your crew when starting a new era',c:8,g:1,max:1},
  {id:'mind',cat:'era',n:'Institutional memory',d:'Keep propulsion tech and engines up to nuclear',c:15,g:1,max:1},
  {id:'auto',cat:'launch',n:'Launch autopilot',d:'+1 automatic launch per second per level',c:3,g:2,max:5},
  {id:'tap',cat:'launch',n:'Veteran pad crews',d:'+50% base tap and +5 s heavy payload per level',c:3,g:1.6,max:10,eff:{tap:0.5}},
  {id:'reload',cat:'launch',n:'Rapid refuelling',d:'Heavy payload recharges 5% faster per level',c:4,g:1.9,max:5,eff:{paycd:0.05}},
  {id:'sky',cat:'launch',n:'Sky watchers',d:'+15% signal rewards and longer flares per level',c:3,g:1.7,max:8,eff:{sig:0.15}},
  {id:'night',cat:'ops',n:'Night shift',d:'+4 h offline cap per level',c:4,g:2,max:4},
  {id:'standby',cat:'ops',n:'Standing orders',d:'+5% offline production rate per level',c:6,g:2,max:4,eff:{off:0.05}},
  {id:'cheap',cat:'ops',n:'Flight heritage',d:'Facilities and drones 5% cheaper per level',c:5,g:2.2,max:6},
  {id:'tools',cat:'ops',n:'Shared tooling',d:'Ship systems and base modules 4% cheaper per level',c:8,g:2,max:5,eff:{modc:0.04}},
  {id:'fast',cat:'ops',n:'Known trajectories',d:'Missions 10% faster per level',c:5,g:2.2,max:5},
  {id:'archive',cat:'ops',n:'Mission archive',d:'+10% mission rewards per level',c:4,g:1.6,max:10,eff:{rew:0.10}},
  {id:'prospect',cat:'yield',n:'Prospecting charter',d:'+10% asteroid mining per level',c:5,g:1.6,max:10,eff:{mine:0.10}},
  {id:'grid',cat:'yield',n:'Grid blueprints',d:'+10% grid energy per level',c:5,g:1.6,max:10,eff:{power:0.10}},
  {id:'papers',cat:'yield',n:'Published research',d:'+10% science per level',c:6,g:1.6,max:10,eff:{sci:0.10}},
  {id:'academy',cat:'team',n:'Flight academy',d:'Skills train 8% faster per level',c:6,g:1.7,max:10,eff:{skillspd:0.08}},
  {id:'alumni',cat:'team',n:'Alumni network',d:'Crew hiring cost grows more slowly',c:6,g:2,max:5,eff:{recg:0.04}},
  {id:'berth',cat:'team',n:'Reserve berths',d:'+1 crew berth per level',c:25,g:3,max:2,eff:{slots:1}},
  {id:'syllabus',cat:'team',n:'Training syllabus',d:'+1 skill queue slot per level. Queued ranks start by themselves.',c:8,g:2.5,max:3},
  {id:'history',cat:'team',n:'Living history',d:'+5% Legacy earned per level',c:10,g:1.8,max:10,eff:{lpx:0.05}}
];

/* What opens skill queue slots (plus 1 per level of the 'syllabus' Legacy perk) */
const QUEUE_TECH = 'c4', QUEUE_SKILL = ['s6', 3];

/* Permanent skill tree: survives Legacy resets. One skill trains at a time in real time.
   Each discipline has 1 root + 3 diverging paths (T2 → T3 → T4). Tier 4 nodes (doc:1) are
   exclusive Doctrines: only 1 may be active per discipline at a time (ranks are kept forever).
   t = rank-1 seconds, g = duration multiplier per rank, lp = one-time Legacy unlock (0 = time only). */
const SKILL_BRANCHES = [
  {id:'ops',n:'Operations',lanes:['Launch','Economy','Autonomy'],nodes:[
    {id:'o1',l:-1,n:'Logistics',d:'Streamlines contracts and ground operations across every launchpad.',max:5,t:180,g:2,lp:0,req:[],eff:{cr:.10}},
    {id:'o6',l:0,n:'Pad Turnaround',d:'Faster fueling cuts payload recharge and boosts manual launches.',max:5,t:900,g:2,lp:0,req:[['o1',2]],eff:{paycd:.06,tap:1}},
    {id:'o3',l:1,n:'Bulk Procurement',d:'Standardized parts lower facility and drone construction prices.',max:5,t:900,g:2,lp:0,req:[['o1',2]],eff:{cheap:.02,cr:.08}},
    {id:'o2',l:2,n:'Shift Continuity',d:'Keeps stations productive and stores more progress while you are away.',max:5,t:900,g:2,lp:0,req:[['o1',2]],eff:{off:.05,cap:1}},
    {id:'o7',l:0,n:'Signal Relay',d:'Deep-space arrays amplify incoming signals and extend solar flares.',max:5,t:3600,g:2,lp:0,req:[['o6',3]],eff:{sig:.25,cr:.15}},
    {id:'o4',l:1,n:'Orbital Commerce',d:'Cross-system trade routes lift credits and overall agency output.',max:5,t:3600,g:2,lp:6,req:[['o3',3]],eff:{cr:.25,all:.06}},
    {id:'o9',l:2,n:'Lights-Out Ops',d:'Automated crews sustain long stretches away from mission control.',max:5,t:3600,g:2,lp:6,req:[['o2',3]],eff:{cap:2,off:.05}},
    {id:'o8',l:0,doc:1,n:'Mass-Driver Mandate',d:'Continuous automated launches and rapid heavy payloads for active or burst play.',max:3,t:10800,g:2,lp:16,req:[['o7',3]],eff:{autox:2,paycd:.10,tap:2}},
    {id:'o5',l:1,doc:1,n:'Grand Directive',d:'Maximizes total economic scale and global output across every facility.',max:3,t:10800,g:2,lp:20,req:[['o4',3]],eff:{all:.28,cr:.40}},
    {id:'o10',l:2,doc:1,n:'Deep-Sleep Autonomy',d:'Massive offline storage paired with resilient grid and baseline output.',max:3,t:10800,g:2,lp:18,req:[['o9',3]],eff:{cap:8,all:.15,power:.25}}
  ]},
  {id:'cmd',n:'Command',lanes:['Recruiting','Corps','Legacy'],nodes:[
    {id:'k1',l:-1,n:'Cadet Academy',d:'Expands the applicant pool, slowing crew hiring cost growth permanently.',max:5,t:180,g:2,lp:0,req:[],eff:{recg:.08}},
    {id:'k6',l:0,n:'Talent Scouting',d:'Global outreach raises the odds of recruiting Veteran, Elite and Legend crew.',max:5,t:900,g:2,lp:0,req:[['k1',2]],eff:{rare:.18,cr:.06}},
    {id:'k2',l:1,n:'Crew Mentorship',d:'Veteran coaching increases every assigned astronaut’s passive bonus.',max:5,t:900,g:2,lp:0,req:[['k1',2]],eff:{crewx:.14}},
    {id:'k9',l:2,n:'Mission Chronicle',d:'Careful records turn missions into richer rewards and stronger Legacy.',max:5,t:900,g:2,lp:0,req:[['k1',2]],eff:{lpx:.08,rew:.08}},
    {id:'k7',l:0,n:'Global Intake',d:'International selection drives hiring cost growth down even further.',max:5,t:3600,g:2,lp:0,req:[['k6',3]],eff:{recg:.04,rare:.22}},
    {id:'k3',l:1,n:'Simulation Drills',d:'Digital simulators slash the science needed to level up astronauts.',max:5,t:3600,g:2,lp:6,req:[['k2',3]],eff:{trainc:.12,crewx:.10}},
    {id:'k10',l:2,n:'Era Continuity',d:'Carries institutional prestige forward for larger Legacy returns.',max:5,t:3600,g:2,lp:8,req:[['k9',3]],eff:{lpx:.12,all:.08}},
    {id:'k8',l:0,doc:1,n:'Vanguard Charter',d:'Expands the roster with extra permanent berths and elite recruitment odds.',max:3,t:10800,g:2,lp:16,req:[['k7',3]],eff:{slots:2,rare:.40,crewx:.15}},
    {id:'k4',l:1,doc:1,n:'Command Quarters',d:'Supercharges every astronaut’s personal bonus alongside extra leadership room.',max:3,t:10800,g:2,lp:20,req:[['k3',3]],eff:{crewx:.45,slots:1}},
    {id:'k5',l:2,doc:1,n:'Historical Archives',d:'Built for prestige runs: multiplies Legacy earned when starting a new era.',max:3,t:10800,g:2,lp:22,req:[['k10',3]],eff:{lpx:.35,all:.15}}
  ]},
  {id:'eng',n:'Engineering',lanes:['Extraction','Infra','Flight'],nodes:[
    {id:'e1',l:-1,n:'Grid Engineering',d:'Higher-efficiency power distribution lifts the entire energy grid.',max:5,t:180,g:2,lp:0,req:[],eff:{power:.12}},
    {id:'e2',l:0,n:'Prospecting',d:'Targeted ore surveys lift metal refining and asteroid drone yields.',max:5,t:900,g:2,lp:0,req:[['e1',2]],eff:{metal:.15,mine:.15}},
    {id:'e8',l:1,n:'Modular Hulls',d:'Shared structural frames lower flagship system and planetary base costs.',max:5,t:900,g:2,lp:0,req:[['e1',2]],eff:{modc:.06,power:.15}},
    {id:'e3',l:2,n:'Cryo Handling',d:'Zero-boiloff tanks preserve water ice and shorten mission flight times.',max:5,t:900,g:2,lp:0,req:[['e1',2]],eff:{ice:.12,speed:.06}},
    {id:'e6',l:0,n:'Deep-Core Rigs',d:'Heavy drills harvest richer veins of metals, ice and asteroid ore.',max:5,t:3600,g:2,lp:0,req:[['e2',3]],eff:{mine:.25,metal:.20,ice:.20}},
    {id:'e9',l:1,n:'Base Networks',d:'Interlinked outposts amplify every planetary base module’s bonus.',max:5,t:3600,g:2,lp:7,req:[['e8',3]],eff:{stx:.15,modc:.04}},
    {id:'e4',l:2,n:'Astrodynamics',d:'Optimal transfer windows speed missions and boost arrival payloads.',max:5,t:3600,g:2,lp:7,req:[['e3',3]],eff:{speed:.10,rew:.12}},
    {id:'e7',l:0,doc:1,n:'Belt Conglomerate',d:'Turns asteroid fleets, mines and ice rigs into an industrial powerhouse.',max:3,t:10800,g:2,lp:16,req:[['e6',3]],eff:{mine:.60,metal:.40,ice:.40}},
    {id:'e10',l:1,doc:1,n:'Dyson Architecture',d:'Doubles down on mega-scale energy grids and planetary base bonuses.',max:3,t:10800,g:2,lp:20,req:[['e9',3]],eff:{power:1,stx:.30}},
    {id:'e5',l:2,doc:1,n:'Starship Doctrine',d:'Accelerates missions, Ark voyages and the bonuses of settled star colonies.',max:3,t:10800,g:2,lp:20,req:[['e4',3]],eff:{voyage:.40,colx:.25,speed:.15}}
  ]},
  {id:'sci',n:'Science',lanes:['Academy','Research','Exotic'],nodes:[
    {id:'s1',l:-1,n:'Scientific Method',d:'Disciplined study accelerates all skill training and laboratory output.',max:5,t:180,g:2,lp:0,req:[],eff:{skillspd:.08,sci:.08}},
    {id:'s6',l:0,n:'Curriculum Design',d:'Structured training modules permanently cut future skill durations.',max:5,t:900,g:2,lp:0,req:[['s1',2]],eff:{skillspd:.10}},
    {id:'s2',l:1,n:'Research Grants',d:'Long-term endowments permanently amplify every laboratory.',max:5,t:900,g:2,lp:0,req:[['s1',2]],eff:{sci:.18}},
    {id:'s10',l:2,n:'Cryo Spectroscopy',d:'Precision instruments boost outer-system ice, science and signals.',max:5,t:900,g:2,lp:0,req:[['s1',2]],eff:{ice:.15,sci:.10,sig:.10}},
    {id:'s7',l:0,n:'Neural Pedagogy',d:'Rapid knowledge transfer pushes skill training speed much higher.',max:5,t:3600,g:2,lp:0,req:[['s6',3]],eff:{skillspd:.15,sci:.12}},
    {id:'s3',l:1,n:'Telemetry Ops',d:'Sharper probes stream far more science from labs and missions.',max:5,t:3600,g:2,lp:6,req:[['s2',3]],eff:{sci:.30,rew:.10}},
    {id:'s4',l:2,n:'Plasma Physics',d:'Magnetic confinement boosts helium-3 skimming, power and science.',max:5,t:3600,g:2,lp:8,req:[['s10',3]],eff:{he3:.25,power:.15,sci:.15}},
    {id:'s8',l:0,doc:1,n:'Accelerated Mind',d:'Fast-track the entire skill tree with huge training speed gains.',max:3,t:10800,g:2,lp:16,req:[['s7',3]],eff:{skillspd:.35,all:.12}},
    {id:'s9',l:1,doc:1,n:'Grand Observatory',d:'Floods the Lab with science and strengthens interstellar colonies.',max:3,t:10800,g:2,lp:20,req:[['s3',3]],eff:{sci:.80,colx:.20}},
    {id:'s5',l:2,doc:1,n:'High-Energy Synthesis',d:'Mastery of antimatter traps, helium-3 yield and reactor output.',max:3,t:10800,g:2,lp:24,req:[['s4',3]],eff:{am:.60,he3:.45,power:.30}}
  ]}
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
const PACE = (typeof process !== 'undefined' && process.env.PACE) ? JSON.parse(process.env.PACE) : {zone:3.2,g1:5,g2:1.7,grow:0.03,late:8,time:2};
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

/* ===== Upgrade, base and module pricing (1.6) =====
   Hand-written prices fell far behind income. Every one-time upgrade, base module and
   launch upgrade is now priced in "seconds of credit income at the moment it unlocks".
   UPREF holds that reference income per id; tools/tune.js rebuilds it from a bot playthrough. */
/*REF*/const UPREF = {"t1":0.001,"radio_0":1.02,"b_e4":4.28,"b_e1":9.64,"radio_3":21.4,"t2":27.9,"lab_0":27.9,"solar_0":36,"b_e3":61.8,"lab_3":76.4,"factory_0":76.4,"radio_1":659,"b_e2":659,"solar_3":738,"b_l1":817,"b_l2":817,"st:iss":817,"lab_1":2370,"factory_3":2910,"t3":3990,"sats_0":3990,"solar_1":4870,"b_l3":6590,"factory_1":14100,"orblab_0":16300,"sats_3":21200,"b_m4":42800,"st:gate":42800,"radio_2":72600,"regolith_0":72600,"b_m1":72600,"icedrill_0":93900,"orblab_3":117000,"b_m2":121000,"sats_1":222000,"regolith_3":236000,"t4":268000,"fission_0":278000,"icedrill_3":279000,"b_m3":282000,"lab_2":552000,"solar_2":582000,"orblab_1":591000,"fission_3":601000,"b_l4":1340000,"regolith_1":1870000,"factory_2":1980000,"icedrill_1":2060000,"b_n3":1110000,"b_n4":1110000,"t5":1160000,"b_n1":1160000,"b_n2":1170000,"fission_1":2850000,"radio_4":8890000,"b_ma2":11000000,"b_ma3":11000000,"b_ma4":11000000,"st:ares":11000000,"colony_0":11300000,"sabatier_0":11300000,"sabatier_3":11300000,"marsmine_0":11300000,"b_ma1":11500000,"marsmine_3":11700000,"colony_3":12900000,"sats_2":15200000,"b_b1":98000000,"b_b3":98000000,"b_b2":98000000,"b_b4":98000000,"st:ceres":98000000,"orblab_2":113000000,"colony_1":113000000,"sabatier_1":113000000,"solar_4":118000000,"marsmine_1":145000000,"lab_4":155000000,"regolith_2":166000000,"icedrill_2":186000000,"factory_4":192000000,"t6":259000000,"fission_2":677000000,"b_me3":735000000,"st:venus":735000000,"st:caloris":735000000,"mirror_0":1270000000,"mirror_3":1270000000,"forge_0":1270000000,"forge_3":1270000000,"b_me1":1270000000,"b_me2":1270000000,"sats_4":2320000000,"mirror_1":2350000000,"t7":4100000000,"colony_2":4300000000,"b_j1":4470000000,"b_j3":4470000000,"st:callisto":4470000000,"europa_0":4660000000,"ganymede_0":4660000000,"b_j2":4660000000,"europa_3":4740000000,"forge_1":9520000000,"ganymede_3":9930000000,"marsmine_2":10200000000,"sabatier_2":10700000000,"orblab_4":6680000000,"europa_1":6690000000,"regolith_4":6700000000,"icedrill_4":6870000000,"ganymede_1":13900000000,"t8":19400000000,"b_s2":26000000000,"st:titanst":26000000000,"titan_0":24800000000,"scoop_0":24800000000,"b_s1":24800000000,"titan_3":26300000000,"scoop_3":26800000000,"fission_4":29000000000,"mirror_2":73000000000,"titan_1":79900000000,"forge_2":105000000000,"b_u1":139000000000,"st:miranda":139000000000,"darklab_0":229000000000,"antifac_0":229000000000,"scoop_1":231000000000,"t9":251000000000,"darklab_3":332000000000,"sabatier_4":675000000000,"marsmine_4":560000000000,"antifac_3":758000000000,"t10":798000000000,"b_np1":798000000000,"st:triton":798000000000,"europa_2":799000000000,"colony_4":837000000000,"ganymede_2":1050000000000,"b_p1":3000000000000,"st:sputnik":3000000000000,"darklab_1":1920000000000,"antifac_1":5220000000000,"b_h1":10800000000000,"titan_2":17100000000000,"mirror_4":84200000000000,"forge_4":58000000000000,"scoop_2":75100000000000,"europa_4":190000000000000,"ganymede_4":254000000000000,"darklab_2":359000000000000};/*ENDREF*/
const UPK = (typeof process !== 'undefined' && process.env.UPK) ? +process.env.UPK : 2;  // global price knob for everything below
const UPT = {fac:[0, 0.20, 0.5, 0.3, 1.0], tap:0.5, base:0.3, st:0.25};  // hours of reference income: tier 0..4, tap, base upgrade (per 1.0 of strength), station module 1
function priceUp(id, cost, hours) {
  const ref = UPREF[id], out = {};
  if (!ref || !cost.cr || !hours) return cost;
  const r = Math.max(1, hours * UPK * 3600 * ref / cost.cr);
  for (const k in cost) out[k] = Math.round(cost[k] * r);
  return out;
}
const EFF_W = {all:3, cheap:3, speed:2, paycd:2, rew:1, power:0.8, cr:1, sci:1, metal:1, ice:1, he3:1, am:1, mine:1, sig:0.5, off:1, crewx:1};
const EFF_NAME = {cr:'credits', sci:'science', metal:'metals', ice:'water ice', he3:'helium-3', am:'antimatter', mine:'asteroid mining', power:'grid energy', all:'everything'};
const pctv = v => +(v * 100).toFixed(1);
(() => {
  // smaller bonuses: production-type values x0.7, rounded to 1%, never below 2%
  const SHRINK = ['cr','sci','metal','ice','he3','am','mine','power','all','cheap','speed','paycd','rew','off','crewx','sig','modc'];
  const shrink = e => { for (const k of SHRINK) if (e[k]) e[k] = Math.max(0.02, Math.round(e[k] * 0.7 * 100) / 100); };
  BASEUP.forEach(u => {
    shrink(u.eff);
    const strength = Object.entries(u.eff).reduce((t, [k, v]) => t + (EFF_W[k] || 0.3) * (k === 'slots' ? v * 0.3 : k === 'cap' ? v * 0.05 : v), 0);
    u.cost = priceUp(u.id, u.cost, UPT.base * (1 + 4 * strength));
  });
  STATIONS.forEach(x => {
    shrink(x.eff);
    x.txt = Object.entries(x.eff).map(([k, v]) => k === 'speed' ? `missions ${pctv(v)}% faster` : `+${pctv(v)}% ${EFF_NAME[k]}`).join(', ').replace(/^(.*), (missions.*)$/, '$1, $2') + ' per module';
    const c = priceUp('st:' + x.id, x.base, UPT.st);
    for (const k in x.base) x.base[k] = c[k];
  });
  for (const m of MODULES) {
    if (m.id === 'hull') { m.eff.all = 0.03; m.d = '+3% all production per level'; }
    if (m.id === 'reactor') { m.eff.power = 0.10; m.d = '+10% grid energy per level'; }
    if (m.id === 'comms') { m.eff.sci = 0.10; m.d = '+10% science per level'; }
    if (m.id === 'cargo') { m.eff.mine = 0.07; m.d = '+7% mining yield, +1 h offline cap'; }
    for (const k in m.cost) m.cost[k] *= 5;
  }
})();
