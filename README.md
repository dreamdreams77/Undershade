# Undershade

A small playable slice of a lantern-lit miniature canal town. You play Wick, a lamplighter carrying the last lit lantern. Every lamp you light throws real shadows, and in the underside, a flat two-colour world, those shadows are solid ground. You light, move, raise and lower lamps to stretch shadows into bridges, and keep out of sight of the two Snuffers, the night wardens who put lamps out. Six slivers of shade-glass are hidden in places that only exist in the underside.

**Play:** open `index.html` through any static web server (for example `python3 -m http.server`), on a computer or a phone.

| Action | Keyboard | Touch |
|---|---|---|
| Move | WASD / arrows | Drag on the left side |
| Act (light, take, hang, lower) | E / Space | ACT |
| Sink / rise | Q | SINK / RISE |
| Pause | Esc / P | II button |

## How it's built

- three.js r170 (vendored in `lib/`), no build step.
- `js/shade.js`: the shadow grid. Each lit lamp tests every cell in range against occluder boxes; a cell is underside ground when some lamp's shadow covers it and no lamp sees it. The same grid drives the water's lamplight and the underside drawing.
- `js/under.js`: the underside, a two-ink material swap with world-anchored dither.
- `js/post.js`: depth of field with a tilt-shift band, bloom, grade, a dithered ink wipe and the two-ink snap. Adapted from Lemo-Opuscar.
- `js/px.js`, `js/kit.js`, `js/fx.js`: pixel textures, town pieces and atmosphere, adapted from Lemo-Opuscar's hd-2d demo.
- `js/npc.js`: the Snuffers.
- `js/feel.js`: contact shadows, dust, sparks, moths, the sink ring, pickups and the closing sky lanterns.
- Progress saves in the browser (`localStorage`), so Continue picks up at the last checkpoint.
- `tools/wick.py`, `tools/snuffer.py`: the sprite sheets, drawn with EmberCrown's Ember art toolkit (`python3 tools/wick.py <EmberCrown>/tools/ember_art .`).

Credits and licences are in `LICENSES.txt`.
