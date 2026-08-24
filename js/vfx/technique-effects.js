/**
 * Cinematic presentation for Formation Techniques.
 * Long charge → board/piece wave → impact flash.
 */

import { animationSystem } from './animation-system.js';
import { particles } from './particle-engine.js';
import { emitSound, SOUND_CUES } from '../audio/sound-hooks.js';
import { TECHNIQUE_DEFS, techniqueLabel } from '../../engine/techniques.js';

function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function isStoryBattle() {
    return document.body.classList.contains('story-battle');
}

function storyPulse(phase, detail = {}) {
    window.dispatchEvent(new CustomEvent('chess:story-technique', {
        detail: { phase, ...detail, timestamp: performance.now() }
    }));
}

const PALETTES = {
    'march-endless-legion': ['#d2b48c', '#f0e0b0', '#8a6a40'],
    'dragons-horizon': ['#ff6a3d', '#ffd06a', '#7a1f1f'],
    'event-horizon': ['#3a2060', '#a98cff', '#1a1028'],
    'gravity-well': ['#6ec8ff', '#304878', '#d9fbff'],
    'judgment-bell': ['#f0c056', '#fff4c4', '#8a7020'],
    'sacred-procession': ['#ffe9a8', '#ffffff', '#c4a35a'],
    'imperial-command': ['#efd58f', '#fff7d6', '#bb8347'],
    'kings-wrath': ['#ffd700', '#ff8a3d', '#fff4c4'],
    'black-star-collapse': ['#9c78ff', '#1a0828', '#e7dcff'],
    'event-collapse': ['#ffb45f', '#ffffff', '#49257c'],
    'mirror-barrage': ['#96ffea', '#c3a2ff', '#ffffff'],
    'paradox-step': ['#c3a2ff', '#96ffea', '#ffffff'],
    'kings-last-horizon': ['#ffffff', '#f0c056', '#ff6a3d']
};

function pieceCenters() {
    return [...document.querySelectorAll('#chessboard .piece')].map(piece => {
        const rect = piece.getBoundingClientRect();
        return {
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
            el: piece
        };
    }).filter(item => item.x > 0 || item.y > 0);
}

function boardCenter() {
    const board = document.getElementById('chessboard');
    if (!board || board.closest('.hidden')) {
        return { x: innerWidth / 2, y: innerHeight * 0.46 };
    }
    const rect = board.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) {
        return { x: innerWidth / 2, y: innerHeight * 0.46 };
    }
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function pulseDomPieces(colors, strength = 1) {
    const pieces = pieceCenters();
    pieces.forEach((item, index) => {
        const delay = index * 28;
        setTimeout(() => {
            item.el.style.transition = 'filter .18s ease, transform .18s ease';
            item.el.style.filter = `brightness(${1.35 + 0.4 * strength}) drop-shadow(0 0 10px ${colors[0]})`;
            item.el.style.transform = 'scale(1.12)';
            particles.emit({
                x: item.x,
                y: item.y,
                count: Math.round(10 * strength),
                colors,
                speed: 90 + 40 * strength,
                life: 0.7,
                gravity: -20,
                size: 2.2
            });
            setTimeout(() => {
                item.el.style.filter = '';
                item.el.style.transform = '';
            }, 320);
        }, delay);
    });
    return pieces;
}

function highlightEventSquares(events, colors) {
    if (!events) return;
    const keys = new Set();
    const collect = list => (list || []).forEach(item => {
        if (item?.row != null && item?.col != null) keys.add(`${item.row},${item.col}`);
        if (item?.to?.row != null) keys.add(`${item.to.row},${item.to.col}`);
        if (item?.from?.row != null) keys.add(`${item.from.row},${item.from.col}`);
    });
    collect(events.marked);
    collect(events.moved);
    collect(events.pushed);
    collect(events.strikes);
    collect(events.relocated);
    collect(events.stunned);
    collect(events.immobilized);
    collect(events.bound);
    collect(events.removed);
    collect(events.beams);
    keys.forEach(key => {
        const [row, col] = key.split(',').map(Number);
        const square = document.querySelector(
            `#chessboard .square[data-row="${row}"][data-col="${col}"]`
        );
        if (!square) return;
        square.classList.add('technique-hit');
        const rect = square.getBoundingClientRect();
        particles.emit({
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
            count: 16,
            colors,
            speed: 140,
            life: 0.9,
            gravity: -40,
            size: 2.6
        });
        setTimeout(() => square.classList.remove('technique-hit'), 900);
    });
}

/**
 * @param {object} context
 * @param {() => object|null} [context.apply] — called at impact so the board changes with the slam
 */
export async function playTechniqueActivation(context) {
    const techniqueId = context.techniqueId;
    const name = context.name || techniqueLabel(techniqueId);
    const colors = PALETTES[techniqueId] || ['#f0c056', '#ffffff', '#8a6a40'];
    const empowered = Boolean(context.empowered);
    const root = document.getElementById('cinematic-layer');
    const title = root?.querySelector('.cinematic-title');
    const kicker = root?.querySelector('.cinematic-kicker');
    const nameEl = root?.querySelector('.cinematic-name');
    const runes = root?.querySelector('.cinematic-runes');
    const distortion = root?.querySelector('.cinematic-distortion');
    const backdrop = root?.querySelector('.cinematic-backdrop');
    const bars = root ? [...root.querySelectorAll('.cinematic-letterbox')] : [];
    const stage = document.getElementById('board-stage');

    emitSound(SOUND_CUES.DOMAIN_BEGIN, { technique: techniqueId, empowered });
    if (isStoryBattle()) {
        storyPulse('charge', { techniqueId, colors, empowered });
    }

    document.body.classList.add('cinematic-running', 'cinematic-dark', 'technique-cast');
    root?.classList.remove('hidden');
    root?.setAttribute('aria-hidden', 'false');
    if (kicker) kicker.textContent = empowered ? 'Domain Technique' : 'Formation Technique';
    if (nameEl) nameEl.textContent = name;
    title?.removeAttribute('style');

    const center = boardCenter();
    let cx = center.x;
    let cy = center.y;

    // ——— Charge ———
    if (backdrop) backdrop.style.opacity = empowered ? '0.96' : '0.9';
    bars.forEach(bar => { bar.style.transform = 'translateY(0)'; });
    if (runes) {
        runes.style.opacity = '0';
        runes.style.transform = 'scale(0.08) rotate(-80deg)';
        runes.style.transition = 'transform 2s cubic-bezier(.16,1,.3,1), opacity 1.2s ease';
    }
    stage?.classList.add('technique-charging');
    await wait(450);

    if (isStoryBattle()) storyPulse('rumble', { intensity: 11, duration: 0.55, colors });
    animationSystem.shake({ intensity: empowered ? 10 : 7, duration: 0.7, pattern: 'rumble' });
    emitSound(SOUND_CUES.RUNE, { technique: techniqueId });
    if (typeof particles.vortex === 'function') {
        particles.vortex(cx, cy, { colors, count: 56, radius: 200 });
    } else {
        particles.emit({
            x: cx, y: cy, count: 48, colors, speed: 40, life: 1.4, gravity: 0, size: 2
        });
    }

    if (runes) {
        runes.style.opacity = '1';
        runes.style.transform = empowered ? 'scale(1.65) rotate(20deg)' : 'scale(1.4) rotate(14deg)';
    }
    if (distortion) {
        distortion.style.opacity = '0.88';
        distortion.style.transform = 'scale(0.18)';
        distortion.style.transition = 'transform 2s cubic-bezier(.12,.8,.2,1), opacity 2s ease';
    }

    // Gathering pulse on every piece while the formation locks in.
    if (!isStoryBattle()) pulseDomPieces(colors, 0.55);
    if (isStoryBattle()) {
        storyPulse('gather', { techniqueId, colors, empowered, intensity: 0.55 });
    }
    await wait(empowered ? 1000 : 850);

    if (isStoryBattle()) storyPulse('rumble', { intensity: 18, duration: 0.75, colors });
    animationSystem.shake({ intensity: empowered ? 16 : 12, duration: 0.9, pattern: 'rumble' });
    if (!isStoryBattle()) pulseDomPieces(colors, 0.85);
    if (isStoryBattle()) {
        storyPulse('gather', { techniqueId, colors, empowered, intensity: 0.9 });
    }
    await wait(empowered ? 900 : 750);

    // ——— Impact: apply the technique as the board erupts ———
    let result = context.result || null;
    if (typeof context.apply === 'function') {
        result = context.apply() || result;
    }
    const events = result?.events || context.events || {};

    if (distortion) {
        distortion.style.transform = 'scale(2.8)';
        distortion.style.opacity = '0';
    }
    stage?.classList.remove('technique-charging');
    stage?.classList.add('technique-impact');

    const refreshed = boardCenter();
    cx = refreshed.x;
    cy = refreshed.y;

    particles.shockwave(cx, cy, { color: colors[0], size: empowered ? 24 : 18 });
    particles.emit({
        x: cx,
        y: cy,
        count: empowered ? 220 : 160,
        colors,
        speed: empowered ? 340 : 260,
        life: 1.85,
        gravity: -36,
        size: 3.4
    });

    if (!isStoryBattle()) {
        pulseDomPieces(colors, 1.35);
        highlightEventSquares(events, colors);
        animationSystem.shake({
            intensity: empowered ? 22 : 16,
            duration: 0.7,
            pattern: 'pulse',
            target: 'board'
        });
    }

    emitSound(SOUND_CUES.SHOCKWAVE, { technique: techniqueId });
    animationSystem.flash({ color: `${colors[0]}aa`, duration: 0.55 });
    animationSystem.shake({
        intensity: empowered ? 32 : 24,
        duration: empowered ? 1.25 : 1.0,
        pattern: 'glitch'
    });

    if (isStoryBattle()) {
        storyPulse('impact', {
            techniqueId,
            colors,
            empowered,
            events,
            intensity: empowered ? 36 : 28,
            duration: 1.2
        });
    }

    if (title) {
        title.style.opacity = '1';
        title.style.transform = 'scale(1)';
    }
    await wait(820);
    if (title) {
        title.style.transition = 'opacity .4s ease, transform .4s ease, filter .4s ease';
        title.style.opacity = '0';
        title.style.transform = 'scale(1.18)';
        title.style.filter = 'blur(8px)';
    }
    await wait(400);

    document.body.classList.remove('cinematic-running', 'cinematic-dark', 'technique-cast');
    root?.classList.add('hidden');
    root?.setAttribute('aria-hidden', 'true');
    stage?.classList.remove('technique-charging', 'technique-impact');
    [backdrop, runes, distortion, title, ...bars].forEach(el => el?.removeAttribute('style'));
    if (isStoryBattle()) storyPulse('settle', { techniqueId, colors });

    if (typeof context.afterApply === 'function') {
        await context.afterApply(result);
    }
    return result;
}

export function techniqueDef(id) {
    return TECHNIQUE_DEFS[id] || null;
}
