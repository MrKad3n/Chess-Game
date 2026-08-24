/**
 * Solid isometric chess pieces for story battles.
 *
 * More opaque and readable than the overworld actors, but still painted with
 * the same warm palette-knife language (no crisp digital outlines).
 */

import { PALETTE, createCanvas, makeRng, hashSeed } from './painter.js';

const between = (rng, low, high) => low + rng() * (high - low);
const pick = (rng, list) => list[Math.floor(rng() * list.length) % list.length];

function knife(ctx, x, y, width, height, rng, jitter = 0.12) {
    ctx.beginPath();
    const corners = [
        [x + between(rng, -jitter, jitter) * width, y + between(rng, -jitter, jitter) * height],
        [x + width + between(rng, -jitter, jitter) * width, y + between(rng, -jitter, jitter) * height],
        [x + width + between(rng, -jitter, jitter) * width, y + height + between(rng, -jitter, jitter) * height],
        [x + between(rng, -jitter, jitter) * width, y + height + between(rng, -jitter, jitter) * height]
    ];
    ctx.moveTo(corners[0][0], corners[0][1]);
    for (let index = 1; index < corners.length; index += 1) ctx.lineTo(corners[index][0], corners[index][1]);
    ctx.closePath();
    ctx.fill();
}

function blob(ctx, cx, cy, rx, ry, rng, lobes = 8) {
    ctx.beginPath();
    for (let index = 0; index <= lobes; index += 1) {
        const angle = (index / lobes) * Math.PI * 2;
        const radiusX = rx * between(rng, 0.82, 1.12);
        const radiusY = ry * between(rng, 0.82, 1.12);
        const x = cx + Math.cos(angle) * radiusX;
        const y = cy + Math.sin(angle) * radiusY;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
}

function scheme(color) {
    if (color === 'black') {
        return {
            body: '#2a221c',
            mid: '#3d3228',
            light: '#6a5746',
            rim: '#8a7360',
            accent: PALETTE.gold,
            shadow: 'rgba(10, 6, 4, 0.45)'
        };
    }
    return {
        body: '#e8d7b8',
        mid: '#d2b789',
        light: '#f4e8cf',
        rim: '#f7f0de',
        accent: PALETTE.crimson,
        shadow: 'rgba(40, 24, 12, 0.35)'
    };
}

function base(ctx, w, h, rng, colors) {
    ctx.fillStyle = colors.shadow;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.9, w * 0.34, h * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.body;
    knife(ctx, w * 0.22, h * 0.72, w * 0.56, h * 0.16, rng, 0.08);
    ctx.fillStyle = colors.mid;
    knife(ctx, w * 0.26, h * 0.74, w * 0.48, h * 0.06, rng, 0.1);
    ctx.fillStyle = colors.light;
    ctx.globalAlpha = 0.55;
    knife(ctx, w * 0.3, h * 0.73, w * 0.22, h * 0.04, rng, 0.12);
    ctx.globalAlpha = 1;
}

function stem(ctx, w, h, rng, colors, top = 0.28, bottom = 0.74) {
    ctx.fillStyle = colors.body;
    knife(ctx, w * 0.38, h * top, w * 0.24, h * (bottom - top), rng, 0.06);
    ctx.fillStyle = colors.mid;
    knife(ctx, w * 0.5, h * top, w * 0.12, h * (bottom - top), rng, 0.06);
    ctx.fillStyle = colors.light;
    ctx.globalAlpha = 0.5;
    knife(ctx, w * 0.4, h * top, w * 0.08, h * (bottom - top) * 0.7, rng, 0.1);
    ctx.globalAlpha = 1;
}

function crown(ctx, w, h, rng, colors, y = 0.18) {
    ctx.fillStyle = colors.body;
    blob(ctx, w * 0.5, h * y, w * 0.16, h * 0.1, rng, 8);
    ctx.fillStyle = colors.light;
    ctx.globalAlpha = 0.55;
    blob(ctx, w * 0.46, h * (y - 0.02), w * 0.07, h * 0.05, rng, 7);
    ctx.globalAlpha = 1;
}

const DRAW = {
    pawn(ctx, w, h, rng, colors) {
        base(ctx, w, h, rng, colors);
        stem(ctx, w, h, rng, colors, 0.42, 0.74);
        ctx.fillStyle = colors.body;
        blob(ctx, w * 0.5, h * 0.34, w * 0.14, h * 0.12, rng, 8);
        ctx.fillStyle = colors.light;
        ctx.globalAlpha = 0.5;
        blob(ctx, w * 0.46, h * 0.3, w * 0.06, h * 0.05, rng, 6);
        ctx.globalAlpha = 1;
    },
    spearman(ctx, w, h, rng, colors) {
        DRAW.pawn(ctx, w, h, rng, colors);
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = Math.max(2, w * 0.04);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(w * 0.62, h * 0.22);
        ctx.lineTo(w * 0.72, h * 0.08);
        ctx.stroke();
        ctx.fillStyle = colors.accent;
        ctx.beginPath();
        ctx.moveTo(w * 0.72, h * 0.08);
        ctx.lineTo(w * 0.78, h * 0.16);
        ctx.lineTo(w * 0.66, h * 0.14);
        ctx.closePath();
        ctx.fill();
    },
    knight(ctx, w, h, rng, colors) {
        base(ctx, w, h, rng, colors);
        stem(ctx, w, h, rng, colors, 0.48, 0.74);
        ctx.fillStyle = colors.body;
        ctx.beginPath();
        ctx.moveTo(w * 0.32, h * 0.55);
        ctx.lineTo(w * 0.3, h * 0.28);
        ctx.lineTo(w * 0.42, h * 0.18);
        ctx.lineTo(w * 0.62, h * 0.22);
        ctx.lineTo(w * 0.72, h * 0.34);
        ctx.lineTo(w * 0.66, h * 0.48);
        ctx.lineTo(w * 0.58, h * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = colors.mid;
        knife(ctx, w * 0.48, h * 0.24, w * 0.18, h * 0.22, rng, 0.1);
        ctx.fillStyle = colors.light;
        ctx.globalAlpha = 0.55;
        knife(ctx, w * 0.36, h * 0.26, w * 0.12, h * 0.16, rng, 0.12);
        ctx.globalAlpha = 1;
        ctx.fillStyle = colors.accent;
        blob(ctx, w * 0.58, h * 0.3, w * 0.03, h * 0.025, rng, 5);
    },
    bishop(ctx, w, h, rng, colors) {
        base(ctx, w, h, rng, colors);
        stem(ctx, w, h, rng, colors, 0.38, 0.74);
        ctx.fillStyle = colors.body;
        blob(ctx, w * 0.5, h * 0.3, w * 0.13, h * 0.18, rng, 9);
        ctx.fillStyle = colors.light;
        ctx.globalAlpha = 0.5;
        knife(ctx, w * 0.42, h * 0.2, w * 0.08, h * 0.16, rng, 0.1);
        ctx.globalAlpha = 1;
        ctx.fillStyle = colors.accent;
        knife(ctx, w * 0.47, h * 0.12, w * 0.06, h * 0.08, rng, 0.08);
        knife(ctx, w * 0.42, h * 0.15, w * 0.16, h * 0.03, rng, 0.1);
    },
    rook(ctx, w, h, rng, colors) {
        base(ctx, w, h, rng, colors);
        stem(ctx, w, h, rng, colors, 0.4, 0.74);
        ctx.fillStyle = colors.body;
        knife(ctx, w * 0.3, h * 0.22, w * 0.4, h * 0.28, rng, 0.05);
        ctx.fillStyle = colors.mid;
        knife(ctx, w * 0.48, h * 0.22, w * 0.2, h * 0.28, rng, 0.05);
        ;[0.3, 0.42, 0.54, 0.66].forEach(x => {
            ctx.fillStyle = colors.body;
            knife(ctx, w * x, h * 0.14, w * 0.1, h * 0.12, rng, 0.08);
        });
        ctx.fillStyle = colors.light;
        ctx.globalAlpha = 0.45;
        knife(ctx, w * 0.32, h * 0.24, w * 0.12, h * 0.2, rng, 0.1);
        ctx.globalAlpha = 1;
    },
    queen(ctx, w, h, rng, colors) {
        base(ctx, w, h, rng, colors);
        stem(ctx, w, h, rng, colors, 0.36, 0.74);
        ctx.fillStyle = colors.body;
        blob(ctx, w * 0.5, h * 0.32, w * 0.18, h * 0.14, rng, 9);
        ;[0.34, 0.42, 0.5, 0.58, 0.66].forEach((x, index) => {
            ctx.fillStyle = index === 2 ? colors.accent : colors.body;
            knife(ctx, w * x, h * (0.12 + (index % 2) * 0.03), w * 0.07, h * 0.14, rng, 0.1);
        });
        ctx.fillStyle = colors.light;
        ctx.globalAlpha = 0.5;
        blob(ctx, w * 0.46, h * 0.28, w * 0.07, h * 0.06, rng, 6);
        ctx.globalAlpha = 1;
    },
    king(ctx, w, h, rng, colors) {
        base(ctx, w, h, rng, colors);
        stem(ctx, w, h, rng, colors, 0.34, 0.74);
        crown(ctx, w, h, rng, colors, 0.26);
        ctx.fillStyle = colors.accent;
        knife(ctx, w * 0.47, h * 0.08, w * 0.06, h * 0.16, rng, 0.06);
        knife(ctx, w * 0.4, h * 0.12, w * 0.2, h * 0.05, rng, 0.08);
        ctx.fillStyle = colors.light;
        ctx.globalAlpha = 0.5;
        knife(ctx, w * 0.4, h * 0.34, w * 0.1, h * 0.18, rng, 0.1);
        ctx.globalAlpha = 1;
    },
    assassin(ctx, w, h, rng, colors) {
        base(ctx, w, h, rng, colors);
        stem(ctx, w, h, rng, colors, 0.4, 0.74);
        ctx.fillStyle = colors.body;
        blob(ctx, w * 0.5, h * 0.3, w * 0.12, h * 0.14, rng, 8);
        ctx.fillStyle = colors.accent;
        ctx.beginPath();
        ctx.moveTo(w * 0.58, h * 0.42);
        ctx.lineTo(w * 0.78, h * 0.18);
        ctx.lineTo(w * 0.62, h * 0.28);
        ctx.closePath();
        ctx.fill();
    },
    cannon(ctx, w, h, rng, colors) {
        base(ctx, w, h, rng, colors);
        ctx.fillStyle = colors.body;
        knife(ctx, w * 0.22, h * 0.42, w * 0.56, h * 0.22, rng, 0.08);
        ctx.fillStyle = colors.mid;
        knife(ctx, w * 0.5, h * 0.36, w * 0.28, h * 0.18, rng, 0.1);
        ctx.fillStyle = colors.accent;
        blob(ctx, w * 0.78, h * 0.44, w * 0.07, h * 0.06, rng, 6);
    },
    golem(ctx, w, h, rng, colors) {
        base(ctx, w, h, rng, colors);
        ctx.fillStyle = colors.body;
        knife(ctx, w * 0.28, h * 0.28, w * 0.44, h * 0.48, rng, 0.08);
        ctx.fillStyle = colors.mid;
        knife(ctx, w * 0.48, h * 0.3, w * 0.2, h * 0.42, rng, 0.08);
        ctx.fillStyle = colors.rim;
        ;[0.34, 0.48, 0.62].forEach(y => knife(ctx, w * 0.3, h * y, w * 0.4, h * 0.04, rng, 0.1));
    },
    dragon(ctx, w, h, rng, colors) {
        DRAW.bishop(ctx, w, h, rng, colors);
        ctx.fillStyle = colors.accent;
        ctx.beginPath();
        ctx.moveTo(w * 0.28, h * 0.4);
        ctx.quadraticCurveTo(w * 0.1, h * 0.2, w * 0.34, h * 0.28);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(w * 0.72, h * 0.4);
        ctx.quadraticCurveTo(w * 0.9, h * 0.2, w * 0.66, h * 0.28);
        ctx.closePath();
        ctx.fill();
    },
    sentinel(ctx, w, h, rng, colors) {
        DRAW.rook(ctx, w, h, rng, colors);
        ctx.fillStyle = colors.accent;
        blob(ctx, w * 0.5, h * 0.36, w * 0.1, h * 0.08, rng, 7);
    },
    griffin(ctx, w, h, rng, colors) {
        DRAW.knight(ctx, w, h, rng, colors);
        ctx.fillStyle = colors.accent;
        ctx.beginPath();
        ctx.moveTo(w * 0.3, h * 0.36);
        ctx.quadraticCurveTo(w * 0.12, h * 0.22, w * 0.34, h * 0.26);
        ctx.closePath();
        ctx.fill();
    },
    phoenix(ctx, w, h, rng, colors) {
        DRAW.bishop(ctx, w, h, rng, colors);
        ctx.fillStyle = '#d4783c';
        blob(ctx, w * 0.5, h * 0.22, w * 0.16, h * 0.1, rng, 8);
        ctx.fillStyle = '#f0c056';
        blob(ctx, w * 0.5, h * 0.18, w * 0.08, h * 0.06, rng, 6);
    },
    'portal-mage'(ctx, w, h, rng, colors) {
        DRAW.bishop(ctx, w, h, rng, colors);
        ctx.fillStyle = PALETTE.ultramarine;
        ctx.globalAlpha = 0.75;
        blob(ctx, w * 0.5, h * 0.3, w * 0.12, h * 0.1, rng, 8);
        ctx.globalAlpha = 1;
    }
};

export const BATTLE_PIECE_TYPES = Object.keys(DRAW);

/**
 * Every form carries its own colour of magic. The board reads as a crowd of
 * distinct silhouettes rather than two blocks of light and dark.
 */
export const PIECE_AURAS = Object.freeze({
    king: { glow: '#f0c056', core: '#fff2c4' },
    queen: { glow: '#a352d8', core: '#f0ccff' },
    rook: { glow: '#c9762f', core: '#ffd9a8' },
    bishop: { glow: '#6b4fd8', core: '#d8ccff' },
    knight: { glow: '#2f8fb4', core: '#b4ecff' },
    pawn: { glow: '#b7a678', core: '#f6eed6' },
    spearman: { glow: '#5d9440', core: '#cdf0b4' },
    assassin: { glow: '#a52a3a', core: '#ffbcbc' },
    cannon: { glow: '#d4783c', core: '#ffd0a0' },
    golem: { glow: '#5c6f7a', core: '#d4e0e6' },
    dragon: { glow: '#b83c22', core: '#ffb894' },
    sentinel: { glow: '#2f9e8a', core: '#b4f4e4' },
    griffin: { glow: '#c0902f', core: '#ffe8b0' },
    phoenix: { glow: '#e0641c', core: '#ffd28a' },
    'portal-mage': { glow: '#3a4fc0', core: '#c0caff' }
});

const DEFAULT_AURA = { glow: '#9a8a68', core: '#f0e6cc' };

export function pieceAura(type) {
    return PIECE_AURAS[type] || DEFAULT_AURA;
}

/** Flat silhouette of a painted canvas, recoloured. */
function silhouette(source, color) {
    const canvas = createCanvas(source.width, source.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(source, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return canvas;
}

/** Paint one solid isometric figure. Cached by callers. */
export function paintBattlePiece(type, color = 'white', size = 128, seed = 0) {
    const draw = DRAW[type] || DRAW.pawn;
    const rng = makeRng(hashSeed(`battle-piece:${type}:${color}:${seed}`));
    const bodyHeight = Math.round(size * 1.25);
    const body = createCanvas(size, bodyHeight);
    const paint = body.getContext('2d');
    const colors = scheme(color);
    // Canvas tooth so pieces feel painted, not plastic.
    paint.fillStyle = 'rgba(240, 226, 190, 0.04)';
    for (let index = 0; index < 40; index += 1) {
        paint.fillRect(rng() * size, rng() * bodyHeight, between(rng, 1, 3), between(rng, 1, 3));
    }
    draw(paint, size, bodyHeight, rng, colors);
    // Dry highlight edge.
    paint.globalAlpha = 0.2;
    paint.fillStyle = colors.rim;
    knife(paint, size * 0.3, bodyHeight * 0.2, size * 0.08, bodyHeight * 0.45, rng, 0.2);
    paint.globalAlpha = 1;

    // A dark contour plus a lit edge separates the figure from the board and
    // from the piece standing behind it.
    const pad = Math.max(3, Math.round(size * 0.05));
    const canvas = createCanvas(size + pad * 2, bodyHeight + pad * 2);
    const ctx = canvas.getContext('2d');
    const aura = pieceAura(type);
    const contour = silhouette(body, color === 'black' ? '#0d0906' : '#2b1a10');
    const rim = silhouette(body, aura.core);

    const thickness = Math.max(2, size * 0.028);
    ctx.globalAlpha = 0.55;
    for (let step = 0; step < 8; step += 1) {
        const angle = (step / 8) * Math.PI * 2;
        ctx.drawImage(
            contour,
            pad + Math.cos(angle) * thickness,
            pad + Math.sin(angle) * thickness
        );
    }
    ctx.globalAlpha = 0.42;
    ctx.drawImage(rim, pad - thickness * 0.7, pad - thickness * 0.9);
    ctx.globalAlpha = 1;
    ctx.drawImage(body, pad, pad);

    // Faint coloured light licking up the piece so its allegiance reads at a glance.
    ctx.globalCompositeOperation = 'source-atop';
    const wash = ctx.createLinearGradient(0, canvas.height, 0, canvas.height * 0.2);
    wash.addColorStop(0, `${aura.glow}66`);
    wash.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'source-over';
    return canvas;
}

export function paintBattleBook(color = 'white', size = 180, seed = 0) {
    const rng = makeRng(hashSeed(`battle-book:${color}:${seed}`));
    const canvas = createCanvas(size, Math.round(size * 0.72));
    const ctx = canvas.getContext('2d');
    const cover = color === 'black' ? '#3a2a20' : '#6b3a28';
    const page = '#f0e2c4';
    ctx.fillStyle = 'rgba(20,12,8,0.35)';
    ctx.beginPath();
    ctx.ellipse(size * 0.5, canvas.height * 0.88, size * 0.4, canvas.height * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = cover;
    knife(ctx, size * 0.1, canvas.height * 0.2, size * 0.8, canvas.height * 0.58, rng, 0.04);
    ctx.fillStyle = page;
    knife(ctx, size * 0.18, canvas.height * 0.28, size * 0.64, canvas.height * 0.42, rng, 0.05);
    ctx.fillStyle = cover;
    knife(ctx, size * 0.46, canvas.height * 0.22, size * 0.08, canvas.height * 0.52, rng, 0.05);
    ctx.fillStyle = PALETTE.gold;
    ctx.globalAlpha = 0.75;
    knife(ctx, size * 0.28, canvas.height * 0.4, size * 0.16, canvas.height * 0.06, rng, 0.1);
    knife(ctx, size * 0.56, canvas.height * 0.4, size * 0.16, canvas.height * 0.06, rng, 0.1);
    ctx.globalAlpha = 1;
    return canvas;
}
