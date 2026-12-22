# Lagrange Idle

Android idle game, playable offline. Game code is HTML/JS in `src/`, hosted in a WebView (`android/`).

- Play in a browser: open `dist/index.html`
- Build APK: `sh tools/build_apk.sh`
- Balance: edit `src/content.js`, check with `node tools/sim.js` (or `node tools/sim.js casual`)
- Regenerate star data: `python3 tools/gen_data.py <folder with hyg.csv.gz and oec/>`

## Illustrations

Every illustration slot shows `src/img/placeholder.svg`. To add real art, put a file (svg, png, webp or jpg,
square, about 256x256) in `src/img/` named after the slot and rebuild. No code changes needed.

- Facilities (20): `fac-radio`, `fac-solar`, `fac-lab`, `fac-factory`, `fac-sats`, `fac-orblab`, `fac-regolith`, `fac-icedrill`, `fac-fission`, `fac-colony`, `fac-sabatier`, `fac-marsmine`, `fac-mirror`, `fac-forge`, `fac-europa`, `fac-ganymede`, `fac-titan`, `fac-scoop`, `fac-darklab`, `fac-antifac`
- Secret award medals (optional, default `badge`): `medal-<id>`, ids `x_...` in `src/engine.js`, e.g. `medal-x_lp1000`
- The Ark (5, wide 16:9, one per stage): `ark-1` to `ark-5`
- Asteroids (11): `rock-eros`, `rock-bennu`, `rock-ryugu`, `rock-ceres`, `rock-vesta`, `rock-pallas`, `rock-hygiea`, `rock-psyche`, `rock-hektor`, `rock-chiron`, `rock-arrokoth`

Keep `android/release.keystore` private and backed up: updates must be signed with the same key,
otherwise Android makes you uninstall first (losing the save). Password: `starfarer` (change before publishing).

## Google cloud save (one-time setup, free)

1. At console.cloud.google.com create a project.
2. APIs & Services > Library: enable **Google Drive API**.
3. Google Auth Platform: set app name and your email, audience **External**.
   Under Audience, **publish the app** ("In production"). In "Testing", sign-ins expire after 7 days.
4. Clients > Create client > **TVs and Limited Input devices**.
5. Put the Client ID and Client secret into `src/config.js` and rebuild, or paste them in the app under HQ > Settings.

The game asks only for your email and its own hidden app folder on Drive; it cannot see other files.

Before Google Play: build an .aab with current Android tools (target the API level Play requires),
use your own upload key, check the name is free. Do not use NASA logos or imply endorsement.

Data: HYG Database v4.1 (CC BY-SA 4.0), Open Exoplanet Catalogue (MIT). Fonts: IBM Plex Sans and IBM Plex Mono (OFL).
