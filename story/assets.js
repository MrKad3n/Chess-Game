/**
 * Story-mode asset registry.
 *
 * Each entry names an optional hand-painted PNG under /assets. When the file is
 * present it is used; when it is missing the matching procedural painter runs
 * instead, so the chapter renders identically in either case.
 */

import { paintActorSheet, paintGround, paintPortrait, paintProp, paintScene } from './painter.js';

const ground = (name, kind) => ({
    id: `tile-${name}`, kind, group: 'ground', file: `assets/tile-${name}.png`,
    make: seed => paintGround(kind, 128, seed)
});
const prop = (name, kind) => ({
    id: `prop-${name}`, kind, group: 'prop', file: `assets/prop-${name}.png`,
    make: seed => paintProp(kind, seed)
});
const structure = (name, kind) => ({
    id: `building-${name}`, kind, group: 'prop', file: `assets/building-${name}.png`,
    make: seed => paintProp(kind, seed)
});
const actor = (name, kind) => ({
    id: `sprite-${name}`, kind, group: 'actor', file: `assets/sprite-${name}.png`, frames: 4,
    make: seed => paintActorSheet(kind, 4, seed)
});
const portrait = (name, kind) => ({
    id: `portrait-${name}`, kind, group: 'portrait', file: `assets/portrait-${name}.png`,
    // A single painted figure doubles as its own portrait, so one PNG per
    // character is enough; a dedicated portrait file still wins if present.
    alt: `assets/sprite-${name}.png`,
    make: seed => paintPortrait(kind, 256, seed)
});
const scene = (name, kind) => ({
    id: `scene-${name}`, kind, group: 'scene', file: `assets/scene-${name}.png`,
    make: seed => paintScene(kind, 960, 540, seed)
});

export const MANIFEST = [
    ground('grass', 'grass'),
    ground('forest', 'forest'),
    ground('wheat', 'wheat'),
    ground('path', 'path'),
    ground('cobble', 'cobble'),
    ground('water', 'water'),
    ground('dungeon', 'dungeon'),
    ground('wall', 'wall'),
    ground('plank', 'plank'),
    ground('rubble', 'rubble'),
    ground('boards', 'boards'),
    ground('flagstone', 'flagstone'),

    prop('oak', 'oak'),
    prop('pine', 'pine'),
    prop('well', 'well'),
    prop('stall', 'stall'),
    prop('ruin', 'ruin'),
    prop('brazier', 'brazier'),
    prop('grave', 'grave'),
    prop('shrine', 'shrine'),
    prop('rack', 'rack'),
    prop('table', 'table'),
    prop('banner', 'banner'),
    prop('statue', 'statue'),
    prop('fountain', 'fountain'),
    prop('stoneboard', 'stoneboard'),
    prop('lectern', 'lectern'),

    prop('bed', 'bed'),
    prop('hearth', 'hearth'),
    prop('chest', 'chest'),
    prop('shelf', 'shelf'),
    prop('barrel', 'barrel'),
    prop('anvil', 'anvil'),
    prop('oven', 'oven'),
    prop('counter', 'counter'),
    prop('workbench', 'workbench'),
    prop('altar', 'altar'),
    prop('pew', 'pew'),
    prop('desk', 'desk'),
    prop('rug', 'rug'),
    prop('painting', 'painting'),
    prop('candles', 'candles'),
    prop('noticeboard', 'noticeboard'),
    prop('crate', 'crate'),
    prop('stool', 'stool'),

    prop('milestone', 'milestone'),
    prop('wagon', 'wagon'),
    prop('windmill', 'windmill'),
    prop('flowers', 'flowers'),
    prop('signpost', 'signpost'),
    prop('minecart', 'minecart'),
    prop('crane', 'crane'),
    prop('bell', 'bell'),
    prop('scaffold', 'scaffold'),
    prop('campfire', 'campfire'),
    prop('stump', 'stump'),
    prop('boulder', 'boulder'),
    prop('tent', 'tent'),
    prop('blackboard', 'blackboard'),
    prop('minemouth', 'minemouth'),

    structure('house', 'house'),
    structure('keep', 'keep'),
    structure('chapel', 'chapel'),
    structure('forge', 'forge'),
    structure('bakery', 'bakery'),
    structure('toyshop', 'toyshop'),
    structure('watchtower', 'watchtower'),
    structure('inn', 'inn'),
    structure('gate', 'gate'),

    actor('player', 'player'),
    actor('edgar', 'edgar'),
    actor('maria', 'maria'),
    actor('owen', 'owen'),
    actor('priest', 'priest'),
    actor('guard', 'guard'),
    actor('child', 'child'),
    actor('bandit', 'bandit'),
    actor('construct', 'construct'),
    actor('elias', 'elias'),
    actor('magnus', 'magnus'),
    actor('elric', 'elric'),
    actor('emma', 'emma'),
    actor('harold', 'harold'),
    actor('selene', 'selene'),
    actor('harper', 'harper'),
    actor('worker', 'worker'),
    actor('traveler', 'traveler'),
    actor('miner', 'miner'),
    actor('roland', 'roland'),
    actor('wolf', 'wolf'),
    actor('helena', 'helena'),
    actor('lucas', 'lucas'),
    actor('aria', 'aria'),
    actor('gideon', 'gideon'),
    actor('rowan', 'rowan'),
    actor('iris', 'iris'),
    actor('student', 'student'),
    actor('messenger', 'messenger'),

    portrait('player', 'player'),
    portrait('edgar', 'edgar'),
    portrait('maria', 'maria'),
    portrait('owen', 'owen'),
    portrait('priest', 'priest'),
    portrait('guard', 'guard'),
    portrait('child', 'child'),
    portrait('bandit', 'bandit'),
    portrait('construct', 'construct'),
    portrait('elias', 'elias'),
    portrait('magnus', 'magnus'),
    portrait('elric', 'elric'),
    portrait('emma', 'emma'),
    portrait('harold', 'harold'),
    portrait('selene', 'selene'),
    portrait('harper', 'harper'),
    portrait('worker', 'worker'),
    portrait('traveler', 'traveler'),
    portrait('miner', 'miner'),
    portrait('roland', 'roland'),
    portrait('wolf', 'wolf'),
    portrait('helena', 'helena'),
    portrait('lucas', 'lucas'),
    portrait('aria', 'aria'),
    portrait('gideon', 'gideon'),
    portrait('rowan', 'rowan'),
    portrait('iris', 'iris'),
    portrait('student', 'student'),
    portrait('messenger', 'messenger'),

    scene('gambit-memory', 'gambit-memory'),
    scene('whitehaven-dawn', 'whitehaven-dawn'),
    scene('watchtower-approach', 'watchtower-approach'),
    scene('elias-fall', 'elias-fall'),
    scene('magnus-arrival', 'magnus-arrival'),
    scene('whitehaven-farewell', 'whitehaven-farewell'),
    scene('kings-road', 'kings-road'),
    scene('broken-bridge', 'broken-bridge'),
    scene('ashwood-mist', 'ashwood-mist'),
    scene('sealed-chamber', 'sealed-chamber'),
    scene('kingsreach', 'kingsreach'),
    scene('academy-gates', 'academy-gates'),
    scene('academy-arena', 'academy-arena'),
    scene('domain-garden', 'domain-garden'),
    scene('festival-night', 'festival-night'),
    scene('expedition-rain', 'expedition-rain'),
    scene('gideon-tower', 'gideon-tower')
];

const LOAD_TIMEOUT_MS = 6000;

function loadImage(source) {
    return new Promise(resolve => {
        const image = new Image();
        let settled = false;
        const finish = value => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve(value);
        };
        const timer = setTimeout(() => finish(null), LOAD_TIMEOUT_MS);
        image.onload = () => finish(image.naturalWidth ? image : null);
        image.onerror = () => finish(null);
        image.src = source;
    });
}

const GROUND_VARIANTS = 3;

class AssetLibrary {
    constructor() {
        this.entries = new Map(MANIFEST.map(entry => [entry.id, entry]));
        this.images = new Map();
        this.sources = new Map();
        this.variants = new Map();
        this.frames = new Map();
        this.ready = null;
    }

    /**
     * Actor art may arrive either as a horizontal walk sheet or as a single
     * painted figure. A sheet is much wider than it is tall, so the aspect
     * ratio tells the two apart and a one-image drop-in still renders.
     */
    resolveFrames(entry, image) {
        const declared = entry.frames || 1;
        if (declared <= 1 || !image?.height) return 1;
        return image.width / image.height >= 2.4 ? declared : 1;
    }

    load(onProgress) {
        if (this.ready) return this.ready;
        let done = 0;
        const total = MANIFEST.length;
        this.ready = Promise.all(MANIFEST.map(async entry => {
            let painted = await loadImage(entry.file);
            if (!painted && entry.alt) {
                const shared = await loadImage(entry.alt);
                // Only borrow art that is not a wide multi-frame sheet.
                if (shared && shared.width / shared.height < 1.6) painted = shared;
            }
            if (painted) {
                this.images.set(entry.id, painted);
                this.sources.set(entry.id, 'png');
                this.frames.set(entry.id, this.resolveFrames(entry, painted));
            } else {
                this.images.set(entry.id, entry.make(entry.id.length));
                this.sources.set(entry.id, 'painted');
            }
            done += 1;
            onProgress?.(done, total);
        })).then(() => this);
        return this.ready;
    }

    get(id) {
        const cached = this.images.get(id);
        if (cached) return cached;
        const entry = this.entries.get(id);
        if (!entry) return null;
        const made = entry.make(entry.id.length);
        this.images.set(id, made);
        this.sources.set(id, 'painted');
        return made;
    }

    /** Lazily painted alternates for an asset, used to break up repetition. */
    variant(assetId, index) {
        if (this.sources.get(assetId) === 'png') return this.images.get(assetId);
        const entry = this.entries.get(assetId);
        if (!entry) return null;
        let set = this.variants.get(assetId);
        if (!set) {
            set = [];
            this.variants.set(assetId, set);
        }
        const slot = ((index % GROUND_VARIANTS) + GROUND_VARIANTS) % GROUND_VARIANTS;
        if (!set[slot]) set[slot] = entry.make(slot * 977 + assetId.length);
        return set[slot];
    }

    /**
     * Ground lookup with anti-repetition. A hand-painted PNG is used as-is;
     * procedural ground shuffles a few variants across the grid so large fields
     * do not read as an obvious tiling pattern.
     */
    groundImage(assetId, x, y) {
        const hash = (Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663)) >>> 0;
        return this.variant(assetId, hash);
    }

    /** Frame width for a horizontal sprite sheet, whatever its source resolution. */
    frameWidth(id) {
        const image = this.get(id);
        if (!image) return 0;
        return image.width / this.frameCount(id);
    }

    frameCount(id) {
        return this.frames.get(id) || this.entries.get(id)?.frames || 1;
    }
}

export const assets = new AssetLibrary();
