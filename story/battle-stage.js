/**
 * In-world story duel presentation.
 *
 * The fight stays on the overworld canvas: the camera zooms on the two
 * combatants, they step apart, books open between them, and an angled board
 * grows in the gap. Surroundings remain visible — no full-screen popup.
 */

import { getCheckingPieces, isInCheck } from '../engine/composable-engine.js';
import { paintBattleBook, paintBattlePiece, pieceAura } from './battle-pieces.js';
import { emitSound, SOUND_CUES } from '../js/audio/sound-hooks.js';
import { TILE_SIZE } from './maps.js';
import { pieceLabel } from './progression.js';

const RUNE_GLYPHS = ['\u16A8', '\u16DE', '\u16DF', '\u16C9', '\u16B1', '\u16B2', '\u16CF', '\u16C7'];

function easeOutCubic(t) {
    return 1 - (1 - t) ** 3;
}

function easeInOut(t) {
    return t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 3) / 2;
}

function collectTechniqueHits(events = {}) {
    const keys = new Set();
    const take = list => (list || []).forEach(item => {
        if (item?.row != null && item?.col != null) keys.add(`${item.row},${item.col}`);
        if (item?.to?.row != null) keys.add(`${item.to.row},${item.to.col}`);
        if (item?.from?.row != null) keys.add(`${item.from.row},${item.from.col}`);
    });
    take(events.marked);
    take(events.moved);
    take(events.pushed);
    take(events.strikes);
    take(events.relocated);
    take(events.stunned);
    take(events.immobilized);
    take(events.bound);
    take(events.removed);
    take(events.beams);
    take(events.illusions);
    return keys;
}

export function createBattleStage({ controller }) {
    const pieceCache = new Map();
    const bookCache = new Map();
    let overworld = null;
    let canvas = null;

    const stage = {
        active: false,
        intro: 0,
        introDone: false,
        boardScale: 0,
        bookProgress: 0,
        hover: null,
        anims: [],
        foeSprite: 'sprite-bandit',
        // Angled diamond relative to the fighters; −π/2 turns the view 90° CW.
        yaw: 0.62 + Math.PI / 4 - Math.PI / 2,
        pitch: 0.48,
        time: 0,
        spawned: false,
        // Enemy pieces currently giving check to the human player.
        checkers: [],
        // Extra portal bloom while a Domain Expansion charges in story mode.
        domainBurst: 0,
        // Formation Technique board wave (0–1 intensity, decays in update).
        techniqueWave: 0,
        techniqueColors: ['#f0c056', '#ffffff'],
        techniqueHits: new Set(),
        // Embers spiralling out of the rift under the board.
        embers: Array.from({ length: 46 }, (_, index) => ({
            angle: (index / 46) * Math.PI * 2 + Math.random() * 0.4,
            radius: 0.35 + Math.random() * 0.75,
            speed: 0.22 + Math.random() * 0.5,
            phase: Math.random(),
            size: 1.2 + Math.random() * 2.4
        }))
    };

    function pieceImage(type, color) {
        const key = `${type}:${color}`;
        if (!pieceCache.has(key)) pieceCache.set(key, paintBattlePiece(type, color, 128));
        return pieceCache.get(key);
    }

    function bookImage(color) {
        if (!bookCache.has(color)) bookCache.set(color, paintBattleBook(color, 160));
        return bookCache.get(color);
    }

    function topology() {
        return {
            width: controller.state?.topology?.width || 8,
            height: controller.state?.topology?.height || 8
        };
    }

    /** Project a board square into tile space around the duel centre. */
    function projectTile(col, row, elev = 0) {
        const duel = overworld?.duel;
        if (!duel) return { x: 0, y: 0, depth: 1, depth: 0 };
        const { width, height } = topology();
        const lx = col - (width - 1) / 2;
        const ly = row - (height - 1) / 2;
        const cos = Math.cos(stage.yaw);
        const sin = Math.sin(stage.yaw);
        const rx = lx * cos - ly * sin;
        const rz = lx * sin + ly * cos;
        // Board footprint in tiles — sized to the gap between the fighters.
        const span = Math.max(2.6, duel.gap * 0.92);
        const tile = (span / Math.max(width, height)) * stage.boardScale;
        return {
            x: duel.center.x + rx * tile,
            y: duel.center.y + rz * tile * stage.pitch - elev * tile * 0.7,
            depth: rz,
            tile
        };
    }

    function domSquare(row, col) {
        return document.querySelector(
            `#chessboard .square[data-row="${row}"][data-col="${col}"]`
        );
    }

    function squareAtScreen(clientX, clientY) {
        if (!canvas || !overworld?.duel || stage.boardScale < 0.4) return null;
        const rect = canvas.getBoundingClientRect();
        const mx = clientX - rect.left;
        const my = clientY - rect.top;
        const cam = overworld.world.camera;
        const zoom = overworld.world.zoom;
        const { width, height } = topology();
        let best = null;
        let bestDist = Infinity;
        for (let row = 0; row < height; row += 1) {
            for (let col = 0; col < width; col += 1) {
                const p = projectTile(col, row);
                const sx = (p.x * TILE_SIZE - cam.x) * zoom;
                const sy = (p.y * TILE_SIZE - cam.y) * zoom;
                const hit = p.tile * TILE_SIZE * zoom * 0.55;
                const dist = Math.hypot(mx - sx, my - sy);
                if (dist < bestDist && dist < hit) {
                    bestDist = dist;
                    best = { row, col };
                }
            }
        }
        return best;
    }

    function drawBooks(ctx, cam, zoom, progress) {
        const duel = overworld.duel;
        const fade = progress > 0.85 ? 1 - (progress - 0.85) / 0.15 : Math.min(1, progress / 0.25);
        if (fade <= 0) return;
        const heroBook = bookImage('white');
        const foeBook = bookImage('black');
        const size = TILE_SIZE * 1.35 * zoom;
        const places = [
            { img: heroBook, x: duel.hero.x, y: duel.hero.y - 0.15 },
            { img: foeBook, x: duel.foe.x, y: duel.foe.y - 0.15 }
        ];
        ctx.save();
        places.forEach((place, index) => {
            const sx = (place.x * TILE_SIZE - cam.x) * zoom;
            const sy = (place.y * TILE_SIZE - cam.y) * zoom;
            const rise = easeOutCubic(Math.min(1, progress / 0.35)) * 18;
            ctx.globalAlpha = fade * 0.95;
            ctx.drawImage(place.img, sx - size * 0.55, sy - size * 0.45 - rise, size * 1.1, size * 0.7);

            // Pieces lifting out of the open pages.
            const open = Math.max(0, (progress - 0.35) / 0.4);
            if (open > 0) {
                const types = index === 0 ? ['pawn', 'knight'] : ['bishop', 'rook'];
                types.forEach((type, pieceIndex) => {
                    const img = pieceImage(type, index === 0 ? 'white' : 'black');
                    const t = easeOutCubic(Math.min(1, open));
                    const px = sx + (pieceIndex - 0.5) * size * 0.28;
                    const py = sy - rise - t * size * 0.55;
                    ctx.globalAlpha = fade * t * 0.9;
                    ctx.drawImage(img, px - size * 0.16, py - size * 0.22, size * 0.32, size * 0.4);
                });
            }
        });
        ctx.restore();
    }

    /**
     * The rift the board floats on: a squashed well of light with counter-turning
     * rune rings, spokes, and embers climbing out of it.
     */
    function drawPortal(ctx, cam, zoom) {
        const duel = overworld?.duel;
        if (!duel || stage.boardScale <= 0.02) return;
        const { width, height } = topology();
        const span = Math.max(2.6, duel.gap * 0.92);
        const tile = (span / Math.max(width, height)) * stage.boardScale;
        const burst = Math.min(1, stage.domainBurst);
        const radius = tile * TILE_SIZE * zoom * Math.max(width, height) * (0.82 + burst * 0.55);
        if (radius < 4) return;

        const cx = (duel.center.x * TILE_SIZE - cam.x) * zoom;
        const cy = (duel.center.y * TILE_SIZE - cam.y) * zoom;
        const time = stage.time;
        const swell = 0.94 + 0.06 * Math.sin(time * 1.3) + burst * 0.12;
        const strength = Math.min(1, stage.boardScale) * (1 + burst * 0.85);

        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, stage.pitch);

        // Bruise of shadow the light sits inside.
        const pool = ctx.createRadialGradient(0, 0, radius * 0.1, 0, 0, radius * 1.5);
        pool.addColorStop(0, `rgba(18, 8, 34, ${0.72 * strength})`);
        pool.addColorStop(0.55, `rgba(24, 12, 40, ${0.42 * strength})`);
        pool.addColorStop(1, 'rgba(10, 6, 16, 0)');
        ctx.fillStyle = pool;
        ctx.beginPath();
        ctx.arc(0, 0, radius * 1.5, 0, Math.PI * 2);
        ctx.fill();

        // Cold violet haze bleeding outward, warm gold at the mouth.
        const halo = ctx.createRadialGradient(0, 0, radius * 0.55, 0, 0, radius * 1.28 * swell);
        halo.addColorStop(0, 'rgba(120, 90, 220, 0)');
        halo.addColorStop(0.62, `rgba(126, 96, 224, ${0.3 * strength})`);
        halo.addColorStop(0.88, `rgba(240, 192, 86, ${0.34 * strength})`);
        halo.addColorStop(1, 'rgba(240, 192, 86, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, radius * 1.28 * swell, 0, Math.PI * 2);
        ctx.fill();

        // Spokes of light turning slowly under the squares.
        ctx.globalCompositeOperation = 'lighter';
        for (let index = 0; index < 14; index += 1) {
            const angle = (index / 14) * Math.PI * 2 + time * 0.18;
            const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 2.1 + index));
            ctx.globalAlpha = 0.1 * pulse * strength;
            ctx.fillStyle = index % 3 === 0 ? '#f0c056' : '#8f7ce8';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, radius * 1.22, angle - 0.05, angle + 0.05);
            ctx.closePath();
            ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Counter-turning rune rings.
        const rings = [
            { r: 0.72, speed: 0.24, color: '#f0c056', glyphs: 8, dash: 10 },
            { r: 0.94, speed: -0.16, color: '#a98cff', glyphs: 12, dash: 6 },
            { r: 1.14, speed: 0.1, color: '#7fe3d0', glyphs: 16, dash: 4 }
        ];
        rings.forEach((ring, index) => {
            const r = radius * ring.r * swell;
            const spin = time * ring.speed;
            ctx.save();
            ctx.rotate(spin);
            ctx.globalAlpha = (0.34 + 0.16 * Math.sin(time * 1.7 + index)) * strength;
            ctx.strokeStyle = ring.color;
            ctx.lineWidth = Math.max(1, radius * 0.012);
            ctx.setLineDash([r * 0.09, r * 0.05]);
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.globalAlpha = (0.5 + 0.3 * Math.sin(time * 2.4 + index)) * strength;
            ctx.fillStyle = ring.color;
            for (let glyph = 0; glyph < ring.glyphs; glyph += 1) {
                const angle = (glyph / ring.glyphs) * Math.PI * 2;
                const gx = Math.cos(angle) * r;
                const gy = Math.sin(angle) * r;
                const size = Math.max(1.4, radius * 0.02);
                ctx.beginPath();
                ctx.arc(gx, gy, size, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        });

        // Bright mouth right under the squares.
        const mouth = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 0.7);
        mouth.addColorStop(0, `rgba(255, 244, 214, ${0.34 * strength})`);
        mouth.addColorStop(0.5, `rgba(190, 150, 255, ${0.2 * strength})`);
        mouth.addColorStop(1, 'rgba(120, 90, 220, 0)');
        ctx.fillStyle = mouth;
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        ctx.restore();

        // Embers rise in screen space, so they are drawn outside the squash.
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        stage.embers.forEach(ember => {
            const life = (time * ember.speed + ember.phase) % 1;
            const angle = ember.angle + time * 0.32;
            const r = radius * ember.radius * (0.85 + life * 0.4);
            const rise = life * radius * 1.15;
            const x = cx + Math.cos(angle) * r;
            const y = cy + Math.sin(angle) * r * stage.pitch - rise;
            const fade = Math.sin(life * Math.PI) * strength;
            if (fade <= 0.02) return;
            ctx.globalAlpha = fade * 0.55;
            ctx.fillStyle = life > 0.6 ? '#f0c056' : '#b49cff';
            ctx.beginPath();
            ctx.arc(x, y, ember.size * (1 - life * 0.4), 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.restore();
    }

    /** Coloured light pooled under a piece; the hovered form burns brighter. */
    function drawAura(ctx, sx, sy, tileSize, aura, intensity) {
        if (intensity <= 0.01) return;
        const rx = tileSize * 0.62;
        const ry = rx * stage.pitch * 1.1;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(sx, sy);

        const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
        pool.addColorStop(0, aura.core);
        pool.addColorStop(0.45, aura.glow);
        pool.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.3 * intensity;
        ctx.fillStyle = pool;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // A column of light for the hovered piece.
        if (intensity > 0.6) {
            const lift = (intensity - 0.6) / 0.4;
            const column = ctx.createLinearGradient(0, 0, 0, -tileSize * 1.5);
            column.addColorStop(0, aura.glow);
            column.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.globalAlpha = 0.22 * lift;
            ctx.fillStyle = column;
            ctx.beginPath();
            ctx.moveTo(-rx * 0.5, 0);
            ctx.lineTo(rx * 0.5, 0);
            ctx.lineTo(rx * 0.24, -tileSize * 1.5);
            ctx.lineTo(-rx * 0.24, -tileSize * 1.5);
            ctx.closePath();
            ctx.fill();

            const spin = stage.time * 1.1;
            ctx.globalAlpha = 0.5 * lift;
            ctx.strokeStyle = aura.core;
            ctx.lineWidth = Math.max(1, tileSize * 0.03);
            ctx.beginPath();
            ctx.ellipse(0, 0, rx * 0.86, ry * 0.86, spin, 0, Math.PI * 1.4);
            ctx.stroke();
        }
        ctx.restore();
    }

    /** Small parchment label naming whatever the cursor is resting on. */
    function drawPieceLabel(ctx, sx, sy, text, aura) {
        ctx.save();
        ctx.font = '600 14px "Iowan Old Style", Palatino, Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const padding = 10;
        const boxWidth = ctx.measureText(text).width + padding * 2;
        const boxHeight = 24;
        const x = sx - boxWidth / 2;
        const y = sy - boxHeight / 2;

        ctx.globalAlpha = 0.92;
        ctx.fillStyle = 'rgba(14, 10, 8, 0.82)';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, boxWidth, boxHeight, 8);
        else ctx.rect(x, y, boxWidth, boxHeight);
        ctx.fill();
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = aura.glow;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.fillStyle = aura.core;
        ctx.fillText(text, sx, sy + 1);
        ctx.restore();
    }

    function drawBoard(ctx, cam, zoom) {
        const state = controller.state;
        const duel = overworld?.duel;
        if (!state || !duel || stage.boardScale <= 0.02) return;

        const { width, height } = topology();
        const selected = controller.selected;
        const moves = controller.moves || [];
        const cells = [];
        for (let row = 0; row < height; row += 1) {
            for (let col = 0; col < width; col += 1) {
                cells.push({ row, col, depth: projectTile(col, row).depth });
            }
        }
        cells.sort((a, b) => a.depth - b.depth);

        ctx.save();
        cells.forEach(cell => {
            const p = projectTile(cell.col, cell.row);
            const sx = (p.x * TILE_SIZE - cam.x) * zoom;
            const sy = (p.y * TILE_SIZE - cam.y) * zoom;
            const half = p.tile * TILE_SIZE * zoom * 0.48;
            const pitch = stage.pitch;
            const isLight = (cell.row + cell.col) % 2 === 0;
            ctx.beginPath();
            ctx.moveTo(sx, sy - half * pitch);
            ctx.lineTo(sx + half, sy);
            ctx.lineTo(sx, sy + half * pitch);
            ctx.lineTo(sx - half, sy);
            ctx.closePath();
            ctx.globalAlpha = 0.9 * Math.min(1, stage.boardScale);
            ctx.fillStyle = isLight ? '#d8c29a' : '#8a6540';
            ctx.fill();
            ctx.globalAlpha = 0.28 * stage.boardScale;
            ctx.strokeStyle = '#4a301c';
            ctx.stroke();

            const isSelected = selected?.row === cell.row && selected?.col === cell.col;
            const move = moves.find(item => item.row === cell.row && item.col === cell.col);
            const isMove = Boolean(move);
            const isHover = stage.hover?.row === cell.row && stage.hover?.col === cell.col;
            const isCapture = isMove && Boolean(state.board[cell.row]?.[cell.col]);
            const techSquare = stage.techniqueHits.has(`${cell.row},${cell.col}`)
                && stage.techniqueWave > 0.08;
            if (techSquare) {
                ctx.beginPath();
                ctx.moveTo(sx, sy - half * pitch);
                ctx.lineTo(sx + half, sy);
                ctx.lineTo(sx, sy + half * pitch);
                ctx.lineTo(sx - half, sy);
                ctx.closePath();
                ctx.globalAlpha = 0.55 * Math.min(1, stage.techniqueWave);
                ctx.fillStyle = stage.techniqueColors[0] || 'rgba(240, 192, 86, 0.7)';
                ctx.fill();
                ctx.globalAlpha = 0.85 * Math.min(1, stage.techniqueWave);
                ctx.strokeStyle = stage.techniqueColors[1] || '#fff4c4';
                ctx.lineWidth = Math.max(1.5, half * 0.1);
                ctx.stroke();
            }
            if (isSelected || isMove || isHover) {
                ctx.beginPath();
                ctx.moveTo(sx, sy - half * pitch);
                ctx.lineTo(sx + half, sy);
                ctx.lineTo(sx, sy + half * pitch);
                ctx.lineTo(sx - half, sy);
                ctx.closePath();
                ctx.globalAlpha = isMove ? 0.92 : 0.55;
                ctx.fillStyle = isSelected
                    ? 'rgba(255, 214, 96, 0.72)'
                    : isCapture
                        ? 'rgba(255, 96, 72, 0.7)'
                        : isMove
                            ? 'rgba(168, 236, 110, 0.78)'
                            : 'rgba(240, 226, 190, 0.25)';
                ctx.fill();
                if (isMove) {
                    // Bright core so legal squares read clearly on the angled board.
                    ctx.globalAlpha = 0.95;
                    ctx.fillStyle = isCapture
                        ? 'rgba(255, 220, 180, 0.95)'
                        : 'rgba(255, 255, 210, 0.95)';
                    ctx.beginPath();
                    ctx.ellipse(sx, sy, half * 0.28, half * pitch * 0.28, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.globalAlpha = 0.85;
                    ctx.strokeStyle = isCapture ? '#ffd0a8' : '#f4ffe0';
                    ctx.lineWidth = Math.max(1.5, half * 0.08);
                    ctx.beginPath();
                    ctx.moveTo(sx, sy - half * pitch);
                    ctx.lineTo(sx + half, sy);
                    ctx.lineTo(sx, sy + half * pitch);
                    ctx.lineTo(sx - half, sy);
                    ctx.closePath();
                    ctx.stroke();
                }
            }
        });

        const pieces = [];
        for (let row = 0; row < height; row += 1) {
            for (let col = 0; col < width; col += 1) {
                const piece = state.board[row]?.[col];
                if (!piece || piece.type === 'empty') continue;
                pieces.push({ row, col, piece, depth: projectTile(col, row).depth });
            }
        }
        pieces.sort((a, b) => a.depth - b.depth);
        let labelled = null;
        pieces.forEach(entry => {
            const anim = stage.anims.find(item => item.toRow === entry.row && item.toCol === entry.col);
            let col = entry.col;
            let row = entry.row;
            let elev = 0;
            if (anim) {
                const t = easeInOut(Math.min(1, anim.t));
                col = anim.fromCol + (anim.toCol - anim.fromCol) * t;
                row = anim.fromRow + (anim.toRow - anim.fromRow) * t;
                elev = Math.sin(t * Math.PI) * 0.5;
            }
            const p = projectTile(col, row, elev);
            const sx = (p.x * TILE_SIZE - cam.x) * zoom;
            const sy = (p.y * TILE_SIZE - cam.y) * zoom;
            const img = pieceImage(entry.piece.type, entry.piece.color || 'white');
            const drawW = p.tile * TILE_SIZE * zoom * 1.15;
            const drawH = drawW * (img.height / img.width);

            const hovered = stage.hover?.row === entry.row && stage.hover?.col === entry.col;
            const chosen = selected?.row === entry.row && selected?.col === entry.col;
            const checking = stage.checkers.some(
                item => item.row === entry.row && item.col === entry.col
            );
            const aura = checking
                ? { glow: 'rgba(255, 48, 32, 0.85)', core: 'rgba(255, 140, 96, 0.95)' }
                : pieceAura(entry.piece.type);
            const breathe = 0.82 + 0.18 * Math.sin(stage.time * 2 + entry.row + entry.col);
            const pulse = checking ? 0.85 + 0.15 * Math.sin(stage.time * 7) : 0;
            const techHit = stage.techniqueHits.has(`${entry.row},${entry.col}`);
            const techBoost = stage.techniqueWave * (techHit ? 1.35 : 0.75);
            const techAura = techBoost > 0.05
                ? {
                    glow: `${stage.techniqueColors[0]}cc`,
                    core: `${stage.techniqueColors[1] || '#ffffff'}ee`
                }
                : aura;
            const baseGlow = checking ? pulse : (hovered || chosen ? 1 : 0.34 * breathe);
            const intensity = (baseGlow + techBoost) * Math.min(1, stage.boardScale);
            drawAura(ctx, sx, sy, p.tile * TILE_SIZE * zoom, techAura, Math.min(1.4, intensity));

            if (checking) {
                // Red rim so the checking piece reads even over its usual aura.
                ctx.save();
                ctx.globalAlpha = (0.55 + 0.35 * Math.sin(stage.time * 7)) * Math.min(1, stage.boardScale);
                ctx.strokeStyle = '#ff3a28';
                ctx.lineWidth = Math.max(2, drawW * 0.06);
                ctx.shadowColor = 'rgba(255, 40, 20, 0.85)';
                ctx.shadowBlur = drawW * 0.35;
                ctx.beginPath();
                ctx.ellipse(
                    sx,
                    sy - drawH * 0.15,
                    drawW * 0.42,
                    drawH * 0.48,
                    0,
                    0,
                    Math.PI * 2
                );
                ctx.stroke();
                ctx.restore();
            }

            ctx.globalAlpha = Math.min(1, stage.boardScale);
            ctx.drawImage(img, sx - drawW / 2, sy - drawH * 0.88, drawW, drawH);
            if (hovered) {
                labelled = { x: sx, y: sy - drawH * 0.95, aura, piece: entry.piece };
            }
        });

        if (labelled && stage.introDone) {
            const owner = labelled.piece.color === 'black' ? 'Theirs' : 'Yours';
            drawPieceLabel(
                ctx,
                labelled.x,
                labelled.y,
                `${pieceLabel(labelled.piece.type)} · ${owner}`,
                labelled.aura
            );
        }
        ctx.restore();
    }

    /** Pieces attacking the human king's square while they are in check. */
    function refreshCheckers() {
        const state = controller.state;
        if (!state) {
            stage.checkers = [];
            return;
        }
        const you = controller.restrictToPlayerId
            || state.players.find(player => player.color === 'white')?.id
            || null;
        if (!you || !isInCheck(state, you)) {
            stage.checkers = [];
            return;
        }
        stage.checkers = getCheckingPieces(state, you);
    }

    function onPointerDown(event) {
        if (!stage.active || !stage.introDone) return;
        const square = squareAtScreen(event.clientX, event.clientY);
        if (!square) return;
        const element = domSquare(square.row, square.col);
        if (!element) return;
        emitSound(SOUND_CUES.CLICK, { source: 'story-duel' });
        controller.handleSquare(element);
    }

    function onPointerMove(event) {
        if (!stage.active || !stage.introDone) {
            stage.hover = null;
            return;
        }
        stage.hover = squareAtScreen(event.clientX, event.clientY);
    }

    return {
        bind(host) {
            overworld = host;
            canvas = host.canvas;
        },

        prepare({ foeSprite = 'sprite-bandit' } = {}) {
            stage.foeSprite = foeSprite;
            stage.intro = 0;
            stage.introDone = false;
            stage.boardScale = 0;
            stage.bookProgress = 0;
            stage.anims = [];
            stage.hover = null;
            stage.time = 0;
            stage.spawned = false;
            stage.checkers = [];
            stage.domainBurst = 0;
            stage.techniqueWave = 0;
            stage.techniqueHits = new Set();
        },

        start() {
            stage.active = true;
            canvas?.addEventListener('pointerdown', onPointerDown);
            canvas?.addEventListener('pointermove', onPointerMove);
        },

        stop() {
            stage.active = false;
            stage.introDone = false;
            stage.domainBurst = 0;
            stage.techniqueWave = 0;
            stage.techniqueHits = new Set();
            canvas?.removeEventListener('pointerdown', onPointerDown);
            canvas?.removeEventListener('pointermove', onPointerMove);
            overworld?.endDuel?.();
        },

        onDomainPulse(detail = {}) {
            if (detail.phase === 'charge') stage.domainBurst = Math.max(stage.domainBurst, 0.55);
            if (detail.phase === 'rumble') stage.domainBurst = Math.max(stage.domainBurst, 0.85);
            if (detail.phase === 'gather') {
                stage.domainBurst = Math.max(stage.domainBurst, 0.7 + (detail.intensity || 0.5) * 0.4);
                stage.techniqueWave = Math.max(stage.techniqueWave, detail.intensity || 0.6);
                if (detail.colors) stage.techniqueColors = detail.colors;
            }
            if (detail.phase === 'impact') {
                stage.domainBurst = 1.45;
                stage.techniqueWave = 1.2;
                if (detail.colors) stage.techniqueColors = detail.colors;
                stage.techniqueHits = collectTechniqueHits(detail.events);
            }
            if (detail.phase === 'settle') {
                stage.domainBurst = Math.max(stage.domainBurst, 0.4);
                stage.techniqueWave = Math.max(stage.techniqueWave, 0.35);
            }
        },

        /** Advance the book/board cinematic; returns true once play may begin. */
        update(delta) {
            if (!stage.active) return false;
            stage.time += delta;
            if (stage.domainBurst > 0) {
                stage.domainBurst = Math.max(0, stage.domainBurst - delta * 0.35);
            }
            if (stage.techniqueWave > 0) {
                stage.techniqueWave = Math.max(0, stage.techniqueWave - delta * 0.55);
                if (stage.techniqueWave < 0.08) stage.techniqueHits = new Set();
            }
            stage.anims = stage.anims.filter(anim => {
                anim.t += delta / anim.duration;
                return anim.t < 1;
            });
            if (stage.introDone) {
                refreshCheckers();
                return true;
            }

            stage.intro += delta;
            const t = Math.min(1, stage.intro / 3.8);
            // Books after the step-back, board after the books open.
            stage.bookProgress = t < 0.28 ? 0 : Math.min(1, (t - 0.28) / 0.4);
            stage.boardScale = t < 0.55 ? 0 : easeOutCubic((t - 0.55) / 0.45);
            overworld?.setDuelProgress?.(t);

            // The rift tears open: one impact cue + a hard camera hitch.
            if (!stage.spawned && stage.boardScale > 0) {
                stage.spawned = true;
                emitSound(SOUND_CUES.DUEL_SPAWN, { source: 'story-duel-board' });
                overworld?.shake?.(28, 0.85);
            }

            if (t >= 1) {
                stage.introDone = true;
                stage.boardScale = 1;
                stage.bookProgress = 0;
                emitSound(SOUND_CUES.SELECT, { source: 'story-duel-ready' });
                return true;
            }
            return false;
        },

        /** Drawn in screen space after the overworld sets its transform. */
        draw(ctx) {
            if (!stage.active || !overworld?.duel) return;
            const cam = overworld.world.camera;
            const zoom = overworld.world.zoom;
            // Temporarily leave world-tile space so books/board can use screen px.
            ctx.save();
            ctx.setTransform(overworld.world.ratio, 0, 0, overworld.world.ratio, 0, 0);
            if (stage.bookProgress > 0 && stage.bookProgress < 1) {
                drawBooks(ctx, cam, zoom, stage.bookProgress);
            }
            if (stage.boardScale > 0) {
                drawPortal(ctx, cam, zoom);
                drawBoard(ctx, cam, zoom);
            }
            ctx.restore();
        },

        sync() {
            refreshCheckers();
        },
        watchMove(event) {
            if (!event?.from || !event?.to) return;
            stage.anims.push({
                fromRow: event.from.row,
                fromCol: event.from.col,
                toRow: event.to.row,
                toCol: event.to.col,
                t: 0,
                duration: 0.36
            });
            refreshCheckers();
        },

        get ready() {
            return stage.introDone;
        },

        get active() {
            return stage.active;
        }
    };
}
