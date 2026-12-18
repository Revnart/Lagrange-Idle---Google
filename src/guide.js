/* What each panel is for. imp: 3 = essential, 2 = important, 1 = bonus */
const IMP = {3:'Essential', 2:'Important', 1:'Optional'};
const GUIDE = {
  'base.fac':{n:'Base › Facilities',imp:3,what:'Your income. Facilities produce resources even while you are away. Power plants feed the energy grid, which boosts everything.',use:'Check often. Milestones (10, 25, 50…) double output.'},
  'base.mine':{n:'Base › Mining',imp:2,what:'Drones mine real asteroids. A big source of metals and ice later on.',use:'Build drones when affordable. Auto-assign is fine; use − and + to chase one resource.'},
  'base.up':{n:'Base › Upgrades',imp:3,what:'One-time purchases that double a facility or boost the LAUNCH button.',use:'Usually the best value in the game. Buy when the dot shows.'},
  'map.mis':{n:'Map › Missions',imp:3,what:'Destinations unlock new zones, facilities and asteroids. This is the main progress line.',use:'Always try to have one mission in flight. Some need a better engine first.'},
  'map.sol':{n:'Map › Bases',imp:2,what:'Bases on the planets and moons you have reached. Each module is a permanent bonus.',use:'Cheap and strong. Add a module whenever one is affordable.'},
  'map.star':{n:'Map › Stars',imp:2,what:'Real nearby planetary systems. In the endgame you send the Ark to them.',use:'Becomes essential after the Ark is built. Each colony boosts all production.'},
  'ship.ship':{n:'Ship › Flagship',imp:3,what:'Engines open farther destinations. Ship systems give permanent bonuses.',use:'Fit a new engine as soon as you can. Upgrade systems with spare money.'},
  'ship.ark':{n:'Ship › Interstellar',imp:2,what:'Five construction stages of the generation ship.',use:'Ignore until you reach the heliopause.'},
  'lab.tech':{n:'Lab › Technology',imp:3,what:'Spend science on permanent technologies in six branches.',use:'Propulsion unlocks engines, so it blocks progress. Research others as science allows.'},
  'hq.crew':{n:'HQ › Crew',imp:2,what:'Astronauts give passive bonuses. Rarer crew give bigger ones.',use:'Fill empty berths, then train your best. The Habitat ring adds berths.'},
  'hq.era':{n:'HQ › Legacy',imp:1,what:'Optional restart for a permanent production bonus and perks.',use:'Worth it once a reset would add 10 or more Legacy. Not needed early.'},
  'hq.ach':{n:'HQ › Awards',imp:1,what:'Achievements. Each adds +1% to all production.',use:'They unlock as you play.'},
  'hq.set':{n:'HQ › Settings',imp:2,what:'Cloud save, backup codes and data sources.',use:'Sign in with Google once to protect your progress.'}
};
