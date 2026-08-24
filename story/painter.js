/**
 * Procedural painterly art.
 *
 * Every story-mode asset resolves through here. If a hand-authored PNG is
 * present the loader uses it; otherwise these routines paint an equivalent
 * image onto an offscreen canvas so the chapter is always playable.
 *
 * The visual language mirrors the authored art direction: broad palette-knife
 * blocking, dry-brush texture, strong silhouettes, warm muted pigments, and
 * highlights lifted out of deep shadow rather than outlines.
 */

export const PALETTE = Object.freeze({
    parchment: '#e0d2b0',
    ivory: '#f1e8d5',
    umber: '#513524',
    umberDeep: '#33211a',
    sienna: '#a5622f',
    siennaLight: '#c68a52',
    ultramarine: '#2f4180',
    ultramarineLight: '#5871ad',
    crimson: '#8a2331',
    crimsonLight: '#b34a4a',
    gold: '#c39a3f',
    goldLight: '#e0c273',
    charcoal: '#2f2b28',
    charcoalLight: '#4c4640',
    olive: '#6a7040',
    oliveLight: '#8d9455',
    oliveDeep: '#414a2b',
    slate: '#6d6a63',
    slateLight: '#9a958a',
    water: '#4a6272',
    waterLight: '#7c99a2'
});

/** Deterministic RNG so a given asset id always paints the same way. */
export function makeRng(seed) {
    let state = seed >>> 0;
    return function next() {
        state |= 0;
        state = (state + 0x6d2b79f5) | 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function hashSeed(text) {
    let hash = 2166136261;
    for (let index = 0; index < text.length; index += 1) {
        hash ^= text.charCodeAt(index);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}

export function createCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    return canvas;
}

const between = (rng, low, high) => low + rng() * (high - low);
const pick = (rng, list) => list[Math.floor(rng() * list.length) % list.length];

/** Irregular quad — the palette-knife primitive everything else builds on. */
function knife(ctx, x, y, width, height, rng, jitter = 0.28) {
    const jx = width * jitter;
    const jy = height * jitter;
    ctx.beginPath();
    ctx.moveTo(x + between(rng, -jx, jx), y + between(rng, -jy, jy));
    ctx.lineTo(x + width + between(rng, -jx, jx), y + between(rng, -jy, jy));
    ctx.lineTo(x + width + between(rng, -jx, jx), y + height + between(rng, -jy, jy));
    ctx.lineTo(x + between(rng, -jx, jx), y + height + between(rng, -jy, jy));
    ctx.closePath();
    ctx.fill();
}

/** Soft lobed blob for canopies, smoke, cloth masses. */
function blob(ctx, cx, cy, rx, ry, rng, lobes = 9) {
    ctx.beginPath();
    for (let index = 0; index <= lobes; index += 1) {
        const angle = (index / lobes) * Math.PI * 2;
        const wobble = between(rng, 0.68, 1.24);
        const px = cx + Math.cos(angle) * rx * wobble;
        const py = cy + Math.sin(angle) * ry * wobble;
        if (index === 0) ctx.moveTo(px, py);
        else ctx.quadraticCurveTo(cx + Math.cos(angle - 0.3) * rx * 1.16, cy + Math.sin(angle - 0.3) * ry * 1.16, px, py);
    }
    ctx.closePath();
    ctx.fill();
}

/** Dry-brush pass: elongated, low-opacity strokes that let the ground show. */
function dryBrush(ctx, width, height, colors, count, rng, length = 0.32) {
    ctx.save();
    for (let index = 0; index < count; index += 1) {
        const x = rng() * width;
        const y = rng() * height;
        const len = between(rng, width * length * 0.35, width * length);
        const thickness = between(rng, 1.5, Math.max(2.5, height * 0.055));
        ctx.globalAlpha = between(rng, 0.08, 0.34);
        ctx.strokeStyle = pick(rng, colors);
        ctx.lineWidth = thickness;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + between(rng, -len, len), y + between(rng, -len * 0.35, len * 0.35));
        ctx.stroke();
    }
    ctx.restore();
}

/** Flecks of raw pigment — the "paint splash" imperfection. */
function speckle(ctx, width, height, colors, count, rng, maxSize = 3) {
    ctx.save();
    for (let index = 0; index < count; index += 1) {
        ctx.globalAlpha = between(rng, 0.12, 0.55);
        ctx.fillStyle = pick(rng, colors);
        const size = between(rng, 0.8, maxSize);
        ctx.fillRect(rng() * width, rng() * height, size, size * between(rng, 0.6, 1.8));
    }
    ctx.restore();
}

/** Canvas weave showing through the paint. */
function canvasGrain(ctx, width, height, rng) {
    ctx.save();
    ctx.globalAlpha = 0.06;
    ctx.strokeStyle = PALETTE.parchment;
    ctx.lineWidth = 1;
    for (let y = 0; y < height; y += 3) {
        ctx.beginPath();
        ctx.moveTo(0, y + rng());
        ctx.lineTo(width, y + rng());
        ctx.stroke();
    }
    ctx.restore();
}

function hexRgb(hex) {
    const raw = String(hex || '#888888').replace('#', '');
    if (raw.length === 3) {
        return raw.split('').map(ch => parseInt(ch + ch, 16));
    }
    return [
        parseInt(raw.slice(0, 2), 16) || 0,
        parseInt(raw.slice(2, 4), 16) || 0,
        parseInt(raw.slice(4, 6), 16) || 0
    ];
}

function rgbHex(rgb) {
    return `#${rgb.map(value => Math.max(0, Math.min(255, Math.round(value)))
        .toString(16).padStart(2, '0')).join('')}`;
}

/** amount in [-1, 1]: negative darkens, positive lifts toward ivory. */
function shade(hex, amount) {
    const [r, g, b] = hexRgb(hex);
    if (amount < 0) {
        const t = 1 + amount;
        return rgbHex([r * t, g * t, b * t]);
    }
    return rgbHex([r + (241 - r) * amount, g + (232 - g) * amount, b + (213 - b) * amount]);
}

function oval(ctx, cx, cy, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(0.6, rx), Math.max(0.6, ry), 0, 0, Math.PI * 2);
    ctx.fill();
}

/* ------------------------------------------------------------------ */
/* Ground tiles                                                        */
/* ------------------------------------------------------------------ */

const GROUND_RECIPES = {
    grass: { base: PALETTE.olive, tones: [PALETTE.oliveLight, PALETTE.oliveDeep, PALETTE.gold], flecks: [PALETTE.goldLight, PALETTE.ivory] },
    forest: { base: PALETTE.oliveDeep, tones: [PALETTE.olive, PALETTE.umber, PALETTE.charcoal], flecks: [PALETTE.oliveLight, PALETTE.gold] },
    wheat: { base: PALETTE.gold, tones: [PALETTE.goldLight, PALETTE.sienna, PALETTE.olive], flecks: [PALETTE.ivory, PALETTE.siennaLight] },
    path: { base: PALETTE.sienna, tones: [PALETTE.siennaLight, PALETTE.umber, PALETTE.parchment], flecks: [PALETTE.ivory, PALETTE.charcoal] },
    cobble: { base: PALETTE.slate, tones: [PALETTE.slateLight, PALETTE.charcoal, PALETTE.parchment], flecks: [PALETTE.ivory], stones: true },
    water: { base: PALETTE.water, tones: [PALETTE.waterLight, PALETTE.ultramarine, PALETTE.slate], flecks: [PALETTE.ivory], ripples: true },
    dungeon: { base: PALETTE.charcoalLight, tones: [PALETTE.slate, PALETTE.charcoal, PALETTE.umberDeep], flecks: [PALETTE.slateLight], stones: true },
    wall: { base: PALETTE.parchment, tones: [PALETTE.slateLight, PALETTE.umber, PALETTE.ivory], flecks: [PALETTE.charcoal], bricks: true },
    plank: { base: PALETTE.umber, tones: [PALETTE.sienna, PALETTE.umberDeep, PALETTE.siennaLight], flecks: [PALETTE.goldLight], planks: true },
    rubble: { base: PALETTE.slate, tones: [PALETTE.charcoal, PALETTE.parchment, PALETTE.olive], flecks: [PALETTE.ivory], stones: true },
    boards: { base: PALETTE.sienna, tones: [PALETTE.umber, PALETTE.siennaLight, PALETTE.goldLight], flecks: [PALETTE.ivory, PALETTE.umberDeep], planks: true },
    flagstone: { base: PALETTE.slateLight, tones: [PALETTE.parchment, PALETTE.slate, PALETTE.umber], flecks: [PALETTE.ivory], stones: true }
};

export function paintGround(kind, size = 128, seed = 0) {
    const recipe = GROUND_RECIPES[kind] || GROUND_RECIPES.grass;
    const rng = makeRng(hashSeed(`ground:${kind}:${seed}`));
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = recipe.base;
    ctx.fillRect(0, 0, size, size);

    // Broad colour blocking laid in with a knife.
    for (let index = 0; index < 16; index += 1) {
        ctx.globalAlpha = between(rng, 0.18, 0.5);
        ctx.fillStyle = pick(rng, recipe.tones);
        knife(ctx, rng() * size, rng() * size, between(rng, size * 0.2, size * 0.55), between(rng, size * 0.12, size * 0.4), rng);
    }
    ctx.globalAlpha = 1;

    if (recipe.stones) {
        for (let index = 0; index < 22; index += 1) {
            ctx.globalAlpha = between(rng, 0.3, 0.75);
            ctx.fillStyle = pick(rng, [recipe.base, ...recipe.tones]);
            const w = between(rng, size * 0.12, size * 0.26);
            knife(ctx, rng() * size, rng() * size, w, w * between(rng, 0.55, 0.9), rng, 0.16);
        }
        ctx.globalAlpha = 1;
    }

    if (recipe.bricks) {
        const rows = 5;
        const rowHeight = size / rows;
        for (let row = 0; row < rows; row += 1) {
            const offset = row % 2 ? rowHeight : 0;
            for (let x = -rowHeight; x < size; x += rowHeight * 2) {
                ctx.globalAlpha = between(rng, 0.22, 0.6);
                ctx.fillStyle = pick(rng, recipe.tones);
                knife(ctx, x + offset + 3, row * rowHeight + 3, rowHeight * 2 - 7, rowHeight - 7, rng, 0.06);
            }
        }
        ctx.globalAlpha = 1;
    }

    if (recipe.planks) {
        for (let x = 0; x < size; x += size / 4) {
            ctx.globalAlpha = between(rng, 0.25, 0.6);
            ctx.fillStyle = pick(rng, recipe.tones);
            knife(ctx, x + 2, -2, size / 4 - 5, size + 4, rng, 0.03);
        }
        ctx.globalAlpha = 1;
    }

    if (recipe.ripples) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let index = 0; index < 14; index += 1) {
            ctx.globalAlpha = between(rng, 0.12, 0.42);
            ctx.strokeStyle = pick(rng, [PALETTE.waterLight, PALETTE.ivory, PALETTE.ultramarineLight]);
            ctx.lineWidth = between(rng, 1.5, 4);
            const y = rng() * size;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.bezierCurveTo(size * 0.3, y + between(rng, -8, 8), size * 0.7, y + between(rng, -8, 8), size, y);
            ctx.stroke();
        }
        ctx.restore();
    }

    dryBrush(ctx, size, size, recipe.tones, 40, rng, 0.3);
    speckle(ctx, size, size, recipe.flecks, 90, rng, size * 0.028);
    canvasGrain(ctx, size, size, rng);
    return canvas;
}

/* ------------------------------------------------------------------ */
/* Props and buildings                                                 */
/* ------------------------------------------------------------------ */

function shadowPool(ctx, cx, baseY, width, rng) {
    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = PALETTE.umberDeep;
    blob(ctx, cx, baseY, width * 0.5, width * 0.16, rng, 8);
    ctx.restore();
}

function timberFrame(ctx, x, y, width, height, rng) {
    ctx.save();
    ctx.globalAlpha = 0.7;
    ctx.strokeStyle = PALETTE.umberDeep;
    ctx.lineWidth = Math.max(3, width * 0.045);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + width * 0.08, y + height * 0.12);
    ctx.lineTo(x + width * 0.08, y + height);
    ctx.moveTo(x + width * 0.92, y + height * 0.12);
    ctx.lineTo(x + width * 0.92, y + height);
    ctx.moveTo(x + width * 0.05, y + height * 0.55);
    ctx.lineTo(x + width * 0.95, y + height * 0.5 + between(rng, -4, 4));
    ctx.stroke();
    ctx.restore();
}

function roof(ctx, x, y, width, height, rng, color = PALETTE.crimson) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - width * 0.08, y + height);
    ctx.lineTo(x + width * 0.5, y + between(rng, -height * 0.1, 0));
    ctx.lineTo(x + width * 1.08, y + height);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = PALETTE.umberDeep;
    ctx.beginPath();
    ctx.moveTo(x + width * 0.5, y);
    ctx.lineTo(x + width * 1.08, y + height);
    ctx.lineTo(x + width * 0.62, y + height);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    dryBrush(ctx, width, height, [PALETTE.crimsonLight, PALETTE.sienna, PALETTE.umber], 20, rng, 0.4);
}

function building(ctx, width, height, rng, options = {}) {
    const {
        bodyColor = PALETTE.parchment,
        roofColor = PALETTE.crimson,
        roofRatio = 0.36,
        doorColor = PALETTE.umberDeep,
        windows = 2,
        timber = true,
        cracked = false,
        sign = null
    } = options;

    const baseY = height * 0.96;
    shadowPool(ctx, width * 0.5, baseY, width * 0.95, rng);

    const bodyTop = height * roofRatio;
    const bodyHeight = baseY - bodyTop;
    ctx.fillStyle = bodyColor;
    knife(ctx, width * 0.1, bodyTop, width * 0.8, bodyHeight, rng, 0.02);

    // Light from the upper left, shadow massing on the right.
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = PALETTE.umber;
    knife(ctx, width * 0.62, bodyTop, width * 0.28, bodyHeight, rng, 0.03);
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = PALETTE.ivory;
    knife(ctx, width * 0.12, bodyTop + bodyHeight * 0.05, width * 0.2, bodyHeight * 0.8, rng, 0.05);
    ctx.restore();

    if (timber) timberFrame(ctx, width * 0.1, bodyTop, width * 0.8, bodyHeight, rng);

    for (let index = 0; index < windows; index += 1) {
        const wx = width * (0.24 + index * (0.52 / Math.max(1, windows - 1 || 1)));
        ctx.fillStyle = PALETTE.charcoal;
        knife(ctx, wx - width * 0.07, bodyTop + bodyHeight * 0.18, width * 0.14, bodyHeight * 0.22, rng, 0.08);
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = PALETTE.goldLight;
        knife(ctx, wx - width * 0.05, bodyTop + bodyHeight * 0.21, width * 0.08, bodyHeight * 0.1, rng, 0.14);
        ctx.restore();
    }

    ctx.fillStyle = doorColor;
    knife(ctx, width * 0.42, baseY - bodyHeight * 0.42, width * 0.17, bodyHeight * 0.42, rng, 0.04);

    if (cracked) {
        ctx.save();
        ctx.globalAlpha = 0.65;
        ctx.strokeStyle = PALETTE.charcoal;
        ctx.lineWidth = Math.max(2, width * 0.014);
        ctx.beginPath();
        let cx = width * 0.3;
        let cy = bodyTop;
        ctx.moveTo(cx, cy);
        while (cy < baseY) {
            cx += between(rng, -width * 0.05, width * 0.05);
            cy += between(rng, bodyHeight * 0.08, bodyHeight * 0.18);
            ctx.lineTo(cx, cy);
        }
        cx = width * 0.74;
        cy = bodyTop + bodyHeight * 0.2;
        ctx.moveTo(cx, cy);
        while (cy < baseY) {
            cx += between(rng, -width * 0.04, width * 0.04);
            cy += between(rng, bodyHeight * 0.1, bodyHeight * 0.2);
            ctx.lineTo(cx, cy);
        }
        ctx.stroke();
        ctx.restore();
    }

    roof(ctx, width * 0.06, height * 0.04, width * 0.88, bodyTop - height * 0.02, rng, roofColor);

    if (sign) {
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = sign;
        blob(ctx, width * 0.76, bodyTop + bodyHeight * 0.3, width * 0.09, width * 0.09, rng, 7);
        ctx.restore();
    }

    dryBrush(ctx, width, height, [PALETTE.parchment, PALETTE.umber, PALETTE.ivory], 26, rng, 0.24);
    speckle(ctx, width, height, [PALETTE.ivory, PALETTE.charcoal], 60, rng, width * 0.012);
}

function oakTree(ctx, width, height, rng) {
    const baseY = height * 0.95;
    shadowPool(ctx, width * 0.5, baseY, width * 0.7, rng);
    ctx.fillStyle = PALETTE.umberDeep;
    ctx.beginPath();
    ctx.moveTo(width * 0.42, baseY);
    ctx.quadraticCurveTo(width * 0.46, height * 0.6, width * 0.44, height * 0.42);
    ctx.lineTo(width * 0.58, height * 0.42);
    ctx.quadraticCurveTo(width * 0.56, height * 0.62, width * 0.62, baseY);
    ctx.closePath();
    ctx.fill();

    const canopies = [
        { x: 0.5, y: 0.3, r: 0.42, color: PALETTE.oliveDeep },
        { x: 0.36, y: 0.36, r: 0.3, color: PALETTE.olive },
        { x: 0.64, y: 0.34, r: 0.31, color: PALETTE.olive },
        { x: 0.46, y: 0.2, r: 0.26, color: PALETTE.oliveLight }
    ];
    canopies.forEach(part => {
        ctx.globalAlpha = between(rng, 0.82, 1);
        ctx.fillStyle = part.color;
        blob(ctx, width * part.x, height * part.y, width * part.r, height * part.r * 0.82, rng, 11);
    });
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = PALETTE.goldLight;
    blob(ctx, width * 0.38, height * 0.2, width * 0.14, height * 0.1, rng, 8);
    ctx.globalAlpha = 1;
    dryBrush(ctx, width, height, [PALETTE.oliveDeep, PALETTE.gold, PALETTE.umber], 34, rng, 0.22);
    speckle(ctx, width, height * 0.7, [PALETTE.goldLight, PALETTE.oliveLight], 70, rng, width * 0.018);
}

function stoneWell(ctx, width, height, rng) {
    const baseY = height * 0.92;
    shadowPool(ctx, width * 0.5, baseY, width * 0.8, rng);
    ctx.fillStyle = PALETTE.slate;
    knife(ctx, width * 0.22, height * 0.6, width * 0.56, height * 0.32, rng, 0.06);
    ctx.fillStyle = PALETTE.charcoal;
    blob(ctx, width * 0.5, height * 0.6, width * 0.28, height * 0.09, rng, 9);
    ctx.fillStyle = PALETTE.umberDeep;
    knife(ctx, width * 0.26, height * 0.2, width * 0.06, height * 0.42, rng, 0.05);
    knife(ctx, width * 0.68, height * 0.2, width * 0.06, height * 0.42, rng, 0.05);
    roof(ctx, width * 0.14, height * 0.02, width * 0.72, height * 0.2, rng, PALETTE.umber);
    ctx.fillStyle = PALETTE.sienna;
    knife(ctx, width * 0.44, height * 0.34, width * 0.14, height * 0.12, rng, 0.1);
    dryBrush(ctx, width, height, [PALETTE.slateLight, PALETTE.charcoal, PALETTE.ivory], 22, rng, 0.28);
}

function marketStall(ctx, width, height, rng) {
    const baseY = height * 0.93;
    shadowPool(ctx, width * 0.5, baseY, width * 0.9, rng);
    ctx.fillStyle = PALETTE.umberDeep;
    knife(ctx, width * 0.14, height * 0.3, width * 0.05, height * 0.62, rng, 0.04);
    knife(ctx, width * 0.81, height * 0.3, width * 0.05, height * 0.62, rng, 0.04);
    ctx.fillStyle = PALETTE.crimson;
    ctx.beginPath();
    ctx.moveTo(width * 0.06, height * 0.34);
    ctx.lineTo(width * 0.94, height * 0.34);
    ctx.lineTo(width * 0.88, height * 0.12);
    ctx.lineTo(width * 0.12, height * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = PALETTE.ivory;
    for (let x = 0.12; x < 0.9; x += 0.22) {
        knife(ctx, width * x, height * 0.13, width * 0.11, height * 0.21, rng, 0.03);
    }
    ctx.restore();
    ctx.fillStyle = PALETTE.umber;
    knife(ctx, width * 0.14, height * 0.58, width * 0.72, height * 0.1, rng, 0.03);
    [PALETTE.gold, PALETTE.crimsonLight, PALETTE.olive, PALETTE.sienna].forEach((color, index) => {
        ctx.fillStyle = color;
        blob(ctx, width * (0.24 + index * 0.18), height * 0.54, width * 0.07, height * 0.05, rng, 7);
    });
    ctx.fillStyle = PALETTE.siennaLight;
    knife(ctx, width * 0.2, height * 0.7, width * 0.18, height * 0.2, rng, 0.05);
    dryBrush(ctx, width, height, [PALETTE.crimsonLight, PALETTE.gold, PALETTE.umber], 24, rng, 0.3);
}

function ruinPillar(ctx, width, height, rng) {
    const baseY = height * 0.93;
    shadowPool(ctx, width * 0.5, baseY, width * 0.8, rng);
    ctx.fillStyle = PALETTE.slateLight;
    knife(ctx, width * 0.34, height * 0.24, width * 0.3, height * 0.68, rng, 0.06);
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = PALETTE.charcoal;
    knife(ctx, width * 0.52, height * 0.26, width * 0.13, height * 0.64, rng, 0.05);
    ctx.restore();
    ctx.fillStyle = PALETTE.slate;
    knife(ctx, width * 0.24, height * 0.82, width * 0.52, height * 0.12, rng, 0.08);
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = PALETTE.olive;
    blob(ctx, width * 0.4, height * 0.7, width * 0.14, height * 0.1, rng, 8);
    blob(ctx, width * 0.6, height * 0.86, width * 0.16, height * 0.06, rng, 8);
    ctx.restore();
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.charcoal, PALETTE.olive], 22, rng, 0.3);
}

function brazier(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.94, width * 0.6, rng);
    ctx.fillStyle = PALETTE.charcoal;
    knife(ctx, width * 0.44, height * 0.45, width * 0.12, height * 0.48, rng, 0.05);
    knife(ctx, width * 0.3, height * 0.86, width * 0.4, height * 0.08, rng, 0.08);
    ctx.fillStyle = PALETTE.charcoalLight;
    blob(ctx, width * 0.5, height * 0.42, width * 0.26, height * 0.1, rng, 8);
    ctx.fillStyle = PALETTE.crimson;
    blob(ctx, width * 0.5, height * 0.3, width * 0.2, height * 0.16, rng, 9);
    ctx.fillStyle = PALETTE.sienna;
    blob(ctx, width * 0.5, height * 0.26, width * 0.13, height * 0.13, rng, 8);
    ctx.fillStyle = PALETTE.goldLight;
    blob(ctx, width * 0.5, height * 0.22, width * 0.07, height * 0.09, rng, 7);
    dryBrush(ctx, width, height * 0.6, [PALETTE.gold, PALETTE.crimsonLight], 18, rng, 0.25);
}

function graves(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.92, width * 0.8, rng);
    [[0.3, 0.42, 0.2], [0.62, 0.5, 0.17]].forEach(([x, top, w]) => {
        ctx.fillStyle = PALETTE.parchment;
        knife(ctx, width * x, height * top, width * w, height * (0.9 - top), rng, 0.05);
        ctx.save();
        ctx.globalAlpha = 0.4;
        ctx.fillStyle = PALETTE.charcoal;
        knife(ctx, width * (x + w * 0.6), height * top, width * w * 0.4, height * (0.9 - top), rng, 0.05);
        ctx.restore();
    });
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = PALETTE.olive;
    blob(ctx, width * 0.5, height * 0.88, width * 0.4, height * 0.06, rng, 9);
    ctx.restore();
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.slate], 16, rng, 0.24);
}

function shrine(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.93, width * 0.85, rng);
    ctx.fillStyle = PALETTE.slateLight;
    knife(ctx, width * 0.2, height * 0.36, width * 0.6, height * 0.56, rng, 0.05);
    ctx.fillStyle = PALETTE.charcoal;
    knife(ctx, width * 0.36, height * 0.48, width * 0.28, height * 0.44, rng, 0.05);
    roof(ctx, width * 0.12, height * 0.08, width * 0.76, height * 0.3, rng, PALETTE.slate);
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = PALETTE.ultramarine;
    blob(ctx, width * 0.5, height * 0.62, width * 0.1, height * 0.1, rng, 8);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = PALETTE.olive;
    blob(ctx, width * 0.24, height * 0.84, width * 0.2, height * 0.08, rng, 8);
    ctx.restore();
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.olive, PALETTE.charcoal], 22, rng, 0.28);
}

function bridge(ctx, width, height, rng) {
    ctx.fillStyle = PALETTE.umber;
    knife(ctx, 0, height * 0.18, width, height * 0.68, rng, 0.02);
    ctx.save();
    for (let x = 0; x < width; x += width / 6) {
        ctx.globalAlpha = between(rng, 0.3, 0.7);
        ctx.fillStyle = pick(rng, [PALETTE.sienna, PALETTE.umberDeep, PALETTE.siennaLight]);
        knife(ctx, x + 2, height * 0.2, width / 6 - 5, height * 0.64, rng, 0.02);
    }
    ctx.restore();
    ctx.fillStyle = PALETTE.umberDeep;
    knife(ctx, 0, height * 0.1, width, height * 0.09, rng, 0.02);
    knife(ctx, 0, height * 0.82, width, height * 0.09, rng, 0.02);
    dryBrush(ctx, width, height, [PALETTE.goldLight, PALETTE.umberDeep], 18, rng, 0.35);
}

function weaponRack(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.92, width * 0.8, rng);
    ctx.fillStyle = PALETTE.umberDeep;
    knife(ctx, width * 0.14, height * 0.34, width * 0.72, height * 0.1, rng, 0.03);
    knife(ctx, width * 0.16, height * 0.34, width * 0.07, height * 0.58, rng, 0.03);
    knife(ctx, width * 0.77, height * 0.34, width * 0.07, height * 0.58, rng, 0.03);
    [0.3, 0.45, 0.6, 0.72].forEach(x => {
        ctx.strokeStyle = pick(rng, [PALETTE.slateLight, PALETTE.slate, PALETTE.parchment]);
        ctx.lineWidth = between(rng, 3, 6);
        ctx.beginPath();
        ctx.moveTo(width * x, height * 0.36);
        ctx.lineTo(width * (x + between(rng, -0.04, 0.04)), height * 0.9);
        ctx.stroke();
    });
    dryBrush(ctx, width, height, [PALETTE.umber, PALETTE.slateLight], 16, rng, 0.3);
}

function chessTable(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.92, width * 0.85, rng);
    ctx.fillStyle = PALETTE.umber;
    knife(ctx, width * 0.12, height * 0.42, width * 0.76, height * 0.2, rng, 0.03);
    ctx.fillStyle = PALETTE.umberDeep;
    knife(ctx, width * 0.2, height * 0.6, width * 0.09, height * 0.32, rng, 0.03);
    knife(ctx, width * 0.71, height * 0.6, width * 0.09, height * 0.32, rng, 0.03);
    const cells = 4;
    const cell = (width * 0.62) / cells;
    for (let row = 0; row < cells; row += 1) {
        for (let col = 0; col < cells; col += 1) {
            if ((row + col) % 2) continue;
            ctx.globalAlpha = 0.7;
            ctx.fillStyle = PALETTE.parchment;
            knife(ctx, width * 0.19 + col * cell, height * 0.43 + row * cell * 0.32, cell, cell * 0.32, rng, 0.05);
        }
    }
    ctx.globalAlpha = 1;
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.umberDeep], 14, rng, 0.28);
}

function banner(ctx, width, height, rng, color = PALETTE.ultramarine) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(width * 0.24, height * 0.06);
    ctx.lineTo(width * 0.76, height * 0.06);
    ctx.lineTo(width * 0.72, height * 0.72);
    ctx.lineTo(width * 0.5, height * 0.58);
    ctx.lineTo(width * 0.28, height * 0.74);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = PALETTE.charcoal;
    knife(ctx, width * 0.54, height * 0.08, width * 0.2, height * 0.6, rng, 0.05);
    ctx.restore();
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = PALETTE.gold;
    blob(ctx, width * 0.5, height * 0.34, width * 0.12, height * 0.12, rng, 7);
    ctx.globalAlpha = 1;
    dryBrush(ctx, width, height, [PALETTE.ultramarineLight, PALETTE.charcoal], 18, rng, 0.3);
}

/** Academy courtyard fountain: tiered basin, spout, and a pale water sheet. */
function fountain(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.94, width * 0.92, rng);
    ctx.fillStyle = PALETTE.slate;
    knife(ctx, width * 0.08, height * 0.6, width * 0.84, height * 0.3, rng, 0.05);
    ctx.fillStyle = PALETTE.slateLight;
    blob(ctx, width * 0.5, height * 0.6, width * 0.42, height * 0.12, rng, 11);
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = PALETTE.ultramarineLight;
    blob(ctx, width * 0.5, height * 0.61, width * 0.34, height * 0.09, rng, 12);
    ctx.restore();
    ctx.fillStyle = PALETTE.ivory;
    knife(ctx, width * 0.44, height * 0.24, width * 0.12, height * 0.38, rng, 0.05);
    blob(ctx, width * 0.5, height * 0.22, width * 0.18, height * 0.07, rng, 9);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = PALETTE.parchment;
    [0.36, 0.64].forEach(x => {
        knife(ctx, width * x, height * 0.26, width * 0.04, height * 0.3, rng, 0.14);
    });
    ctx.restore();
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.ultramarineLight, PALETTE.slate], 24, rng, 0.26);
}

/** Carved stone practice board — the Domain Garden is paved with these. */
function stoneBoard(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.9, width * 0.88, rng);
    ctx.fillStyle = PALETTE.slate;
    knife(ctx, width * 0.08, height * 0.34, width * 0.84, height * 0.5, rng, 0.04);
    const cells = 4;
    const cell = (width * 0.72) / cells;
    for (let row = 0; row < cells; row += 1) {
        for (let col = 0; col < cells; col += 1) {
            if ((row + col) % 2) continue;
            ctx.save();
            ctx.globalAlpha = 0.68;
            ctx.fillStyle = PALETTE.parchment;
            knife(ctx, width * 0.14 + col * cell, height * 0.37 + row * cell * 0.3,
                cell, cell * 0.3, rng, 0.06);
            ctx.restore();
        }
    }
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = PALETTE.oliveDeep;
    blob(ctx, width * 0.2, height * 0.8, width * 0.16, height * 0.06, rng, 8);
    blob(ctx, width * 0.78, height * 0.78, width * 0.14, height * 0.06, rng, 8);
    ctx.restore();
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.olive, PALETTE.charcoal], 18, rng, 0.24);
}

/** Reading stand for the Technique Archive and the Hall of Strategy. */
function lectern(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.92, width * 0.66, rng);
    ctx.fillStyle = PALETTE.umberDeep;
    knife(ctx, width * 0.42, height * 0.42, width * 0.16, height * 0.5, rng, 0.04);
    knife(ctx, width * 0.28, height * 0.86, width * 0.44, height * 0.08, rng, 0.05);
    ctx.fillStyle = PALETTE.umber;
    ctx.beginPath();
    ctx.moveTo(width * 0.16, height * 0.42);
    ctx.lineTo(width * 0.84, height * 0.36);
    ctx.lineTo(width * 0.8, height * 0.2);
    ctx.lineTo(width * 0.2, height * 0.26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.parchment;
    knife(ctx, width * 0.26, height * 0.24, width * 0.48, height * 0.13, rng, 0.06);
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = PALETTE.charcoal;
    [0.3, 0.36, 0.42].forEach(y => {
        knife(ctx, width * 0.3, height * y * 0.9, width * 0.32, height * 0.012, rng, 0.2);
    });
    ctx.restore();
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.umberDeep, PALETTE.gold], 16, rng, 0.26);
}

function statue(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.93, width * 0.7, rng);
    ctx.fillStyle = PALETTE.slate;
    knife(ctx, width * 0.26, height * 0.78, width * 0.48, height * 0.16, rng, 0.06);
    ctx.fillStyle = PALETTE.slateLight;
    knife(ctx, width * 0.36, height * 0.3, width * 0.28, height * 0.5, rng, 0.08);
    blob(ctx, width * 0.5, height * 0.24, width * 0.13, height * 0.1, rng, 8);
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = PALETTE.oliveDeep;
    blob(ctx, width * 0.42, height * 0.56, width * 0.14, height * 0.14, rng, 9);
    blob(ctx, width * 0.6, height * 0.82, width * 0.16, height * 0.06, rng, 8);
    ctx.restore();
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.olive, PALETTE.charcoal], 20, rng, 0.26);
}

/* ------------------------------------------------------------------ */
/* Interior furniture                                                  */
/*                                                                     */
/* Everything indoors is built from two primitives: a chunky carcass    */
/* (body plus a lighter top face, read as a 40 degree view) and loose   */
/* clutter blobs. Detail is kept low so the pieces stay legible at      */
/* one or two tiles wide.                                              */
/* ------------------------------------------------------------------ */

function carcass(ctx, x, y, width, height, rng, {
    body = PALETTE.umber,
    top = PALETTE.sienna,
    topDepth = 0.24
} = {}) {
    ctx.fillStyle = body;
    knife(ctx, x, y + height * topDepth, width, height * (1 - topDepth), rng, 0.04);
    ctx.fillStyle = top;
    knife(ctx, x, y, width, height * topDepth * 1.4, rng, 0.06);
    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = PALETTE.umberDeep;
    knife(ctx, x, y + height * 0.86, width, height * 0.16, rng, 0.05);
    ctx.restore();
}

function clutter(ctx, cx, cy, radius, rng, colors, count = 5) {
    ctx.save();
    for (let index = 0; index < count; index += 1) {
        ctx.globalAlpha = between(rng, 0.55, 0.95);
        ctx.fillStyle = pick(rng, colors);
        blob(
            ctx,
            cx + between(rng, -radius, radius),
            cy + between(rng, -radius * 0.4, radius * 0.4),
            radius * between(rng, 0.18, 0.38),
            radius * between(rng, 0.14, 0.3),
            rng, 7
        );
    }
    ctx.restore();
}

function emberGlow(ctx, cx, cy, radius, rng) {
    ctx.save();
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    glow.addColorStop(0, 'rgba(233, 176, 88, 0.9)');
    glow.addColorStop(0.5, 'rgba(196, 108, 46, 0.45)');
    glow.addColorStop(1, 'rgba(120, 52, 24, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.85;
    [PALETTE.goldLight, PALETTE.sienna, PALETTE.crimsonLight].forEach((color, index) => {
        ctx.fillStyle = color;
        blob(ctx, cx + between(rng, -radius * 0.2, radius * 0.2), cy - index * radius * 0.14,
            radius * (0.34 - index * 0.08), radius * (0.3 - index * 0.06), rng, 8);
    });
    ctx.restore();
}

function bed(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.94, width * 0.88, rng);
    carcass(ctx, width * 0.06, height * 0.42, width * 0.88, height * 0.5, rng, {
        body: PALETTE.umberDeep, top: PALETTE.umber
    });
    // Headboard.
    ctx.fillStyle = PALETTE.umberDeep;
    knife(ctx, width * 0.04, height * 0.14, width * 0.14, height * 0.5, rng, 0.05);
    // Mattress and blanket.
    ctx.fillStyle = PALETTE.parchment;
    knife(ctx, width * 0.12, height * 0.36, width * 0.78, height * 0.22, rng, 0.07);
    ctx.fillStyle = PALETTE.ultramarine;
    knife(ctx, width * 0.34, height * 0.38, width * 0.56, height * 0.24, rng, 0.09);
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = PALETTE.ultramarineLight;
    knife(ctx, width * 0.42, height * 0.39, width * 0.3, height * 0.1, rng, 0.12);
    ctx.restore();
    ctx.fillStyle = PALETTE.ivory;
    blob(ctx, width * 0.22, height * 0.4, width * 0.11, height * 0.07, rng, 8);
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.umberDeep, PALETTE.ultramarineLight], 20, rng, 0.28);
}

function hearth(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.94, width * 0.85, rng);
    ctx.fillStyle = PALETTE.slate;
    knife(ctx, width * 0.08, height * 0.1, width * 0.84, height * 0.82, rng, 0.05);
    ctx.save();
    ctx.globalAlpha = 0.5;
    for (let index = 0; index < 14; index += 1) {
        ctx.fillStyle = pick(rng, [PALETTE.slateLight, PALETTE.charcoal, PALETTE.parchment]);
        knife(ctx, between(rng, width * 0.1, width * 0.78), between(rng, height * 0.12, height * 0.84),
            width * 0.16, height * 0.1, rng, 0.14);
    }
    ctx.restore();
    // Fire box.
    ctx.fillStyle = PALETTE.umberDeep;
    knife(ctx, width * 0.26, height * 0.46, width * 0.48, height * 0.44, rng, 0.05);
    emberGlow(ctx, width * 0.5, height * 0.72, width * 0.26, rng);
    ctx.fillStyle = PALETTE.charcoal;
    [0.36, 0.5, 0.62].forEach(x => knife(ctx, width * x, height * 0.8, width * 0.1, height * 0.08, rng, 0.2));
    // Mantel.
    ctx.fillStyle = PALETTE.umber;
    knife(ctx, width * 0.04, height * 0.34, width * 0.92, height * 0.1, rng, 0.04);
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.charcoal, PALETTE.sienna], 24, rng, 0.26);
}

function chest(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.93, width * 0.78, rng);
    carcass(ctx, width * 0.14, height * 0.4, width * 0.72, height * 0.5, rng, {
        body: PALETTE.umber, top: PALETTE.siennaLight, topDepth: 0.3
    });
    ctx.fillStyle = PALETTE.charcoal;
    [0.26, 0.62].forEach(x => knife(ctx, width * x, height * 0.4, width * 0.08, height * 0.5, rng, 0.04));
    ctx.fillStyle = PALETTE.gold;
    blob(ctx, width * 0.5, height * 0.66, width * 0.06, height * 0.05, rng, 7);
    dryBrush(ctx, width, height, [PALETTE.goldLight, PALETTE.umberDeep], 14, rng, 0.3);
}

function shelf(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.94, width * 0.8, rng);
    ctx.fillStyle = PALETTE.umberDeep;
    knife(ctx, width * 0.1, height * 0.06, width * 0.8, height * 0.88, rng, 0.03);
    ctx.fillStyle = PALETTE.umber;
    knife(ctx, width * 0.14, height * 0.1, width * 0.72, height * 0.8, rng, 0.03);
    [0.26, 0.48, 0.7].forEach(y => {
        ctx.fillStyle = PALETTE.sienna;
        knife(ctx, width * 0.14, height * y, width * 0.72, height * 0.05, rng, 0.05);
        clutter(ctx, width * 0.5, height * (y - 0.06), width * 0.3, rng,
            [PALETTE.parchment, PALETTE.ivory, PALETTE.charcoal, PALETTE.goldLight], 5);
    });
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.umberDeep], 18, rng, 0.28);
}

function barrel(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.93, width * 0.7, rng);
    ctx.fillStyle = PALETTE.umber;
    knife(ctx, width * 0.22, height * 0.24, width * 0.56, height * 0.68, rng, 0.09);
    ctx.fillStyle = PALETTE.siennaLight;
    blob(ctx, width * 0.5, height * 0.28, width * 0.28, height * 0.09, rng, 9);
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = PALETTE.charcoal;
    [0.42, 0.72].forEach(y => knife(ctx, width * 0.2, height * y, width * 0.6, height * 0.06, rng, 0.05));
    ctx.restore();
    dryBrush(ctx, width, height, [PALETTE.goldLight, PALETTE.umberDeep], 12, rng, 0.32);
}

function anvil(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.93, width * 0.8, rng);
    // Stump.
    ctx.fillStyle = PALETTE.umberDeep;
    knife(ctx, width * 0.28, height * 0.56, width * 0.44, height * 0.38, rng, 0.06);
    ctx.fillStyle = PALETTE.umber;
    blob(ctx, width * 0.5, height * 0.58, width * 0.23, height * 0.07, rng, 9);
    // Anvil body.
    ctx.fillStyle = PALETTE.charcoal;
    knife(ctx, width * 0.22, height * 0.34, width * 0.56, height * 0.14, rng, 0.05);
    knife(ctx, width * 0.38, height * 0.44, width * 0.24, height * 0.16, rng, 0.05);
    ctx.beginPath();
    ctx.moveTo(width * 0.22, height * 0.36);
    ctx.lineTo(width * 0.06, height * 0.42);
    ctx.lineTo(width * 0.24, height * 0.47);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = PALETTE.slateLight;
    knife(ctx, width * 0.26, height * 0.34, width * 0.46, height * 0.05, rng, 0.08);
    ctx.restore();
    dryBrush(ctx, width, height, [PALETTE.slateLight, PALETTE.sienna], 14, rng, 0.3);
}

function oven(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.94, width * 0.86, rng);
    ctx.fillStyle = PALETTE.parchment;
    knife(ctx, width * 0.1, height * 0.5, width * 0.8, height * 0.42, rng, 0.05);
    // Dome.
    ctx.beginPath();
    ctx.moveTo(width * 0.1, height * 0.56);
    ctx.quadraticCurveTo(width * 0.5, height * 0.02, width * 0.9, height * 0.56);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = 0.45;
    for (let index = 0; index < 12; index += 1) {
        ctx.fillStyle = pick(rng, [PALETTE.sienna, PALETTE.slateLight, PALETTE.umber]);
        knife(ctx, between(rng, width * 0.14, width * 0.74), between(rng, height * 0.2, height * 0.84),
            width * 0.14, height * 0.08, rng, 0.16);
    }
    ctx.restore();
    ctx.fillStyle = PALETTE.umberDeep;
    ctx.beginPath();
    ctx.ellipse(width * 0.5, height * 0.62, width * 0.2, height * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    emberGlow(ctx, width * 0.5, height * 0.64, width * 0.19, rng);
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.sienna, PALETTE.charcoal], 20, rng, 0.26);
}

function counter(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.93, width * 0.9, rng);
    carcass(ctx, width * 0.05, height * 0.38, width * 0.9, height * 0.54, rng, {
        body: PALETTE.umber, top: PALETTE.siennaLight, topDepth: 0.22
    });
    clutter(ctx, width * 0.34, height * 0.4, width * 0.2, rng,
        [PALETTE.goldLight, PALETTE.sienna, PALETTE.parchment], 6);
    clutter(ctx, width * 0.7, height * 0.41, width * 0.14, rng,
        [PALETTE.ivory, PALETTE.gold], 4);
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.umberDeep], 16, rng, 0.3);
}

function workbench(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.93, width * 0.9, rng);
    ctx.fillStyle = PALETTE.umber;
    knife(ctx, width * 0.06, height * 0.42, width * 0.88, height * 0.16, rng, 0.04);
    ctx.fillStyle = PALETTE.umberDeep;
    knife(ctx, width * 0.14, height * 0.56, width * 0.08, height * 0.36, rng, 0.04);
    knife(ctx, width * 0.78, height * 0.56, width * 0.08, height * 0.36, rng, 0.04);
    // Tools and offcuts on the surface.
    ctx.save();
    [0.2, 0.36, 0.55, 0.72].forEach(x => {
        ctx.globalAlpha = between(rng, 0.6, 0.95);
        ctx.strokeStyle = pick(rng, [PALETTE.charcoal, PALETTE.slateLight, PALETTE.sienna]);
        ctx.lineWidth = between(rng, 2.5, 5);
        ctx.beginPath();
        ctx.moveTo(width * x, height * 0.42);
        ctx.lineTo(width * (x + between(rng, -0.05, 0.05)), height * (0.42 - between(rng, 0.1, 0.24)));
        ctx.stroke();
    });
    ctx.restore();
    clutter(ctx, width * 0.5, height * 0.88, width * 0.4, rng,
        [PALETTE.goldLight, PALETTE.parchment, PALETTE.siennaLight], 8);
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.umberDeep], 16, rng, 0.3);
}

function altar(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.94, width * 0.85, rng);
    ctx.fillStyle = PALETTE.slateLight;
    knife(ctx, width * 0.12, height * 0.44, width * 0.76, height * 0.48, rng, 0.04);
    ctx.fillStyle = PALETTE.parchment;
    knife(ctx, width * 0.08, height * 0.36, width * 0.84, height * 0.12, rng, 0.05);
    // Cloth.
    ctx.fillStyle = PALETTE.crimson;
    knife(ctx, width * 0.3, height * 0.4, width * 0.4, height * 0.34, rng, 0.09);
    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = PALETTE.gold;
    knife(ctx, width * 0.46, height * 0.16, width * 0.06, height * 0.22, rng, 0.06);
    knife(ctx, width * 0.38, height * 0.22, width * 0.22, height * 0.05, rng, 0.06);
    ctx.restore();
    [0.2, 0.78].forEach(x => {
        ctx.fillStyle = PALETTE.ivory;
        knife(ctx, width * x, height * 0.24, width * 0.045, height * 0.14, rng, 0.05);
        emberGlow(ctx, width * (x + 0.022), height * 0.23, width * 0.07, rng);
    });
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.charcoal, PALETTE.crimsonLight], 20, rng, 0.26);
}

function pew(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.92, width * 0.9, rng);
    ctx.fillStyle = PALETTE.umber;
    knife(ctx, width * 0.05, height * 0.46, width * 0.9, height * 0.14, rng, 0.03);
    ctx.fillStyle = PALETTE.umberDeep;
    knife(ctx, width * 0.05, height * 0.2, width * 0.9, height * 0.2, rng, 0.04);
    knife(ctx, width * 0.1, height * 0.58, width * 0.07, height * 0.3, rng, 0.04);
    knife(ctx, width * 0.83, height * 0.58, width * 0.07, height * 0.3, rng, 0.04);
    dryBrush(ctx, width, height, [PALETTE.siennaLight, PALETTE.umberDeep], 12, rng, 0.32);
}

function desk(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.93, width * 0.85, rng);
    carcass(ctx, width * 0.08, height * 0.4, width * 0.84, height * 0.52, rng, {
        body: PALETTE.umberDeep, top: PALETTE.umber, topDepth: 0.2
    });
    // An open book and a candle stub.
    ctx.fillStyle = PALETTE.parchment;
    knife(ctx, width * 0.28, height * 0.34, width * 0.34, height * 0.13, rng, 0.08);
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = PALETTE.charcoal;
    ctx.lineWidth = 1.6;
    for (let index = 0; index < 4; index += 1) {
        const y = height * (0.37 + index * 0.02);
        ctx.beginPath();
        ctx.moveTo(width * 0.31, y);
        ctx.lineTo(width * 0.58, y);
        ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = PALETTE.ivory;
    knife(ctx, width * 0.7, height * 0.26, width * 0.04, height * 0.14, rng, 0.05);
    emberGlow(ctx, width * 0.72, height * 0.25, width * 0.06, rng);
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.umberDeep], 14, rng, 0.3);
}

function rug(ctx, width, height, rng) {
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = PALETTE.crimson;
    knife(ctx, width * 0.04, height * 0.12, width * 0.92, height * 0.76, rng, 0.06);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = PALETTE.gold;
    knife(ctx, width * 0.14, height * 0.24, width * 0.72, height * 0.52, rng, 0.08);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = PALETTE.crimsonLight;
    knife(ctx, width * 0.3, height * 0.36, width * 0.4, height * 0.28, rng, 0.1);
    ctx.restore();
    dryBrush(ctx, width, height, [PALETTE.goldLight, PALETTE.umberDeep, PALETTE.ivory], 22, rng, 0.34);
}

function painting(ctx, width, height, rng) {
    ctx.fillStyle = PALETTE.gold;
    knife(ctx, width * 0.1, height * 0.1, width * 0.8, height * 0.72, rng, 0.03);
    ctx.fillStyle = PALETTE.umberDeep;
    knife(ctx, width * 0.16, height * 0.16, width * 0.68, height * 0.6, rng, 0.03);
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = PALETTE.sienna;
    blob(ctx, width * 0.5, height * 0.56, width * 0.2, height * 0.16, rng, 8);
    ctx.fillStyle = PALETTE.parchment;
    blob(ctx, width * 0.5, height * 0.36, width * 0.11, height * 0.1, rng, 8);
    ctx.restore();
    dryBrush(ctx, width, height, [PALETTE.goldLight, PALETTE.charcoal], 12, rng, 0.3);
}

function candles(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.92, width * 0.6, rng);
    ctx.fillStyle = PALETTE.charcoal;
    knife(ctx, width * 0.3, height * 0.76, width * 0.4, height * 0.14, rng, 0.06);
    [0.36, 0.5, 0.64].forEach((x, index) => {
        ctx.fillStyle = PALETTE.ivory;
        knife(ctx, width * x, height * (0.42 + index % 2 * 0.08), width * 0.08, height * 0.36, rng, 0.05);
        emberGlow(ctx, width * (x + 0.04), height * (0.4 + index % 2 * 0.08), width * 0.14, rng);
    });
    dryBrush(ctx, width, height, [PALETTE.goldLight, PALETTE.charcoal], 10, rng, 0.3);
}

function noticeboard(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.94, width * 0.7, rng);
    ctx.fillStyle = PALETTE.umberDeep;
    knife(ctx, width * 0.42, height * 0.5, width * 0.16, height * 0.44, rng, 0.04);
    ctx.fillStyle = PALETTE.umber;
    knife(ctx, width * 0.08, height * 0.08, width * 0.84, height * 0.5, rng, 0.03);
    ctx.save();
    for (let index = 0; index < 5; index += 1) {
        ctx.globalAlpha = between(rng, 0.7, 1);
        ctx.fillStyle = pick(rng, [PALETTE.parchment, PALETTE.ivory]);
        knife(ctx, between(rng, width * 0.12, width * 0.66), between(rng, height * 0.12, height * 0.38),
            width * 0.2, height * 0.16, rng, 0.1);
    }
    ctx.restore();
    dryBrush(ctx, width, height, [PALETTE.charcoal, PALETTE.goldLight], 14, rng, 0.3);
}

function crate(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.93, width * 0.72, rng);
    carcass(ctx, width * 0.18, height * 0.42, width * 0.64, height * 0.5, rng, {
        body: PALETTE.siennaLight, top: PALETTE.goldLight, topDepth: 0.26
    });
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = PALETTE.umberDeep;
    ctx.lineWidth = 3;
    ctx.strokeRect(width * 0.22, height * 0.52, width * 0.56, height * 0.34);
    ctx.restore();
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.umberDeep], 10, rng, 0.32);
}

function stool(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.92, width * 0.6, rng);
    ctx.fillStyle = PALETTE.sienna;
    blob(ctx, width * 0.5, height * 0.5, width * 0.28, height * 0.12, rng, 9);
    ctx.fillStyle = PALETTE.umberDeep;
    [0.32, 0.5, 0.66].forEach(x => knife(ctx, width * x, height * 0.54, width * 0.07, height * 0.36, rng, 0.06));
    dryBrush(ctx, width, height, [PALETTE.goldLight, PALETTE.umberDeep], 8, rng, 0.3);
}

/* ------------------------------------------------------------------ */
/* Chapter 2 props — the road, the crossing, and the dead mine         */
/* ------------------------------------------------------------------ */

function milestone(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.92, width * 0.62, rng);
    ctx.fillStyle = PALETTE.slateLight;
    knife(ctx, width * 0.32, height * 0.34, width * 0.36, height * 0.58, rng, 0.05);
    ctx.fillStyle = PALETTE.parchment;
    knife(ctx, width * 0.36, height * 0.36, width * 0.16, height * 0.52, rng, 0.07);
    ctx.fillStyle = PALETTE.slate;
    blob(ctx, width * 0.5, height * 0.34, width * 0.2, height * 0.07, rng, 8);
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = PALETTE.charcoal;
    ctx.lineWidth = Math.max(2, width * 0.02);
    [0.5, 0.6, 0.7].forEach(y => {
        ctx.beginPath();
        ctx.moveTo(width * 0.4, height * y);
        ctx.lineTo(width * 0.6, height * y);
        ctx.stroke();
    });
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = PALETTE.oliveDeep;
    blob(ctx, width * 0.36, height * 0.84, width * 0.14, height * 0.06, rng, 8);
    ctx.restore();
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.charcoal], 12, rng, 0.3);
}

function wagon(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.93, width * 0.92, rng);
    // Bed and canvas tilt.
    ctx.fillStyle = PALETTE.umber;
    knife(ctx, width * 0.12, height * 0.56, width * 0.76, height * 0.22, rng, 0.03);
    ctx.fillStyle = PALETTE.parchment;
    ctx.beginPath();
    ctx.moveTo(width * 0.16, height * 0.58);
    ctx.quadraticCurveTo(width * 0.5, height * 0.06, width * 0.84, height * 0.58);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = PALETTE.umberDeep;
    ctx.beginPath();
    ctx.moveTo(width * 0.58, height * 0.58);
    ctx.quadraticCurveTo(width * 0.72, height * 0.18, width * 0.84, height * 0.58);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = PALETTE.siennaLight;
    ctx.lineWidth = Math.max(2, width * 0.014);
    [0.3, 0.45, 0.6, 0.72].forEach(t => {
        ctx.beginPath();
        ctx.moveTo(width * (0.16 + t * 0.68), height * 0.58);
        ctx.quadraticCurveTo(width * 0.5, height * (0.1 + Math.abs(t - 0.5) * 0.4), width * (0.16 + t * 0.68), height * 0.2);
        ctx.stroke();
    });
    ctx.restore();
    // Wheels.
    [0.28, 0.74].forEach(x => {
        ctx.fillStyle = PALETTE.umberDeep;
        blob(ctx, width * x, height * 0.8, width * 0.13, height * 0.13, rng, 10);
        ctx.fillStyle = PALETTE.siennaLight;
        blob(ctx, width * x, height * 0.8, width * 0.06, height * 0.06, rng, 8);
    });
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.umberDeep, PALETTE.gold], 20, rng, 0.28);
}

function windmill(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.95, width * 0.7, rng);
    ctx.fillStyle = PALETTE.parchment;
    ctx.beginPath();
    ctx.moveTo(width * 0.34, height * 0.94);
    ctx.lineTo(width * 0.4, height * 0.32);
    ctx.lineTo(width * 0.6, height * 0.32);
    ctx.lineTo(width * 0.66, height * 0.94);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = PALETTE.umber;
    knife(ctx, width * 0.52, height * 0.34, width * 0.14, height * 0.6, rng, 0.03);
    ctx.restore();
    roof(ctx, width * 0.34, height * 0.16, width * 0.32, height * 0.18, rng, PALETTE.umberDeep);
    // Sails.
    ctx.save();
    ctx.translate(width * 0.5, height * 0.3);
    ctx.rotate(0.35);
    ctx.fillStyle = PALETTE.umber;
    for (let arm = 0; arm < 4; arm += 1) {
        ctx.rotate(Math.PI / 2);
        knife(ctx, -width * 0.02, 0, width * 0.04, -height * 0.26, rng, 0.02);
        ctx.save();
        ctx.globalAlpha = 0.6;
        ctx.fillStyle = PALETTE.ivory;
        knife(ctx, width * 0.02, -height * 0.24, width * 0.06, height * 0.2, rng, 0.06);
        ctx.restore();
        ctx.fillStyle = PALETTE.umber;
    }
    ctx.restore();
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.charcoal], 18, rng, 0.26);
}

function wildflowers(ctx, width, height, rng) {
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = PALETTE.oliveDeep;
    blob(ctx, width * 0.5, height * 0.74, width * 0.36, height * 0.16, rng, 10);
    ctx.restore();
    const petals = [PALETTE.ivory, PALETTE.crimsonLight, PALETTE.goldLight, PALETTE.ultramarineLight];
    for (let index = 0; index < 16; index += 1) {
        const x = between(rng, width * 0.16, width * 0.84);
        const y = between(rng, height * 0.4, height * 0.78);
        ctx.strokeStyle = PALETTE.olive;
        ctx.lineWidth = Math.max(1, width * 0.012);
        ctx.beginPath();
        ctx.moveTo(x, y + height * 0.16);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.fillStyle = pick(rng, petals);
        blob(ctx, x, y, width * 0.035, width * 0.03, rng, 6);
    }
    speckle(ctx, width, height, [PALETTE.ivory, PALETTE.goldLight], 24, rng, width * 0.02);
}

function signpost(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.93, width * 0.5, rng);
    ctx.fillStyle = PALETTE.umberDeep;
    knife(ctx, width * 0.45, height * 0.22, width * 0.1, height * 0.7, rng, 0.04);
    [[0.14, 0.28, 1], [0.44, 0.24, -1]].forEach(([y, w, dir]) => {
        ctx.fillStyle = PALETTE.sienna;
        const x = dir > 0 ? width * 0.5 : width * (0.5 - w);
        knife(ctx, x, height * y, width * w, height * 0.14, rng, 0.04);
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = PALETTE.charcoal;
        ctx.lineWidth = Math.max(1, width * 0.014);
        ctx.beginPath();
        ctx.moveTo(x + width * 0.03, height * (y + 0.07));
        ctx.lineTo(x + width * (w - 0.03), height * (y + 0.07));
        ctx.stroke();
        ctx.restore();
    });
    dryBrush(ctx, width, height, [PALETTE.goldLight, PALETTE.umberDeep], 10, rng, 0.3);
}

function minecart(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.9, width * 0.8, rng);
    // Rails under it.
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = PALETTE.charcoal;
    knife(ctx, width * 0.06, height * 0.82, width * 0.88, height * 0.05, rng, 0.04);
    ctx.restore();
    const rust = '#7a4726';
    ctx.fillStyle = rust;
    ctx.beginPath();
    ctx.moveTo(width * 0.2, height * 0.4);
    ctx.lineTo(width * 0.8, height * 0.4);
    ctx.lineTo(width * 0.72, height * 0.76);
    ctx.lineTo(width * 0.28, height * 0.76);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = PALETTE.charcoal;
    knife(ctx, width * 0.52, height * 0.42, width * 0.22, height * 0.32, rng, 0.05);
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = PALETTE.umberDeep;
    blob(ctx, width * 0.5, height * 0.42, width * 0.26, height * 0.05, rng, 9);
    ctx.restore();
    [0.36, 0.66].forEach(x => {
        ctx.fillStyle = PALETTE.charcoal;
        blob(ctx, width * x, height * 0.78, width * 0.08, height * 0.07, rng, 9);
    });
    speckle(ctx, width, height, ['#9c5a2e', PALETTE.charcoal], 40, rng, width * 0.02);
}

function crane(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.95, width * 0.7, rng);
    ctx.fillStyle = PALETTE.umberDeep;
    knife(ctx, width * 0.42, height * 0.3, width * 0.12, height * 0.64, rng, 0.03);
    // Snapped boom.
    ctx.save();
    ctx.translate(width * 0.48, height * 0.32);
    ctx.rotate(-0.52);
    ctx.fillStyle = PALETTE.umber;
    knife(ctx, 0, -width * 0.05, width * 0.62, width * 0.09, rng, 0.03);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = PALETTE.parchment;
    ctx.lineWidth = Math.max(1, width * 0.012);
    ctx.beginPath();
    ctx.moveTo(width * 0.78, height * 0.14);
    ctx.lineTo(width * 0.74, height * 0.56);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = PALETTE.charcoal;
    blob(ctx, width * 0.74, height * 0.6, width * 0.08, height * 0.05, rng, 8);
    ctx.fillStyle = PALETTE.umber;
    knife(ctx, width * 0.24, height * 0.86, width * 0.52, height * 0.08, rng, 0.05);
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.charcoal], 16, rng, 0.3);
}

function warningBell(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.94, width * 0.6, rng);
    ctx.fillStyle = PALETTE.umberDeep;
    knife(ctx, width * 0.16, height * 0.24, width * 0.08, height * 0.68, rng, 0.04);
    knife(ctx, width * 0.76, height * 0.24, width * 0.08, height * 0.68, rng, 0.04);
    knife(ctx, width * 0.14, height * 0.18, width * 0.72, height * 0.09, rng, 0.03);
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(width * 0.38, height * 0.3);
    ctx.quadraticCurveTo(width * 0.5, height * 0.66, width * 0.62, height * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.goldLight;
    blob(ctx, width * 0.46, height * 0.4, width * 0.05, height * 0.08, rng, 7);
    ctx.fillStyle = PALETTE.charcoal;
    blob(ctx, width * 0.5, height * 0.62, width * 0.04, height * 0.035, rng, 7);
    dryBrush(ctx, width, height, [PALETTE.goldLight, PALETTE.charcoal], 12, rng, 0.28);
}

function scaffold(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.94, width * 0.9, rng);
    ctx.fillStyle = PALETTE.sienna;
    knife(ctx, width * 0.04, height * 0.46, width * 0.92, height * 0.14, rng, 0.03);
    ctx.fillStyle = PALETTE.umber;
    [0.14, 0.44, 0.74].forEach(x => knife(ctx, width * x, height * 0.58, width * 0.1, height * 0.34, rng, 0.04));
    ctx.save();
    ctx.globalAlpha = 0.7;
    ctx.strokeStyle = PALETTE.umberDeep;
    ctx.lineWidth = Math.max(2, width * 0.016);
    ctx.beginPath();
    ctx.moveTo(width * 0.16, height * 0.9);
    ctx.lineTo(width * 0.5, height * 0.58);
    ctx.lineTo(width * 0.84, height * 0.9);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = PALETTE.siennaLight;
    knife(ctx, width * 0.06, height * 0.44, width * 0.88, height * 0.05, rng, 0.04);
    dryBrush(ctx, width, height, [PALETTE.goldLight, PALETTE.umberDeep], 18, rng, 0.3);
}

function campfire(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.86, width * 0.72, rng);
    ctx.fillStyle = PALETTE.slate;
    for (let index = 0; index < 8; index += 1) {
        const angle = (index / 8) * Math.PI * 2;
        blob(
            ctx,
            width * (0.5 + Math.cos(angle) * 0.3),
            height * (0.72 + Math.sin(angle) * 0.1),
            width * 0.08, height * 0.05, rng, 7
        );
    }
    ctx.fillStyle = PALETTE.umberDeep;
    knife(ctx, width * 0.32, height * 0.56, width * 0.36, height * 0.1, rng, 0.14);
    emberGlow(ctx, width * 0.5, height * 0.5, width * 0.42, rng);
    ctx.fillStyle = PALETTE.crimsonLight;
    blob(ctx, width * 0.5, height * 0.5, width * 0.14, height * 0.16, rng, 9);
    ctx.fillStyle = PALETTE.goldLight;
    blob(ctx, width * 0.5, height * 0.44, width * 0.07, height * 0.1, rng, 8);
    dryBrush(ctx, width, height, [PALETTE.goldLight, PALETTE.charcoal], 12, rng, 0.3);
}

function stump(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.9, width * 0.7, rng);
    ctx.fillStyle = PALETTE.umber;
    knife(ctx, width * 0.26, height * 0.5, width * 0.48, height * 0.4, rng, 0.06);
    ctx.fillStyle = PALETTE.siennaLight;
    blob(ctx, width * 0.5, height * 0.5, width * 0.25, height * 0.1, rng, 10);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = PALETTE.umberDeep;
    ctx.lineWidth = Math.max(1, width * 0.012);
    [0.06, 0.12, 0.18].forEach(r => {
        ctx.beginPath();
        ctx.ellipse(width * 0.5, height * 0.5, width * r, height * r * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
    });
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = PALETTE.oliveDeep;
    blob(ctx, width * 0.32, height * 0.56, width * 0.1, height * 0.05, rng, 8);
    ctx.restore();
    dryBrush(ctx, width, height, [PALETTE.goldLight, PALETTE.umberDeep], 12, rng, 0.3);
}

function boulder(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.9, width * 0.8, rng);
    ctx.fillStyle = PALETTE.slate;
    blob(ctx, width * 0.5, height * 0.62, width * 0.38, height * 0.3, rng, 11);
    ctx.fillStyle = PALETTE.slateLight;
    blob(ctx, width * 0.4, height * 0.5, width * 0.2, height * 0.14, rng, 9);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = PALETTE.oliveDeep;
    blob(ctx, width * 0.62, height * 0.72, width * 0.16, height * 0.07, rng, 9);
    ctx.restore();
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.charcoal], 14, rng, 0.3);
}

function tent(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.92, width * 0.86, rng);
    ctx.fillStyle = PALETTE.parchment;
    ctx.beginPath();
    ctx.moveTo(width * 0.5, height * 0.16);
    ctx.lineTo(width * 0.9, height * 0.88);
    ctx.lineTo(width * 0.1, height * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = PALETTE.umber;
    ctx.beginPath();
    ctx.moveTo(width * 0.5, height * 0.16);
    ctx.lineTo(width * 0.9, height * 0.88);
    ctx.lineTo(width * 0.56, height * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.charcoal;
    ctx.beginPath();
    ctx.moveTo(width * 0.5, height * 0.34);
    ctx.lineTo(width * 0.62, height * 0.88);
    ctx.lineTo(width * 0.38, height * 0.88);
    ctx.closePath();
    ctx.fill();
    dryBrush(ctx, width, height, [PALETTE.goldLight, PALETTE.umberDeep], 16, rng, 0.3);
}

/** The black stone board in the sealed chamber. Deliberately inert. */
function blackBoard(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.9, width * 0.9, rng);
    ctx.fillStyle = '#141018';
    knife(ctx, width * 0.08, height * 0.24, width * 0.84, height * 0.6, rng, 0.02);
    const cells = 8;
    const boardX = width * 0.14;
    const boardY = height * 0.3;
    const cell = (width * 0.72) / cells;
    for (let row = 0; row < cells; row += 1) {
        for (let col = 0; col < cells; col += 1) {
            if ((row + col) % 2) continue;
            ctx.fillStyle = '#2b2434';
            ctx.fillRect(boardX + col * cell, boardY + row * cell * 0.62, cell, cell * 0.62);
        }
    }
    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.strokeStyle = PALETTE.ultramarineLight;
    ctx.lineWidth = Math.max(1, width * 0.008);
    ctx.strokeRect(boardX, boardY, cell * cells, cell * cells * 0.62);
    ctx.restore();
    speckle(ctx, width, height, ['#3d3350', PALETTE.charcoal], 40, rng, width * 0.015);
}

function mineMouth(ctx, width, height, rng) {
    shadowPool(ctx, width * 0.5, height * 0.95, width * 0.9, rng);
    ctx.fillStyle = PALETTE.slate;
    knife(ctx, width * 0.06, height * 0.24, width * 0.88, height * 0.68, rng, 0.05);
    ctx.fillStyle = '#100c0a';
    ctx.beginPath();
    ctx.moveTo(width * 0.28, height * 0.9);
    ctx.lineTo(width * 0.32, height * 0.44);
    ctx.quadraticCurveTo(width * 0.5, height * 0.3, width * 0.68, height * 0.44);
    ctx.lineTo(width * 0.72, height * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.umber;
    knife(ctx, width * 0.24, height * 0.4, width * 0.08, height * 0.5, rng, 0.04);
    knife(ctx, width * 0.68, height * 0.4, width * 0.08, height * 0.5, rng, 0.04);
    knife(ctx, width * 0.22, height * 0.34, width * 0.56, height * 0.09, rng, 0.03);
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = PALETTE.charcoal;
    blob(ctx, width * 0.5, height * 0.86, width * 0.24, height * 0.07, rng, 10);
    ctx.restore();
    dryBrush(ctx, width, height, [PALETTE.ivory, PALETTE.charcoal, PALETTE.olive], 24, rng, 0.26);
}

const PROP_RECIPES = {
    oak: { size: [192, 224], draw: oakTree },
    pine: { size: [176, 232], draw: oakTree },
    well: { size: [160, 176], draw: stoneWell },
    stall: { size: [192, 176], draw: marketStall },
    ruin: { size: [160, 192], draw: ruinPillar },
    brazier: { size: [128, 176], draw: brazier },
    grave: { size: [160, 144], draw: graves },
    shrine: { size: [176, 192], draw: shrine },
    bridge: { size: [128, 128], draw: bridge },
    rack: { size: [160, 160], draw: weaponRack },
    table: { size: [176, 144], draw: chessTable },
    banner: { size: [128, 192], draw: banner },
    statue: { size: [160, 208], draw: statue },
    fountain: { size: [256, 208], draw: fountain },
    stoneboard: { size: [192, 160], draw: stoneBoard },
    lectern: { size: [160, 192], draw: lectern },

    bed: { size: [224, 168], draw: bed },
    hearth: { size: [208, 224], draw: hearth },
    chest: { size: [144, 128], draw: chest },
    shelf: { size: [176, 224], draw: shelf },
    barrel: { size: [128, 152], draw: barrel },
    anvil: { size: [160, 152], draw: anvil },
    oven: { size: [224, 216], draw: oven },
    counter: { size: [224, 152], draw: counter },
    workbench: { size: [224, 160], draw: workbench },
    altar: { size: [208, 192], draw: altar },
    pew: { size: [224, 136], draw: pew },
    desk: { size: [192, 152], draw: desk },
    rug: { size: [224, 192], draw: rug },
    painting: { size: [144, 160], draw: painting },
    candles: { size: [128, 152], draw: candles },
    noticeboard: { size: [160, 192], draw: noticeboard },
    crate: { size: [128, 136], draw: crate },
    stool: { size: [112, 128], draw: stool },

    milestone: { size: [112, 144], draw: milestone },
    wagon: { size: [256, 192], draw: wagon },
    windmill: { size: [224, 320], draw: windmill },
    flowers: { size: [144, 112], draw: wildflowers },
    signpost: { size: [160, 176], draw: signpost },
    minecart: { size: [176, 144], draw: minecart },
    crane: { size: [224, 288], draw: crane },
    bell: { size: [160, 192], draw: warningBell },
    scaffold: { size: [256, 160], draw: scaffold },
    campfire: { size: [160, 144], draw: campfire },
    stump: { size: [144, 120], draw: stump },
    boulder: { size: [176, 144], draw: boulder },
    tent: { size: [208, 176], draw: tent },
    blackboard: { size: [224, 176], draw: blackBoard },
    minemouth: { size: [256, 240], draw: mineMouth },

    house: { size: [224, 224], draw: (ctx, w, h, rng) => building(ctx, w, h, rng, {}) },
    inn: {
        size: [320, 272],
        draw: (ctx, w, h, rng) => {
            building(ctx, w, h, rng, { roofColor: PALETTE.umberDeep, windows: 4, sign: PALETTE.goldLight });
            // Chimney smoke and a lit doorway: the inn should read as warm.
            ctx.save();
            ctx.globalAlpha = 0.5;
            ctx.fillStyle = PALETTE.slateLight;
            blob(ctx, w * 0.74, h * 0.12, w * 0.09, h * 0.07, rng, 9);
            blob(ctx, w * 0.79, h * 0.04, w * 0.12, h * 0.06, rng, 9);
            ctx.globalAlpha = 0.85;
            ctx.fillStyle = PALETTE.goldLight;
            blob(ctx, w * 0.5, h * 0.8, w * 0.07, h * 0.09, rng, 8);
            ctx.restore();
        }
    },
    gate: {
        size: [352, 288],
        draw: (ctx, w, h, rng) => {
            shadowPool(ctx, w * 0.5, h * 0.95, w * 0.94, rng);
            ctx.fillStyle = PALETTE.parchment;
            knife(ctx, w * 0.04, h * 0.18, w * 0.26, h * 0.76, rng, 0.03);
            knife(ctx, w * 0.7, h * 0.18, w * 0.26, h * 0.76, rng, 0.03);
            knife(ctx, w * 0.04, h * 0.1, w * 0.92, h * 0.14, rng, 0.02);
            ctx.save();
            ctx.globalAlpha = 0.4;
            ctx.fillStyle = PALETTE.umber;
            knife(ctx, w * 0.78, h * 0.2, w * 0.18, h * 0.74, rng, 0.03);
            ctx.restore();
            ctx.fillStyle = PALETTE.charcoal;
            ctx.beginPath();
            ctx.moveTo(w * 0.32, h * 0.94);
            ctx.lineTo(w * 0.32, h * 0.42);
            ctx.quadraticCurveTo(w * 0.5, h * 0.24, w * 0.68, h * 0.42);
            ctx.lineTo(w * 0.68, h * 0.94);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = PALETTE.crimson;
            ctx.save();
            ctx.globalAlpha = 0.8;
            knife(ctx, w * 0.1, h * 0.26, w * 0.1, h * 0.3, rng, 0.05);
            knife(ctx, w * 0.8, h * 0.26, w * 0.1, h * 0.3, rng, 0.05);
            ctx.restore();
            dryBrush(ctx, w, h, [PALETTE.ivory, PALETTE.charcoal], 30, rng, 0.24);
        }
    },
    keep: {
        size: [384, 352],
        draw: (ctx, w, h, rng) => building(ctx, w, h, rng, {
            bodyColor: PALETTE.ivory, roofColor: PALETTE.slate, roofRatio: 0.3, windows: 4, cracked: true
        })
    },
    chapel: {
        size: [240, 272],
        draw: (ctx, w, h, rng) => {
            building(ctx, w, h, rng, { roofColor: PALETTE.slate, windows: 2, timber: false });
            ctx.fillStyle = PALETTE.gold;
            ctx.save();
            ctx.globalAlpha = 0.85;
            ctx.fillRect(w * 0.47, h * 0.02, w * 0.05, h * 0.14);
            ctx.fillRect(w * 0.4, h * 0.06, w * 0.19, w * 0.04);
            ctx.restore();
        }
    },
    forge: {
        size: [240, 224],
        draw: (ctx, w, h, rng) => {
            building(ctx, w, h, rng, { roofColor: PALETTE.umber, windows: 1, sign: PALETTE.charcoal });
            ctx.save();
            ctx.globalAlpha = 0.7;
            ctx.fillStyle = PALETTE.charcoalLight;
            blob(ctx, w * 0.24, h * 0.14, w * 0.1, h * 0.1, rng, 8);
            blob(ctx, w * 0.28, h * 0.05, w * 0.13, h * 0.09, rng, 8);
            ctx.globalAlpha = 0.8;
            ctx.fillStyle = PALETTE.sienna;
            blob(ctx, w * 0.5, h * 0.78, w * 0.08, h * 0.05, rng, 7);
            ctx.restore();
        }
    },
    bakery: {
        size: [232, 216],
        draw: (ctx, w, h, rng) => building(ctx, w, h, rng, { roofColor: PALETTE.sienna, windows: 3, sign: PALETTE.goldLight })
    },
    toyshop: {
        size: [224, 216],
        draw: (ctx, w, h, rng) => building(ctx, w, h, rng, { roofColor: PALETTE.olive, windows: 2, sign: PALETTE.crimsonLight })
    },
    watchtower: {
        size: [288, 384],
        draw: (ctx, w, h, rng) => {
            shadowPool(ctx, w * 0.5, h * 0.95, w * 0.9, rng);
            ctx.fillStyle = PALETTE.parchment;
            knife(ctx, w * 0.24, h * 0.16, w * 0.52, h * 0.78, rng, 0.03);
            ctx.save();
            ctx.globalAlpha = 0.45;
            ctx.fillStyle = PALETTE.umber;
            knife(ctx, w * 0.56, h * 0.16, w * 0.2, h * 0.78, rng, 0.03);
            ctx.restore();
            // Collapsed crown.
            ctx.fillStyle = PALETTE.slate;
            [0.26, 0.4, 0.56, 0.7].forEach((x, index) => {
                knife(ctx, w * x, h * (0.1 + (index % 2) * 0.05), w * 0.11, h * 0.1, rng, 0.1);
            });
            ctx.fillStyle = PALETTE.charcoal;
            knife(ctx, w * 0.42, h * 0.72, w * 0.18, h * 0.22, rng, 0.04);
            ctx.save();
            ctx.globalAlpha = 0.6;
            ctx.strokeStyle = PALETTE.charcoal;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(w * 0.34, h * 0.2);
            ctx.lineTo(w * 0.4, h * 0.45);
            ctx.lineTo(w * 0.33, h * 0.68);
            ctx.stroke();
            ctx.globalAlpha = 0.55;
            ctx.fillStyle = PALETTE.oliveDeep;
            blob(ctx, w * 0.3, h * 0.6, w * 0.12, h * 0.1, rng, 9);
            blob(ctx, w * 0.68, h * 0.4, w * 0.1, h * 0.12, rng, 9);
            ctx.restore();
            dryBrush(ctx, w, h, [PALETTE.ivory, PALETTE.charcoal, PALETTE.olive], 34, rng, 0.24);
        }
    }
};

export function paintProp(kind, seed = 0) {
    const recipe = PROP_RECIPES[kind] || PROP_RECIPES.oak;
    const [width, height] = recipe.size;
    const rng = makeRng(hashSeed(`prop:${kind}:${seed}`));
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');
    recipe.draw(ctx, width, height, rng);
    return canvas;
}

export const PROP_KINDS = Object.keys(PROP_RECIPES);

/* ------------------------------------------------------------------ */
/* Actors                                                              */
/* ------------------------------------------------------------------ */

const ACTOR_RECIPES = {
    player: {
        cloak: PALETTE.ultramarine, trim: PALETTE.goldLight, skin: '#c9a077', hair: '#4a2f1c',
        shirt: '#3d3a48', boots: PALETTE.umberDeep, eyes: '#2c2118',
        build: 0.96, hairStyle: 'windswept', age: 'young', satchel: true, crest: true
    },
    edgar: {
        cloak: PALETTE.umber, trim: PALETTE.sienna, skin: '#b98b62', hair: PALETTE.slateLight,
        shirt: PALETTE.charcoalLight, boots: PALETTE.charcoal, eyes: '#3a2a1c',
        build: 1.16, hairStyle: 'receding', beard: 'short', age: 'adult',
        oneArm: true, apron: true, scar: true
    },
    maria: {
        cloak: PALETTE.crimson, trim: PALETTE.ivory, skin: '#c99f78', hair: '#3d2416',
        shirt: PALETTE.crimsonLight, boots: PALETTE.umber, eyes: '#4a2e1c',
        build: 1, hairStyle: 'bun', age: 'adult', apron: true
    },
    owen: {
        cloak: PALETTE.olive, trim: PALETTE.gold, skin: '#c19a72', hair: PALETTE.ivory,
        shirt: PALETTE.oliveDeep, boots: PALETTE.umber, eyes: '#4a4638',
        build: 0.9, hairStyle: 'fringe', age: 'adult', glasses: true
    },
    priest: {
        cloak: PALETTE.charcoal, trim: PALETTE.gold, skin: '#c0996f', hair: PALETTE.slateLight,
        shirt: PALETTE.charcoalLight, boots: PALETTE.charcoal, eyes: '#3a3228',
        build: 1, hairStyle: 'receding', age: 'elder', hood: true
    },
    guard: {
        cloak: PALETTE.slate, trim: PALETTE.ultramarineLight, skin: '#b98b62', hair: PALETTE.charcoal,
        shirt: PALETTE.charcoal, boots: PALETTE.charcoal, eyes: '#2a2218',
        build: 1.1, hairStyle: 'crop', age: 'adult', armor: true, helmet: true
    },
    child: {
        cloak: PALETTE.gold, trim: PALETTE.crimsonLight, skin: '#cba57e', hair: PALETTE.sienna,
        shirt: PALETTE.goldLight, boots: PALETTE.umber, eyes: '#4a3018',
        build: 0.62, hairStyle: 'messy', age: 'young'
    },
    bandit: {
        cloak: PALETTE.oliveDeep, trim: PALETTE.crimson, skin: '#a87c55', hair: PALETTE.charcoal,
        shirt: PALETTE.charcoal, boots: PALETTE.charcoal, eyes: '#2a1c14',
        build: 1.02, hairStyle: 'messy', beard: 'stubble', age: 'adult', hood: true
    },
    construct: {
        cloak: PALETTE.ivory, trim: PALETTE.ultramarineLight, skin: PALETTE.parchment,
        hair: PALETTE.parchment, build: 0.9, construct: true
    },
    elias: {
        cloak: PALETTE.umberDeep, trim: PALETTE.ultramarine, skin: '#b58c66', hair: PALETTE.slateLight,
        shirt: '#2a221c', boots: PALETTE.charcoal, eyes: '#3a2c20',
        build: 1.06, hairStyle: 'receding', beard: 'short', age: 'elder', coat: true
    },
    magnus: {
        cloak: PALETTE.charcoal, trim: PALETTE.gold, skin: '#c4a07a', hair: PALETTE.parchment,
        shirt: '#1f1c1a', boots: PALETTE.charcoal, eyes: '#3a3228',
        build: 1.08, hairStyle: 'swept', beard: 'short', age: 'elder', coat: true
    },

    elric: {
        cloak: PALETTE.slate, trim: PALETTE.crimson, skin: '#b0855c', hair: PALETTE.slateLight,
        shirt: PALETTE.charcoal, boots: PALETTE.charcoal, eyes: '#2c2018',
        build: 1.14, hairStyle: 'crop', beard: 'stubble', age: 'adult', armor: true, helmet: true
    },
    emma: {
        cloak: PALETTE.crimsonLight, trim: PALETTE.goldLight, skin: '#c9a077', hair: PALETTE.sienna,
        shirt: PALETTE.crimson, boots: PALETTE.umber, eyes: '#4a2e18',
        build: 0.86, hairStyle: 'long', age: 'young'
    },
    harold: {
        cloak: PALETTE.umber, trim: PALETTE.parchment, skin: '#c19a72', hair: PALETTE.slateLight,
        shirt: PALETTE.sienna, boots: PALETTE.umberDeep, eyes: '#3a2a1c',
        build: 1.12, hairStyle: 'receding', beard: 'full', age: 'elder', apron: true
    },
    selene: {
        cloak: PALETTE.ultramarine, trim: PALETTE.gold, skin: '#a9784f', hair: PALETTE.charcoal,
        shirt: '#1c2438', boots: PALETTE.charcoal, eyes: '#2a1c14',
        build: 0.98, hairStyle: 'bob', age: 'adult', coat: true
    },
    harper: {
        cloak: PALETTE.olive, trim: PALETTE.goldLight, skin: '#c4a07a', hair: PALETTE.umberDeep,
        shirt: PALETTE.oliveDeep, boots: PALETTE.umber, eyes: '#3a2818',
        build: 0.96, hairStyle: 'braid', age: 'adult'
    },
    worker: {
        cloak: PALETTE.siennaLight, trim: PALETTE.umberDeep, skin: '#b0855c', hair: PALETTE.charcoal,
        shirt: PALETTE.umber, boots: PALETTE.charcoal, eyes: '#2c2018',
        build: 1.06, hairStyle: 'crop', beard: 'stubble', age: 'adult'
    },
    traveler: {
        cloak: PALETTE.parchment, trim: PALETTE.olive, skin: '#bb9068', hair: PALETTE.umber,
        shirt: PALETTE.sienna, boots: PALETTE.umberDeep, eyes: '#3a2a1c',
        build: 1, hairStyle: 'crop', age: 'adult', hood: true, satchel: true
    },
    miner: {
        cloak: PALETTE.umberDeep, trim: PALETTE.crimson, skin: '#a67c52', hair: PALETTE.charcoal,
        shirt: PALETTE.charcoal, boots: PALETTE.charcoal, eyes: '#2a1c14',
        build: 1.08, hairStyle: 'crop', beard: 'short', age: 'adult', hood: true
    },
    roland: {
        cloak: '#3b2a4a', trim: PALETTE.gold, skin: '#c0996f', hair: PALETTE.ivory,
        shirt: '#24182c', boots: PALETTE.charcoal, eyes: '#3a2c28',
        build: 1.04, hairStyle: 'swept', age: 'adult', coat: true
    },
    wolf: { cloak: '#4b4640', trim: '#2c2825', skin: '#6b625a', hair: '#3a3530', build: 1, beast: true },

    helena: {
        cloak: PALETTE.ultramarine, trim: PALETTE.goldLight, skin: '#c19a72', hair: PALETTE.slateLight,
        shirt: '#243056', boots: PALETTE.charcoal, eyes: '#3a3228',
        build: 1, hairStyle: 'bun', age: 'elder', coat: true, glasses: true
    },
    lucas: {
        cloak: PALETTE.oliveLight, trim: PALETTE.ultramarineLight, skin: '#c9a077', hair: PALETTE.sienna,
        shirt: PALETTE.olive, boots: PALETTE.umber, eyes: '#4a3018',
        build: 0.92, hairStyle: 'messy', age: 'young'
    },
    aria: {
        cloak: PALETTE.crimson, trim: PALETTE.gold, skin: '#a9784f', hair: PALETTE.charcoal,
        shirt: '#3a1820', boots: PALETTE.charcoal, eyes: '#2a1810',
        build: 0.99, hairStyle: 'long', age: 'adult', coat: true
    },
    gideon: {
        cloak: PALETTE.parchment, trim: PALETTE.umber, skin: '#bb9068', hair: PALETTE.slateLight,
        shirt: PALETTE.ivory, boots: PALETTE.umber, eyes: '#3a3228',
        build: 1.02, hairStyle: 'receding', age: 'elder', hood: true
    },
    rowan: {
        cloak: PALETTE.umberDeep, trim: PALETTE.sienna, skin: '#b0855c', hair: PALETTE.charcoal,
        shirt: PALETTE.charcoalLight, boots: PALETTE.charcoal, eyes: '#2c2018',
        build: 1.18, hairStyle: 'crop', beard: 'full', age: 'adult', apron: true
    },
    iris: {
        cloak: PALETTE.slate, trim: PALETTE.goldLight, skin: '#c4a07a', hair: PALETTE.umberDeep,
        shirt: PALETTE.charcoalLight, boots: PALETTE.umber, eyes: '#3a2818',
        build: 0.9, hairStyle: 'braid', age: 'adult', coat: true, glasses: true
    },
    student: {
        cloak: PALETTE.ultramarineLight, trim: PALETTE.parchment, skin: '#c19a72', hair: PALETTE.umber,
        shirt: '#2f4180', boots: PALETTE.umber, eyes: '#3a2a1c',
        build: 0.94, hairStyle: 'crop', age: 'young', crest: true
    },
    messenger: {
        cloak: PALETTE.crimsonLight, trim: PALETTE.ivory, skin: '#b58c66', hair: PALETTE.charcoal,
        shirt: PALETTE.crimson, boots: PALETTE.charcoal, eyes: '#2c2018',
        build: 1.02, hairStyle: 'crop', age: 'adult', hood: true, satchel: true
    }
};

const FRAME_POSES = [
    { lean: 0, armSwing: 0.06, stride: 0.05, bob: 0 },
    { lean: -0.07, armSwing: 0.3, stride: 0.28, bob: -0.03 },
    { lean: 0.02, armSwing: -0.05, stride: 0.02, bob: 0.01 },
    { lean: 0.08, armSwing: -0.3, stride: -0.26, bob: -0.03 }
];

/** Four-legged actors (Ashwood's wolves) use their own silhouette entirely. */
function paintBeastFrame(ctx, width, height, rng, recipe, pose) {
    const cx = width * 0.5;
    const baseY = height * 0.92;
    const backY = height * (0.58 + pose.bob);

    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = PALETTE.umberDeep;
    blob(ctx, cx, baseY + height * 0.01, width * 0.3, height * 0.03, rng, 8);
    ctx.restore();

    ctx.fillStyle = recipe.hair;
    [-0.22, -0.08, 0.12, 0.26].forEach((offset, index) => {
        const swing = pose.stride * (index % 2 ? -1 : 1) * 0.5;
        knife(ctx, cx + width * (offset + swing), backY + height * 0.1,
            width * 0.07, baseY - backY - height * 0.08, rng, 0.12);
    });

    ctx.fillStyle = recipe.cloak;
    ctx.beginPath();
    ctx.moveTo(cx - width * 0.3, backY + height * 0.04);
    ctx.quadraticCurveTo(cx, backY - height * 0.08, cx + width * 0.3, backY + height * 0.02);
    ctx.quadraticCurveTo(cx + width * 0.26, backY + height * 0.2, cx, backY + height * 0.19);
    ctx.quadraticCurveTo(cx - width * 0.28, backY + height * 0.2, cx - width * 0.3, backY + height * 0.04);
    ctx.closePath();
    ctx.fill();

    // Head low and forward, ears up.
    const headX = cx - width * 0.34;
    const headY = backY - height * 0.02;
    ctx.fillStyle = recipe.cloak;
    blob(ctx, headX, headY, width * 0.1, height * 0.07, rng, 8);
    ctx.beginPath();
    ctx.moveTo(headX - width * 0.09, headY + height * 0.01);
    ctx.lineTo(headX - width * 0.19, headY + height * 0.04);
    ctx.lineTo(headX - width * 0.08, headY + height * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = recipe.hair;
    [[-0.04, -0.07], [0.03, -0.075]].forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.moveTo(headX + width * dx, headY + height * dy);
        ctx.lineTo(headX + width * (dx + 0.02), headY + height * (dy - 0.06));
        ctx.lineTo(headX + width * (dx + 0.05), headY + height * dy);
        ctx.closePath();
        ctx.fill();
    });
    ctx.fillStyle = PALETTE.goldLight;
    blob(ctx, headX - width * 0.02, headY - height * 0.008, width * 0.014, height * 0.01, rng, 6);

    // Tail.
    ctx.save();
    ctx.strokeStyle = recipe.cloak;
    ctx.lineWidth = width * 0.06;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + width * 0.28, backY + height * 0.05);
    ctx.quadraticCurveTo(
        cx + width * (0.44 + pose.armSwing * 0.2), backY - height * 0.04,
        cx + width * 0.4, backY + height * 0.12
    );
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = PALETTE.ivory;
    knife(ctx, cx - width * 0.2, backY + height * 0.02, width * 0.16, height * 0.04, rng, 0.16);
    ctx.restore();

    dryBrush(ctx, width, height, [recipe.cloak, recipe.hair, PALETTE.umberDeep], 20, rng, 0.18);
    speckle(ctx, width, height, [PALETTE.ivory, recipe.trim], 26, rng, width * 0.016);
}

/**
 * Hair is the fastest way to tell people apart at overworld scale.
 * `layer` is 'back' (behind the body) or 'front' (over the skull and face).
 */
function paintHair(ctx, cx, headY, hx, hy, recipe, rng, layer) {
    const style = recipe.hairStyle || 'crop';
    const hair = recipe.hair;
    const dark = shade(hair, -0.28);
    const light = shade(hair, 0.22);
    ctx.fillStyle = hair;

    const back = layer === 'back';
    if (back) {
        if (style === 'long' || style === 'braid' || style === 'windswept') {
            ctx.fillStyle = dark;
            blob(ctx, cx - hx * 0.15, headY + hy * 1.35, hx * (style === 'long' ? 0.95 : 0.7), hy * 1.4, rng, 7);
        }
        if (style === 'braid') {
            ctx.fillStyle = hair;
            knife(ctx, cx + hx * 0.55, headY + hy * 0.4, hx * 0.38, hy * 2.4, rng, 0.18);
            ctx.fillStyle = light;
            knife(ctx, cx + hx * 0.62, headY + hy * 0.7, hx * 0.12, hy * 1.8, rng, 0.2);
        }
        return;
    }

    if (recipe.helmet) {
        ctx.fillStyle = PALETTE.slateLight;
        ctx.beginPath();
        ctx.moveTo(cx - hx * 1.18, headY - hy * 0.28);
        ctx.quadraticCurveTo(cx, headY - hy * 1.5, cx + hx * 1.18, headY - hy * 0.28);
        ctx.lineTo(cx + hx * 1.08, headY - hy * 0.08);
        ctx.lineTo(cx - hx * 1.08, headY - hy * 0.08);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = shade(PALETTE.slate, -0.15);
        knife(ctx, cx - hx * 1.22, headY - hy * 0.18, hx * 2.44, hy * 0.14, rng, 0.08);
        ctx.fillStyle = recipe.trim;
        oval(ctx, cx, headY - hy * 0.7, hx * 0.16, hy * 0.16);
        return;
    }

    if (recipe.hood) {
        ctx.fillStyle = hair;
        knife(ctx, cx - hx * 1.05, headY - hy * 0.55, hx * 0.38, hy * 0.55, rng, 0.2);
        knife(ctx, cx + hx * 0.68, headY - hy * 0.52, hx * 0.38, hy * 0.5, rng, 0.2);
        return;
    }

    // Crown sits on the skull. Side locks frame the face. Nothing crosses the eyes.
    const crownY = headY - hy * 0.72;
    ctx.fillStyle = hair;
    if (style === 'crop') {
        oval(ctx, cx, crownY, hx * 1.08, hy * 0.52);
        knife(ctx, cx - hx * 1.12, headY - hy * 0.45, hx * 0.36, hy * 0.7, rng, 0.18);
        knife(ctx, cx + hx * 0.76, headY - hy * 0.42, hx * 0.36, hy * 0.65, rng, 0.18);
    } else if (style === 'windswept') {
        oval(ctx, cx - hx * 0.06, crownY - hy * 0.08, hx * 1.12, hy * 0.58);
        ctx.beginPath();
        ctx.moveTo(cx - hx * 1.05, headY - hy * 0.45);
        ctx.quadraticCurveTo(cx - hx * 0.1, headY - hy * 1.45, cx + hx * 1.2, headY - hy * 0.55);
        ctx.quadraticCurveTo(cx + hx * 0.3, headY - hy * 0.7, cx - hx * 0.15, headY - hy * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = light;
        knife(ctx, cx - hx * 0.5, headY - hy * 1.05, hx * 0.55, hy * 0.22, rng, 0.18);
        ctx.fillStyle = hair;
        knife(ctx, cx + hx * 0.55, headY - hy * 0.2, hx * 0.42, hy * 0.55, rng, 0.2);
    } else if (style === 'long') {
        oval(ctx, cx, crownY, hx * 1.15, hy * 0.52);
        blob(ctx, cx - hx * 1.05, headY + hy * 0.45, hx * 0.42, hy * 1.05, rng, 6);
        blob(ctx, cx + hx * 1.05, headY + hy * 0.5, hx * 0.45, hy * 1.15, rng, 6);
        ctx.fillStyle = dark;
        knife(ctx, cx - hx * 0.9, headY - hy * 0.35, hx * 0.28, hy * 0.45, rng, 0.2);
    } else if (style === 'bun') {
        oval(ctx, cx, crownY + hy * 0.12, hx * 1.02, hy * 0.42);
        ctx.fillStyle = dark;
        oval(ctx, cx + hx * 0.12, headY - hy * 1.18, hx * 0.52, hy * 0.48);
        ctx.fillStyle = light;
        oval(ctx, cx + hx * 0.06, headY - hy * 1.26, hx * 0.2, hy * 0.16);
        ctx.fillStyle = hair;
        knife(ctx, cx - hx * 1.08, headY - hy * 0.35, hx * 0.32, hy * 0.55, rng, 0.16);
        knife(ctx, cx + hx * 0.78, headY - hy * 0.32, hx * 0.3, hy * 0.5, rng, 0.16);
    } else if (style === 'braid') {
        oval(ctx, cx - hx * 0.08, crownY, hx * 1.08, hy * 0.5);
        knife(ctx, cx - hx * 1.1, headY - hy * 0.35, hx * 0.34, hy * 0.7, rng, 0.18);
        knife(ctx, cx + hx * 0.78, headY - hy * 0.3, hx * 0.3, hy * 0.55, rng, 0.18);
        ctx.fillStyle = light;
        knife(ctx, cx - hx * 0.25, headY - hy * 0.95, hx * 0.5, hy * 0.18, rng, 0.18);
    } else if (style === 'swept') {
        oval(ctx, cx + hx * 0.06, crownY - hy * 0.05, hx * 1.1, hy * 0.5);
        ctx.beginPath();
        ctx.moveTo(cx - hx * 1.05, headY - hy * 0.35);
        ctx.quadraticCurveTo(cx - hx * 0.2, headY - hy * 1.4, cx + hx * 1.15, headY - hy * 0.6);
        ctx.quadraticCurveTo(cx + hx * 0.15, headY - hy * 0.55, cx - hx * 0.2, headY - hy * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = light;
        knife(ctx, cx - hx * 0.1, headY - hy * 1.05, hx * 0.7, hy * 0.2, rng, 0.14);
    } else if (style === 'receding') {
        knife(ctx, cx - hx * 1.12, headY - hy * 0.4, hx * 0.42, hy * 0.75, rng, 0.16);
        knife(ctx, cx + hx * 0.7, headY - hy * 0.38, hx * 0.44, hy * 0.72, rng, 0.16);
        ctx.fillStyle = shade(hair, 0.12);
        oval(ctx, cx, headY - hy * 0.85, hx * 0.5, hy * 0.22);
    } else if (style === 'fringe') {
        oval(ctx, cx, crownY, hx * 1.08, hy * 0.5);
        ctx.fillStyle = dark;
        knife(ctx, cx - hx * 0.85, headY - hy * 0.42, hx * 1.7, hy * 0.16, rng, 0.14);
        ctx.fillStyle = hair;
        knife(ctx, cx - hx * 1.1, headY - hy * 0.35, hx * 0.32, hy * 0.55, rng, 0.18);
        knife(ctx, cx + hx * 0.78, headY - hy * 0.32, hx * 0.32, hy * 0.52, rng, 0.18);
    } else if (style === 'bob') {
        oval(ctx, cx, crownY + hy * 0.08, hx * 1.15, hy * 0.48);
        blob(ctx, cx - hx * 1.05, headY + hy * 0.25, hx * 0.38, hy * 0.65, rng, 6);
        blob(ctx, cx + hx * 1.05, headY + hy * 0.28, hx * 0.4, hy * 0.68, rng, 6);
        ctx.fillStyle = light;
        knife(ctx, cx - hx * 0.4, headY - hy * 0.95, hx * 0.55, hy * 0.18, rng, 0.16);
    } else {
        oval(ctx, cx, crownY, hx * 1.05, hy * 0.48);
        [-0.85, -0.2, 0.4, 0.95].forEach((offset, index) => {
            ctx.fillStyle = index % 2 ? dark : hair;
            knife(ctx, cx + hx * offset, headY - hy * (1.05 + (index % 2) * 0.12),
                hx * 0.34, hy * 0.42, rng, 0.26);
        });
        knife(ctx, cx - hx * 1.08, headY - hy * 0.35, hx * 0.3, hy * 0.55, rng, 0.2);
        knife(ctx, cx + hx * 0.78, headY - hy * 0.32, hx * 0.3, hy * 0.52, rng, 0.2);
    }
}

function paintBeard(ctx, cx, headY, hx, hy, recipe) {
    if (!recipe.beard || recipe.beard === 'none') return;
    const hair = recipe.hair;
    ctx.fillStyle = hair;
    if (recipe.beard === 'stubble') {
        ctx.save();
        ctx.globalAlpha = 0.45;
        oval(ctx, cx, headY + hy * 0.55, hx * 0.72, hy * 0.38);
        ctx.restore();
        return;
    }
    if (recipe.beard === 'short') {
        oval(ctx, cx, headY + hy * 0.7, hx * 0.78, hy * 0.42);
        oval(ctx, cx, headY + hy * 0.28, hx * 0.55, hy * 0.16);
        return;
    }
    oval(ctx, cx, headY + hy * 0.95, hx * 0.82, hy * 0.7);
    oval(ctx, cx, headY + hy * 0.32, hx * 0.6, hy * 0.18);
}

function paintFace(ctx, cx, headY, hx, hy, recipe, rng) {
    const skin = recipe.skin;
    const shadow = shade(skin, -0.32);
    const light = shade(skin, 0.28);
    const eyes = recipe.eyes || PALETTE.umberDeep;
    const elder = recipe.age === 'elder';
    const childlike = recipe.build < 0.7;

    ctx.fillStyle = skin;
    oval(ctx, cx, headY, hx, hy);
    ctx.fillStyle = light;
    oval(ctx, cx - hx * 0.22, headY - hy * 0.08, hx * 0.42, hy * 0.48);
    ctx.fillStyle = shadow;
    oval(ctx, cx + hx * 0.38, headY + hy * 0.08, hx * 0.38, hy * 0.55);

    ctx.fillStyle = skin;
    oval(ctx, cx - hx * 1.02, headY + hy * 0.08, hx * 0.22, hy * 0.32);
    oval(ctx, cx + hx * 1.02, headY + hy * 0.1, hx * 0.2, hy * 0.3);

    const eyeY = headY - hy * (childlike ? 0.02 : 0.08);
    const eyeSpread = hx * (childlike ? 0.38 : 0.42);
    [[-1, 0.92], [1, 1]].forEach(([side, size]) => {
        const ex = cx + side * eyeSpread;
        ctx.fillStyle = PALETTE.ivory;
        oval(ctx, ex, eyeY, hx * 0.28 * size, hy * 0.18 * size);
        ctx.fillStyle = eyes;
        oval(ctx, ex + hx * 0.05, eyeY + hy * 0.01, hx * 0.14 * size, hy * 0.14 * size);
        ctx.fillStyle = PALETTE.ivory;
        oval(ctx, ex - hx * 0.06, eyeY - hy * 0.05, hx * 0.06, hy * 0.05);
        ctx.fillStyle = shade(skin, -0.18);
        ctx.beginPath();
        ctx.ellipse(ex, eyeY - hy * 0.16, hx * 0.3, hy * 0.09, side * 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = shade(recipe.hair || PALETTE.umberDeep, -0.15);
        ctx.lineWidth = Math.max(1.2, hx * 0.1);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - hx * 0.28, eyeY - hy * 0.22);
        ctx.quadraticCurveTo(ex, eyeY - hy * 0.32, ex + hx * 0.26, eyeY - hy * 0.2);
        ctx.stroke();
    });

    ctx.fillStyle = shade(skin, -0.22);
    oval(ctx, cx + hx * 0.05, headY + hy * 0.2, hx * 0.16, hy * 0.26);
    ctx.fillStyle = light;
    oval(ctx, cx - hx * 0.02, headY + hy * 0.14, hx * 0.09, hy * 0.12);

    ctx.fillStyle = '#a45a4a';
    ctx.globalAlpha = 0.75;
    oval(ctx, cx, headY + hy * 0.55, hx * 0.36, hy * 0.1);
    ctx.globalAlpha = 1;
    ctx.fillStyle = shade(skin, -0.45);
    oval(ctx, cx, headY + hy * 0.53, hx * 0.22, hy * 0.045);

    if (elder) {
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.strokeStyle = shadow;
        ctx.lineWidth = Math.max(0.8, hx * 0.06);
        ctx.beginPath();
        ctx.moveTo(cx - hx * 0.7, eyeY + hy * 0.22);
        ctx.quadraticCurveTo(cx - hx * 0.4, eyeY + hy * 0.32, cx - hx * 0.15, eyeY + hy * 0.22);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + hx * 0.2, eyeY + hy * 0.24);
        ctx.quadraticCurveTo(cx + hx * 0.5, eyeY + hy * 0.34, cx + hx * 0.75, eyeY + hy * 0.22);
        ctx.stroke();
        ctx.restore();
    }

    if (recipe.scar) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = shade(skin, -0.45);
        ctx.lineWidth = Math.max(1, hx * 0.08);
        ctx.beginPath();
        ctx.moveTo(cx + hx * 0.15, headY - hy * 0.45);
        ctx.lineTo(cx + hx * 0.55, headY + hy * 0.15);
        ctx.stroke();
        ctx.restore();
    }

    if (recipe.glasses) {
        ctx.save();
        ctx.strokeStyle = PALETTE.charcoal;
        ctx.lineWidth = Math.max(1.1, hx * 0.1);
        ctx.beginPath();
        ctx.ellipse(cx - eyeSpread, eyeY, hx * 0.26, hy * 0.18, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(cx + eyeSpread, eyeY, hx * 0.26, hy * 0.18, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - eyeSpread + hx * 0.26, eyeY);
        ctx.lineTo(cx + eyeSpread - hx * 0.26, eyeY);
        ctx.stroke();
        ctx.restore();
    }
}

function paintHood(ctx, cx, headY, hx, hy, recipe, rng) {
    ctx.fillStyle = recipe.cloak;
    ctx.beginPath();
    ctx.moveTo(cx - hx * 1.7, headY + hy * 1.55);
    ctx.quadraticCurveTo(cx - hx * 1.85, headY - hy * 0.2, cx, headY - hy * 1.85);
    ctx.quadraticCurveTo(cx + hx * 1.85, headY - hy * 0.2, cx + hx * 1.7, headY + hy * 1.55);
    ctx.quadraticCurveTo(cx, headY + hy * 1.9, cx - hx * 1.7, headY + hy * 1.55);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = shade(recipe.cloak, -0.28);
    ctx.beginPath();
    ctx.moveTo(cx - hx * 1.15, headY + hy * 0.95);
    ctx.quadraticCurveTo(cx, headY - hy * 1.15, cx + hx * 1.15, headY + hy * 0.95);
    ctx.quadraticCurveTo(cx, headY + hy * 1.25, cx - hx * 1.15, headY + hy * 0.95);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = recipe.trim;
    knife(ctx, cx - hx * 0.22, headY + hy * 1.05, hx * 0.44, hy * 0.12, rng, 0.2);
}

function paintConstructFrame(ctx, width, height, rng, recipe, pose) {
    const cx = width * (0.5 + pose.lean * 0.35);
    const baseY = height * 0.94;
    const bodyTop = height * 0.36 + height * pose.bob;
    const shoulderY = bodyTop + height * 0.04;
    const hipY = baseY - height * 0.28;

    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = PALETTE.umberDeep;
    blob(ctx, width * 0.5, baseY + height * 0.01, width * 0.22, height * 0.03, rng, 8);
    ctx.restore();

    ctx.fillStyle = PALETTE.slate;
    knife(ctx, cx - width * (0.1 - pose.stride * 0.28), hipY, width * 0.08, baseY - hipY, rng, 0.08);
    knife(ctx, cx + width * (0.02 + pose.stride * 0.28), hipY, width * 0.08, baseY - hipY, rng, 0.08);
    ctx.fillStyle = recipe.cloak;
    knife(ctx, cx - width * (0.11 - pose.stride * 0.28), baseY - height * 0.07, width * 0.1, height * 0.06, rng, 0.1);
    knife(ctx, cx + width * (0.01 + pose.stride * 0.28), baseY - height * 0.07, width * 0.1, height * 0.06, rng, 0.1);

    ctx.fillStyle = recipe.cloak;
    ctx.beginPath();
    ctx.moveTo(cx - width * 0.16, shoulderY);
    ctx.lineTo(cx + width * 0.16, shoulderY);
    ctx.lineTo(cx + width * 0.13, hipY);
    ctx.lineTo(cx - width * 0.13, hipY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.slateLight;
    knife(ctx, cx - width * 0.14, shoulderY, width * 0.28, height * 0.05, rng, 0.08);
    ctx.fillStyle = recipe.trim;
    oval(ctx, cx, shoulderY + height * 0.12, width * 0.07, height * 0.05);

    const armH = height * 0.18;
    ctx.fillStyle = recipe.cloak;
    knife(ctx, cx - width * (0.22 + pose.armSwing * 0.22), shoulderY + height * 0.02, width * 0.07, armH, rng, 0.1);
    knife(ctx, cx + width * (0.15 - pose.armSwing * 0.22), shoulderY + height * 0.02, width * 0.07, armH, rng, 0.1);
    ctx.fillStyle = PALETTE.slate;
    oval(ctx, cx - width * (0.185 + pose.armSwing * 0.22), shoulderY + armH, width * 0.04, height * 0.025);
    oval(ctx, cx + width * (0.185 - pose.armSwing * 0.22), shoulderY + armH, width * 0.04, height * 0.025);

    const headY = bodyTop - height * 0.02;
    ctx.fillStyle = recipe.cloak;
    knife(ctx, cx - width * 0.1, headY - height * 0.07, width * 0.2, height * 0.14, rng, 0.08);
    ctx.fillStyle = recipe.trim;
    oval(ctx, cx - width * 0.04, headY - height * 0.01, width * 0.028, height * 0.02);
    oval(ctx, cx + width * 0.04, headY - height * 0.01, width * 0.028, height * 0.02);

    dryBrush(ctx, width, height, [recipe.cloak, PALETTE.slate, recipe.trim], 14, rng, 0.12);
}

function paintActorFrame(ctx, width, height, rng, recipe, pose) {
    if (recipe.beast) {
        paintBeastFrame(ctx, width, height, rng, recipe, pose);
        return;
    }
    if (recipe.construct) {
        paintConstructFrame(ctx, width, height, rng, recipe, pose);
        return;
    }

    const cx = width * (0.5 + pose.lean * 0.32);
    const baseY = height * 0.95;
    const scale = recipe.build;
    const childlike = scale < 0.7;
    const bodyTop = height * (0.32 - (scale - 1) * 0.07) + height * pose.bob;
    const shoulderY = bodyTop + height * 0.055;
    const hipY = baseY - height * (childlike ? 0.22 : 0.32) * scale;
    const shirt = recipe.shirt || shade(recipe.cloak, -0.15);
    const boots = recipe.boots || PALETTE.umberDeep;
    const hx = width * (childlike ? 0.145 : 0.128);
    const hy = height * (childlike ? 0.1 : 0.088);
    const headY = bodyTop - height * (childlike ? 0.02 : 0.035);
    const headX = cx + width * pose.lean * 0.35;

    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = PALETTE.umberDeep;
    blob(ctx, width * 0.5, baseY + height * 0.01, width * 0.22, height * 0.028, rng, 8);
    ctx.restore();

    paintHair(ctx, headX, headY, hx, hy, recipe, rng, 'back');

    const leftLegX = cx - width * (0.1 - pose.stride * 0.32);
    const rightLegX = cx + width * (0.01 + pose.stride * 0.32);
    const legW = width * (childlike ? 0.1 : 0.115);
    ctx.fillStyle = shade(shirt, -0.35);
    knife(ctx, leftLegX, hipY, legW, baseY - hipY - height * 0.04, rng, 0.08);
    knife(ctx, rightLegX, hipY, legW, baseY - hipY - height * 0.04, rng, 0.08);
    ctx.fillStyle = boots;
    blob(ctx, leftLegX + legW * 0.45, baseY - height * 0.02, width * 0.07, height * 0.035, rng, 6);
    blob(ctx, rightLegX + legW * 0.55, baseY - height * 0.02, width * 0.07, height * 0.035, rng, 6);

    const shoulderW = width * (0.15 + (scale - 1) * 0.06);
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.moveTo(cx - shoulderW, shoulderY);
    ctx.lineTo(cx + shoulderW, shoulderY);
    ctx.lineTo(cx + width * (0.12 + pose.lean * 0.2), hipY + height * 0.02);
    ctx.lineTo(cx - width * (0.12 - pose.lean * 0.2), hipY + height * 0.02);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = recipe.cloak;
    ctx.beginPath();
    ctx.moveTo(cx - shoulderW * 1.05, shoulderY - height * 0.01);
    ctx.lineTo(cx + shoulderW * 1.05, shoulderY - height * 0.01);
    ctx.lineTo(cx + width * (0.18 + pose.lean * 0.25), hipY + height * 0.08);
    ctx.lineTo(cx - width * (0.18 - pose.lean * 0.25), hipY + height * 0.08);
    ctx.closePath();
    ctx.fill();

    if (recipe.coat) {
        ctx.fillStyle = shade(recipe.cloak, -0.12);
        ctx.beginPath();
        ctx.moveTo(cx - shoulderW * 1.08, shoulderY + height * 0.02);
        ctx.lineTo(cx - width * (0.24 + pose.armSwing * 0.35), baseY - height * 0.08);
        ctx.lineTo(cx - width * 0.04, hipY + height * 0.04);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx + shoulderW * 1.08, shoulderY + height * 0.02);
        ctx.lineTo(cx + width * (0.24 - pose.armSwing * 0.35), baseY - height * 0.06);
        ctx.lineTo(cx + width * 0.04, hipY + height * 0.04);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = recipe.trim;
        knife(ctx, cx - width * 0.03, shoulderY + height * 0.02, width * 0.055, hipY - shoulderY, rng, 0.08);
    }

    if (recipe.apron) {
        ctx.fillStyle = recipe.trim;
        knife(ctx, cx - width * 0.11, shoulderY + height * 0.1, width * 0.22, hipY - shoulderY + height * 0.04, rng, 0.06);
        ctx.fillStyle = shade(recipe.trim, -0.25);
        knife(ctx, cx - width * 0.02, shoulderY + height * 0.1, width * 0.03, hipY - shoulderY, rng, 0.1);
    }

    if (recipe.armor) {
        ctx.fillStyle = PALETTE.slateLight;
        knife(ctx, cx - shoulderW * 0.95, shoulderY, shoulderW * 1.9, height * 0.09, rng, 0.06);
        ctx.fillStyle = shade(PALETTE.slateLight, 0.2);
        knife(ctx, cx - width * 0.04, shoulderY + height * 0.01, width * 0.08, height * 0.07, rng, 0.1);
    }

    ctx.save();
    ctx.globalAlpha = 0.38;
    ctx.fillStyle = PALETTE.umberDeep;
    knife(ctx, cx + width * 0.02, shoulderY, width * 0.14, hipY - shoulderY + height * 0.05, rng, 0.08);
    ctx.restore();

    const armW = width * 0.105;
    const armH = height * (childlike ? 0.17 : 0.21) * scale;
    const leftArmX = cx - width * (0.22 + pose.armSwing * 0.28);
    const rightArmX = cx + width * (0.145 - pose.armSwing * 0.28);
    ctx.fillStyle = recipe.cloak;
    if (!recipe.oneArm) {
        knife(ctx, leftArmX, shoulderY + height * 0.015, armW, armH, rng, 0.1);
        ctx.fillStyle = recipe.skin;
        oval(ctx, leftArmX + armW * 0.45, shoulderY + armH + height * 0.01, width * 0.04, height * 0.028);
        ctx.fillStyle = recipe.cloak;
    } else {
        ctx.fillStyle = shade(recipe.cloak, -0.2);
        knife(ctx, cx - width * 0.2, shoulderY + height * 0.02, armW, armH * 0.35, rng, 0.12);
        ctx.fillStyle = recipe.cloak;
    }
    knife(ctx, rightArmX, shoulderY + height * 0.015, armW, armH, rng, 0.1);
    ctx.fillStyle = recipe.skin;
    oval(ctx, rightArmX + armW * 0.55, shoulderY + armH + height * 0.01, width * 0.04, height * 0.028);

    ctx.fillStyle = recipe.skin;
    oval(ctx, headX, headY + hy * 0.95, width * 0.045, height * 0.028);

    if (recipe.hood) paintHood(ctx, headX, headY, hx, hy, recipe, rng);
    if (!recipe.helmet) paintHair(ctx, headX, headY, hx, hy, recipe, rng, 'front');
    paintFace(ctx, headX, headY, hx, hy, recipe, rng);
    if (recipe.helmet) paintHair(ctx, headX, headY, hx, hy, recipe, rng, 'front');
    paintBeard(ctx, headX, headY, hx, hy, recipe);

    ctx.fillStyle = recipe.trim;
    knife(ctx, cx - width * 0.13, hipY - height * 0.015, width * 0.26, height * 0.022, rng, 0.08);

    if (recipe.crest) {
        ctx.fillStyle = recipe.trim;
        ctx.beginPath();
        ctx.moveTo(cx, shoulderY + height * 0.04);
        ctx.lineTo(cx + width * 0.035, shoulderY + height * 0.08);
        ctx.lineTo(cx, shoulderY + height * 0.12);
        ctx.lineTo(cx - width * 0.035, shoulderY + height * 0.08);
        ctx.closePath();
        ctx.fill();
    }

    if (recipe.satchel) {
        ctx.fillStyle = PALETTE.umber;
        blob(ctx, cx + width * 0.16, hipY + height * 0.02, width * 0.07, height * 0.06, rng, 6);
        ctx.strokeStyle = PALETTE.umberDeep;
        ctx.lineWidth = Math.max(1.2, width * 0.012);
        ctx.beginPath();
        ctx.moveTo(cx - width * 0.08, shoulderY + height * 0.04);
        ctx.lineTo(cx + width * 0.14, hipY);
        ctx.stroke();
    }

    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = PALETTE.ivory;
    knife(ctx, cx - shoulderW * 0.95, shoulderY + height * 0.01, width * 0.055, height * 0.12, rng, 0.12);
    ctx.restore();
}

export const ACTOR_FRAME_WIDTH = 128;
export const ACTOR_FRAME_HEIGHT = 160;

export function paintActorSheet(kind, frames = 4, seed = 0) {
    const recipe = ACTOR_RECIPES[kind] || ACTOR_RECIPES.player;
    const canvas = createCanvas(ACTOR_FRAME_WIDTH * frames, ACTOR_FRAME_HEIGHT);
    const ctx = canvas.getContext('2d');
    for (let frame = 0; frame < frames; frame += 1) {
        const rng = makeRng(hashSeed(`actor:${kind}:${seed}:${frame}`));
        ctx.save();
        ctx.translate(ACTOR_FRAME_WIDTH * frame, 0);
        ctx.beginPath();
        ctx.rect(0, 0, ACTOR_FRAME_WIDTH, ACTOR_FRAME_HEIGHT);
        ctx.clip();
        paintActorFrame(ctx, ACTOR_FRAME_WIDTH, ACTOR_FRAME_HEIGHT, rng, recipe, FRAME_POSES[frame % FRAME_POSES.length]);
        ctx.restore();
    }
    return canvas;
}

export const ACTOR_KINDS = Object.keys(ACTOR_RECIPES);

/* ------------------------------------------------------------------ */
/* Portraits and key art                                               */
/* ------------------------------------------------------------------ */

export function paintPortrait(kind, size = 256, seed = 0) {
    const recipe = ACTOR_RECIPES[kind] || ACTOR_RECIPES.player;
    const rng = makeRng(hashSeed(`portrait:${kind}:${seed}`));
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = PALETTE.umberDeep;
    ctx.fillRect(0, 0, size, size);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = PALETTE.parchment;
    blob(ctx, size * 0.42, size * 0.44, size * 0.42, size * 0.42, rng, 10);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = recipe.cloak;
    blob(ctx, size * 0.7, size * 0.2, size * 0.28, size * 0.22, rng, 8);
    ctx.restore();

    if (recipe.beast) {
        ctx.fillStyle = recipe.cloak;
        blob(ctx, size * 0.48, size * 0.58, size * 0.32, size * 0.28, rng, 8);
        blob(ctx, size * 0.32, size * 0.42, size * 0.22, size * 0.18, rng, 7);
        ctx.fillStyle = recipe.hair;
        [[0.22, 0.28], [0.34, 0.24]].forEach(([x, y]) => {
            ctx.beginPath();
            ctx.moveTo(size * x, size * y);
            ctx.lineTo(size * (x + 0.04), size * (y - 0.12));
            ctx.lineTo(size * (x + 0.08), size * y);
            ctx.closePath();
            ctx.fill();
        });
        ctx.fillStyle = PALETTE.goldLight;
        oval(ctx, size * 0.28, size * 0.4, size * 0.02, size * 0.016);
        dryBrush(ctx, size, size, [recipe.cloak, recipe.hair, PALETTE.parchment], 30, rng, 0.22);
        canvasGrain(ctx, size, size, rng);
        return canvas;
    }

    if (recipe.construct) {
        ctx.fillStyle = recipe.cloak;
        ctx.beginPath();
        ctx.moveTo(size * 0.12, size);
        ctx.lineTo(size * 0.28, size * 0.52);
        ctx.lineTo(size * 0.72, size * 0.5);
        ctx.lineTo(size * 0.9, size);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = PALETTE.slateLight;
        knife(ctx, size * 0.32, size * 0.18, size * 0.36, size * 0.38, rng, 0.08);
        ctx.fillStyle = recipe.trim;
        oval(ctx, size * 0.42, size * 0.36, size * 0.04, size * 0.03);
        oval(ctx, size * 0.58, size * 0.36, size * 0.04, size * 0.03);
        oval(ctx, size * 0.5, size * 0.62, size * 0.08, size * 0.06);
        dryBrush(ctx, size, size, [recipe.cloak, PALETTE.slate, recipe.trim], 24, rng, 0.2);
        canvasGrain(ctx, size, size, rng);
        return canvas;
    }

    const shirt = recipe.shirt || shade(recipe.cloak, -0.12);
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.moveTo(size * 0.08, size);
    ctx.lineTo(size * 0.22, size * 0.62);
    ctx.lineTo(size * 0.78, size * 0.6);
    ctx.lineTo(size * 0.96, size);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = recipe.cloak;
    ctx.beginPath();
    ctx.moveTo(size * 0.06, size);
    ctx.lineTo(size * 0.2, size * 0.58);
    ctx.lineTo(size * 0.42, size * 0.62);
    ctx.lineTo(size * 0.18, size);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(size * 0.58, size * 0.6);
    ctx.lineTo(size * 0.82, size * 0.56);
    ctx.lineTo(size * 0.98, size);
    ctx.lineTo(size * 0.7, size);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = recipe.trim;
    knife(ctx, size * 0.32, size * 0.68, size * 0.36, size * 0.04, rng, 0.1);

    const hx = size * 0.2;
    const hy = size * 0.24;
    const headX = size * 0.5;
    const headY = size * 0.4;

    ctx.fillStyle = recipe.skin;
    oval(ctx, headX, headY + hy * 1.05, size * 0.08, size * 0.07);

    paintHair(ctx, headX, headY, hx, hy, recipe, rng, 'back');
    if (recipe.hood) paintHood(ctx, headX, headY, hx, hy, recipe, rng);
    if (!recipe.helmet) paintHair(ctx, headX, headY, hx, hy, recipe, rng, 'front');
    paintFace(ctx, headX, headY, hx, hy, recipe, rng);
    if (recipe.helmet) paintHair(ctx, headX, headY, hx, hy, recipe, rng, 'front');
    paintBeard(ctx, headX, headY, hx, hy, recipe);

    if (recipe.crest) {
        ctx.fillStyle = recipe.trim;
        ctx.beginPath();
        ctx.moveTo(size * 0.5, size * 0.7);
        ctx.lineTo(size * 0.54, size * 0.76);
        ctx.lineTo(size * 0.5, size * 0.82);
        ctx.lineTo(size * 0.46, size * 0.76);
        ctx.closePath();
        ctx.fill();
    }

    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = PALETTE.ivory;
    knife(ctx, size * 0.18, size * 0.62, size * 0.08, size * 0.22, rng, 0.14);
    ctx.restore();

    dryBrush(ctx, size, size, [recipe.cloak, PALETTE.parchment, PALETTE.umber], 28, rng, 0.22);
    speckle(ctx, size, size, [PALETTE.ivory, recipe.trim, PALETTE.gold], 50, rng, size * 0.01);
    canvasGrain(ctx, size, size, rng);
    return canvas;
}

const SCENE_RECIPES = {
    'gambit-memory': {
        sky: [PALETTE.charcoal, PALETTE.crimson],
        ground: PALETTE.umberDeep,
        accent: PALETTE.gold,
        shapes: 'ruins'
    },
    'whitehaven-dawn': {
        sky: [PALETTE.gold, PALETTE.siennaLight],
        ground: PALETTE.olive,
        accent: PALETTE.crimson,
        shapes: 'town'
    },
    'watchtower-approach': {
        sky: [PALETTE.slate, PALETTE.parchment],
        ground: PALETTE.oliveDeep,
        accent: PALETTE.charcoal,
        shapes: 'tower'
    },
    'elias-fall': {
        sky: [PALETTE.charcoalLight, PALETTE.ultramarine],
        ground: PALETTE.charcoal,
        accent: PALETTE.crimson,
        shapes: 'figure'
    },
    'magnus-arrival': {
        sky: [PALETTE.charcoal, PALETTE.ultramarine],
        ground: PALETTE.umberDeep,
        accent: PALETTE.goldLight,
        shapes: 'rain'
    },
    'whitehaven-farewell': {
        sky: [PALETTE.goldLight, PALETTE.sienna],
        ground: PALETTE.olive,
        accent: PALETTE.crimsonLight,
        shapes: 'town'
    },
    'kings-road': {
        sky: [PALETTE.ultramarineLight, PALETTE.goldLight],
        ground: PALETTE.gold,
        accent: PALETTE.olive,
        shapes: 'road'
    },
    'broken-bridge': {
        sky: [PALETTE.slate, PALETTE.parchment],
        ground: PALETTE.slateLight,
        accent: PALETTE.sienna,
        shapes: 'ruins'
    },
    'ashwood-mist': {
        sky: [PALETTE.charcoalLight, PALETTE.oliveDeep],
        ground: PALETTE.charcoal,
        accent: PALETTE.oliveLight,
        shapes: 'mist'
    },
    'sealed-chamber': {
        sky: [PALETTE.charcoal, '#241c33'],
        ground: '#141018',
        accent: PALETTE.ultramarineLight,
        shapes: 'figure'
    },
    kingsreach: {
        sky: [PALETTE.ultramarine, PALETTE.goldLight],
        ground: PALETTE.oliveDeep,
        accent: PALETTE.goldLight,
        shapes: 'city'
    },
    'academy-gates': {
        sky: [PALETTE.ultramarineLight, PALETTE.parchment],
        ground: PALETTE.ivory,
        accent: PALETTE.ultramarine,
        shapes: 'city'
    },
    'academy-arena': {
        sky: [PALETTE.goldLight, PALETTE.siennaLight],
        ground: PALETTE.parchment,
        accent: PALETTE.crimson,
        shapes: 'city'
    },
    'domain-garden': {
        sky: [PALETTE.oliveLight, PALETTE.goldLight],
        ground: PALETTE.olive,
        accent: PALETTE.ultramarineLight,
        shapes: 'mist'
    },
    'festival-night': {
        sky: ['#20182c', PALETTE.crimson],
        ground: PALETTE.umberDeep,
        accent: PALETTE.goldLight,
        shapes: 'city'
    },
    'expedition-rain': {
        sky: [PALETTE.charcoal, PALETTE.slate],
        ground: PALETTE.charcoal,
        accent: PALETTE.ultramarineLight,
        shapes: 'rain'
    },
    'gideon-tower': {
        sky: ['#171326', PALETTE.charcoalLight],
        ground: '#100d16',
        accent: PALETTE.gold,
        shapes: 'figure'
    }
};

export function paintScene(kind, width = 960, height = 540, seed = 0) {
    const recipe = SCENE_RECIPES[kind] || SCENE_RECIPES['whitehaven-dawn'];
    const rng = makeRng(hashSeed(`scene:${kind}:${seed}`));
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');

    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, recipe.sky[0]);
    gradient.addColorStop(1, recipe.sky[1]);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = PALETTE.parchment;
    blob(ctx, width * 0.6, height * 0.3, width * 0.3, height * 0.22, rng, 11);
    ctx.restore();

    ctx.fillStyle = recipe.ground;
    ctx.beginPath();
    ctx.moveTo(0, height * 0.72);
    for (let x = 0; x <= width; x += width / 10) {
        ctx.lineTo(x, height * between(rng, 0.68, 0.78));
    }
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    const silhouette = color => { ctx.fillStyle = color; };

    if (recipe.shapes === 'ruins' || recipe.shapes === 'tower') {
        for (let index = 0; index < 7; index += 1) {
            silhouette(index % 2 ? PALETTE.charcoal : PALETTE.umberDeep);
            const w = between(rng, width * 0.05, width * 0.12);
            const h = between(rng, height * 0.18, height * 0.5);
            knife(ctx, between(rng, 0, width - w), height * 0.74 - h, w, h, rng, 0.05);
        }
        if (recipe.shapes === 'tower') {
            silhouette(PALETTE.charcoal);
            knife(ctx, width * 0.44, height * 0.14, width * 0.14, height * 0.6, rng, 0.03);
        }
    }

    if (recipe.shapes === 'town') {
        for (let index = 0; index < 9; index += 1) {
            const w = between(rng, width * 0.06, width * 0.11);
            const h = between(rng, height * 0.1, height * 0.24);
            const x = between(rng, 0, width - w);
            silhouette(PALETTE.parchment);
            ctx.globalAlpha = 0.85;
            knife(ctx, x, height * 0.74 - h, w, h, rng, 0.04);
            silhouette(recipe.accent);
            ctx.beginPath();
            ctx.moveTo(x - w * 0.1, height * 0.74 - h);
            ctx.lineTo(x + w * 0.5, height * 0.74 - h - height * 0.07);
            ctx.lineTo(x + w * 1.1, height * 0.74 - h);
            ctx.closePath();
            ctx.fill();
            ctx.globalAlpha = 1;
        }
    }

    if (recipe.shapes === 'road') {
        // A pale ribbon of highway running to the horizon, wheat either side.
        ctx.save();
        ctx.fillStyle = PALETTE.parchment;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.moveTo(width * 0.46, height * 0.7);
        ctx.lineTo(width * 0.54, height * 0.7);
        ctx.lineTo(width * 0.78, height);
        ctx.lineTo(width * 0.22, height);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = PALETTE.goldLight;
        for (let index = 0; index < 60; index += 1) {
            const x = rng() * width;
            const y = between(rng, height * 0.7, height);
            knife(ctx, x, y, width * 0.01, height * 0.03, rng, 0.4);
        }
        ctx.restore();
        // Windmill and mile markers on the skyline.
        ctx.fillStyle = PALETTE.umberDeep;
        knife(ctx, width * 0.14, height * 0.5, width * 0.03, height * 0.22, rng, 0.05);
        ctx.save();
        ctx.translate(width * 0.155, height * 0.5);
        for (let arm = 0; arm < 4; arm += 1) {
            ctx.rotate(Math.PI / 2);
            knife(ctx, -width * 0.004, 0, width * 0.008, -height * 0.11, rng, 0.03);
        }
        ctx.restore();
    }

    if (recipe.shapes === 'mist') {
        for (let index = 0; index < 14; index += 1) {
            ctx.globalAlpha = between(rng, 0.4, 0.8);
            ctx.fillStyle = index % 2 ? PALETTE.charcoal : PALETTE.oliveDeep;
            const w = between(rng, width * 0.03, width * 0.07);
            const h = between(rng, height * 0.3, height * 0.62);
            knife(ctx, between(rng, 0, width - w), height * 0.76 - h, w, h, rng, 0.04);
        }
        ctx.globalAlpha = 1;
        ctx.save();
        for (let band = 0; band < 6; band += 1) {
            ctx.globalAlpha = between(rng, 0.08, 0.2);
            ctx.fillStyle = PALETTE.parchment;
            blob(ctx, rng() * width, between(rng, height * 0.5, height * 0.85),
                between(rng, width * 0.2, width * 0.4), height * 0.05, rng, 11);
        }
        ctx.restore();
    }

    if (recipe.shapes === 'city') {
        // Walls, rooftops, then towers climbing out of a river valley.
        ctx.save();
        ctx.fillStyle = PALETTE.slateLight;
        ctx.globalAlpha = 0.9;
        knife(ctx, width * 0.08, height * 0.62, width * 0.84, height * 0.1, rng, 0.02);
        for (let index = 0; index < 22; index += 1) {
            const w = between(rng, width * 0.03, width * 0.07);
            const h = between(rng, height * 0.05, height * 0.16);
            const x = between(rng, width * 0.1, width * 0.88);
            ctx.fillStyle = PALETTE.parchment;
            ctx.globalAlpha = 0.9;
            knife(ctx, x, height * 0.62 - h, w, h, rng, 0.03);
            ctx.fillStyle = PALETTE.crimson;
            ctx.beginPath();
            ctx.moveTo(x - w * 0.12, height * 0.62 - h);
            ctx.lineTo(x + w * 0.5, height * 0.62 - h - height * 0.045);
            ctx.lineTo(x + w * 1.12, height * 0.62 - h);
            ctx.closePath();
            ctx.fill();
        }
        [0.3, 0.46, 0.62].forEach((x, index) => {
            ctx.fillStyle = PALETTE.parchment;
            ctx.globalAlpha = 0.95;
            const h = height * (0.28 + index * 0.05);
            knife(ctx, width * x, height * 0.62 - h, width * 0.05, h, rng, 0.02);
            ctx.fillStyle = PALETTE.ultramarine;
            ctx.beginPath();
            ctx.moveTo(width * x - width * 0.012, height * 0.62 - h);
            ctx.lineTo(width * (x + 0.025), height * 0.62 - h - height * 0.07);
            ctx.lineTo(width * (x + 0.062), height * 0.62 - h);
            ctx.closePath();
            ctx.fill();
        });
        // Evening lights.
        ctx.globalCompositeOperation = 'lighter';
        for (let index = 0; index < 70; index += 1) {
            ctx.globalAlpha = between(rng, 0.25, 0.75);
            ctx.fillStyle = PALETTE.goldLight;
            const x = between(rng, width * 0.1, width * 0.9);
            const y = between(rng, height * 0.42, height * 0.68);
            ctx.fillRect(x, y, 2.5, 2.5);
        }
        ctx.restore();
    }

    if (recipe.shapes === 'figure' || recipe.shapes === 'rain') {
        silhouette(PALETTE.charcoal);
        knife(ctx, width * 0.44, height * 0.34, width * 0.12, height * 0.42, rng, 0.06);
        ctx.fillStyle = PALETTE.umberDeep;
        blob(ctx, width * 0.5, height * 0.32, width * 0.035, height * 0.05, rng, 8);
    }

    if (recipe.shapes === 'rain') {
        ctx.save();
        ctx.strokeStyle = PALETTE.slateLight;
        ctx.lineWidth = 1.5;
        for (let index = 0; index < 220; index += 1) {
            ctx.globalAlpha = between(rng, 0.06, 0.3);
            const x = rng() * width;
            const y = rng() * height;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - 6, y + 26);
            ctx.stroke();
        }
        ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = recipe.accent;
    blob(ctx, width * 0.2, height * 0.22, width * 0.1, height * 0.08, rng, 9);
    ctx.restore();

    dryBrush(ctx, width, height, [recipe.accent, PALETTE.parchment, PALETTE.umberDeep], 90, rng, 0.2);
    speckle(ctx, width, height, [PALETTE.ivory, recipe.accent], 220, rng, 4);
    canvasGrain(ctx, width, height, rng);

    // Vignette pulls the eye toward the lit centre.
    const vignette = ctx.createRadialGradient(width * 0.5, height * 0.45, height * 0.2, width * 0.5, height * 0.5, height * 0.95);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(20,12,8,0.72)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
    return canvas;
}

export const SCENE_KINDS = Object.keys(SCENE_RECIPES);
