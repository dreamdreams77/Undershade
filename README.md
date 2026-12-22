# Undershade

A small playable slice of a lantern-lit miniature canal town. You play Wick, a lamplighter carrying the last lit lantern. Every lamp you light throws real shadows, and in the underside, a flat two-colour world, those shadows are solid ground. You light, move, raise and lower lamps to stretch shadows into bridges, and keep out of sight of the two Snuffers, the night wardens who put lamps out.

Lighting the great lamp opens the gate to Bellmarket, the third district. There Mags the glazier gives Wick rose glass: rose lamps throw rose shadows, which only hold you while your lantern wears rose glass, and you can change glass mid-shadow where the two colours cross. A lamp barge drifts along the market reach, and for a moment each pass its shutters throw a shadow bridge across the canal to Ostrel's garden. Ten slivers of shade-glass are hidden in the underside; Mags grinds them into lantern upgrades (a longer burn, a shadow dash, a hooded flame, a keen eye). Notes around the town and two townsfolk tell why the lamps went out. Past the bell court, the Low Ward is a flooded quarter: a sluice wheel drains or fills it, and as the water falls the floor appears and the shadows stretch across the old channel. Ostrel's clapper waits there on a plinth. With the clapper and the Bell Lamp lit, Wick climbs the tower's outside stair, kindling damp stair lamps while the Head Warden climbs after and puts each one out. The slice ends when the bell rings again; you can keep walking the relit town afterwards, and the ending card awards medals for a clean run.

**Play:** open `index.html` through any static web server (for example `python3 -m http.server`), on a computer or a phone.

**Install on Android:** served over https as the whole page (for example from GitHub Pages), Chrome offers *Install app* (or *Add to Home screen* in its menu); the game then opens full screen and works offline. `sw.js` lists every file to cache; after adding or renaming files run `python3 tools/build_sw.py v2` (bump the version) so installed copies update.

| Action | Keyboard | Touch |
|---|---|---|
| Move | WASD / arrows | Drag on the left side |
| Act (light, take, hang, lower) | E / Space | ACT |
| Sink / rise | Q | SINK / RISE |
| Change lantern glass (once you have rose glass) | G | GLASS |
| Pause (map, gentle mode, vibration) | Esc / P | II button |

## How it's built

- three.js r170 (vendored in `lib/`), no build step.
- `js/shade.js`: the shadow grid. Each lit lamp tests every cell in range against occluder boxes; a cell is underside ground when some lamp's shadow covers it and no lamp sees it. The same grid drives the water's lamplight and the underside drawing.
- `js/under.js`: the underside, a two-ink material swap with world-anchored dither.
- `js/post.js`: depth of field with a tilt-shift band, bloom, grade, a dithered ink wipe and the two-ink snap. Adapted from Lemo-Opuscar.
- `js/px.js`, `js/kit.js`, `js/fx.js`: pixel textures, town pieces and atmosphere, adapted from Lemo-Opuscar's hd-2d demo.
- `js/npc.js`: the Snuffers.
- `js/audio.js`: all sound is generated in WebAudio: canal water, a music box over a slow pad, hiss from the nearest lamps panned by position, Snuffer footsteps that get louder as they near, an FM-style bronze bell, and one low-pass that muffles everything in the underside.
- `js/feel.js`: contact shadows, dust, sparks, moths, the sink ring, pickups and the closing sky lanterns.
- Progress saves in the browser (`localStorage`), so Continue picks up at the last checkpoint.
- `tools/wick.py`, `tools/snuffer.py`, `tools/townsfolk.py`: the sprite sheets, drawn with EmberCrown's Ember art toolkit (`python3 tools/wick.py <EmberCrown>/tools/ember_art .`).

Credits and licences are in `LICENSES.txt`.
