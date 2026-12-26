# Skywatch

Live satellites on a 3D globe, plus upcoming rocket launches.

    npm install
    npm run build    # makes dist/ (for hosting) and skywatch.html (one file)
    npm run data     # downloads current orbits and launches into dist/data

To publish: in the repo, Settings > Pages > Source: GitHub Actions. The workflow rebuilds and refreshes the data every 3 hours, so all visitors share one download.

| File | What it does |
|---|---|
| `src/sats.js` | Orbit maths: turns published orbit numbers into a position for any moment |
| `src/data.js` | Where data comes from, and the caching that keeps within each source's limits |
| `src/main.js` | Globe, tapping, panels |
| `scripts/update-data.mjs` | The scheduled download |

Data: CelesTrak (orbits), The Space Devs Launch Library 2 (launches), d3-celestial (stars). Earth images from three-globe.
