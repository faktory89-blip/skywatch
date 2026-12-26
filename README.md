# Skywatch

Live satellites on a 3D globe, a true-scale solar system with the Voyagers and Mars rovers, your night sky, ISS passes, launches and NASA media.

    npm install
    npm run build    # makes dist/ (for hosting) and skywatch.html (one file)
    npm run data     # downloads current orbits and launches into dist/data

To publish: in the repo, Settings > Pages > Source: GitHub Actions. The workflow rebuilds and refreshes the data every 3 hours, so all visitors share one download.

| File | What it does |
|---|---|
| `src/sats.js` | Orbit maths: turns published orbit numbers into a position for any moment |
| `src/data.js` | Where data comes from, and the caching that keeps within each source's limits |
| `src/solar.js` | Solar system view |
| `src/sky.js` | Sky view, phone compass and tilt |
| `src/hud.js` | Movable, collapsible windows and the saved layout |
| `src/backdrop.js` | Star field and Milky Way |
| `src/passes.js` | When a satellite is visible from where you are |
| `src/catalog.js` | The searchable database and its facts |
| `src/main.js` | Globe, tapping, panels, switching views |
| `scripts/update-data.mjs` | The scheduled download |

NASA picture of the day uses a shared demo key. For your own, get a free key at api.nasa.gov and add it as a repo secret named `NASA_API_KEY`.

Sources are in CREDITS.md.
