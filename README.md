# Offline Map

Toronto and Dallas on your phone, with no internet needed after the first download.

- The app is plain HTML, CSS and JavaScript. GitHub Pages serves this folder as it is.
- Your places, contacts and location stay on your phone. The app only connects to its own site.
- City maps are in `maps/`, cut from the Protomaps daily build of 2026-12-28.

## Changing it

- After any change to the app files, run `python3 tools/stamp.py`. It lists the files the phone must save.
- To make newer maps, run `python3 tools/build_maps.py YYYYMMDD`, then the routes and flood steps below, then `python3 tools/slim_maps.py YYYYMMDD.1` to make them smaller.

## Routes and search

`tools/routes/` rebuilds the road network and address list from the saved map: `ext.py`, `poi.py`, then `g.cpp`, `enc.cpp`, then `pack.py`. The map does not name the street of each house number, so each number is matched to the nearest named street. Turn bans are not included.

## Flood zones

Run `tools/flood.py`, then `tools/flood_pack.py`. Toronto uses the TRCA regulatory flood plain. Dallas uses the FEMA National Flood Hazard Layer.

## Credits

Contains information made available under the Toronto and Region Conservation Authority (TRCA)'s Open Data Licence v 1.0. Dallas flood zones: FEMA National Flood Hazard Layer.


Map data © OpenStreetMap contributors, under the [Open Database License](https://www.openstreetmap.org/copyright). Map files by Protomaps. Map engine: MapLibre GL JS. Licenses are in `vendor/LICENSES.txt`.
