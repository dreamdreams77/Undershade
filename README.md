# Undershade

A small playable slice of a lantern-lit miniature canal town. You play Wick, a lamplighter carrying the last lit lantern. Every lamp you light throws real shadows, and in the underside, a flat two-colour world, those shadows are solid ground. You light, move, raise and lower lamps to stretch shadows into bridges, and keep out of sight of the two Snuffers, the night wardens who put lamps out.

Lighting the great lamp opens the gate to Bellmarket, the third district. There Mags the glazier gives Wick rose glass: rose lamps throw rose shadows, which only hold you while your lantern wears rose glass, and you can change glass mid-shadow where the two colours cross. A lamp barge drifts along the market reach, and for a moment each pass its shutters throw a shadow bridge across the canal to Ostrel's garden. Ten slivers of shade-glass are hidden in the underside; Mags grinds them into lantern upgrades (a longer burn, a shadow dash, a hooded flame, a keen eye). Notes around the town and two townsfolk tell why the lamps went out. Past the bell court, the Low Ward is a flooded quarter: a sluice wheel drains or fills it, and as the water falls the floor appears and the shadows stretch across the old channel. Ostrel's clapper waits there on a plinth. With the clapper and the Bell Lamp lit, Wick climbs the tower's outside stair, kindling damp stair lamps while the Head Warden climbs after and puts each one out. The slice ends when the bell rings again; you can keep walking the relit town afterwards, and the ending card awards medals for a clean run.

**Play in a browser:** https://dreamdreams77.github.io/Undershade/ (the address has a capital U, as the repository name does).

**Play locally:** open `index.html` through any static web server (for example `python3 -m http.server`), on a computer or a phone.

**Install on Android:** served over https as the whole page (for example from GitHub Pages), Chrome offers *Install app* (or *Add to Home screen* in its menu); the game then opens full screen and works offline. `sw.js` lists every file to cache; after adding or renaming files run `python3 tools/build_sw.py v2` (bump the version) so installed copies update.

| Action | Keyboard | Touch |
|---|---|---|
| Move | WASD / arrows | Drag on the left side |
| Act (light, douse, fill, take, hang, lower) | E / Space | ACT |
| Sink / rise | Q | SINK / RISE |
| Change lantern glass (once you have rose or sea-blue glass) | G | GLASS |
| Hood the lantern (once past the first gate) | C / H | DIM |
| Wick's journal | J | ❦ button |
| Pause (map, journal, settings) | Esc / P | II button |

## Settings

One menu, from **Settings** on the title screen or in the pause menu. Everything is saved on the device between plays.

- **Music** and **Sound effects**: separate volume sliders (the score is one bus, lamps, water, footsteps and the bell another).
- **All sound**: on or off, the same switch as the ♪ button.
- **Text size**: Small, Normal, Large or Larger, for captions, hints, cards, the journal and the menus.
- **Gentle mode**, **Vibration** and **Picture** (sharper or faster) moved here from the pause menu and keep their old saved values.

Code: `js/settings.js`; the two volume buses are in `js/audio.js` (`setVolume`, `setMuted`).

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

## Caught up with Undershade II

This pixel version now has the same content as Undershade II (its own repo), drawn in its own pixel style: chapters two and three, and the depth layers below. Bram, Harmon, Nell and Corin are pixel sprites in `folk.png` (drawn by `tools/townsfolk.py`), and the Lantern Warden is a Snuffer sprite carrying his pale lamp on a pole.

- **Two more townsfolk with side errands:** Harmon, Hobb's apprentice at the end of Lampwick Quay (find his tinderbox past the locked wall and take it to Hobb), and Bram the barge hand on the market quay (find his brass whistle in Ostrel's garden). Each gives a piece of shade-glass for Mags and a full lantern. Bram, Harmon and Nell are pixel sprites in `folk.png`, drawn by `tools/townsfolk.py`.
- **Story scenes:** the opening shows the town lit, then going dark lamp by lamp from the bell tower westward; the ending rings the bell six times while the camera pulls back across the relit town.
- **A fuller score** (`js/audio.js`): an eight-bar progression whose layers (pad, bass, music box, strings, celesta and brushes, horn) come in as more lamps are lit.
- **Wick's journal** (J, the ❦ button, or the pause menu): notes found, townsfolk met, errands, shade-glass and lamps.
- **Moth swarms** gather in the plaza, the garden and the Low Ward. They chase a bright lantern and smother it; hood the lantern (C, or the Dim button) and they lose interest. A hooded lantern is harder for snuffers to see, but can't light lamps.
- **Passing rain** after the first gate: now and then a shower rolls in, the fog thickens and up to three exposed lamps near Wick gutter out. Covered lamps stay lit. Gentle mode never puts lamps out.

- **Chapter two: the harbour.** After the Bell speaks, the end card offers *Chapter two: the harbour* (also in the pause menu if you kept walking). The lamp barge drops Wick on the harbour wharf past the bell tower, where the lighthouse on its rock has been dark since the frost and a ship waits out at sea.
- **Nell**, the lighthouse keeper's daughter, gives Wick **sea-blue glass**. The glass button now goes through amber, rose and sea-blue. In the underside, changing glass only works where another colour's shadow is under Wick's feet.
- **The three-colour crossing:** light the pier lamp (the crates' amber shadow) and the rose lamp by the net racks (the first mooring post's rose shadow). The old customs lamp across the water still burns sea-blue (the second post's shadow). The crates fill the pier, so start this side of them: the customs lamp gives them a sea-blue shadow there. Sink into it with sea-blue glass, walk under the crates and change to amber where their shadow begins, then to rose where it crosses the post's, then to sea-blue again, and rise on the lighthouse rock. Light the lighthouse to finish the chapter.
- A harbour Snuffer walks the wharf, moths gather by the net racks, and the rain still comes. The shadow puzzle's shapes live in `js/harbour-data.js`; the crossing was checked by a search over the shadow grid that only succeeds with all three glasses.

### Chapter three: the marsh
- **After the lighthouse**, the end card offers *Chapter three: the marsh* (also in the pause menu if you kept walking). When the lighthouse turned, a small blue light answered from the salt marsh past the harbour wharf. Wick goes to see who answered.
- **Corin**, the lighthouse keeper and Nell's father, is stranded on an islet in the reeds. He tells Wick about the Fen Light on its mound: lit, it shows the channel, so Nell can row in and fetch him.
- **Peat lamps** burn hot and quick: about thirty seconds (a minute in gentle mode), then they go out and their shadows with them. Your lantern can light them again.
- **The Lantern Warden** wades a drowned causeway with a pale lamp. He doesn't snuff lamps: where his light falls, shadows of every colour break, so a shadow bridge in his reach drops you back where you sank. Cross while he rests at the west end. In gentle mode he walks slower and rests longer.
- **Three crossings:** the creels' amber shadow to the islet (peat), the drying rack's rose shadow across the channel (timed against the warden), and the windpump's amber shadow out over the water, changing to the channel lamp's sea-blue shadow where they cross, to the Fen Light's mound. Light the Fen Light to end the chapter.
- The shapes live in `js/marsh-data.js` and the drawing in `js/marsh.js`. The three crossings were checked with a search over the shadow grid (each one works with the right glass, the warden's light breaks the rose crossing when he is near it, and none can be skipped).
- `js/shade.js` now keeps each lamp's shadow arrays only for the cells in its reach, which saves memory now that the grid runs out to the marsh, and supports `pale` lamps that break shadows without making any.
- Saves: the end of chapter one and two now keep your save, so Continue opens the next chapter. Continue in the marsh picks up at the landing, the islet or the east bank, whichever you reached last.

### Depth: five layers on the same three chapters
- **Smarter Snuffers** (`js/npc.js`): a warden on his round watches the lamps he keeps dark. When he sees one burning (or sees you light it), a "?" fills over his head, he walks over to put it out, then searches the shadows nearby before going back to his round. After losing you in a chase he searches the shadows where he last saw you. Sinking still hides you. Gentle mode: he notices more slowly, walks over more slowly and checks one shadow, not three.
- **Lamp oil** (the pips beside the lantern): your oil can holds three measures (five in gentle mode). Lighting a lamp or a warden's candle takes one; peat, the damp stair lamps, the Fen Light and the lighthouse burn their own. Oil casks stand in each district, and Harmon, Hobb, Mags, Nell and Corin fill your can when you talk to them. Act on a lamp you could light yourself to **douse** it and pour its oil back: its light goes, and the shadows it broke come back. A lamp a Snuffer or the rain puts out loses its oil. For example, pinching out the lamp by the market gate leaves the quay dark enough for the barge's shadow to reach it much sooner.
- **Mags' grinding tree**: four branches (Flame, Shadow, Hood, Eye), each a first grind for 2 glass and a deeper one for 3 that needs it. Every grind has a cost as well as a use (a longer burn glows brighter, a deep well slows your walk, the long stride splashes as you rise, a hooded flame takes a moment to light lamps, and so on). There isn't enough glass for all eight, and Mags takes a grind back for its glass if nothing is ground on top of it.
- **The warden's round** (the harder way): each chapter has three warden's candles along one warden's beat: the north quay, the harbour wharf and the islet shore facing the drowned causeway. Light all three so they burn at once before a warden puts one out (in the marsh, the Lantern Warden's pale light chokes them as he wades past). The first time gives a piece of shade-glass in chapter one, and a full can and lantern later.
- **Medals for every chapter**: chapter one keeps its four and adds *Warden's round*; the harbour and the marsh end cards now award *Unseen* (no alarm), *Quick wick* (under 5 and 7 minutes, half as long again in gentle mode) and *Warden's round*. The title shows your best for each chapter.
- **A town that reacts**: townsfolk call out when you light a lamp near them, and what they tell you changes with the lamps you've lit and the errands you've done. Windows near a lit lamp wake and stay lit. Once his tinderbox is back with Hobb, Harmon moves to Lamp Square with oil for your can.
- Saves from before keep working: an old save starts with a full can, and earlier grinds stay yours.
- For testing, `window.__turbo = n` runs n simulation steps per drawn frame.
