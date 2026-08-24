/**
 * Overworld: tile renderer, camera, collision, actor animation, and the
 * interaction/exit probe. Painted assets are drawn with a painter's-algorithm
 * pass so buildings and figures overlap correctly.
 */

import { assets } from './assets.js';
import { GROUND_TILES, TILE_SIZE, getMap } from './maps.js';
import { makeRng } from './painter.js';

const WALK_SPEED = 4.4;          // tiles per second
const FRAME_RATE = 7;            // sprite frames per second while moving
const INTERACT_RANGE = 1.35;     // tiles
// A hostile fills a square of `blockRadius` tiles around itself, so the player
// can never stand closer than that. Its reach has to clear its own wall or the
// corridor dead-ends.
const hostileRange = actor => (actor.blockRadius ?? 1) + 1.6;
const BODY_HALF_WIDTH = 0.28;
const BODY_HALF_DEPTH = 0.2;

const AMBIENCE = {
    dusk: { tint: 'rgba(198, 126, 58, 0.16)', vignette: 0.45, motes: 'rgba(240, 226, 190, 0.5)', moteCount: 46 },
    field: { tint: 'rgba(226, 178, 84, 0.13)', vignette: 0.34, motes: 'rgba(255, 244, 206, 0.55)', moteCount: 64 },
    mist: { tint: 'rgba(120, 132, 128, 0.24)', vignette: 0.68, motes: 'rgba(226, 232, 226, 0.4)', moteCount: 88 },
    forest: { tint: 'rgba(66, 88, 44, 0.2)', vignette: 0.55, motes: 'rgba(224, 214, 160, 0.45)', moteCount: 60 },
    dungeon: { tint: 'rgba(28, 24, 34, 0.42)', vignette: 0.72, motes: 'rgba(226, 214, 182, 0.35)', moteCount: 70 },
    interior: { tint: 'rgba(150, 92, 40, 0.2)', vignette: 0.62, motes: 'rgba(240, 220, 172, 0.4)', moteCount: 34 },
    sacred: { tint: 'rgba(96, 104, 150, 0.18)', vignette: 0.66, motes: 'rgba(236, 228, 200, 0.42)', moteCount: 40 }
};

const spriteScale = object => object.scale ?? (object.w === 1 ? 1.7 : 1.12);

/** Optional actor.requires / actor.unless keep the same person in one place at a time. */
function actorVisible(actor, flags = {}) {
    const requires = actor.requires == null
        ? []
        : Array.isArray(actor.requires) ? actor.requires : [actor.requires];
    const unless = actor.unless == null
        ? []
        : Array.isArray(actor.unless) ? actor.unless : [actor.unless];
    if (requires.some(flag => !flags[flag])) return false;
    if (unless.some(flag => flags[flag])) return false;
    return true;
}

export function createOverworld({ canvas, prompt, getState, onInteract, onExit }) {
    const ctx = canvas.getContext('2d');

    const world = {
        map: null,
        solid: null,
        objects: [],
        actors: [],
        player: { x: 0, y: 0, facing: 1, moving: false, frame: 0, frameTime: 0 },
        camera: { x: 0, y: 0 },
        keys: new Set(),
        paused: true,
        running: false,
        zoom: 1,
        baseZoom: 1,
        // Stage size is the visible world in tiles-worth of pixels: the CSS
        // viewport divided by the map's zoom.
        stageWidth: 0,
        stageHeight: 0,
        motes: [],
        focus: null,
        aggroUntil: 0,
        lastTime: 0,
        raf: null,
        // In-world duel: zoomed camera, stepped-back fighters, board in the gap.
        duel: null,
        // Camera hitch used when the duel board tears open.
        shake: { remaining: 0, duration: 0, intensity: 0 }
    };

    let battlePainter = null;

    function onStoryDomain(event) {
        const detail = event.detail || {};
        if (detail.phase === 'rumble' || detail.phase === 'impact') {
            const intensity = detail.intensity ?? (detail.phase === 'impact' ? 28 : 12);
            const duration = detail.duration ?? (detail.phase === 'impact' ? 1.0 : 0.55);
            world.shake.intensity = intensity;
            world.shake.duration = duration;
            world.shake.remaining = duration;
        }
        battlePainter?.onDomainPulse?.(detail);
    }

    function onStoryTechnique(event) {
        onStoryDomain(event);
        battlePainter?.onDomainPulse?.(event.detail || {});
    }

    /* ------------------------------------------------------ setup ---- */

    function rebuildSolids() {
        const { width, height, rows } = world.map;
        const solid = Array.from({ length: height }, () => new Array(width).fill(false));
        for (let y = 0; y < height; y += 1) {
            for (let x = 0; x < width; x += 1) {
                const tile = GROUND_TILES[rows[y][x]];
                if (tile?.solid) solid[y][x] = true;
            }
        }
        world.objects.forEach(object => {
            if (!object.solid) return;
            for (let y = object.y; y < object.y + object.h; y += 1) {
                for (let x = object.x; x < object.x + object.w; x += 1) {
                    if (solid[y]) solid[y][x] = true;
                }
            }
        });
        world.actors.forEach(actor => {
            if (!actor.blocks) return;
            const radius = actor.blockRadius ?? 1;
            const cx = Math.floor(actor.x);
            const cy = Math.floor(actor.y);
            for (let y = cy - radius; y <= cy + radius; y += 1) {
                for (let x = cx - radius; x <= cx + radius; x += 1) {
                    if (solid[y] && x >= 0 && x < width) solid[y][x] = true;
                }
            }
        });
        world.solid = solid;
    }

    function seedMotes() {
        const ambience = AMBIENCE[world.map.ambience] || AMBIENCE.dusk;
        const rng = makeRng(world.map.width * 7919 + world.map.height);
        world.motes = Array.from({ length: ambience.moteCount }, () => ({
            x: rng() * world.map.width,
            y: rng() * world.map.height,
            size: 1 + rng() * 2.4,
            drift: 0.08 + rng() * 0.22,
            sway: rng() * Math.PI * 2,
            speed: 0.4 + rng() * 0.9
        }));
    }

    /**
     * Re-applies the flag gates on props and actors against the live save.
     * Called on every story flag change so a beat that dismisses a rival or
     * dresses a square for a festival takes effect without a map reload.
     * Actors already on screen keep their runtime position and animation.
     */
    function syncVisibility() {
        if (!world.map) return;
        const story = getState() || {};
        const removed = story.removed || [];
        const flags = story.flags || {};
        // Props honour the same flag gates as actors, so a square can dress
        // itself for a festival and strip back down afterwards.
        world.objects = world.map.objects
            .filter(object => actorVisible(object, flags))
            .map(object => ({
                ...object,
                baseY: (object.y + object.h) + (object.dy || 0) / TILE_SIZE
            }));
        const live = new Map(world.actors.map(actor => [actor.id, actor]));
        world.actors = world.map.actors
            .filter(actor => !removed.includes(actor.id))
            .filter(actor => actorVisible(actor, flags))
            .map(actor => live.get(actor.id) || ({
                ...actor, frame: 0, frameTime: 0, moving: false, home: { x: actor.x, y: actor.y }
            }));
        rebuildSolids();
    }

    function load(mapId, entranceKey = 'default') {
        const map = getMap(mapId);
        world.map = map;
        world.zoom = map.zoom || 1;
        world.actors = [];
        syncVisibility();
        const entrance = map.entrances[entranceKey] || map.entrances.default || map.spawn;
        world.player.x = entrance.x;
        world.player.y = entrance.y;
        world.player.facing = 1;
        world.baseZoom = map.zoom || 1;
        world.zoom = world.baseZoom;
        world.duel = null;
        rebuildSolids();
        seedMotes();
        resize();
        centerCamera(true);
    }

    function easeInOut(t) {
        return t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 3) / 2;
    }

    function walkablePoint(x, y, fallbackX, fallbackY) {
        // Ignore hostile footprints so the cinematic step-back can open a gap.
        const soft = { ignoreActors: true };
        if (!blocked(x, y, soft)) return { x, y };
        for (let i = 1; i <= 8; i += 1) {
            const t = 1 - i * 0.1;
            const nx = fallbackX + (x - fallbackX) * t;
            const ny = fallbackY + (y - fallbackY) * t;
            if (!blocked(nx, ny, soft)) return { x: nx, y: ny };
        }
        return { x: fallbackX, y: fallbackY };
    }

    /**
     * Zoom on the player and foe, then they step apart so a board can fit
     * between them. Surroundings stay on-screen — the duel never leaves the map.
     */
    function beginDuel({ foeId, separation = 3.5, zoomMult = 1.9 } = {}) {
        const foe = world.actors.find(actor => actor.id === foeId) || null;
        const heroFrom = { x: world.player.x, y: world.player.y };
        const foeFrom = foe
            ? { x: foe.x, y: foe.y }
            : { x: heroFrom.x + 1.4, y: heroFrom.y };
        let dx = foeFrom.x - heroFrom.x;
        let dy = foeFrom.y - heroFrom.y;
        let length = Math.hypot(dx, dy);
        if (length < 0.15) {
            dx = 1;
            dy = 0;
            length = 1;
        } else {
            dx /= length;
            dy /= length;
        }
        const center = {
            x: (heroFrom.x + foeFrom.x) / 2,
            y: (heroFrom.y + foeFrom.y) / 2
        };
        const half = separation / 2;
        const heroTo = walkablePoint(
            center.x - dx * half,
            center.y - dy * half,
            heroFrom.x,
            heroFrom.y
        );
        const foeTo = walkablePoint(
            center.x + dx * half,
            center.y + dy * half,
            foeFrom.x,
            foeFrom.y
        );
        const gap = Math.hypot(foeTo.x - heroTo.x, foeTo.y - heroTo.y) || separation;
        world.player.facing = dx >= 0 ? 1 : -1;
        if (foe) foe.facing = dx >= 0 ? 'left' : 'right';
        world.duel = {
            foeId: foe?.id || null,
            center,
            gap,
            progress: 0,
            zoomFrom: world.zoom,
            zoomTo: world.baseZoom * zoomMult,
            heroFrom,
            heroTo,
            foeFrom,
            foeTo,
            hero: { ...heroFrom },
            foe: { ...foeFrom }
        };
        centerCamera(false);
        return true;
    }

    function setDuelProgress(t) {
        const duel = world.duel;
        if (!duel) return;
        const clamped = Math.min(1, Math.max(0, t));
        duel.progress = clamped;
        // Fighters finish stepping back before the books open.
        const stepT = easeInOut(Math.min(1, clamped / 0.42));
        duel.hero.x = duel.heroFrom.x + (duel.heroTo.x - duel.heroFrom.x) * stepT;
        duel.hero.y = duel.heroFrom.y + (duel.heroTo.y - duel.heroFrom.y) * stepT;
        duel.foe.x = duel.foeFrom.x + (duel.foeTo.x - duel.foeFrom.x) * stepT;
        duel.foe.y = duel.foeFrom.y + (duel.foeTo.y - duel.foeFrom.y) * stepT;
        world.player.x = duel.hero.x;
        world.player.y = duel.hero.y;
        const foe = duel.foeId
            ? world.actors.find(actor => actor.id === duel.foeId)
            : null;
        if (foe) {
            foe.x = duel.foe.x;
            foe.y = duel.foe.y;
        }
        if (stepT < 1) {
            world.player.moving = true;
            world.player.frame = Math.floor(stepT * 10) % Math.max(1, assets.frameCount('sprite-player'));
        } else {
            world.player.moving = false;
            world.player.frame = 0;
        }
        const zoomT = easeInOut(Math.min(1, clamped / 0.55));
        world.zoom = duel.zoomFrom + (duel.zoomTo - duel.zoomFrom) * zoomT;
        if (world.viewWidth) {
            world.stageWidth = world.viewWidth / world.zoom;
            world.stageHeight = world.viewHeight / world.zoom;
        }
    }

    function endDuel() {
        if (!world.duel) return;
        world.duel = null;
        world.zoom = world.baseZoom;
        world.player.moving = false;
        world.player.frame = 0;
        if (world.viewWidth) {
            world.stageWidth = world.viewWidth / world.zoom;
            world.stageHeight = world.viewHeight / world.zoom;
        }
        rebuildSolids();
        centerCamera(true);
    }

    function removeActor(actorId) {
        world.actors = world.actors.filter(actor => actor.id !== actorId);
        rebuildSolids();
    }

    /* -------------------------------------------------- movement ---- */

    function cellSolid(tx, ty, { ignoreActors = false } = {}) {
        const map = world.map;
        if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return true;
        if (ignoreActors) {
            const tile = GROUND_TILES[map.rows[ty][tx]];
            if (tile?.solid) return true;
            return world.objects.some(object => (
                object.solid
                && tx >= object.x && tx < object.x + object.w
                && ty >= object.y && ty < object.y + object.h
            ));
        }
        return Boolean(world.solid[ty][tx]);
    }

    function blocked(x, y, options) {
        const left = Math.floor(x - BODY_HALF_WIDTH);
        const right = Math.floor(x + BODY_HALF_WIDTH);
        const top = Math.floor(y - BODY_HALF_DEPTH);
        const bottom = Math.floor(y + BODY_HALF_DEPTH);
        for (let ty = top; ty <= bottom; ty += 1) {
            for (let tx = left; tx <= right; tx += 1) {
                if (cellSolid(tx, ty, options)) return true;
            }
        }
        return false;
    }

    function movePlayer(dx, dy) {
        const player = world.player;
        if (dx) {
            const next = player.x + dx;
            if (!blocked(next, player.y)) player.x = next;
        }
        if (dy) {
            const next = player.y + dy;
            if (!blocked(player.x, next)) player.y = next;
        }
    }

    /**
     * Walk a companion toward the player, trailing a step or two behind.
     * Returns true while they are actually moving so the walk cycle plays.
     */
    function stepFollower(actor, delta) {
        const trail = actor.follows === true ? 1.5 : Number(actor.follows) || 1.5;
        const dx = world.player.x - actor.x;
        const dy = world.player.y - actor.y;
        const distance = Math.hypot(dx, dy);
        if (distance <= trail) {
            actor.moving = false;
            // Turn to face whoever they are walking with.
            if (Math.abs(dx) > 0.25) actor.facing = dx < 0 ? 'left' : 'right';
            return false;
        }
        // Teleport back if the player got far ahead (doors, cutscene travel).
        if (distance > 9) {
            actor.x = world.player.x - Math.sign(dx || 1) * trail;
            actor.y = world.player.y;
            actor.moving = false;
            return false;
        }
        const speed = WALK_SPEED * (distance > trail * 2.4 ? 1.08 : 0.86);
        const stepX = (dx / distance) * speed * delta;
        const stepY = (dy / distance) * speed * delta;
        const soft = { ignoreActors: true };
        if (stepX && !blocked(actor.x + stepX, actor.y, soft)) actor.x += stepX;
        if (stepY && !blocked(actor.x, actor.y + stepY, soft)) actor.y += stepY;
        if (Math.abs(dx) > 0.15) actor.facing = dx < 0 ? 'left' : 'right';
        actor.moving = true;
        return true;
    }

    function readInput() {
        const keys = world.keys;
        let dx = 0;
        let dy = 0;
        if (keys.has('arrowleft') || keys.has('a')) dx -= 1;
        if (keys.has('arrowright') || keys.has('d')) dx += 1;
        if (keys.has('arrowup') || keys.has('w')) dy -= 1;
        if (keys.has('arrowdown') || keys.has('s')) dy += 1;
        if (dx && dy) {
            const inverse = Math.SQRT1_2;
            dx *= inverse;
            dy *= inverse;
        }
        return { dx, dy };
    }

    /* ------------------------------------------------ interaction --- */

    function distanceTo(x, y) {
        return Math.hypot(x - world.player.x, y - world.player.y);
    }

    function findFocus() {
        let best = null;
        let bestDistance = INTERACT_RANGE;

        // Anything barring the way takes priority and reaches further.
        let hostile = null;
        let hostileDistance = Infinity;
        world.actors.forEach(actor => {
            if (!actor.blocks) return;
            const distance = distanceTo(actor.x, actor.y);
            if (distance > hostileRange(actor)) return;
            if (distance < hostileDistance) {
                hostileDistance = distance;
                hostile = {
                    kind: 'actor', id: actor.id, label: actor.label || null,
                    x: actor.x, y: actor.y, blocks: true, distance
                };
            }
        });
        if (hostile) return hostile;

        world.actors.forEach(actor => {
            // Companions stand at your shoulder constantly; nudge them down the
            // priority list so they cannot smother the NPC you walked up to.
            const distance = distanceTo(actor.x, actor.y) + (actor.follows ? 0.4 : 0);
            if (distance < bestDistance) {
                bestDistance = distance;
                best = {
                    kind: 'actor', id: actor.id, label: actor.label || null,
                    x: actor.x, y: actor.y, blocks: false, distance
                };
            }
        });

        world.objects.forEach(object => {
            if (!object.interact) return;
            const cx = object.x + object.w / 2;
            // Short props (graves, desks) are easier to reach from their centre
            // than from their south edge, which can sit past a wall or river.
            const cy = object.h <= 1
                ? object.y + object.h * 0.5
                : object.y + object.h;
            const distance = distanceTo(cx, cy);
            if (distance < bestDistance) {
                bestDistance = distance;
                best = { kind: 'object', id: object.interact, label: object.label || null, x: cx, y: cy };
            }
        });

        return best;
    }

    function checkExits() {
        const px = Math.floor(world.player.x);
        const py = Math.floor(world.player.y);
        const exit = world.map.exits.find(item =>
            px >= item.x && px < item.x + item.w && py >= item.y && py < item.y + item.h);
        if (exit) onExit?.(exit);
    }

    /* ----------------------------------------------------- render --- */

    function resize() {
        const rect = canvas.getBoundingClientRect();
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        // The canvas can measure zero if the screen is still transitioning in.
        const width = Math.max(320, Math.round(rect.width || window.innerWidth));
        const height = Math.max(240, Math.round(rect.height || window.innerHeight));
        if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
            canvas.width = Math.round(width * ratio);
            canvas.height = Math.round(height * ratio);
        }
        world.viewWidth = width;
        world.viewHeight = height;
        world.stageWidth = width / world.zoom;
        world.stageHeight = height / world.zoom;
        world.ratio = ratio;
    }

    function centerCamera(immediate = false) {
        const map = world.map;
        const worldWidth = map.width * TILE_SIZE;
        const worldHeight = map.height * TILE_SIZE;
        const focusX = world.duel ? world.duel.center.x : world.player.x;
        const focusY = world.duel ? world.duel.center.y : world.player.y;
        const targetX = focusX * TILE_SIZE - world.stageWidth / 2;
        const targetY = focusY * TILE_SIZE - world.stageHeight / 2;
        // Maps smaller than the stage sit centred instead of pinned top-left.
        const clampedX = worldWidth <= world.stageWidth
            ? (worldWidth - world.stageWidth) / 2
            : Math.min(Math.max(targetX, 0), worldWidth - world.stageWidth);
        const clampedY = worldHeight <= world.stageHeight
            ? (worldHeight - world.stageHeight) / 2
            : Math.min(Math.max(targetY, 0), worldHeight - world.stageHeight);
        if (immediate) {
            world.camera.x = clampedX;
            world.camera.y = clampedY;
            return;
        }
        const lerp = world.duel ? 0.12 : 0.16;
        world.camera.x += (clampedX - world.camera.x) * lerp;
        world.camera.y += (clampedY - world.camera.y) * lerp;
    }

    function drawGround() {
        const map = world.map;
        const startX = Math.max(0, Math.floor(world.camera.x / TILE_SIZE));
        const startY = Math.max(0, Math.floor(world.camera.y / TILE_SIZE));
        const endX = Math.min(map.width - 1, Math.ceil((world.camera.x + world.stageWidth) / TILE_SIZE));
        const endY = Math.min(map.height - 1, Math.ceil((world.camera.y + world.stageHeight) / TILE_SIZE));
        for (let y = startY; y <= endY; y += 1) {
            const row = map.rows[y];
            for (let x = startX; x <= endX; x += 1) {
                const tile = GROUND_TILES[row[x]] || GROUND_TILES.g;
                const image = assets.groundImage(tile.asset, x, y);
                if (!image) continue;
                ctx.drawImage(
                    image,
                    Math.round(x * TILE_SIZE - world.camera.x),
                    Math.round(y * TILE_SIZE - world.camera.y),
                    TILE_SIZE + 1,
                    TILE_SIZE + 1
                );
            }
        }
    }

    function drawSprite(image, centerX, baseY, drawWidth) {
        if (!image) return;
        const drawHeight = drawWidth * (image.height / image.width);
        ctx.drawImage(
            image,
            Math.round(centerX - drawWidth / 2 - world.camera.x),
            Math.round(baseY - drawHeight - world.camera.y),
            Math.round(drawWidth),
            Math.round(drawHeight)
        );
    }

    function drawActorSprite(actor, image, centerX, baseY, drawWidth) {
        const frames = assets.frameCount(actor.sprite);
        const frameWidth = image.width / frames;
        const drawHeight = drawWidth * (image.height / frameWidth);
        const screenX = centerX - drawWidth / 2 - world.camera.x;
        const screenY = baseY - drawHeight - world.camera.y;
        ctx.save();
        if (actor.facingSign === -1) {
            ctx.translate(screenX + drawWidth, screenY);
            ctx.scale(-1, 1);
            ctx.drawImage(image, actor.frame * frameWidth, 0, frameWidth, image.height,
                0, 0, drawWidth, drawHeight);
        } else {
            ctx.drawImage(image, actor.frame * frameWidth, 0, frameWidth, image.height,
                Math.round(screenX), Math.round(screenY), Math.round(drawWidth), Math.round(drawHeight));
        }
        ctx.restore();
    }

    /** Decals such as rugs lie on the floor, so they skip depth sorting. */
    function drawFlats() {
        world.objects.forEach(object => {
            if (!object.flat) return;
            const image = object.v == null
                ? assets.get(object.asset)
                : assets.variant(object.asset, object.v);
            if (!image) return;
            ctx.drawImage(
                image,
                Math.round(object.x * TILE_SIZE - world.camera.x),
                Math.round(object.y * TILE_SIZE - world.camera.y),
                Math.round(object.w * TILE_SIZE),
                Math.round(object.h * TILE_SIZE)
            );
        });
    }

    function drawRenderables() {
        const left = world.camera.x / TILE_SIZE - 4;
        const right = (world.camera.x + world.stageWidth) / TILE_SIZE + 4;
        const top = world.camera.y / TILE_SIZE - 8;
        const bottom = (world.camera.y + world.stageHeight) / TILE_SIZE + 4;

        const batch = [];
        world.objects.forEach(object => {
            if (object.flat) return;
            if (object.x + object.w < left || object.x > right) return;
            if (object.baseY < top || object.y > bottom) return;
            batch.push({ sort: object.baseY, object });
        });
        world.actors.forEach(actor => {
            if (actor.x < left || actor.x > right || actor.y < top || actor.y > bottom) return;
            batch.push({ sort: actor.y, actor });
        });
        batch.push({ sort: world.player.y, player: true });
        batch.sort((a, b) => a.sort - b.sort);

        batch.forEach(entry => {
            if (entry.object) {
                const object = entry.object;
                const image = object.v == null
                    ? assets.get(object.asset)
                    : assets.variant(object.asset, object.v);
                const drawWidth = object.w * TILE_SIZE * spriteScale(object);
                drawSprite(
                    image,
                    (object.x + object.w / 2) * TILE_SIZE,
                    (object.y + object.h) * TILE_SIZE + (object.dy || 0),
                    drawWidth
                );
                return;
            }
            if (entry.actor) {
                const actor = entry.actor;
                const image = assets.get(actor.sprite);
                if (!image) return;
                drawActorSprite(actor, image, actor.x * TILE_SIZE, (actor.y + 0.4) * TILE_SIZE, TILE_SIZE * 1.45);
                return;
            }
            const player = world.player;
            const image = assets.get('sprite-player');
            if (!image) return;
            drawActorSprite(
                { sprite: 'sprite-player', frame: player.frame, facingSign: player.facing },
                image,
                player.x * TILE_SIZE,
                (player.y + 0.4) * TILE_SIZE,
                TILE_SIZE * 1.5
            );
        });
    }

    function drawAmbience(time) {
        const ambience = AMBIENCE[world.map.ambience] || AMBIENCE.dusk;
        ctx.save();
        ctx.fillStyle = ambience.motes;
        world.motes.forEach(mote => {
            const x = mote.x * TILE_SIZE - world.camera.x + Math.sin(time * mote.speed + mote.sway) * 14;
            const y = ((mote.y - time * mote.drift) % world.map.height + world.map.height) % world.map.height
                * TILE_SIZE - world.camera.y;
            if (x < -20 || y < -20 || x > world.stageWidth + 20 || y > world.stageHeight + 20) return;
            ctx.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 1.7 + mote.sway));
            ctx.fillRect(x, y, mote.size, mote.size);
        });
        ctx.restore();

        const stageW = world.stageWidth;
        const stageH = world.stageHeight;
        ctx.fillStyle = ambience.tint;
        ctx.fillRect(0, 0, stageW, stageH);

        const vignette = ctx.createRadialGradient(
            stageW / 2, stageH / 2, Math.min(stageW, stageH) * 0.3,
            stageW / 2, stageH / 2, Math.max(stageW, stageH) * 0.78
        );
        vignette.addColorStop(0, 'rgba(0,0,0,0)');
        vignette.addColorStop(1, `rgba(12, 8, 6, ${ambience.vignette})`);
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, stageW, stageH);
    }


    function updatePrompt() {
        const focus = world.focus;
        if (!focus || world.paused) {
            prompt.classList.add('hidden');
            return;
        }
        prompt.classList.remove('hidden');
        prompt.textContent = focus.label ? `${focus.label} — press E` : 'Press E';
        const x = (focus.x * TILE_SIZE - world.camera.x) * world.zoom;
        const y = (focus.y * TILE_SIZE - world.camera.y - TILE_SIZE * 1.5) * world.zoom;
        prompt.style.setProperty('--px', `${Math.round(x)}px`);
        prompt.style.setProperty('--py', `${Math.round(y)}px`);
    }

    /* ------------------------------------------------------ loop ---- */

    function step(timestamp) {
        if (!world.running) return;
        const seconds = timestamp / 1000;
        const delta = Math.min(0.05, world.lastTime ? seconds - world.lastTime : 0.016);
        world.lastTime = seconds;

        resize();

        if (!world.paused) {
            const { dx, dy } = readInput();
            const player = world.player;
            player.moving = Boolean(dx || dy);
            if (player.moving) {
                movePlayer(dx * WALK_SPEED * delta, dy * WALK_SPEED * delta);
                if (dx) player.facing = dx < 0 ? -1 : 1;
                player.frameTime += delta;
                if (player.frameTime > 1 / FRAME_RATE) {
                    player.frameTime = 0;
                    player.frame = (player.frame + 1) % assets.frameCount('sprite-player');
                }
                checkExits();
            } else {
                player.frame = 0;
                player.frameTime = 0;
            }
            world.focus = findFocus();
            // Hostiles standing in the road pick the fight themselves.
            if (world.focus?.blocks && seconds > world.aggroUntil) {
                world.aggroUntil = seconds + 1.5;
                onInteract?.(world.focus);
            }
        }

        // Companions walk the road with you; everyone else breathes in place.
        world.actors.forEach(actor => {
            const walking = !world.paused && !world.duel && actor.follows
                ? stepFollower(actor, delta)
                : false;
            actor.frameTime += delta;
            const period = walking ? 1 / FRAME_RATE : (actor.wander ? 0.9 : 1.8);
            if (actor.frameTime > period) {
                actor.frameTime = 0;
                actor.frame = (actor.frame + 1) % assets.frameCount(actor.sprite);
            }
            if (!walking && !actor.follows) actor.moving = false;
            actor.facingSign = actor.facing === 'left' ? -1 : 1;
        });

        if (battlePainter?.active) battlePainter.update(delta);
        centerCamera();

        // Decay screen shake and park the offset on the camera so the board
        // (which projects from the same camera) hitchs with the world.
        let shakeX = 0;
        let shakeY = 0;
        if (world.shake.remaining > 0) {
            const t = world.shake.remaining / Math.max(0.001, world.shake.duration);
            // Slow early decay so the opening punch stays heavy before settling.
            const mag = world.shake.intensity * Math.pow(t, 0.55);
            // Bias horizontal for a ground-quake feel; add a short vertical kick.
            shakeX = (Math.random() * 2 - 1) * mag;
            shakeY = (Math.random() * 2 - 1) * mag * 0.55;
            world.shake.remaining = Math.max(0, world.shake.remaining - delta);
            world.camera.x += shakeX;
            world.camera.y += shakeY;
        }

        ctx.save();
        const scale = world.ratio * world.zoom;
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.clearRect(0, 0, world.stageWidth, world.stageHeight);
        drawGround();
        drawFlats();
        drawRenderables();
        drawAmbience(seconds);
        battlePainter?.draw?.(ctx);
        ctx.restore();

        if (shakeX || shakeY) {
            world.camera.x -= shakeX;
            world.camera.y -= shakeY;
        }

        updatePrompt();
        world.raf = requestAnimationFrame(step);
    }

    /* ---------------------------------------------------- events ---- */

    function onKeyDown(event) {
        const key = event.key.toLowerCase();
        if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
        world.keys.add(key);
        if ((key === 'e' || key === 'enter') && !world.paused && world.focus) {
            onInteract?.(world.focus);
        }
    }

    function onKeyUp(event) {
        world.keys.delete(event.key.toLowerCase());
    }

    function onBlur() {
        world.keys.clear();
    }

    return {
        world,
        canvas,
        get duel() {
            return world.duel;
        },
        load,
        removeActor,
        syncVisibility,
        beginDuel,
        setDuelProgress,
        endDuel,

        /** Hitch the camera; intensity is in stage pixels, duration in seconds. */
        shake(intensity = 10, duration = 0.4) {
            world.shake.intensity = intensity;
            world.shake.duration = duration;
            world.shake.remaining = duration;
        },

        setBattleStage(stage) {
            battlePainter = stage;
        },

        start() {
            if (world.running) return;
            world.running = true;
            world.lastTime = 0;
            window.addEventListener('keydown', onKeyDown);
            window.addEventListener('keyup', onKeyUp);
            window.addEventListener('blur', onBlur);
            window.addEventListener('chess:story-domain', onStoryDomain);
            window.addEventListener('chess:story-technique', onStoryTechnique);
            world.raf = requestAnimationFrame(step);
        },

        stop() {
            world.running = false;
            cancelAnimationFrame(world.raf);
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
            window.removeEventListener('blur', onBlur);
            window.removeEventListener('chess:story-domain', onStoryDomain);
            window.removeEventListener('chess:story-technique', onStoryTechnique);
            world.keys.clear();
            prompt.classList.add('hidden');
        },

        setPaused(value) {
            world.paused = value;
            if (value) {
                world.keys.clear();
                world.focus = null;
                prompt.classList.add('hidden');
            }
        },

        get position() {
            return { x: world.player.x, y: world.player.y };
        },

        setPosition(x, y) {
            world.player.x = x;
            world.player.y = y;
            centerCamera(true);
        },

        /** Backs the player off after a lost duel so the fight does not retrigger. */
        pushAwayFrom(x, y, distance = 1.8) {
            const dx = world.player.x - x;
            const dy = world.player.y - y;
            const length = Math.hypot(dx, dy) || 1;
            for (let scale = distance; scale > 0.2; scale -= 0.3) {
                const stepX = (dx / length) * scale;
                const stepY = (dy / length) * scale;
                if (!blocked(world.player.x + stepX, world.player.y + stepY)) {
                    world.player.x += stepX;
                    world.player.y += stepY;
                    break;
                }
            }
            world.aggroUntil = performance.now() / 1000 + 2.5;
            centerCamera(true);
        },

        suppressAggro(seconds = 2) {
            world.aggroUntil = performance.now() / 1000 + seconds;
        },

        get mapName() {
            return world.map?.name || '';
        },

        get map() {
            return world.map;
        }
    };
}
