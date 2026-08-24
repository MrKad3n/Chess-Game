/**
 * Tile maps for Act I.
 *
 * Maps are built in code rather than hand-typed ASCII so row widths can never
 * drift and so scattered detail (treelines, rubble) stays deterministic.
 */

import { makeRng } from './painter.js';

export const TILE_SIZE = 64;

export const GROUND_TILES = Object.freeze({
    g: { asset: 'tile-grass', kind: 'grass' },
    f: { asset: 'tile-forest', kind: 'forest' },
    h: { asset: 'tile-wheat', kind: 'wheat' },
    p: { asset: 'tile-path', kind: 'path' },
    c: { asset: 'tile-cobble', kind: 'cobble' },
    w: { asset: 'tile-water', kind: 'water', solid: true },
    d: { asset: 'tile-dungeon', kind: 'dungeon' },
    s: { asset: 'tile-wall', kind: 'wall', solid: true },
    k: { asset: 'tile-plank', kind: 'plank' },
    r: { asset: 'tile-rubble', kind: 'rubble' },
    b: { asset: 'tile-boards', kind: 'boards' },
    t: { asset: 'tile-flagstone', kind: 'flagstone' }
});

class MapGrid {
    constructor(width, height, fill = 'g') {
        this.width = width;
        this.height = height;
        this.cells = Array.from({ length: height }, () => new Array(width).fill(fill));
    }

    inside(x, y) {
        return x >= 0 && y >= 0 && x < this.width && y < this.height;
    }

    set(x, y, char) {
        if (this.inside(x, y)) this.cells[y][x] = char;
    }

    get(x, y) {
        return this.inside(x, y) ? this.cells[y][x] : null;
    }

    /** Inclusive rectangle fill. */
    rect(x0, y0, x1, y1, char) {
        for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y += 1) {
            for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x += 1) {
                this.set(x, y, char);
            }
        }
    }

    rows() {
        return this.cells.map(row => row.join(''));
    }
}

function object(asset, x, y, width, height, extra = {}) {
    return { asset, x, y, w: width, h: height, solid: extra.solid !== false, ...extra };
}

/* ------------------------------------------------------------------ */
/* Whitehaven                                                          */
/* ------------------------------------------------------------------ */

function buildWhitehaven() {
    const width = 40;
    const height = 30;
    const grid = new MapGrid(width, height, 'g');
    const rng = makeRng(0x1a2b3c);

    grid.rect(0, 0, width - 1, 2, 'f');            // oak treeline to the north
    grid.rect(30, 4, 38, 10, 'h');                 // wheat, upper field
    grid.rect(30, 16, 38, 22, 'h');                // wheat, lower field
    grid.rect(0, 24, width - 1, 26, 'w');          // the slow river
    grid.rect(18, 0, 20, 23, 'p');                 // north road
    grid.rect(4, 12, 35, 13, 'p');                 // market road
    grid.rect(35, 11, 39, 14, 'c');                // east road out toward the gate
    grid.rect(14, 8, 26, 17, 'c');                 // market square
    grid.rect(18, 24, 20, 26, 'k');                // footbridge
    grid.rect(14, 27, 26, 29, 'g');                // chapel yard

    const objects = [
        object('building-keep', 5, 4, 6, 5, { id: 'white-keep', interact: 'enter-keep', label: 'The White Keep' }),
        object('building-bakery', 12, 5, 3, 3, { id: 'bakery', interact: 'enter-bakery', label: "Maria's Bakery" }),
        object('building-forge', 27, 9, 3, 3, { id: 'forge', interact: 'enter-forge', label: "Edgar's Forge" }),
        object('building-toyshop', 11, 18, 3, 3, { id: 'toyshop', interact: 'enter-toyshop', label: "Owen's Workshop" }),
        object('building-house', 4, 17, 3, 3, { id: 'player-house', interact: 'enter-home', label: 'Your House' }),
        object('building-house', 8, 20, 3, 3),
        object('building-house', 24, 19, 3, 3),
        object('building-house', 27, 18, 3, 3),
        object('building-house', 24, 4, 3, 3),
        // Kept clear of columns 18-20 so the footbridge lands on open ground.
        object('building-chapel', 13, 27, 4, 3, { id: 'chapel', interact: 'enter-chapel', label: 'Riverside Chapel' }),
        // East of the chapel door so the markers stay on open grass, not under trees.
        object('prop-grave', 21, 28, 2, 1, { id: 'graves', interact: 'graves', label: 'Two weathered markers', solid: false }),
        object('prop-well', 19, 15, 2, 2, { id: 'well', interact: 'well', label: 'Stone well' }),
        object('prop-stall', 15, 9, 2, 2, { id: 'stall-1', interact: 'market-stall', label: 'Market stall' }),
        object('prop-stall', 23, 9, 2, 2, { id: 'stall-2', interact: 'market-stall', label: 'Market stall' }),
        object('prop-stall', 15, 14, 2, 2, { id: 'stall-3', interact: 'market-stall', label: 'Market stall' }),
        object('prop-stall', 23, 14, 2, 2, { id: 'stall-4', interact: 'market-stall', label: 'Market stall' }),
        object('prop-brazier', 4, 9, 1, 1),
        object('prop-brazier', 11, 9, 1, 1),
        object('prop-banner', 12, 12, 1, 1, { solid: false, dy: -20 }),
        object('prop-banner', 27, 12, 1, 1, { solid: false, dy: -20 })
    ];

    const tree = (x, y) => object(
        rng() < 0.3 ? 'prop-pine' : 'prop-oak',
        x, y, 1, 1,
        { dy: 8, v: Math.floor(rng() * 3) }
    );

    // Treeline framing: north fringe with a gap for the road, plus the west edge.
    for (let x = 0; x < width; x += 1) {
        for (let y = 0; y < 3; y += 1) {
            if (x >= 17 && x <= 21) continue;
            if (rng() < 0.42) objects.push(tree(x, y));
        }
    }
    for (let y = 3; y < 24; y += 2) {
        if (rng() < 0.75) objects.push(tree(0, y));
        if (y > 10 && y < 16) continue;
        if (rng() < 0.4) objects.push(tree(38, y));
    }
    for (let x = 2; x < 38; x += 3) {
        if (x >= 14 && x <= 26) continue;
        if (rng() < 0.5) objects.push(tree(x, 28));
    }

    return {
        id: 'whitehaven',
        name: 'Whitehaven',
        subtitle: 'Seventeen years after the Gambit',
        ambience: 'dusk',
        width,
        height,
        rows: grid.rows(),
        objects,
        spawn: { x: 5.5, y: 20.6 },
        entrances: {
            default: { x: 5.5, y: 20.6 },
            'from-forest': { x: 19.5, y: 2.5 },
            home: { x: 5.5, y: 20.6 },
            // Street-side landings for each interior door.
            'home-door': { x: 5.5, y: 20.6 },
            'keep-door': { x: 8.5, y: 9.6 },
            'bakery-door': { x: 13.5, y: 8.6 },
            'forge-door': { x: 28.5, y: 12.6 },
            'toyshop-door': { x: 12.5, y: 21.6 },
            'chapel-door': { x: 17.5, y: 28.5 },
            'from-gate': { x: 37.5, y: 12.5 }
        },
        exits: [
            { x: 17, y: 0, w: 5, h: 1, to: 'forest', entrance: 'from-town', label: 'Whitehaven Forest' },
            {
                x: width - 1, y: 11, w: 1, h: 4,
                to: 'whitehaven-gate', entrance: 'from-town', label: 'Whitehaven Gate'
            }
        ],
        actors: [
            { id: 'owen', sprite: 'sprite-owen', x: 12.5, y: 22.5, facing: 'down' },
            // Children join the gate farewell while townsfolk-at-gate is set.
            {
                id: 'child-a', sprite: 'sprite-child', x: 11.2, y: 22.8, facing: 'right', wander: 1.2,
                unless: 'townsfolk-at-gate'
            },
            {
                id: 'child-b', sprite: 'sprite-child', x: 14.1, y: 22.6, facing: 'left', wander: 1.2,
                unless: 'townsfolk-at-gate'
            },
            { id: 'guard', sprite: 'sprite-guard', x: 7.5, y: 10.5, facing: 'down' }
        ]
    };
}

/* ------------------------------------------------------------------ */
/* Whitehaven Forest                                                   */
/* ------------------------------------------------------------------ */

function buildForest() {
    const width = 36;
    const height = 44;
    const grid = new MapGrid(width, height, 'f');
    const rng = makeRng(0x5f0e57);

    // A path that wanders north; every cell is recorded so nothing spawns on it.
    const pathCenters = new Array(height).fill(17);
    let center = 17;
    for (let y = height - 1; y >= 0; y -= 1) {
        pathCenters[y] = center;
        grid.rect(center - 1, y, center + 1, y, 'p');
        if (y % 4 === 0) {
            center += rng() < 0.5 ? -2 : 2;
            center = Math.max(6, Math.min(width - 7, center));
        }
    }

    // Both landmarks are anchored relative to the path so props can never
    // spawn on top of it, whichever way the path happened to wander.
    const clearingX = Math.max(1, pathCenters[21] - 7);
    const ruinsX = Math.min(width - 9, pathCenters[10] + 5);
    grid.rect(clearingX, 18, clearingX + 6, 24, 'g');
    grid.rect(ruinsX, 7, ruinsX + 8, 13, 'r');
    grid.rect(pathCenters[3] - 4, 0, pathCenters[3] + 4, 5, 'r');

    const nearPath = (x, y) => {
        for (let dy = -2; dy <= 2; dy += 1) {
            const row = y + dy;
            if (row < 0 || row >= height) continue;
            if (Math.abs(x - pathCenters[row]) <= 3) return true;
        }
        return false;
    };

    const towerX = pathCenters[3];
    const objects = [
        object('building-watchtower', towerX - 2, 0, 5, 4, {
            id: 'watchtower', label: 'The Forgotten Watchtower'
        }),
        object('prop-shrine', clearingX + 1, 19, 2, 2, {
            id: 'shrine', interact: 'forest-shrine', label: 'Abandoned shrine'
        }),
        object('prop-statue', clearingX + 3, 21, 1, 2, {
            id: 'statue', interact: 'forest-statue', label: 'Moss-covered statue'
        }),
        object('prop-ruin', ruinsX + 1, 8, 2, 2),
        object('prop-ruin', ruinsX + 5, 11, 2, 2),
        object('prop-statue', ruinsX + 3, 9, 1, 2, {
            id: 'ruin-statue', interact: 'forest-ruins', label: 'Broken staircase'
        }),
        object('prop-brazier', towerX - 3, 5, 1, 1),
        object('prop-brazier', towerX + 3, 5, 1, 1)
    ];

    for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
            if (nearPath(x, y)) continue;
            if (grid.get(x, y) === 'g' || grid.get(x, y) === 'r') continue;
            const edge = x < 2 || x > width - 3 || y > height - 3;
            if (rng() < (edge ? 0.8 : 0.26)) {
                objects.push(object(rng() < 0.35 ? 'prop-pine' : 'prop-oak', x, y, 1, 1, {
                    dy: 8,
                    v: Math.floor(rng() * 3)
                }));
            }
        }
    }

    return {
        id: 'forest',
        name: 'Whitehaven Forest',
        subtitle: 'Old oaks, older stones',
        ambience: 'forest',
        width,
        height,
        rows: grid.rows(),
        objects,
        spawn: { x: pathCenters[height - 2] + 0.5, y: height - 1.5 },
        entrances: {
            default: { x: pathCenters[height - 2] + 0.5, y: height - 1.5 },
            'from-town': { x: pathCenters[height - 2] + 0.5, y: height - 1.5 },
            'from-tower': { x: towerX + 0.5, y: 5.5 }
        },
        exits: [
            {
                x: pathCenters[height - 1] - 1, y: height - 1, w: 3, h: 1,
                to: 'whitehaven', entrance: 'from-forest', label: 'Whitehaven'
            },
            {
                x: towerX - 1, y: 4, w: 3, h: 1,
                to: 'watchtower', entrance: 'default', label: 'Forgotten Watchtower',
                requires: 'forest-cleared'
            }
        ],
        actors: [
            {
                id: 'bandit-scout', sprite: 'sprite-bandit',
                x: pathCenters[33] + 0.5, y: 33.5, facing: 'down', blocks: true
            },
            {
                // Row 18 sits mid-segment, so the block spans the full path width.
                id: 'bandit-brute', sprite: 'sprite-bandit',
                x: pathCenters[18] + 0.5, y: 18.5, facing: 'down', blocks: true
            }
        ]
    };
}

/* ------------------------------------------------------------------ */
/* Forgotten Watchtower                                                */
/* ------------------------------------------------------------------ */

function buildWatchtower() {
    const width = 30;
    const height = 32;
    const grid = new MapGrid(width, height, 's');
    const rng = makeRng(0xc0ffee);

    grid.rect(12, 26, 17, 30, 'd');   // entry hall
    grid.rect(13, 31, 16, 31, 'd');   // threshold back to the forest
    grid.rect(14, 18, 15, 25, 'd');   // lower corridor
    grid.rect(8, 12, 21, 17, 'd');    // muster hall
    grid.rect(3, 13, 7, 17, 'd');     // west barracks
    grid.rect(22, 13, 26, 17, 'd');   // east barracks
    grid.rect(14, 8, 15, 11, 'd');    // upper corridor
    grid.rect(8, 1, 21, 7, 'd');      // final chamber

    const objects = [
        object('prop-brazier', 12, 29, 1, 1),
        object('prop-brazier', 17, 29, 1, 1),
        object('prop-table', 9, 14, 2, 1, { id: 'carved-table', interact: 'carved-table', label: 'Chessboard carved into the table' }),
        object('prop-table', 19, 15, 2, 1),
        object('prop-rack', 3, 13, 2, 1, { id: 'weapon-rack', interact: 'weapon-rack', label: 'Old weapon rack' }),
        object('prop-rack', 25, 13, 1, 1),
        object('prop-banner', 8, 12, 1, 1, { solid: false, dy: -24 }),
        object('prop-banner', 21, 12, 1, 1, { solid: false, dy: -24 }),
        object('prop-banner', 9, 1, 1, 1, { solid: false, dy: -24 }),
        object('prop-banner', 20, 1, 1, 1, { solid: false, dy: -24 }),
        object('prop-brazier', 9, 6, 1, 1),
        object('prop-brazier', 20, 6, 1, 1),
        object('prop-ruin', 4, 16, 2, 1),
        object('prop-ruin', 24, 16, 2, 1)
    ];

    // Roots and rubble creeping through the flagstones.
    for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
            if (grid.get(x, y) !== 'd') continue;
            if (rng() < 0.07) grid.set(x, y, 'r');
        }
    }

    return {
        id: 'watchtower',
        name: 'The Forgotten Watchtower',
        subtitle: 'Built before the Gambit',
        ambience: 'dungeon',
        width,
        height,
        rows: grid.rows(),
        objects,
        spawn: { x: 14.5, y: 29.5 },
        entrances: {
            default: { x: 14.5, y: 29.5 }
        },
        exits: [
            { x: 13, y: 31, w: 4, h: 1, to: 'forest', entrance: 'from-tower', label: 'Leave the tower' }
        ],
        actors: [
            { id: 'construct-a', sprite: 'sprite-construct', x: 14.5, y: 21.5, facing: 'down', blocks: true },
            { id: 'construct-b', sprite: 'sprite-construct', x: 14.5, y: 10.5, facing: 'down', blocks: true },
            { id: 'elias', sprite: 'sprite-elias', x: 14.5, y: 3.5, facing: 'down', blocks: true }
        ]
    };
}

/* ------------------------------------------------------------------ */
/* Interiors                                                           */
/*                                                                     */
/* Every enterable building shares one shell: a walled room with a two  */
/* tile doorway in the south wall that leads back to the street. Only   */
/* the floor, furniture, and residents differ.                         */
/* ------------------------------------------------------------------ */

function interior({
    id,
    name,
    subtitle,
    width,
    height,
    floor = 'b',
    ambience = 'interior',
    zoom = 1.45,
    to = 'whitehaven',
    entrance,
    furnish = () => [],
    actors = []
}) {
    const grid = new MapGrid(width, height, floor);
    grid.rect(0, 0, width - 1, 1, 's');                    // back wall, two tiles deep
    grid.rect(0, 0, 0, height - 1, 's');
    grid.rect(width - 1, 0, width - 1, height - 1, 's');
    grid.rect(0, height - 1, width - 1, height - 1, 's');

    const doorX = Math.floor(width / 2) - 1;
    grid.rect(doorX, height - 1, doorX + 1, height - 1, floor);

    const objects = furnish({ width, height, doorX });
    const spawn = { x: doorX + 1, y: height - 2.5 };

    return {
        id,
        name,
        subtitle,
        ambience,
        zoom,
        width,
        height,
        rows: grid.rows(),
        objects,
        spawn,
        entrances: { default: spawn, door: spawn },
        exits: [
            { x: doorX, y: height - 1, w: 2, h: 1, to, entrance, label: 'Step outside' }
        ],
        actors
    };
}

function buildHomeInterior() {
    return interior({
        id: 'home-interior',
        name: 'Your House',
        subtitle: 'Small. Empty. Simple.',
        width: 13,
        height: 11,
        entrance: 'home-door',
        furnish: () => [
            object('prop-rug', 4, 6, 3, 2, { solid: false, flat: true }),
            object('prop-bed', 2, 3, 2, 1, { id: 'home-bed', interact: 'home-bed', label: 'Your bed' }),
            object('prop-hearth', 9, 2, 2, 2, { id: 'home-hearth', interact: 'home-hearth', label: 'The hearth' }),
            object('prop-desk', 4, 3, 2, 1, { id: 'home-journal', interact: 'home-journal', label: "Mother's journal" }),
            object('prop-table', 6, 6, 2, 1, { id: 'home-board', interact: 'home-board', label: "Father's unfinished board" }),
            object('prop-shelf', 1, 2, 1, 2, { id: 'home-photos', interact: 'home-photos', label: 'Family photographs' }),
            object('prop-chest', 11, 6, 1, 1, { id: 'home-chest', interact: 'home-chest', label: 'Storage chest' }),
            object('prop-painting', 7, 2, 1, 1, { id: 'home-portrait', interact: 'home-portrait', label: 'A painted portrait' }),
            object('prop-stool', 8, 7, 1, 1),
            object('prop-crate', 11, 3, 1, 1)
        ]
    });
}

function buildBakeryInterior() {
    return interior({
        id: 'bakery-interior',
        name: "Maria's Bakery",
        subtitle: 'Flour, heat, and everyone else’s business',
        width: 13,
        height: 10,
        entrance: 'bakery-door',
        furnish: () => [
            object('prop-oven', 1, 2, 2, 2, { id: 'bakery-oven', interact: 'bakery-oven', label: 'The great oven' }),
            object('prop-counter', 4, 6, 3, 1, { id: 'bakery-counter', interact: 'bakery-counter', label: 'Counter' }),
            object('prop-shelf', 9, 2, 1, 2, { id: 'bakery-shelf', interact: 'bakery-shelf', label: 'Cooling racks' }),
            object('prop-barrel', 11, 3, 1, 1, { id: 'bakery-flour', interact: 'bakery-flour', label: 'Flour barrels' }),
            object('prop-crate', 11, 5, 1, 1),
            object('prop-table', 6, 3, 2, 1),
            object('prop-stool', 4, 4, 1, 1),
            object('prop-painting', 8, 2, 1, 1)
        ],
        actors: [
            {
                id: 'maria', sprite: 'sprite-maria', x: 5.5, y: 4.6, facing: 'down',
                unless: 'townsfolk-at-gate'
            }
        ]
    });
}

function buildForgeInterior() {
    return interior({
        id: 'forge-interior',
        name: "Edgar's Forge",
        subtitle: 'Coal smoke and one-handed hammering',
        width: 13,
        height: 10,
        floor: 't',
        entrance: 'forge-door',
        furnish: () => [
            object('prop-hearth', 1, 2, 2, 2, { id: 'forge-fire', interact: 'forge-fire', label: 'The forge fire' }),
            object('prop-anvil', 4, 4, 1, 1, { id: 'forge-anvil', interact: 'forge-anvil', label: 'The anvil' }),
            object('prop-workbench', 7, 2, 2, 1, { id: 'forge-bench', interact: 'forge-bench', label: 'Workbench' }),
            object('prop-rack', 11, 3, 1, 1, { id: 'forge-rack', interact: 'forge-rack', label: 'Finished work' }),
            object('prop-barrel', 4, 6, 1, 1, { id: 'forge-quench', interact: 'forge-quench', label: 'Quenching barrel' }),
            object('prop-crate', 10, 6, 1, 1),
            object('prop-banner', 9, 2, 1, 1, { solid: false, dy: -18 })
        ],
        actors: [
            {
                id: 'edgar', sprite: 'sprite-edgar', x: 6.5, y: 5.5, facing: 'left',
                unless: 'townsfolk-at-gate'
            }
        ]
    });
}

function buildToyshopInterior() {
    return interior({
        id: 'toyshop-interior',
        name: "Owen's Workshop",
        subtitle: 'Kings and knights, none of them matching',
        width: 13,
        height: 10,
        entrance: 'toyshop-door',
        furnish: () => [
            object('prop-workbench', 4, 3, 2, 1, { id: 'toy-bench', interact: 'toy-bench', label: 'Carving bench' }),
            object('prop-shelf', 1, 2, 1, 2, { id: 'toy-shelf', interact: 'toy-shelf', label: 'Shelves of carved pieces' }),
            object('prop-shelf', 10, 2, 1, 2),
            object('prop-table', 7, 5, 2, 1, { id: 'toy-set', interact: 'toy-set', label: 'A finished chess set' }),
            object('prop-crate', 2, 6, 1, 1),
            object('prop-stool', 5, 5, 1, 1),
            object('prop-painting', 7, 2, 1, 1),
            object('prop-rug', 4, 6, 3, 2, { solid: false, flat: true })
        ]
    });
}

function buildChapelInterior() {
    return interior({
        id: 'chapel-interior',
        name: 'Riverside Chapel',
        subtitle: 'River damp and old candle smoke',
        width: 13,
        height: 12,
        floor: 't',
        ambience: 'sacred',
        entrance: 'chapel-door',
        furnish: () => [
            object('prop-altar', 5, 2, 3, 2, { id: 'chapel-altar', interact: 'chapel-altar', label: 'The altar' }),
            object('prop-candles', 2, 3, 1, 1, { id: 'chapel-candles', interact: 'chapel-candles', label: 'Votive candles' }),
            object('prop-candles', 10, 3, 1, 1),
            object('prop-noticeboard', 10, 6, 1, 1, { id: 'chapel-plaque', interact: 'chapel-plaque', label: 'A list of names' }),
            object('prop-pew', 2, 7, 3, 1),
            object('prop-pew', 7, 7, 3, 1),
            object('prop-pew', 2, 9, 3, 1),
            object('prop-pew', 7, 9, 3, 1)
        ],
        actors: [
            {
                id: 'priest', sprite: 'sprite-priest', x: 9.2, y: 5.2, facing: 'left',
                unless: 'townsfolk-at-gate'
            }
        ]
    });
}

function buildKeepInterior() {
    return interior({
        id: 'keep-interior',
        name: 'The White Keep',
        subtitle: 'Town hall, guard post, and shelter in one',
        width: 17,
        height: 12,
        floor: 't',
        entrance: 'keep-door',
        furnish: () => [
            object('prop-noticeboard', 2, 3, 1, 1, { id: 'keep-notices', interact: 'keep-notices', label: 'Contract board' }),
            object('prop-table', 7, 4, 2, 1, { id: 'keep-maptable', interact: 'keep-maptable', label: 'The map table' }),
            object('prop-ruin', 12, 2, 2, 1, { id: 'keep-crack', interact: 'keep-crack', label: 'Fallen masonry' }),
            object('prop-chest', 14, 5, 1, 1, { id: 'keep-strongbox', interact: 'keep-strongbox', label: 'Strongbox' }),
            object('prop-banner', 4, 2, 1, 1, { solid: false, dy: -22 }),
            object('prop-banner', 10, 2, 1, 1, { solid: false, dy: -22 }),
            object('prop-brazier', 2, 6, 1, 1),
            object('prop-brazier', 14, 8, 1, 1),
            object('prop-pew', 3, 8, 3, 1),
            object('prop-pew', 10, 8, 3, 1),
            object('prop-rug', 7, 6, 3, 2, { solid: false, flat: true })
        ]
    });
}

/* ------------------------------------------------------------------ */
/* Chapter 2 — The Grand Road                                          */
/* ------------------------------------------------------------------ */

function buildWhitehavenGate() {
    const width = 32;
    const height = 26;
    const grid = new MapGrid(width, height, 'g');
    const rng = makeRng(0x9a1122);

    grid.rect(0, 0, width - 1, 2, 'f');
    grid.rect(14, 0, 17, height - 1, 'c');     // the road out of town
    grid.rect(9, 8, 22, 18, 'c');              // gathering yard
    grid.rect(2, 4, 7, 9, 'h');
    grid.rect(24, 4, 30, 10, 'h');

    const objects = [
        object('building-gate', 12, 2, 8, 5, { id: 'town-gate', label: 'Whitehaven Gate' }),
        object('building-house', 5, 12, 3, 3),
        object('building-house', 25, 12, 3, 3),
        object('prop-wagon', 18, 15, 3, 2, {
            id: 'caravan-wagon', interact: 'caravan-wagon', label: 'The Kingsreach caravan'
        }),
        object('prop-banner', 12, 8, 1, 1, { solid: false, dy: -22 }),
        object('prop-banner', 21, 8, 1, 1, { solid: false, dy: -22 }),
        object('prop-brazier', 11, 18, 1, 1),
        object('prop-brazier', 21, 18, 1, 1),
        object('prop-milestone', 18, 21, 1, 1, {
            id: 'first-marker', interact: 'first-marker', label: 'The first mile marker'
        }),
        object('prop-flowers', 12, 20, 1, 1, { solid: false }),
        object('prop-flowers', 22, 12, 1, 1, { solid: false }),
        object('prop-crate', 9, 15, 1, 1),
        object('prop-barrel', 10, 16, 1, 1)
    ];

    for (let x = 0; x < width; x += 1) {
        for (let y = 0; y < 3; y += 1) {
            if (x >= 13 && x <= 18) continue;
            if (rng() < 0.4) objects.push(object(rng() < 0.3 ? 'prop-pine' : 'prop-oak', x, y, 1, 1, { dy: 8, v: Math.floor(rng() * 3) }));
        }
    }
    for (let y = 4; y < height - 2; y += 3) {
        if (rng() < 0.7) objects.push(object('prop-oak', 0, y, 1, 1, { dy: 8, v: Math.floor(rng() * 3) }));
        if (rng() < 0.6) objects.push(object('prop-pine', width - 1, y, 1, 1, { dy: 8, v: Math.floor(rng() * 3) }));
    }

    return {
        id: 'whitehaven-gate',
        name: 'Whitehaven Gate',
        subtitle: 'The last morning at home',
        ambience: 'dusk',
        width,
        height,
        rows: grid.rows(),
        objects,
        spawn: { x: 15.5, y: 8.5 },
        entrances: {
            default: { x: 15.5, y: 8.5 },
            'from-town': { x: 15.5, y: 8.5 },
            'from-road': { x: 15.5, y: height - 2.5 }
        },
        exits: [
            {
                x: 0, y: 11, w: 1, h: 4,
                to: 'whitehaven', entrance: 'from-gate', label: 'Back into Whitehaven'
            },
            {
                x: 14, y: height - 1, w: 4, h: 1,
                to: 'kings-road', entrance: 'from-gate', label: "The King's Road",
                requires: 'said-goodbyes'
            }
        ],
        actors: [
            {
                id: 'magnus', sprite: 'sprite-magnus', x: 17.5, y: 12.5, facing: 'left',
                requires: 'townsfolk-at-gate'
            },
            {
                id: 'elric', sprite: 'sprite-elric', x: 13.5, y: 12.5, facing: 'right',
                requires: 'townsfolk-at-gate'
            },
            {
                id: 'emma', sprite: 'sprite-emma', x: 19.5, y: 18.5, facing: 'left', wander: 1.4,
                requires: 'townsfolk-at-gate'
            },
            {
                id: 'maria', sprite: 'sprite-maria', x: 11.5, y: 14.5, facing: 'right',
                requires: 'townsfolk-at-gate'
            },
            {
                id: 'edgar', sprite: 'sprite-edgar', x: 11.5, y: 16.5, facing: 'right',
                requires: 'townsfolk-at-gate'
            },
            {
                id: 'priest', sprite: 'sprite-priest', x: 20.5, y: 10.5, facing: 'down',
                requires: 'townsfolk-at-gate'
            },
            {
                id: 'child-a', sprite: 'sprite-child', x: 14.2, y: 17.8, facing: 'up', wander: 1.1,
                requires: 'townsfolk-at-gate'
            },
            {
                id: 'child-b', sprite: 'sprite-child', x: 16.8, y: 18.2, facing: 'up', wander: 1.1,
                requires: 'townsfolk-at-gate'
            }
        ]
    };
}

function buildKingsRoad() {
    const width = 34;
    const height = 58;
    const grid = new MapGrid(width, height, 'g');
    const rng = makeRng(0x4b19ee);

    // The highway itself: five tiles of old cobble, dead straight for miles.
    grid.rect(14, 0, 18, height - 1, 'c');
    // Wheat either side, broken by grass verges.
    for (let y = 2; y < height - 2; y += 7) {
        grid.rect(1, y, 11, y + 4, 'h');
        grid.rect(21, y + 2, 32, y + 6, 'h');
    }
    grid.rect(0, height - 3, width - 1, height - 1, 'g');

    const objects = [
        object('prop-windmill', 3, 6, 3, 4, { id: 'windmill', interact: 'road-windmill', label: 'A working windmill' }),
        object('prop-windmill', 27, 34, 3, 4),
        object('building-watchtower', 25, 14, 4, 5, {
            id: 'road-tower', interact: 'road-tower', label: 'An abandoned watchtower'
        }),
        object('prop-signpost', 19, 4, 1, 1, { id: 'road-sign', interact: 'road-sign', label: 'Signpost' }),
        object('prop-tent', 20, 26, 2, 2, { id: 'refugee-camp', interact: 'refugee-camp', label: 'A refugee camp' }),
        object('prop-campfire', 22, 29, 1, 1, { solid: false }),
        object('prop-wagon', 10, 40, 3, 2, {
            id: 'merchant-wagon', interact: 'merchant-wagon', label: "A merchant's wagon"
        }),
        object('prop-stump', 12, 20, 1, 1),
        object('prop-boulder', 21, 48, 2, 1)
    ];

    // Mile markers every seven tiles, flowers scattered along the verge.
    for (let y = 6; y < height - 4; y += 7) {
        objects.push(object('prop-milestone', 13, y, 1, 1, {
            id: `mile-${y}`, interact: 'mile-marker', label: 'Stone mile marker'
        }));
    }
    for (let y = 3; y < height - 2; y += 2) {
        if (rng() < 0.55) objects.push(object('prop-flowers', 12, y, 1, 1, { solid: false }));
        if (rng() < 0.55) objects.push(object('prop-flowers', 19, y + 1, 1, 1, { solid: false }));
    }
    for (let y = 0; y < height; y += 3) {
        if (rng() < 0.5) objects.push(object('prop-oak', 0, y, 1, 1, { dy: 8, v: Math.floor(rng() * 3) }));
        if (rng() < 0.5) objects.push(object('prop-pine', width - 1, y + 1, 1, 1, { dy: 8, v: Math.floor(rng() * 3) }));
    }

    return {
        id: 'kings-road',
        name: "The King's Road",
        subtitle: 'Built to outlast the people who paved it',
        ambience: 'field',
        width,
        height,
        rows: grid.rows(),
        objects,
        spawn: { x: 16.5, y: 1.5 },
        entrances: {
            default: { x: 16.5, y: 1.5 },
            'from-gate': { x: 16.5, y: 1.5 },
            'from-bridge': { x: 16.5, y: height - 2.5 }
        },
        exits: [
            { x: 14, y: 0, w: 5, h: 1, to: 'whitehaven-gate', entrance: 'from-road', label: 'Back to Whitehaven' },
            { x: 14, y: height - 1, w: 5, h: 1, to: 'broken-bridge', entrance: 'from-road', label: 'The Broken Bridge' }
        ],
        actors: [
            { id: 'road-pilgrim', sprite: 'sprite-traveler', x: 17.4, y: 9.5, facing: 'down', wander: 0.8 },
            { id: 'road-patrol', sprite: 'sprite-guard', x: 15.4, y: 17.5, facing: 'up' },
            { id: 'road-farmer', sprite: 'sprite-worker', x: 12.4, y: 24.5, facing: 'right' },
            { id: 'road-refugee', sprite: 'sprite-traveler', x: 20.4, y: 28.5, facing: 'left' },
            { id: 'road-performer', sprite: 'sprite-harper', x: 17.6, y: 35.5, facing: 'down', wander: 1.2 },
            { id: 'road-merchant', sprite: 'sprite-harold', x: 13.4, y: 41.5, facing: 'right' },
            {
                id: 'emma', sprite: 'sprite-emma', x: 16.6, y: 48.5, facing: 'down', wander: 1.4,
                requires: 'said-goodbyes'
            },
            {
                // Magnus walks the road at your shoulder rather than waiting ahead.
                id: 'magnus', sprite: 'sprite-magnus', x: 15.4, y: 50.5, facing: 'up',
                requires: 'said-goodbyes', follows: true
            },
            {
                // Radius 3 so the block spans the full five-tile carriageway.
                id: 'road-bandit', sprite: 'sprite-bandit',
                x: 16.5, y: 53.5, facing: 'up', blocks: true, blockRadius: 3
            }
        ]
    };
}

function buildBrokenBridge() {
    const width = 32;
    const height = 30;
    const grid = new MapGrid(width, height, 'g');
    const rng = makeRng(0x77c0de);

    grid.rect(0, 12, width - 1, 17, 'w');       // the gorge
    grid.rect(13, 0, 18, 12, 'c');              // road down to the crossing
    grid.rect(13, 18, 18, height - 1, 'c');     // and away from it
    grid.rect(14, 12, 17, 17, 'k');             // temporary wooden crossing
    grid.rect(4, 12, 9, 13, 'r');               // the collapsed span
    grid.rect(4, 16, 9, 17, 'r');

    const objects = [
        object('prop-ruin', 5, 10, 2, 2, { id: 'old-span', interact: 'old-span', label: 'The collapsed span' }),
        object('prop-ruin', 7, 18, 2, 2),
        object('prop-crane', 20, 9, 2, 3, { id: 'bridge-crane', interact: 'bridge-crane', label: 'A timber crane' }),
        object('prop-scaffold', 19, 13, 3, 2, {
            id: 'crossing-works', interact: 'crossing-works', label: 'The rebuilding works', solid: false
        }),
        object('prop-crate', 20, 19, 1, 1),
        object('prop-crate', 21, 20, 1, 1),
        object('prop-barrel', 11, 19, 1, 1),
        object('prop-signpost', 12, 8, 1, 1, { id: 'bridge-sign', interact: 'bridge-sign', label: 'Warning sign' }),
        object('prop-campfire', 22, 21, 1, 1, { solid: false }),
        object('prop-boulder', 24, 6, 2, 1),
        object('prop-flowers', 11, 22, 1, 1, { solid: false })
    ];

    for (let x = 0; x < width; x += 2) {
        if (x >= 12 && x <= 19) continue;
        if (rng() < 0.5) objects.push(object('prop-pine', x, 1, 1, 1, { dy: 8, v: Math.floor(rng() * 3) }));
        if (rng() < 0.45) objects.push(object('prop-oak', x + 1, height - 2, 1, 1, { dy: 8, v: Math.floor(rng() * 3) }));
    }

    return {
        id: 'broken-bridge',
        name: 'The Broken Bridge',
        subtitle: 'Seventeen years of rebuilding',
        ambience: 'dusk',
        width,
        height,
        rows: grid.rows(),
        objects,
        spawn: { x: 15.5, y: 1.5 },
        entrances: {
            default: { x: 15.5, y: 1.5 },
            'from-road': { x: 15.5, y: 1.5 },
            'from-rest': { x: 15.5, y: height - 2.5 }
        },
        exits: [
            { x: 13, y: 0, w: 6, h: 1, to: 'kings-road', entrance: 'from-bridge', label: "The King's Road" },
            { x: 13, y: height - 1, w: 6, h: 1, to: 'wayfarers-rest', entrance: 'from-bridge', label: "Wayfarer's Rest" }
        ],
        actors: [
            {
                id: 'magnus', sprite: 'sprite-magnus', x: 19.5, y: 10.5, facing: 'left',
                requires: 'said-goodbyes', follows: true
            },
            { id: 'bridge-foreman', sprite: 'sprite-worker', x: 19.4, y: 18.5, facing: 'left' },
            { id: 'bridge-worker', sprite: 'sprite-worker', x: 12.4, y: 18.5, facing: 'right', wander: 0.9 },
            {
                id: 'emma', sprite: 'sprite-emma', x: 16.6, y: 21.5, facing: 'up', wander: 1.2,
                requires: 'said-goodbyes'
            }
        ]
    };
}

function buildWayfarersRest() {
    const width = 30;
    const height = 26;
    const grid = new MapGrid(width, height, 'g');
    const rng = makeRng(0x3ab19e);

    grid.rect(13, 0, 17, height - 1, 'p');
    grid.rect(6, 9, 23, 19, 'c');
    grid.rect(0, 0, width - 1, 2, 'f');

    const objects = [
        object('building-inn', 9, 3, 5, 5, {
            id: 'inn-door', interact: 'enter-inn', label: "Wayfarer's Rest"
        }),
        object('prop-wagon', 19, 11, 3, 2),
        object('prop-tent', 20, 15, 2, 2, { id: 'rest-tent', interact: 'rest-tent', label: "A trader's tent" }),
        object('prop-campfire', 17, 17, 1, 1, { id: 'rest-fire', interact: 'rest-fire', label: 'Cooking fire', solid: false }),
        object('prop-barrel', 7, 11, 1, 1),
        object('prop-crate', 7, 13, 1, 1),
        object('prop-stump', 9, 16, 1, 1),
        object('prop-signpost', 12, 20, 1, 1, { id: 'rest-sign', interact: 'rest-sign', label: 'Crossroads sign' }),
        object('prop-flowers', 24, 12, 1, 1, { solid: false }),
        object('prop-well', 6, 16, 2, 2, { id: 'rest-well', interact: 'rest-well', label: 'Coaching well' })
    ];

    for (let x = 0; x < width; x += 2) {
        if (x >= 12 && x <= 18) continue;
        if (rng() < 0.55) objects.push(object(rng() < 0.5 ? 'prop-pine' : 'prop-oak', x, 1, 1, 1, { dy: 8, v: Math.floor(rng() * 3) }));
    }
    for (let y = 4; y < height - 2; y += 3) {
        if (rng() < 0.6) objects.push(object('prop-pine', 0, y, 1, 1, { dy: 8, v: Math.floor(rng() * 3) }));
    }

    return {
        id: 'wayfarers-rest',
        name: "Wayfarer's Rest",
        subtitle: 'Rain, ale, and other people\u2019s roads',
        ambience: 'dusk',
        width,
        height,
        rows: grid.rows(),
        objects,
        spawn: { x: 15.5, y: 2.5 },
        entrances: {
            default: { x: 15.5, y: 2.5 },
            'from-bridge': { x: 15.5, y: 2.5 },
            'inn-door': { x: 11.5, y: 8.6 },
            'from-woods': { x: width - 2.5, y: 14.5 },
            'from-pass': { x: 15.5, y: height - 2.5 }
        },
        exits: [
            { x: 13, y: 0, w: 5, h: 1, to: 'broken-bridge', entrance: 'from-rest', label: 'The Broken Bridge' },
            { x: width - 1, y: 13, w: 1, h: 3, to: 'rest-woods', entrance: 'default', label: 'The woods behind the inn' },
            {
                x: 13, y: height - 1, w: 5, h: 1,
                to: 'ashwood-pass', entrance: 'default', label: 'Ashwood Pass',
                requires: 'road-blocked'
            }
        ],
        actors: [
            { id: 'rest-hunter', sprite: 'sprite-traveler', x: 18.4, y: 13.5, facing: 'left', wander: 0.8 },
            { id: 'rest-carter', sprite: 'sprite-worker', x: 20.6, y: 12.5, facing: 'down' }
        ]
    };
}

function buildRestInterior() {
    return interior({
        id: 'rest-interior',
        name: "Wayfarer's Rest",
        subtitle: 'A fire, a fiddle, and forty miles of gossip',
        width: 19,
        height: 13,
        to: 'wayfarers-rest',
        entrance: 'inn-door',
        furnish: () => [
            object('prop-hearth', 1, 2, 2, 2, { id: 'inn-fire', interact: 'inn-fire', label: 'The great fireplace' }),
            object('prop-counter', 7, 2, 3, 1, { id: 'inn-bar', interact: 'inn-bar', label: 'The bar' }),
            object('prop-shelf', 12, 2, 1, 2, { id: 'harold-stock', interact: 'harold-stock', label: "Harold's shelves" }),
            object('prop-table', 4, 6, 2, 1, { id: 'inn-table', interact: 'inn-table', label: 'A table of hunters' }),
            object('prop-table', 13, 6, 2, 1, { id: 'selene-table', interact: 'selene-table', label: "Selene's case of pieces" }),
            object('prop-noticeboard', 17, 4, 1, 1, { id: 'inn-board', interact: 'inn-board', label: 'Notice board' }),
            object('prop-stool', 3, 7, 1, 1),
            object('prop-stool', 6, 7, 1, 1),
            object('prop-stool', 12, 7, 1, 1),
            object('prop-barrel', 15, 2, 1, 1),
            object('prop-crate', 16, 2, 1, 1),
            object('prop-rug', 8, 8, 3, 2, { solid: false, flat: true }),
            object('prop-painting', 5, 2, 1, 1)
        ],
        actors: [
            { id: 'harold', sprite: 'sprite-harold', x: 9.5, y: 4.4, facing: 'down' },
            { id: 'selene', sprite: 'sprite-selene', x: 13.5, y: 8.4, facing: 'up' },
            {
                id: 'emma', sprite: 'sprite-emma', x: 6.5, y: 9.4, facing: 'up', wander: 1.1,
                requires: 'said-goodbyes'
            },
            {
                id: 'magnus', sprite: 'sprite-magnus', x: 3.4, y: 4.6, facing: 'right',
                requires: 'said-goodbyes'
            },
            { id: 'inn-harper', sprite: 'sprite-harper', x: 16.4, y: 9.5, facing: 'left', wander: 0.7 }
        ]
    });
}

function buildRestWoods() {
    const width = 26;
    const height = 24;
    const grid = new MapGrid(width, height, 'f');
    const rng = makeRng(0x51ee12);

    grid.rect(0, 11, 20, 13, 'p');
    grid.rect(15, 4, 22, 10, 'g');

    const objects = [
        object('prop-stump', 17, 6, 1, 1),
        object('prop-boulder', 19, 8, 2, 1),
        object('prop-flowers', 16, 8, 1, 1, { solid: false }),
        object('prop-crate', 18, 5, 1, 1, {
            id: 'lost-package', interact: 'lost-package', label: 'A courier\u2019s package'
        })
    ];

    for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
            if (y >= 10 && y <= 14 && x <= 21) continue;
            if (x >= 15 && x <= 22 && y >= 4 && y <= 10) continue;
            if (rng() < 0.3) {
                objects.push(object(rng() < 0.45 ? 'prop-pine' : 'prop-oak', x, y, 1, 1, {
                    dy: 8, v: Math.floor(rng() * 3)
                }));
            }
        }
    }

    return {
        id: 'rest-woods',
        name: 'Behind the Inn',
        subtitle: 'Close enough to hear the fiddle',
        ambience: 'forest',
        width,
        height,
        rows: grid.rows(),
        objects,
        spawn: { x: 1.5, y: 12.5 },
        entrances: { default: { x: 1.5, y: 12.5 } },
        exits: [
            { x: 0, y: 11, w: 1, h: 3, to: 'wayfarers-rest', entrance: 'from-woods', label: "Wayfarer's Rest" }
        ],
        actors: [
            { id: 'woods-wolf', sprite: 'sprite-wolf', x: 13.5, y: 12.5, facing: 'left', blocks: true }
        ]
    };
}

function buildAshwoodPass() {
    const width = 38;
    const height = 52;
    const grid = new MapGrid(width, height, 'f');
    const rng = makeRng(0xa5b100);

    // A switchback track climbing north through the workings.
    const track = new Array(height).fill(19);
    let centre = 19;
    for (let y = height - 1; y >= 0; y -= 1) {
        track[y] = centre;
        grid.rect(centre - 2, y, centre + 2, y, 'p');
        if (y % 6 === 0) {
            centre += rng() < 0.5 ? -3 : 3;
            centre = Math.max(7, Math.min(width - 8, centre));
        }
    }

    grid.rect(track[36] - 5, 32, track[36] + 5, 38, 'r');   // the old yard
    grid.rect(track[20] - 6, 16, track[20] + 6, 23, 'r');   // the collapsed workings
    grid.rect(track[6] - 5, 2, track[6] + 5, 9, 'd');       // Roland's landing

    const nearTrack = (x, y) => {
        for (let dy = -2; dy <= 2; dy += 1) {
            const row = y + dy;
            if (row < 0 || row >= height) continue;
            if (Math.abs(x - track[row]) <= 4) return true;
        }
        return false;
    };

    const objects = [
        object('prop-bell', track[44] - 4, 43, 1, 1, {
            id: 'ashwood-bell', interact: 'ashwood-bell', label: 'A warning bell'
        }),
        object('prop-minecart', track[36] + 3, 34, 2, 1, {
            id: 'rusted-cart', interact: 'rusted-cart', label: 'A rusted mine cart'
        }),
        object('prop-minecart', track[30] - 4, 29, 2, 1),
        object('prop-crane', track[36] - 4, 33, 2, 3, {
            id: 'broken-crane', interact: 'broken-crane', label: 'A broken crane'
        }),
        object('prop-minemouth', track[20] - 4, 17, 3, 3, {
            id: 'mine-mouth', interact: 'mine-mouth', label: 'The collapsed tunnel'
        }),
        object('prop-boulder', track[20] + 3, 19, 2, 1),
        object('prop-tent', track[36] - 1, 37, 2, 2, {
            id: 'miner-camp', interact: 'miner-camp', label: 'An abandoned camp'
        }),
        object('prop-campfire', track[36] + 1, 39, 1, 1, { solid: false }),
        object('prop-noticeboard', track[42] + 3, 41, 1, 1, {
            id: 'mine-notice', interact: 'mine-notice', label: 'A weathered notice'
        }),
        object('prop-brazier', track[6] - 3, 8, 1, 1),
        object('prop-brazier', track[6] + 3, 8, 1, 1),
        object('prop-ruin', track[6] - 4, 3, 2, 2),
        object('prop-ruin', track[6] + 3, 4, 2, 2),
        object('prop-stump', track[26] + 4, 25, 1, 1),
        object('prop-boulder', track[48] - 5, 47, 2, 1)
    ];

    for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
            if (nearTrack(x, y)) continue;
            if (grid.get(x, y) !== 'f') continue;
            const edge = x < 2 || x > width - 3;
            if (rng() < (edge ? 0.85 : 0.34)) {
                objects.push(object('prop-pine', x, y, 1, 1, { dy: 8, v: Math.floor(rng() * 3) }));
            }
        }
    }

    return {
        id: 'ashwood-pass',
        name: 'Ashwood Pass',
        subtitle: 'Abandoned, and not because of the war',
        ambience: 'mist',
        width,
        height,
        rows: grid.rows(),
        objects,
        spawn: { x: track[height - 2] + 0.5, y: height - 1.5 },
        entrances: {
            default: { x: track[height - 2] + 0.5, y: height - 1.5 },
            'from-chamber': { x: track[20] + 0.5, y: 20.5 },
            'from-approach': { x: track[1] + 0.5, y: 1.5 }
        },
        exits: [
            {
                x: track[height - 1] - 2, y: height - 1, w: 5, h: 1,
                to: 'wayfarers-rest', entrance: 'from-pass', label: "Wayfarer's Rest"
            },
            {
                // South of the tunnel mouth, on open rubble rather than under it.
                x: track[20] - 4, y: 20, w: 3, h: 1,
                to: 'ashwood-chamber', entrance: 'default', label: 'A gap in the rubble',
                requires: 'tunnel-open'
            },
            {
                x: track[0] - 2, y: 0, w: 5, h: 1,
                to: 'kingsreach-approach', entrance: 'from-pass', label: 'The road to Kingsreach',
                requires: 'roland-defeated'
            }
        ],
        // The track is five tiles wide, so every roadblock needs a wider radius
        // than the default or the player simply walks around the fight.
        actors: [
            {
                id: 'ash-pawn', sprite: 'sprite-construct',
                x: track[44] + 0.5, y: 44.5, facing: 'down', blocks: true, blockRadius: 3
            },
            {
                id: 'ash-wolves', sprite: 'sprite-wolf',
                x: track[38] + 0.5, y: 38.5, facing: 'down', blocks: true, blockRadius: 3
            },
            {
                id: 'ash-labor', sprite: 'sprite-construct',
                x: track[30] + 0.5, y: 30.5, facing: 'down', blocks: true, blockRadius: 3
            },
            {
                id: 'the-miner', sprite: 'sprite-miner',
                x: track[24] + 0.5, y: 24.5, facing: 'down', blocks: true, blockRadius: 4
            },
            {
                id: 'ash-bandit', sprite: 'sprite-bandit',
                x: track[14] + 0.5, y: 14.5, facing: 'down', blocks: true, blockRadius: 3
            },
            {
                id: 'roland', sprite: 'sprite-roland',
                x: track[6] + 0.5, y: 5.5, facing: 'down', blocks: true, blockRadius: 4
            }
        ]
    };
}

function buildKingsreachApproach() {
    const width = 30;
    const height = 36;
    const grid = new MapGrid(width, height, 'g');
    const rng = makeRng(0xc17a00);

    // A climbing road that opens onto the overlook hill.
    grid.rect(12, 18, 17, height - 1, 'c');
    grid.rect(10, 8, 19, 18, 'c');
    grid.rect(8, 2, 21, 9, 'p');                   // the hilltop yard
    grid.rect(0, 0, width - 1, 1, 'f');

    const objects = [
        object('prop-milestone', 18, 22, 1, 1, {
            id: 'kingsreach-marker', interact: 'kingsreach-marker', label: 'A Concord mile marker'
        }),
        object('prop-flowers', 9, 12, 1, 1, { solid: false }),
        object('prop-flowers', 20, 14, 1, 1, { solid: false }),
        object('prop-banner', 10, 6, 1, 1, { solid: false, dy: -22 }),
        object('prop-banner', 19, 6, 1, 1, { solid: false, dy: -22 }),
        object('prop-wagon', 16, 16, 3, 2, {
            id: 'arrival-wagon', interact: 'arrival-wagon', label: 'The Kingsreach caravan'
        }),
        object('prop-windmill', 3, 10, 2, 3, { solid: false }),
        object('prop-boulder', 7, 4, 2, 1),
        object('prop-stump', 21, 11, 1, 1)
    ];

    for (let x = 0; x < width; x += 1) {
        for (let y = 0; y < 3; y += 1) {
            if (x >= 9 && x <= 20) continue;
            if (rng() < 0.45) {
                objects.push(object(rng() < 0.4 ? 'prop-pine' : 'prop-oak', x, y, 1, 1, {
                    dy: 8, v: Math.floor(rng() * 3)
                }));
            }
        }
    }
    for (let y = 4; y < height - 2; y += 3) {
        if (rng() < 0.55) objects.push(object('prop-oak', 0, y, 1, 1, { dy: 8, v: Math.floor(rng() * 3) }));
        if (rng() < 0.55) {
            objects.push(object('prop-pine', width - 1, y, 1, 1, { dy: 8, v: Math.floor(rng() * 3) }));
        }
    }

    return {
        id: 'kingsreach-approach',
        name: 'Hill above Kingsreach',
        subtitle: 'The world opens',
        ambience: 'dusk',
        width,
        height,
        rows: grid.rows(),
        objects,
        spawn: { x: 14.5, y: height - 2.5 },
        entrances: {
            default: { x: 14.5, y: height - 2.5 },
            'from-pass': { x: 14.5, y: height - 2.5 },
            'from-city': { x: 14.5, y: 3.5 }
        },
        exits: [
            {
                x: 12, y: height - 1, w: 6, h: 1,
                to: 'ashwood-pass', entrance: 'from-approach', label: 'Back into Ashwood Pass'
            },
            {
                x: 11, y: 0, w: 8, h: 1,
                to: 'kingsreach-city', entrance: 'from-hill', label: 'Kingsreach',
                requires: 'chapter-3-open'
            }
        ],
        actors: [
            {
                // Waits at the crest: the arrival narration puts him ahead of you.
                id: 'magnus', sprite: 'sprite-magnus', x: 13.5, y: 5.5, facing: 'up',
                requires: 'said-goodbyes', unless: 'chapter-3-open'
            },
            {
                id: 'emma', sprite: 'sprite-emma', x: 17.5, y: 15.5, facing: 'left', wander: 1.2,
                requires: 'said-goodbyes'
            }
        ]
    };
}

function buildAshwoodChamber() {
    const width = 15;
    const height = 13;
    const grid = new MapGrid(width, height, 's');

    grid.rect(1, 1, width - 2, height - 2, 'd');
    grid.rect(6, height - 1, 8, height - 1, 'd');

    return {
        id: 'ashwood-chamber',
        name: 'The Sealed Chamber',
        subtitle: 'Nothing here has been touched',
        ambience: 'dungeon',
        zoom: 1.3,
        width,
        height,
        rows: grid.rows(),
        objects: [
            object('prop-blackboard', 6, 4, 3, 2, {
                id: 'black-board', interact: 'black-board', label: 'A board cut from black stone'
            }),
            object('prop-brazier', 3, 3, 1, 1),
            object('prop-brazier', 11, 3, 1, 1),
            object('prop-ruin', 2, 8, 2, 2),
            object('prop-ruin', 11, 8, 2, 2)
        ],
        spawn: { x: 7.5, y: height - 2.5 },
        entrances: { default: { x: 7.5, y: height - 2.5 } },
        exits: [
            { x: 6, y: height - 1, w: 3, h: 1, to: 'ashwood-pass', entrance: 'from-chamber', label: 'Back to the pass' }
        ],
        actors: []
    };
}

/* ------------------------------------------------------------------ */
/* Act I, Chapter 3 — Kingsreach and the Royal Academy                 */
/*                                                                     */
/* The campus is five linked squares plus interiors. Everything shares  */
/* limestone (ivory keeps), blue banners, and avenues of oaks so the    */
/* districts read as one institution rather than five towns.           */
/* ------------------------------------------------------------------ */

/** Blue banners on both sides of an avenue, at a fixed spacing. */
function avenue(objects, xLeft, xRight, fromY, toY, step = 4) {
    for (let y = fromY; y <= toY; y += step) {
        objects.push(object('prop-oak', xLeft, y, 1, 1, { dy: 8, v: (y % 3) }));
        objects.push(object('prop-oak', xRight, y, 1, 1, { dy: 8, v: ((y + 1) % 3) }));
    }
}

function buildKingsreachCity() {
    const width = 44;
    const height = 34;
    const grid = new MapGrid(width, height, 'g');
    const rng = makeRng(0x1c17ea);

    grid.rect(18, 0, 25, height - 1, 'c');        // the Academy avenue
    grid.rect(4, 12, 39, 21, 'c');                // market plaza
    grid.rect(4, 22, 15, 27, 'p');
    grid.rect(28, 22, 39, 27, 'p');
    grid.rect(0, height - 3, width - 1, height - 1, 'p');

    const objects = [
        object('building-gate', 18, height - 9, 8, 4, { id: 'south-gate', label: 'The Concord Gate' }),
        object('building-inn', 6, 5, 5, 4, { id: 'city-inn', label: 'The Gilded Rook' }),
        object('building-house', 13, 6, 3, 3),
        object('building-house', 30, 6, 3, 3),
        object('building-house', 35, 8, 3, 3),
        object('building-toyshop', 27, 5, 3, 3),
        object('prop-fountain', 20, 9, 4, 3, {
            id: 'city-fountain', interact: 'city-fountain', label: 'The Concord fountain', solid: true
        }),
        object('prop-noticeboard', 16, 13, 1, 1, {
            id: 'city-notices', interact: 'city-notices', label: 'City notices'
        }),
        object('prop-stall', 6, 15, 3, 2, { id: 'selene-stall', label: "Selene's wagon" }),
        object('prop-wagon', 33, 15, 3, 2),
        object('prop-banner', 17, 3, 1, 1, { solid: false, dy: -22 }),
        object('prop-banner', 26, 3, 1, 1, { solid: false, dy: -22 }),
        object('prop-brazier', 17, 24, 1, 1),
        object('prop-brazier', 26, 24, 1, 1),
        object('prop-flowers', 12, 22, 1, 1, { solid: false }),
        object('prop-flowers', 31, 26, 1, 1, { solid: false }),

        // Festival dressing: only present while the demonstration runs.
        object('prop-tent', 9, 18, 3, 2, { requires: 'festival-open' }),
        object('prop-tent', 34, 18, 3, 2, { requires: 'festival-open' }),
        object('prop-stall', 12, 15, 3, 2, {
            id: 'festival-food', interact: 'festival-food', label: 'Food vendors',
            requires: 'festival-open'
        }),
        object('prop-stall', 28, 15, 3, 2, {
            id: 'festival-fair', interact: 'festival-fair', label: 'The merchant fair',
            requires: 'festival-open'
        }),
        object('prop-table', 20, 17, 2, 1, {
            id: 'festival-puzzles', interact: 'festival-puzzles', label: 'Tactical puzzle boards',
            requires: 'festival-open'
        }),
        object('prop-table', 23, 19, 2, 1, {
            id: 'festival-speed', interact: 'festival-speed', label: 'Speed chess trials',
            requires: 'festival-open'
        }),
        object('prop-campfire', 15, 25, 1, 1, { solid: false, requires: 'festival-open' }),
        object('prop-campfire', 28, 25, 1, 1, { solid: false, requires: 'festival-open' })
    ];

    avenue(objects, 17, 26, 5, 21, 4);
    for (let x = 1; x < width - 1; x += 5) {
        if (x >= 16 && x <= 27) continue;
        if (rng() < 0.7) objects.push(object('prop-oak', x, 2, 1, 1, { dy: 8, v: Math.floor(rng() * 3) }));
    }

    return {
        id: 'kingsreach-city',
        name: 'Kingsreach',
        subtitle: 'Seat of the Grand Concord',
        ambience: 'field',
        width,
        height,
        rows: grid.rows(),
        objects,
        spawn: { x: 21.5, y: height - 3.5 },
        entrances: {
            default: { x: 21.5, y: height - 3.5 },
            'from-hill': { x: 21.5, y: height - 3.5 },
            'from-academy': { x: 21.5, y: 1.5 }
        },
        exits: [
            {
                x: 18, y: 0, w: 8, h: 1,
                to: 'academy-quad', entrance: 'from-city', label: 'Royal Academy of the Chess Arts'
            },
            {
                x: 19, y: height - 1, w: 6, h: 1,
                to: 'kingsreach-approach', entrance: 'from-city', label: 'The hill road'
            }
        ],
        actors: [
            {
                // He escorts you up the avenue rather than waiting at the gates.
                id: 'magnus', sprite: 'sprite-magnus', x: 22.5, y: height - 4.5, facing: 'up',
                follows: true, requires: 'magnus-escort', unless: 'expedition-ready'
            },
            {
                id: 'selene', sprite: 'sprite-selene', x: 7.5, y: 17.5, facing: 'down',
                requires: 'chapter-3-open'
            },
            { id: 'city-crier', sprite: 'sprite-guard', x: 21.5, y: 13.5, facing: 'down' },
            { id: 'city-student-a', sprite: 'sprite-student', x: 30.5, y: 17.5, facing: 'left', wander: 1.6 },
            { id: 'city-student-b', sprite: 'sprite-student', x: 13.5, y: 19.5, facing: 'right', wander: 1.4 },
            {
                id: 'festival-herald', sprite: 'sprite-messenger', x: 24.5, y: 15.5, facing: 'left',
                requires: 'festival-open'
            },
            {
                id: 'aria', sprite: 'sprite-aria', x: 26.5, y: 20.5, facing: 'up',
                requires: 'festival-open', unless: 'aria-duel-done'
            }
        ]
    };
}

function buildAcademyQuad() {
    const width = 40;
    const height = 32;
    const grid = new MapGrid(width, height, 'g');

    grid.rect(17, 0, 22, height - 1, 'c');        // central avenue
    grid.rect(6, 12, 33, 22, 't');                // the Grand Courtyard
    grid.rect(2, 8, 12, 11, 'c');
    grid.rect(27, 8, 37, 11, 'c');
    grid.rect(2, 23, 37, 25, 'c');

    const objects = [
        object('prop-fountain', 18, 15, 4, 3, {
            id: 'quad-fountain', interact: 'quad-fountain', label: 'The Founders\u2019 fountain'
        }),
        object('prop-noticeboard', 15, 20, 1, 1, {
            id: 'quest-board', interact: 'quest-board', label: 'Notice board'
        }),
        object('prop-statue', 12, 13, 1, 2, {
            id: 'statue-varek', interact: 'statue-varek', label: 'Bronze of Varek the Patient'
        }),
        object('prop-statue', 27, 13, 1, 2, {
            id: 'statue-ilsabet', interact: 'statue-ilsabet', label: 'Bronze of Ilsabet of the Nine Files'
        }),
        object('building-keep', 12, 2, 6, 5, {
            id: 'hall-strategy', interact: 'enter-hall', label: 'Hall of Strategy'
        }),
        object('building-keep', 23, 2, 6, 5, {
            id: 'combat-arena', interact: 'enter-arena', label: 'Combat Arena'
        }),
        object('building-chapel', 4, 16, 4, 5, {
            id: 'technique-archive', interact: 'enter-archive', label: 'Technique Archive'
        }),
        object('building-inn', 32, 16, 5, 4, {
            id: 'dormitories', interact: 'enter-dorm', label: 'Dormitories'
        }),
        object('prop-banner', 16, 8, 1, 1, { solid: false, dy: -22 }),
        object('prop-banner', 23, 8, 1, 1, { solid: false, dy: -22 }),
        object('prop-banner', 16, 26, 1, 1, { solid: false, dy: -22 }),
        object('prop-banner', 23, 26, 1, 1, { solid: false, dy: -22 }),
        object('prop-brazier', 14, 22, 1, 1),
        object('prop-brazier', 25, 22, 1, 1),
        object('prop-table', 8, 24, 2, 1, {
            id: 'sparring-board', interact: 'sparring-board', label: 'A sparring board'
        }),
        object('prop-table', 30, 24, 2, 1, { solid: true }),
        object('prop-flowers', 10, 27, 1, 1, { solid: false }),
        object('prop-flowers', 29, 27, 1, 1, { solid: false }),
        object('prop-signpost', 21, 27, 1, 1, {
            id: 'campus-signs', interact: 'campus-signs', label: 'Campus directions'
        })
    ];

    avenue(objects, 16, 23, 9, 29, 5);

    return {
        id: 'academy-quad',
        name: 'The Grand Courtyard',
        subtitle: 'Royal Academy of the Chess Arts',
        ambience: 'field',
        width,
        height,
        rows: grid.rows(),
        objects,
        spawn: { x: 19.5, y: height - 2.5 },
        entrances: {
            default: { x: 19.5, y: height - 2.5 },
            'from-city': { x: 19.5, y: height - 2.5 },
            'from-garden': { x: width - 2.5, y: 13.5 },
            'from-row': { x: 1.5, y: 9.5 },
            'hall-door': { x: 15.5, y: 7.6 },
            'arena-door': { x: 26.5, y: 7.6 },
            'archive-door': { x: 6.5, y: 21.6 },
            'dorm-door': { x: 34.5, y: 20.6 }
        },
        exits: [
            {
                x: width - 1, y: 12, w: 1, h: 4,
                to: 'domain-garden', entrance: 'from-quad', label: 'The Domain Garden'
            },
            {
                x: 0, y: 8, w: 1, h: 4,
                to: 'artisan-row', entrance: 'from-quad', label: 'Artisan Row'
            },
            {
                x: 17, y: height - 1, w: 6, h: 1,
                to: 'kingsreach-city', entrance: 'from-academy', label: 'Back into Kingsreach'
            }
        ],
        actors: [
            {
                id: 'magnus', sprite: 'sprite-magnus', x: 21.5, y: 24.5, facing: 'down',
                follows: true, requires: 'magnus-escort', unless: 'expedition-ready'
            },
            {
                id: 'helena', sprite: 'sprite-helena', x: 17.5, y: 11.5, facing: 'down',
                requires: 'registered-student'
            },
            {
                id: 'lucas', sprite: 'sprite-lucas', x: 24.5, y: 18.5, facing: 'left',
                requires: 'registered-student'
            },
            {
                id: 'aria', sprite: 'sprite-aria', x: 14.5, y: 17.5, facing: 'right',
                requires: 'registered-student', unless: 'festival-open'
            },
            { id: 'quad-student-a', sprite: 'sprite-student', x: 10.5, y: 20.5, facing: 'right', wander: 1.8 },
            { id: 'quad-student-b', sprite: 'sprite-student', x: 29.5, y: 20.5, facing: 'left', wander: 1.8 },
            { id: 'quad-student-c', sprite: 'sprite-student', x: 20.5, y: 28.5, facing: 'up', wander: 1.2 },
            { id: 'quad-construct', sprite: 'sprite-construct', x: 8.5, y: 25.5, facing: 'right', wander: 0.8 },
            { id: 'quad-warden', sprite: 'sprite-guard', x: 19.5, y: 30.5, facing: 'down' }
        ]
    };
}

function buildHallOfStrategy() {
    return interior({
        id: 'hall-strategy',
        name: 'Hall of Strategy',
        subtitle: 'Battlefield Theory, third bell',
        width: 19,
        height: 13,
        floor: 't',
        zoom: 1.3,
        to: 'academy-quad',
        entrance: 'hall-door',
        furnish: () => [
            object('prop-blackboard', 8, 2, 3, 2, {
                id: 'theory-board', interact: 'theory-board', label: 'Chalked diagrams'
            }),
            object('prop-lectern', 12, 3, 1, 1, {
                id: 'hall-lectern', interact: 'hall-lectern', label: "Voss's lectern"
            }),
            object('prop-desk', 3, 6, 2, 1),
            object('prop-desk', 6, 6, 2, 1),
            object('prop-desk', 11, 6, 2, 1),
            object('prop-desk', 14, 6, 2, 1),
            object('prop-desk', 3, 9, 2, 1),
            object('prop-desk', 6, 9, 2, 1),
            object('prop-desk', 11, 9, 2, 1),
            object('prop-desk', 14, 9, 2, 1),
            object('prop-shelf', 1, 3, 1, 2),
            object('prop-shelf', 17, 3, 1, 2),
            object('prop-banner', 5, 2, 1, 1, { solid: false, dy: -12 }),
            object('prop-banner', 15, 2, 1, 1, { solid: false, dy: -12 }),
            object('prop-rug', 8, 7, 3, 3, { solid: false, flat: true })
        ],
        actors: [
            { id: 'helena', sprite: 'sprite-helena', x: 10.5, y: 4.6, facing: 'down' },
            { id: 'hall-student-a', sprite: 'sprite-student', x: 4.4, y: 7.6, facing: 'up' },
            { id: 'hall-student-b', sprite: 'sprite-student', x: 12.4, y: 10.6, facing: 'up' }
        ]
    });
}

function buildCombatArena() {
    const width = 26;
    const height = 22;
    const grid = new MapGrid(width, height, 's');

    grid.rect(1, 1, width - 2, height - 2, 't');
    grid.rect(4, 4, width - 5, height - 5, 'd');   // the sunken floor
    grid.rect(11, height - 1, 14, height - 1, 't');

    const objects = [
        object('prop-stoneboard', 11, 9, 3, 2, {
            id: 'arena-board', interact: 'arena-board', label: 'The demonstration board'
        }),
        object('prop-brazier', 5, 5, 1, 1),
        object('prop-brazier', 20, 5, 1, 1),
        object('prop-brazier', 5, 16, 1, 1),
        object('prop-brazier', 20, 16, 1, 1),
        object('prop-banner', 8, 2, 1, 1, { solid: false, dy: -14 }),
        object('prop-banner', 17, 2, 1, 1, { solid: false, dy: -14 }),
        object('prop-rack', 2, 8, 1, 2),
        object('prop-rack', 23, 8, 1, 2),
        object('prop-pew', 2, 13, 2, 1),
        object('prop-pew', 22, 13, 2, 1),
        object('prop-lectern', 12, 3, 1, 1, {
            id: 'arena-lectern', interact: 'arena-lectern', label: 'Instructor\u2019s stand'
        })
    ];

    return {
        id: 'combat-arena',
        name: 'The Combat Arena',
        subtitle: 'Where every lesson finally costs something',
        ambience: 'interior',
        zoom: 1.15,
        width,
        height,
        rows: grid.rows(),
        objects,
        spawn: { x: 12.5, y: height - 2.5 },
        entrances: {
            default: { x: 12.5, y: height - 2.5 },
            door: { x: 12.5, y: height - 2.5 },
            floor: { x: 12.5, y: 14.5 }
        },
        exits: [
            {
                x: 11, y: height - 1, w: 4, h: 1,
                to: 'academy-quad', entrance: 'arena-door', label: 'Leave the arena'
            }
        ],
        actors: [
            {
                id: 'magnus', sprite: 'sprite-magnus', x: 12.5, y: 6.5, facing: 'down',
                requires: 'lesson-1-open', unless: 'lesson-2-done'
            },
            {
                id: 'helena', sprite: 'sprite-helena', x: 9.5, y: 6.5, facing: 'down',
                requires: 'lesson-2-done'
            },
            {
                id: 'lucas', sprite: 'sprite-lucas', x: 15.5, y: 12.5, facing: 'up',
                requires: 'lesson-2-done'
            },
            {
                id: 'arena-seniors', sprite: 'sprite-student', x: 12.5, y: 10.5, facing: 'down',
                label: 'Two senior students',
                requires: 'lesson-3-open', unless: 'lesson-3-done'
            },
            {
                id: 'arena-veterans', sprite: 'sprite-student', x: 12.5, y: 10.5, facing: 'down',
                label: 'Voss\u2019s chosen pair',
                requires: 'lesson-4-open', unless: 'lesson-4-done'
            },
            {
                id: 'messenger', sprite: 'sprite-messenger', x: 12.5, y: 4.5, facing: 'down',
                label: 'A Concord messenger',
                requires: 'festival-climax-called', unless: 'expedition-ready'
            },
            { id: 'arena-student-a', sprite: 'sprite-student', x: 6.5, y: 15.5, facing: 'right', wander: 1.2 },
            { id: 'arena-student-b', sprite: 'sprite-student', x: 19.5, y: 15.5, facing: 'left', wander: 1.2 }
        ]
    };
}

function buildTechniqueArchive() {
    return interior({
        id: 'technique-archive',
        name: 'The Technique Archive',
        subtitle: 'Four floors; you may use one',
        width: 21,
        height: 15,
        floor: 'b',
        zoom: 1.28,
        to: 'academy-quad',
        entrance: 'archive-door',
        furnish: ({ width }) => {
            const shelves = [];
            for (let x = 2; x < width - 2; x += 3) {
                shelves.push(object('prop-shelf', x, 3, 1, 2));
                shelves.push(object('prop-shelf', x, 7, 1, 2));
            }
            return [
                ...shelves,
                object('prop-lectern', 10, 11, 1, 1, {
                    id: 'archive-lectern', interact: 'archive-lectern', label: 'An open technique scroll'
                }),
                object('prop-desk', 3, 11, 2, 1),
                object('prop-desk', 16, 11, 2, 1),
                object('prop-candles', 6, 11, 1, 1, { solid: false }),
                object('prop-chest', 18, 3, 1, 1, {
                    id: 'locked-stacks', interact: 'locked-stacks', label: 'A locked reading cage'
                }),
                object('prop-minemouth', 1, 12, 2, 2, {
                    id: 'basement-stair', interact: 'enter-basement', label: 'A stair with no lamp'
                })
            ];
        },
        actors: [
            { id: 'gideon', sprite: 'sprite-gideon', x: 13.4, y: 11.6, facing: 'left' },
            { id: 'archivist', sprite: 'sprite-student', x: 6.4, y: 6.6, facing: 'down', wander: 0.8 }
        ]
    });
}

function buildArchiveBasement() {
    const width = 17;
    const height = 13;
    const grid = new MapGrid(width, height, 's');

    grid.rect(1, 1, width - 2, height - 2, 'd');
    grid.rect(7, height - 1, 9, height - 1, 'd');

    return {
        id: 'archive-basement',
        name: 'Beneath the Archive',
        subtitle: 'Older than the Academy above it',
        ambience: 'dungeon',
        zoom: 1.3,
        width,
        height,
        rows: grid.rows(),
        objects: [
            object('prop-stoneboard', 7, 4, 3, 2, {
                id: 'ancient-board', interact: 'ancient-board', label: 'A board of black glass'
            }),
            object('prop-stoneboard', 2, 8, 3, 2, { solid: true }),
            object('prop-stoneboard', 12, 8, 3, 2, { solid: true }),
            object('prop-ruin', 2, 2, 2, 2),
            object('prop-ruin', 13, 2, 2, 2),
            object('prop-candles', 6, 8, 1, 1, { solid: false }),
            object('prop-candles', 10, 8, 1, 1, { solid: false })
        ],
        spawn: { x: 8.5, y: height - 2.5 },
        entrances: { default: { x: 8.5, y: height - 2.5 } },
        exits: [
            {
                x: 7, y: height - 1, w: 3, h: 1,
                to: 'technique-archive', entrance: 'default', label: 'Back up the stair'
            }
        ],
        actors: []
    };
}

function buildDomainGarden() {
    const width = 30;
    const height = 24;
    const grid = new MapGrid(width, height, 'g');

    grid.rect(0, 10, width - 1, 13, 'p');
    grid.rect(8, 4, 21, 19, 't');
    grid.rect(12, 0, 17, 4, 'p');

    const objects = [
        object('prop-stoneboard', 10, 6, 3, 2, {
            id: 'garden-board-a', interact: 'garden-board', label: 'A carved practice board'
        }),
        object('prop-stoneboard', 17, 6, 3, 2, { solid: true }),
        object('prop-stoneboard', 10, 15, 3, 2, { solid: true }),
        object('prop-stoneboard', 17, 15, 3, 2, { solid: true }),
        object('prop-shrine', 14, 2, 2, 2, {
            id: 'garden-shrine', interact: 'garden-shrine', label: 'A worn barrier stone'
        }),
        object('prop-statue', 24, 8, 1, 2, {
            id: 'sleeping-statue-plinth', interact: 'sleeping-statue-plinth',
            label: 'A cracked knight statue', unless: 'statue-woken'
        }),
        object('prop-oak', 4, 5, 1, 1, { dy: 8 }),
        object('prop-oak', 4, 16, 1, 1, { dy: 8, v: 1 }),
        object('prop-oak', 25, 16, 1, 1, { dy: 8, v: 2 }),
        object('prop-flowers', 7, 12, 1, 1, { solid: false }),
        object('prop-flowers', 22, 12, 1, 1, { solid: false }),
        object('prop-brazier', 13, 11, 1, 1),
        object('prop-brazier', 18, 11, 1, 1)
    ];

    return {
        id: 'domain-garden',
        name: 'The Domain Garden',
        subtitle: 'Where the city allows one exception',
        ambience: 'sacred',
        width,
        height,
        rows: grid.rows(),
        objects,
        spawn: { x: 1.5, y: 11.5 },
        entrances: {
            default: { x: 1.5, y: 11.5 },
            'from-quad': { x: 1.5, y: 11.5 }
        },
        exits: [
            {
                x: 0, y: 10, w: 1, h: 4,
                to: 'academy-quad', entrance: 'from-garden', label: 'Back to the courtyard'
            }
        ],
        actors: [
            {
                id: 'helena', sprite: 'sprite-helena', x: 14.5, y: 9.5, facing: 'down',
                requires: 'lesson-1-done', unless: 'lesson-2-done'
            },
            {
                id: 'gideon', sprite: 'sprite-gideon', x: 20.5, y: 17.5, facing: 'left',
                requires: 'lesson-2-done'
            },
            {
                id: 'sleeping-statue', sprite: 'sprite-construct', x: 24.5, y: 10.5, facing: 'left',
                label: 'The statue is moving', blocks: true, blockRadius: 1.6,
                requires: 'statue-woken', unless: 'statue-beaten'
            },
            { id: 'garden-student', sprite: 'sprite-student', x: 11.5, y: 18.5, facing: 'up', wander: 0.6 }
        ]
    };
}

function buildDormitory() {
    return interior({
        id: 'dormitory',
        name: 'Provisional Quarters',
        subtitle: 'Yours, for as long as you earn it',
        width: 13,
        height: 10,
        floor: 'b',
        to: 'academy-quad',
        entrance: 'dorm-door',
        furnish: () => [
            object('prop-bed', 2, 3, 3, 2, { id: 'dorm-bed', interact: 'dorm-bed', label: 'Rest' }),
            object('prop-desk', 8, 3, 2, 1, {
                id: 'training-journal', interact: 'training-journal', label: 'Training journal'
            }),
            object('prop-chest', 10, 6, 1, 1, {
                id: 'dorm-chest', interact: 'dorm-chest', label: 'Storage chest'
            }),
            object('prop-shelf', 6, 2, 1, 2),
            object('prop-candles', 7, 5, 1, 1, { solid: false }),
            object('prop-rug', 4, 6, 3, 2, { solid: false, flat: true }),
            object('prop-painting', 2, 2, 1, 1, { solid: false })
        ],
        actors: []
    });
}

function buildArtisanRow() {
    const width = 26;
    const height = 18;
    const grid = new MapGrid(width, height, 'g');

    grid.rect(0, 7, width - 1, 11, 'c');
    grid.rect(6, 3, 20, 15, 'c');

    const objects = [
        object('building-forge', 7, 2, 4, 4, { id: 'rowan-forge', label: "Rowan's workshop" }),
        object('building-house', 16, 2, 3, 3, { id: 'iris-study', label: "Iris's study" }),
        object('prop-anvil', 9, 12, 1, 1, { id: 'rowan-anvil', interact: 'rowan-anvil', label: 'A cold anvil' }),
        object('prop-workbench', 12, 12, 2, 1),
        object('prop-stall', 18, 11, 3, 2, { id: 'selene-shop', label: "Selene's stall" }),
        object('prop-lectern', 15, 6, 1, 1, {
            id: 'iris-desk', interact: 'iris-desk', label: 'A scribe\u2019s ledger'
        }),
        object('prop-crate', 6, 12, 1, 1),
        object('prop-barrel', 21, 6, 1, 1),
        object('prop-banner', 10, 7, 1, 1, { solid: false, dy: -18 }),
        object('prop-banner', 17, 7, 1, 1, { solid: false, dy: -18 }),
        object('prop-flowers', 4, 13, 1, 1, { solid: false }),
        object('prop-oak', 24, 4, 1, 1, { dy: 8 }),
        object('prop-oak', 2, 4, 1, 1, { dy: 8, v: 2 })
    ];

    return {
        id: 'artisan-row',
        name: 'Artisan Row',
        subtitle: 'Everything a Chessmaster cannot make alone',
        ambience: 'field',
        width,
        height,
        rows: grid.rows(),
        objects,
        spawn: { x: width - 2.5, y: 9.5 },
        entrances: {
            default: { x: width - 2.5, y: 9.5 },
            'from-quad': { x: width - 2.5, y: 9.5 }
        },
        exits: [
            {
                x: width - 1, y: 7, w: 1, h: 4,
                to: 'academy-quad', entrance: 'from-row', label: 'Back to the courtyard'
            }
        ],
        actors: [
            { id: 'rowan', sprite: 'sprite-rowan', x: 9.5, y: 10.5, facing: 'down' },
            { id: 'iris', sprite: 'sprite-iris', x: 15.5, y: 8.5, facing: 'down' },
            {
                id: 'selene', sprite: 'sprite-selene', x: 19.5, y: 13.5, facing: 'up',
                requires: 'selene-moved-in'
            },
            { id: 'row-student', sprite: 'sprite-student', x: 12.5, y: 14.5, facing: 'up', wander: 1.1 },
            {
                id: 'scroll-thief', sprite: 'sprite-bandit', x: 4.5, y: 9.5, facing: 'right',
                label: 'A courier in Academy grey', blocks: true, blockRadius: 1.8,
                requires: 'scrolls-quest', unless: 'scrolls-recovered'
            }
        ]
    };
}

const REGISTRY = {
    whitehaven: buildWhitehaven,
    forest: buildForest,
    watchtower: buildWatchtower,
    'whitehaven-gate': buildWhitehavenGate,
    'kings-road': buildKingsRoad,
    'broken-bridge': buildBrokenBridge,
    'wayfarers-rest': buildWayfarersRest,
    'rest-interior': buildRestInterior,
    'rest-woods': buildRestWoods,
    'ashwood-pass': buildAshwoodPass,
    'ashwood-chamber': buildAshwoodChamber,
    'kingsreach-approach': buildKingsreachApproach,
    'kingsreach-city': buildKingsreachCity,
    'academy-quad': buildAcademyQuad,
    'hall-strategy': buildHallOfStrategy,
    'combat-arena': buildCombatArena,
    'technique-archive': buildTechniqueArchive,
    'archive-basement': buildArchiveBasement,
    'domain-garden': buildDomainGarden,
    dormitory: buildDormitory,
    'artisan-row': buildArtisanRow,
    'home-interior': buildHomeInterior,
    'bakery-interior': buildBakeryInterior,
    'forge-interior': buildForgeInterior,
    'toyshop-interior': buildToyshopInterior,
    'chapel-interior': buildChapelInterior,
    'keep-interior': buildKeepInterior
};

const cache = new Map();

export function getMap(id) {
    if (!cache.has(id)) {
        const build = REGISTRY[id];
        if (!build) throw new RangeError(`unknown story map: ${id}`);
        cache.set(id, build());
    }
    return cache.get(id);
}

export const MAP_IDS = Object.keys(REGISTRY);
