/* Google Cloud OAuth client of type "TVs and Limited Input devices". See README.
   Leave empty to enter the two values inside the app (HQ › Settings). */
const GOOGLE_CLIENT = {id:'', secret:''};

/* Beta testing tools (game speed, free purchases & preset saves in HQ › Settings).
   Set to false before the final release. */
const BETA_TOOLS = true;

/* Current version & release notes shown once after an update.
   Bump APP_VERSION and prepend a new entry in CHANGELOG for each release. */
const APP_VERSION = '1.5.0';
const CHANGELOG = [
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
