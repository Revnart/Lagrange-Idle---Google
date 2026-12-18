/* What each panel is for. imp: 3 = essential, 2 = important, 1 = bonus */
const IMP = {3:'Essential', 2:'Important', 1:'Optional'};
const GUIDE = {
  'base.fac':{n:'Base › Facilities',imp:3,what:'Your income. Facilities produce resources even while you are away. Power plants feed the energy grid, which boosts everything.',use:'Check often. Milestones (10, 25, 50…) double output.'},
  'base.mine':{n:'Base › Mining',imp:2,what:'Drones mine real asteroids. A big source of metals and ice later on.',use:'Build drones when affordable. Auto-assign is fine; use − and + to chase one resource.'},
  'base.up':{n:'Base › Upgrades',imp:3,what:'One-time purchases per era that double facilities, boost the LAUNCH button, expand mining drones, or strengthen your grid and agency operations.',use:'Usually the best value in the game. More unlock as you build facilities, drones and reach new destinations — buy when the dot shows.'},
  'map.mis':{n:'Map › Missions',imp:3,what:'Destinations unlock new zones, facilities and asteroids. This is the main progress line.',use:'Always try to have one mission in flight. Some need a better engine first.'},
  'map.sol':{n:'Map › Bases',imp:2,what:'Bases on the planets and moons you have reached. Each module is a permanent bonus.',use:'Cheap and strong. Add a module whenever one is affordable.'},
  'map.star':{n:'Map › Stars',imp:2,what:'Real nearby planetary systems. In the endgame you send the Ark to them.',use:'Becomes essential after the Ark is built. Each colony boosts all production.'},
  'ship.ship':{n:'Ship › Flagship',imp:3,what:'Engines open farther destinations. Ship systems give permanent bonuses.',use:'Fit a new engine as soon as you can. Upgrade systems with spare money.'},
  'ship.ark':{n:'Ship › Interstellar',imp:2,what:'Five construction stages of the generation ship.',use:'Ignore until you reach the heliopause.'},
  'lab.tech':{n:'Lab › Technology',imp:3,what:'Spend science on technologies in six branches. Deeper tiers unlock as you reach new destinations and resources.',use:'Propulsion unlocks engines, so it opens the next frontier. Research others as science allows.'},
  'lab.skill':{n:'Lab › Skills',imp:3,what:'Permanent branching disciplines trained one at a time in real time (even offline). Each splits into 3 independent paths ending in 3 Tier 4 Doctrines — only 1 Doctrine may be active per discipline. All ranks, unlocks and active training survive Legacy resets.',use:'Tap any node in the tree to inspect and train it. Rush one path to its Doctrine or spread out across lanes. Switching active Doctrines is free once per era (then 5 LP) without losing trained ranks.'},
  'hq.crew':{n:'HQ › Crew',imp:2,what:'Astronauts give passive bonuses. Rarer crew give bigger ones. Hiring cost scales up per recruit and can be slowed with Cadet Academy in Lab › Skills.',use:'Fill empty berths, then train your best. The Habitat ring and Command Quarters add berths.'},
  'hq.era':{n:'HQ › Legacy',imp:1,what:'Optional restart for a permanent production bonus, perks and advanced skill unlocks. Your trained skills and colonies stay.',use:'Worth it once a reset would add 10 or more Legacy. Not needed early.'},
  'hq.ach':{n:'HQ › Awards',imp:1,what:'Achievements. Each adds +1% to all production.',use:'They unlock as you play.'},
  'hq.stat':{n:'HQ › Stats',imp:1,what:'Offline limits, Legacy progress, production multipliers, resource totals and exploration counts.',use:'Check here to compare base vs current bonuses and see how much you earn while away.'},
  'hq.set':{n:'HQ › Settings',imp:2,what:'Themes, completion notifications, cloud save, backup codes and data sources.',use:'Pick a color theme, enable alerts for missions and skills, or back up your progress.'}
};
