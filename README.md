# Offline Map

Toronto and Dallas on your phone, with no internet needed after the first download.

- The app is plain HTML, CSS and JavaScript. GitHub Pages serves this folder as it is.
- Your places, contacts and location stay on your phone. The app only connects to its own site.
- City maps are in `maps/`, cut from the Protomaps daily build of 2026-12-28.

## Changing it

- After any change to the app files, run `python3 tools/stamp.py`. It lists the files the phone must save.
- To make newer maps, run `python3 tools/build_maps.py YYYYMMDD`, then the routes and flood steps below, then `python3 tools/slim_maps.py YYYYMMDD.1` to make them smaller.

## Adding a city

New cities come in by themselves. When 3 people from a US or Canadian city without a map open the map, the visitor bot in kinsppl/data starts the **Add a city** workflow here (`.github/workflows/add-city.yml`). It runs `tools/add_city.py`, which makes the map, roads, addresses and places, adds the city to `cities.json`, `app.js` and `index.html`, and publishes it. The bot tells you in Telegram when it starts, when it is live, and when the site gets near GitHub Pages' 1 GB limit.

- To add one by hand: Actions > Add a city > Run workflow, or `python3 tools/add_city.py "Chicago" US 41.9 -87.6`.
- `cities.json` is the list of cities. After changing it by hand, run `python3 tools/cities.py`, then `python3 tools/make_test.py`.
- New cities have no flood zones. The workflow stops at 900 MB, so the site stays under 1 GB.
- `repoMB` in `cities.json` is the repo's size with its history (650 MB on Dec 29, 2026). Each new city adds its size. If you push big files by hand, update it.

## Routes and search

`tools/routes/` rebuilds the road network and address list from the saved map: `ext.py`, `poi.py`, then `g.cpp`, `enc.cpp`, then `pack.py`. The map does not name the street of each house number, so each number is matched to the nearest named street. Turn bans are not included.

## Flood zones

Run `tools/flood.py`, then `tools/flood_pack.py`. Toronto uses the TRCA regulatory flood plain. Dallas uses the FEMA National Flood Hazard Layer.

## Credits

Contains information made available under the Toronto and Region Conservation Authority (TRCA)'s Open Data Licence v 1.0. Dallas flood zones: FEMA National Flood Hazard Layer.


Map data © OpenStreetMap contributors, under the [Open Database License](https://www.openstreetmap.org/copyright). Map files by Protomaps. Map engine: MapLibre GL JS. Licenses are in `vendor/LICENSES.txt`.
