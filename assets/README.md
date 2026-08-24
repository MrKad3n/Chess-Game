# Story mode art

Story mode paints every tile, prop, building, actor and cutscene backdrop
procedurally at load time (see `story/painter.js`), so the chapter is fully
playable with this folder empty.

Any PNG dropped in here overrides the procedural version for that asset. The
filename is the whole contract — no code changes needed.

## Naming

| Pattern | Used for | Notes |
| --- | --- | --- |
| `tile-<name>.png` | ground tiles | square, 128px is plenty |
| `prop-<name>.png` | trees, wells, stalls, statues… | transparent background |
| `building-<name>.png` | houses, keep, chapel, forge… | transparent background |
| `sprite-<name>.png` | actors | see below |
| `portrait-<name>.png` | dialogue portraits | optional, square |
| `scene-<name>.png` | cutscene backdrops | 16:9 |

The exact names are listed in `MANIFEST` at the top of `story/assets.js`.

## Actor sprites

Two layouts are accepted and detected automatically from the aspect ratio:

- **Single figure** — one roughly square painting. Used as a still sprite and,
  when `portrait-<name>.png` is absent, as that character's dialogue portrait
  too. One file per character is enough.
- **Walk sheet** — four frames side by side (much wider than tall). Frames are
  cycled while the actor moves.

## Style brief

Loose painterly oil study, Renaissance/medieval religious painting influence.
Broad strokes from large flat brushes and palette knives, unfinished in places,
visible splashes and dry-brush texture, rough edges. Strong silhouettes, faces
simplified and largely obscured, clothing implied by layered strokes rather than
folds. Warm muted palette: parchment beige, ivory, burnt umber, raw sienna,
ultramarine blue, deep crimson, muted gold, charcoal gray, olive green.
Classical chiaroscuro lighting, highlights emerging from dark shadow. Minimal
background with canvas texture showing through, as if painted onto aged
parchment. Figures read from a 35–45° isometric angle and must stay legible at
small sizes through large colour shapes. No crisp outlines, anime styling,
hyperrealism, glossy rendering, or photographic texture.
