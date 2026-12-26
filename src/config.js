/* Google Cloud OAuth client of type "TVs and Limited Input devices". See README.
   Leave empty to enter the two values inside the app (HQ › Settings). */
const GOOGLE_CLIENT = {id:'', secret:''};

/* Beta testing tools (game speed, free purchases & preset saves in HQ › Settings).
   Set to false before the final release. */
const BETA_TOOLS = true;
/* Daily and weekly contracts (HQ › Goals). Test feature: set to false to hide it. */
const CONTRACTS_ON = true;

/* Current version & release notes shown once after an update.
   Bump APP_VERSION and prepend a new entry in CHANGELOG for each release. */
const APP_VERSION = '1.24.1';
const GITHUB_REPO = 'Revnart/Lagrange-Idle---Google';
const CHANGELOG = [
  {v:'1.24.1', title:'Calmer star map', items:[
    'One 3D star map again, with softer trade links and clearer in-range and out-of-range stars.'
  ]},
  {v:'1.24.0', title:'Jump range & governors', items:[
    'The Ark now has a jump range. Extend its fuel tanks or hop through your colonies.',
    'Routes are planned for you and drawn on the star map.',
    'Tap a star to open its colony card, and send a crew member there as governor.',
    'Choose a payload before departure: it sets what the colony does and needs the right crew and skill.'
  ]},
  {v:'1.23.0', title:'Unified Sol map & flight logs', items:[
    'Missions now fly on the same real elliptical Sol system map as Bases, with trajectories, gravity-assist rings, Lagrange points and clickable planet cards.',
    'Redesigned interstellar voyage events into compact, scientifically grounded flight contingencies with a Hold nominal profile option.',
    'Expanded crew names with gendered surname agreement, subtle sci-fi character nods and duplicate prevention.',
    'Tightened 2D/3D map controls and the Sol date ruler for compact mobile layouts.',
  ]},
  {v:'1.22.0', title:'Real burns', items:[
    'Ark voyages now use steady thrust: speed, distance and acceleration on the graph follow relativistic flight.',
    'Flight times include speeding up and braking, so Ark voyages take about 50% longer. A voyage already under way keeps its arrival time.',
  ]},
  {v:'1.21.3', title:'Way home', items:[
    'The interstellar flight graph now follows the route: Sol is always on the left, and the cursor moves with the ship.',
  ]},
  {v:'1.21.2', title:'Ark yard', items:[
    'The Ark picture stays on screen while you build or refit.',
    'Ark parts list the description on the left and the costs on the right, one per line.',
    'The interstellar flight view is always 2D.',
    'The flight graph now names its velocity (v) and acceleration (a) curves.',
  ]},
  {v:'1.21.1', title:'Date ruler', items:[
    'A slower date ruler replaces the slider on the Sol map, with 1 year and 30 day steps.',
    'The base card lights up when you jump to it from a planet card.',
  ]},
  {v:'1.21.0', title:'Know your sky', items:[
    'Tap a planet on the Sol map, or an asteroid picture, to open its card.',
    'Move the Sol map through time with the date slider.',
    'Planet positions now follow real elliptical orbits.',
    'Light delay from Earth to bases, missions and stars.',
  ]},
  {v:'1.20.0', title:'3D maps', items:[
    '3D Sol system, star and flight maps. Pinch to zoom, drag with two fingers to rotate.',
    'Sun–Earth Lagrange points on the Sol map. Zoom in on Earth to see L1 and L2.',
    'A 2D / 3D switch and Reset under every map.',
  ]},
  {v:'1.19.0', title:'Map zoom', items:[
    'Pinch to zoom the Sol system, star and flight maps; drag to move',
    'Double-tap a map to zoom in or return to the full view',
  ]},
  {v:'1.18.0', title:'One consistent look', items:[
    'New typewriter font (Courier Prime) across the game and maps.',
    'Every box shares the same frame and corner ticks; the LAUNCH button now matches.',
    'Orbitron option (Settings › Display) now covers the menus too.',
    'Fixed the right branch of the skill tree being drawn too thick.'
  ]},
  {v:'1.17.0', title:'Clearer maps', items:[
    'New look for the Sol system and star maps: thin rings, plain dots, labels that no longer overlap, and a clear marker for your target.',
    'Corner ticks on panels and cards.',
    'Optional Orbitron headings (Settings › Display), off by default.'
  ]},
  {v:'1.16.0', title:'Training queue', items:[
    'Queue skill ranks in Lab › Skills. The next one starts by itself, also while the app is closed.',
    'Slots open as you progress: research Autonomous fleet, train Curriculum Design to rank 3, or buy the new Training syllabus Legacy perk (up to 5 slots in total).',
    'The Welcome back summary lists every skill rank finished while you were away.',
    'Help updated: new answers on the queue, Ark variants, voyage events and trade links; outdated ones fixed.'
  ]},
  {v:'1.15.0', title:'Voyage events and colony network', items:[
    'Two events happen on each outbound Ark voyage. Decide for extra output or a shorter flight; doing nothing is always safe.',
    'Some choices need a certain Ark variant or crew member.',
    'Settled systems within 12 light-years of each other (or of Sol) form trade links. A link opens after light has crossed the gap.',
    'Beta preset “Heliopause & The Ark” now starts before the first Ark stage.'
  ]},
  {v:'1.14.0', title:'Design your Ark', items:[
    'Every Ark stage now has variants. Mass sets the flight time; variants change colony output, expedition costs and speed. Built stages can be refitted.',
    'Settled star systems can specialise: mining, research, trade, gas harvest or shipyard, based on their real planets.',
    'The Ark is now drawn stage by stage in Ship › Interstellar.',
    'Ark voyages take longer than before. A voyage already under way keeps its time.'
  ]},
  {v:'1.13.2', title:'Cleaner resource bar & priority layout', items:[
    'Redesigned the top resource bar into a compact, color-coded telemetry strip with short codes and inline rates.',
    'Reorganized Mining auto-assign priority buttons into a balanced two-row grid (Richest/Balanced on top, resources evenly below).',
    'Removed percentage labels from the bottom nav buttons while keeping the bottom progress bars.'
  ]},
  {v:'1.13.1', title:'Menu notifications & live progress bars', items:[
    'HQ and Legacy notification dots now stay in sync (capped perks and locked crew berths no longer trigger alerts).',
    'Map notification dot now matches the Bases and Stars sub-tabs.',
    'Map and Lab nav buttons now show live progress percentages and bottom progress bars for active missions/Ark voyages and skill training.'
  ]},
  {v:'1.13.0', title:'More Legacy perks and secret awards', items:[
    '15 new Legacy perks, grouped by what they do. Every perk shows its level and maximum.',
    '12 secret awards with medals in HQ › Goals. They stay ??? until you earn them.',
    'Level limits are now shown on facilities, upgrades, drones, missions, technologies, crew, colonies and the Ark.'
  ]},
  {v:'1.12.0', title:'Haptics and more settings', items:[
    'Gentle vibration for heavy payloads, caught signals, arrivals, milestones and big purchases. Turn it off in ⚙ › Settings, or keep it and silence just the everyday taps.',
    'New switches: animations, star background, tap numbers, keep screen on, arrival windows, welcome back summary, space facts and swiping between tabs.',
    'Notifications can be chosen separately for missions, Ark voyages and skill training.'
  ]},
  {v:'1.11.0', title:'Save slots and save files', items:[
    'Three save slots inside the game, plus saving to and loading from a file on your phone.',
    'Map tabs now look like the other tabs.'
  ]},
  {v:'1.10.1', title:'Compact layout', items:[
    'Smaller text, cards and bars, so more fits on the screen.',
    'Tab icons now sit beside their labels.'
  ]},
  {v:'1.10.0', title:'Mission Control look', items:[
    'New darker, calmer colours and larger text for phones.',
    'Asteroids now have their own illustrations.',
    'One interface layout: the alternative layouts have been removed.'
  ]},
  {v:'1.9.0', title:'Two more layouts: Dial and Console', items:[
    'Rotary Dial: the five sections sit on a wheel at the bottom that turns to the one you tap.',
    'Console: dense three-column tiles with a big number and a thin progress bar (facilities, ship systems, technologies; tap a tile to buy), collapsible zones, a compact one-line resource bar, and a pinned live bar showing your mission, Ark voyage and skill training.',
    'Pick them in ⚙ › Settings › Interface layout, next to Cockpit, Tile Grid and Dossier.'
  ]},
  {v:'1.8.0', title:'Flights and a roomier menu', items:[
    'Flight animations. Map › Missions shows your mission in flight: the Solar System trajectory with real gravity assists (Jupiter, Saturn, Uranus, Venus, Mars, the Moon), and ascent and orbit scenes for the first missions.',
    'Ark voyages animate a flip-and-burn flight in Map › Stars: burn, coast, turn the ship end over end, then brake with a retro burn. Speed, distance and phase are shown live.',
    'Settings, Help and Stats moved under the new ⚙ icon at the top right. HQ keeps Crew, Legacy and Goals, so there is room for new features.',
    'Every sub-tab now has an icon above its name. The red dot on a sub-tab shows what is ready there.'
  ]},
  {v:'1.7.0', title:'Contracts (test)', items:[
    'New contracts in HQ › Goals: 3 daily and 1 weekly task, drawn at random from tasks that suit your stage (tap, catch signals, build, research, earn and more).',
    'Rewards are production time (20 minutes daily, 3 hours weekly), so they scale with your income. There are no streaks and no penalties. Finished contracts you forget to claim are collected automatically at the daily and weekly reset.',
    'This is a test. Tell us if you like it.'
  ]},
  {v:'1.6.1', title:'Real notifications', items:[
    'Android notifications now work when the app is closed: mission complete, Ark arrival and skill training finished. Turn them on in HQ › Settings. Android may ask for permission, and may delay an alert by a few minutes to save battery. Alerts set before a phone restart are lost.',
    'The bottom menu dots now also show for new facilities, base modules, ship systems, Ark stages, voyages, recruiting and Legacy perks you can afford.'
  ]},
  {v:'1.6.0', title:'Economy rebalance', items:[
    'Prices of Base upgrades, launch upgrades and base modules now follow your income: each costs about 30 minutes to several hours of the income you have when it unlocks, instead of a few seconds.',
    'Bonuses are smaller: most Base upgrades and base modules give about 30% less than before. Ship hull, reactor, laser comms and cargo bay bonuses are lower and the modules cost 5x more.',
    'Facility upgrades of the 2nd, 3rd and 5th tier cost more, so they can no longer be bought the moment they appear.',
    'Missions, facilities and the Ark are dearer overall. A first interstellar voyage now takes roughly 5 to 6 days of active play, or about 3 weeks when you check in a few times a day.',
    'Progress you already have is kept. Anything not yet bought is repriced.'
  ]},
  {v:'1.5.1', title:'Help & Panel Info', items:[
    'New HQ › Help page with a searchable FAQ covering every part of the game.',
    'The “About this panel” banner is now a small ⓘ Info button, and Settings has a switch to hide panel info completely.'
  ]},
  {v:'1.5.0', title:'Base Expansion', items:[
    'Added 81 new upgrades in Base › Upgrades across the entire pre-interstellar progression from Earth to the Heliopause (146 total, up from 65).',
    'Every facility now has 2 extra ×2 upgrade tiers (unlocking at 10 and 100 built) to fill the long gaps between 1, 25 and 60.',
    'Added 36 unique Base upgrades covering Mining (drone yield & extra asteroid slots), Grid energy, Launch cooldown, Operations, Industry and Science.',
    'Extended the LAUNCH upgrade chain with 5 new tiers past Mars (Orbital skyhook through Outer-system mass driver), each boosting tap output and heavy payload duration.'
  ]},
  {v:'1.4.0', title:'Skills & Command', items:[
    'New permanent, interactive Skill Tree in Lab › Skills with 40 skills across 4 disciplines, each splitting into 3 independent paths (12 specializations total).',
    'Skills train one at a time in real wall-clock time (including offline). Pausing or switching saves your exact progress, and all trained ranks, unlocks and active training survive Legacy resets.',
    'One path in every discipline runs purely on real time through Tier 3, while the other deep paths and Tier 4 Doctrines unlock permanently with Legacy points.',
    'Only 1 Tier 4 Doctrine can be active per discipline at a time, giving each era meaningful build choices. Trained ranks are kept forever; switching active Doctrines is free once per era (then 5 LP).',
    'Lowered base crew recruitment cost growth from ×2.10 to ×1.90 per hire, reducible down to ×1.50 with Cadet Academy and ×1.30 with Global Intake (plus skills for rare crew odds, training cost, berths and Legacy gain).',
    'Optional system notifications and the Welcome back summary now also report completed skill training.'
  ]},
  {v:'1.3.0', title:'Lagrange Idle Update', items:[
    'Renamed to Lagrange Idle with a blue default palette and 12 themes in HQ › Settings (including VS Code classics and Astro Red night mode).',
    'Swipe left and right between main tabs using touch or mouse.',
    'Optional system notifications when a mission or Ark voyage finishes in the background.',
    'Detailed Base › Upgrades cards showing exact output gains, per-unit jumps, payback time, grid boost, and launch/payload deltas.',
    'New HQ › Stats panel with base vs. current offline cap and rate, max haul, Legacy breakdown, multipliers, and activity counters.',
    'Ship › Flagship now displays the maximum level for the engine and each system upgrade (or ∞ when uncapped).',
    'Fixed Mining alerts when auto-assign is on and all sites are full, and fixed MAX BUY for drones once no free slots remain.',
    'Pinned the ×1 / ×10 / ×max build selector at the top of Base › Facilities while scrolling.',
    'Reworked all 36 Lab technologies and gated them behind matching milestones (e.g. Helium-3 extraction after Saturn, antimatter after Uranus, colony tech at the stars), with rebalanced early facility upgrades and Lab research costs.'
  ]}
];
