import { animationSystem } from './animation-system.js';
import { particles } from './particle-engine.js';
import {
    animateBoardResize,
    disintegrateRemovedPieces,
    pulseTurn
} from './board-effects.js';
import { emitSound, SOUND_CUES } from '../audio/sound-hooks.js';
import { registerCutscene, runCutscene, runCutsceneSequence } from './cutscene-system.js';
import {
    DOMAIN_IDS,
    DOMAIN_REGISTRY,
    domainLabel,
    getDomainProfile
} from './domain-registry.js';

const BATTLEFIELD = DOMAIN_IDS.BATTLEFIELD;
const BOUNDARY = DOMAIN_IDS.BOUNDARY;

function centerOf(element) {
    const rect = element?.getBoundingClientRect();
    return rect
        ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
        : { x: innerWidth / 2, y: innerHeight / 2 };
}

function findKing(color) {
    return [...document.querySelectorAll('#chessboard .piece')]
        .find(piece => piece.dataset.piece === 'king'
            && (piece.dataset.owner === color || piece.dataset.color === color))
        ?.closest('.square')
        || [...document.querySelectorAll('#chessboard .piece')]
            .find(piece => piece.textContent === (color === 'white' ? '♔' : '♚'))
            ?.closest('.square');
}

function setSceneDarkened(active) {
    document.body.classList.toggle('cinematic-dark', active);
}

function makeLightningPath(start, end) {
    const points = [`M ${start.x} ${start.y}`];
    const segments = 9;
    for (let index = 1; index < segments; index++) {
        const progress = index / segments;
        const x = start.x + (end.x - start.x) * progress;
        const y = start.y + (end.y - start.y) * progress;
        points.push(`L ${x + (Math.random() - 0.5) * 34} ${y + (Math.random() - 0.5) * 34}`);
    }
    points.push(`L ${end.x} ${end.y}`);
    return points.join(' ');
}

function addCinematicIntro(tl, api, { darkness = 1 } = {}) {
    tl.to(api.bars, { y: 0, duration: .45, ease: 'power3.out' }, 0)
        .to(api.backdrop, { opacity: darkness, duration: .55, ease: 'power2.out' }, 0);
}

function addCinematicTitle(tl, api, start) {
    tl.fromTo(api.title, { opacity: 0, scale: .72, y: 18 }, {
        opacity: 1,
        scale: 1,
        y: 0,
        duration: .42,
        ease: 'back.out(1.7)'
    }, start).to(api.title, {
        opacity: 0,
        scale: 1.12,
        filter: 'blur(8px)',
        duration: .34
    }, start + .43);
}

function impactBeat(context, {
    x,
    y,
    color,
    colors,
    intensity,
    duration,
    cue
}) {
    if (context.session.skipAll) return;
    particles.shockwave(x, y, { color, size: 10 });
    particles.emit({
        x,
        y,
        count: 84,
        colors,
        speed: 180,
        life: 1.25,
        gravity: -18,
        size: 2.4
    });
    animationSystem.shake({ intensity, duration, pattern: 'glitch' });
    animationSystem.flash({ color: `${color}77`, duration: .4 });
    emitSound(cue, { domain: context.domainType });
}

function addTemporaryOverlay(api, className) {
    const overlay = document.createElement('div');
    overlay.className = `cinematic-domain-overlay ${className}`;
    api.root.appendChild(overlay);
    api.addCleanup(() => overlay.remove());
    return overlay;
}

registerCutscene(BATTLEFIELD, {
    duration: 4.6,
    build(tl, api, context) {
        const king = findKing(context.caster);
        const center = centerOf(king);
        api.title('Domain Expansion', 'Endless Battlefield');
        king?.classList.add('king-radiance');
        api.addCleanup(() => king?.classList.remove('king-radiance'));
        emitSound(SOUND_CUES.DOMAIN_BEGIN, { domain: BATTLEFIELD, caster: context.caster });
        tl.to(api.bars, { y: 0, duration: .45, ease: 'power3.out' }, 0)
            .to(api.backdrop, { opacity: 1, duration: .5 }, 0)
            .to(api.camera, { rotateX: 0, rotateZ: 0, duration: .35, ease: 'power2.out' }, 0)
            .to(api.camera, {
                scale: 1.12,
                transformOrigin: `${center.x}px ${center.y}px`,
                duration: .55,
                ease: 'power3.inOut'
            }, .5)
            .fromTo(api.runes, { opacity: 0, scale: .15, rotate: -45 }, {
                opacity: .9, scale: 1, rotate: 0, duration: .6, ease: 'back.out(1.8)'
            }, 1)
            .to(api.cracks, { opacity: 1, duration: .45, ease: 'power2.out' }, 1.12)
            .call(() => {
                if (context.session.skipAll) return;
                particles.shockwave(center.x, center.y, { color: '#91cfff', size: 10 });
                particles.emit({ x: center.x, y: center.y, count: 80, colors: ['#fff', '#8acbff', '#765cff'], speed: 185, life: 1.4, gravity: -28 });
                emitSound(SOUND_CUES.SHOCKWAVE, { domain: BATTLEFIELD });
                animationSystem.shake({ intensity: 19, duration: .48 });
                animationSystem.flash({ color: 'rgba(180,220,255,.62)', duration: .35 });
            }, [], 1.6)
            .call(() => {
                if (!context.session.skipAll) {
                    animationSystem.shake({
                        intensity: 9,
                        duration: .38,
                        pattern: 'rumble',
                        target: 'board'
                    });
                }
            }, [], 1.86)
            .fromTo(api.distortion, { opacity: .8, scale: 0 }, {
                opacity: 0, scale: 1.35, duration: .42, ease: 'power3.out'
            }, 1.62)
            .call(() => {
                if (!context.session.skipAll) {
                    document.body.classList.remove('domain-cutscene-pending');
                    const currentSize = Math.sqrt(
                        document.querySelectorAll('#chessboard .square').length
                    );
                    if (context.beforeLayout?.size !== currentSize) {
                        api.track(animateBoardResize(
                            context.beforeLayout,
                            'expand',
                            context.boardResizeStage
                        ));
                    }
                }
            }, [], 2)
            .fromTo(api.environment, { opacity: 0, scale: 1.13 }, {
                opacity: 1, scale: 1, duration: 1, ease: 'power2.out'
            }, 3)
            .to(api.camera, { scale: 1, duration: .65, ease: 'power2.inOut' }, 3.78)
            .fromTo(api.title, { opacity: 0, scale: .8, letterSpacing: '.22em' }, {
                opacity: 1, scale: 1, letterSpacing: '.04em', duration: .38, ease: 'expo.out'
            }, 4)
            .to(api.title, { opacity: 0, scale: 1.12, filter: 'blur(8px)', duration: .32 }, 4.28);
    },
    finalize() {}
});

registerCutscene(BOUNDARY, {
    duration: 4.4,
    build(tl, api, context) {
        const king = findKing(context.caster);
        const center = centerOf(king);
        const pieces = [...document.querySelectorAll('#chessboard .piece')];
        api.title('Domain Expansion', 'Endless Boundary');
        king?.classList.add('king-radiance');
        api.addCleanup(() => king?.classList.remove('king-radiance'));
        api.addCleanup(() => pieces.forEach(piece => piece.removeAttribute('style')));
        emitSound(SOUND_CUES.DOMAIN_BEGIN, { domain: BOUNDARY, caster: context.caster });
        tl.to(api.bars, { y: 0, duration: .55, ease: 'power2.out' }, 0)
            .to(api.backdrop, { opacity: 1, duration: .65 }, 0)
            .to(api.camera, { filter: 'grayscale(.9) saturate(.25)', duration: .7 }, .5)
            .fromTo(api.runes, { opacity: 0, scale: .06 }, {
                opacity: .7, scale: .28, duration: .55, ease: 'power2.out'
            }, 1)
            .call(() => {
                if (context.session.skipAll) return;
                particles.shockwave(center.x, center.y, { color: '#e8e1ff', size: 7 });
                emitSound(SOUND_CUES.RUNE, { domain: BOUNDARY });
            }, [], 1)
            .to(api.runes, { scale: 2.8, opacity: 0, duration: .75, ease: 'power3.in' }, 1.45)
            .to(pieces, { opacity: .32, duration: .06, yoyo: true, repeat: 5, stagger: .008 }, 1.55)
            .call(() => {
                if (context.session.skipAll) return;
                const stage = document.getElementById('board-stage');
                stage?.classList.add('boundary-ripple');
                api.addCleanup(() => stage?.classList.remove('boundary-ripple'));
                animationSystem.shake({
                    intensity: 7,
                    duration: .42,
                    pattern: 'pulse',
                    target: 'board'
                });
            }, [], 1.58)
            .fromTo(api.distortion, { opacity: 0, scale: .15 }, {
                opacity: .75, scale: 1.25, duration: .72, ease: 'power2.out'
            }, 1.5)
            .to(api.board, { rotateZ: -2.2, rotateX: 3, duration: .8, ease: 'sine.inOut' }, 2.2)
            .fromTo(api.environment, { opacity: 0 }, { opacity: 1, duration: .8 }, 2.75)
            .fromTo(api.title, { opacity: 0, y: 20 }, {
                opacity: 1, y: 0, duration: .45, ease: 'power2.out'
            }, 3.65)
            .to(api.title, { opacity: 0, filter: 'blur(10px)', duration: .35 }, 4.05);
    },
    finalize() {}
});

registerCutscene(DOMAIN_IDS.GOTHAM, {
    duration: 4.9,
    build(tl, api, context) {
        const king = findKing(context.caster);
        const center = centerOf(king);
        const rain = addTemporaryOverlay(api, 'gotham-rain');
        api.title('Domain Expansion', 'Gotham Sanctuary');
        king?.classList.add('king-radiance');
        api.addCleanup(() => king?.classList.remove('king-radiance'));
        emitSound(SOUND_CUES.DOMAIN_BEGIN, { domain: DOMAIN_IDS.GOTHAM, caster: context.caster });
        addCinematicIntro(tl, api);
        tl.to(api.camera, {
            filter: 'grayscale(.8) saturate(.45)',
            rotateZ: 1.4,
            scale: 1.045,
            duration: .7,
            ease: 'power2.inOut'
        }, .42)
            .fromTo(rain, { opacity: 0 }, { opacity: .9, duration: .6 }, .6)
            .fromTo(api.runes, { opacity: 0, scale: .25 }, {
                opacity: .8, scale: 1.12, duration: .8, ease: 'power2.out'
            }, 1.05)
            .fromTo(api.distortion, { opacity: .85, scale: .12 }, {
                opacity: 0, scale: 1.35, duration: .9, ease: 'expo.out'
            }, 1.45)
            .call(() => impactBeat(context, {
                x: center.x,
                y: center.y,
                color: '#ff9a3c',
                colors: ['#ffb45f', '#607a9b', '#d8e2ef'],
                intensity: 14,
                duration: .55,
                cue: SOUND_CUES.GOTHAM_BELL
            }), [], 1.82)
            .fromTo(api.environment, { opacity: 0, y: 24 }, {
                opacity: 1, y: 0, duration: 1.15, ease: 'power2.out'
            }, 2.55);
        addCinematicTitle(tl, api, 4.08);
    },
    finalize() {}
});

registerCutscene(DOMAIN_IDS.ROYAL_DECREE, {
    duration: 4.7,
    build(tl, api, context) {
        const king = findKing(context.caster);
        const center = centerOf(king);
        const scroll = addTemporaryOverlay(api, 'royal-scroll');
        const pieces = [...document.querySelectorAll('#chessboard .piece')];
        api.title('Domain Expansion', 'Royal Decree');
        king?.classList.add('king-radiance');
        api.addCleanup(() => king?.classList.remove('king-radiance'));
        api.addCleanup(() => pieces.forEach(piece => piece.removeAttribute('style')));
        emitSound(SOUND_CUES.DOMAIN_BEGIN, { domain: DOMAIN_IDS.ROYAL_DECREE, caster: context.caster });
        addCinematicIntro(tl, api, { darkness: .82 });
        tl.to(api.camera, { scale: 1.07, rotateX: -4, duration: .7, ease: 'power3.inOut' }, .45)
            .fromTo(scroll, { opacity: 0, scaleY: .05 }, {
                opacity: 1, scaleY: 1, duration: .72, ease: 'back.out(1.5)'
            }, .72)
            .fromTo(api.runes, { opacity: 0, scale: .2, rotate: -35 }, {
                opacity: 1, scale: .88, rotate: 0, duration: .72, ease: 'back.out(1.8)'
            }, 1.02)
            .call(() => impactBeat(context, {
                x: center.x,
                y: center.y,
                color: '#efd58f',
                colors: ['#efd58f', '#fff7d6', '#bb8347'],
                intensity: 12,
                duration: .42,
                cue: SOUND_CUES.DECREE_STAMP
            }), [], 1.72)
            .to(pieces, {
                y: 5,
                scale: .94,
                duration: .18,
                yoyo: true,
                repeat: 1,
                stagger: .012
            }, 1.92)
            .fromTo(api.environment, { opacity: 0, scale: 1.12 }, {
                opacity: 1, scale: 1, duration: 1, ease: 'power2.out'
            }, 2.65);
        addCinematicTitle(tl, api, 3.9);
    },
    finalize() {}
});

registerCutscene(DOMAIN_IDS.SINGULARITY, {
    duration: 5,
    build(tl, api, context) {
        const boardRect = api.board?.getBoundingClientRect();
        const center = boardRect
            ? { x: boardRect.left + boardRect.width / 2, y: boardRect.top + boardRect.height / 2 }
            : { x: innerWidth / 2, y: innerHeight / 2 };
        const core = addTemporaryOverlay(api, 'singularity-cinematic-core');
        const pieces = [...document.querySelectorAll('#chessboard .piece')];
        api.title('Domain Expansion', 'Singularity Gambit');
        api.addCleanup(() => pieces.forEach(piece => piece.removeAttribute('style')));
        emitSound(SOUND_CUES.DOMAIN_BEGIN, { domain: DOMAIN_IDS.SINGULARITY, caster: context.caster });
        addCinematicIntro(tl, api);
        tl.to(api.camera, {
            scale: 1.14,
            transformOrigin: `${center.x}px ${center.y}px`,
            duration: .78,
            ease: 'power3.inOut'
        }, .38)
            .fromTo(core, { opacity: 0, scale: .05, rotate: 0 }, {
                opacity: 1, scale: 1, rotate: 210, duration: 1.05, ease: 'expo.out'
            }, .68)
            .fromTo(api.distortion, { opacity: .8, scale: 0, rotate: 0 }, {
                opacity: 0, scale: 1.55, rotate: 300, duration: 1.1, ease: 'power3.out'
            }, 1.08)
            .to(pieces, {
                x: (_, element) => (center.x - element.getBoundingClientRect().left) * .025,
                y: (_, element) => (center.y - element.getBoundingClientRect().top) * .025,
                duration: .42,
                yoyo: true,
                repeat: 1,
                ease: 'sine.inOut'
            }, 1.25)
            .call(() => {
                impactBeat(context, {
                    x: center.x,
                    y: center.y,
                    color: '#7850ff',
                    colors: ['#9c78ff', '#49257c', '#e7dcff'],
                    intensity: 22,
                    duration: .65,
                    cue: SOUND_CUES.SINGULARITY_PULL
                });
                particles.vortex?.(center.x, center.y, {
                    colors: ['#9c78ff', '#e7dcff'],
                    count: 95
                });
            }, [], 1.82)
            .fromTo(api.environment, { opacity: 0, scale: 1.18 }, {
                opacity: 1, scale: 1, duration: 1.1, ease: 'power2.out'
            }, 2.7);
        addCinematicTitle(tl, api, 4.18);
    },
    finalize() {}
});

registerCutscene(DOMAIN_IDS.REFRACTED, {
    duration: 4.8,
    build(tl, api, context) {
        const boardRect = api.board?.getBoundingClientRect();
        const center = boardRect
            ? { x: boardRect.left + boardRect.width / 2, y: boardRect.top + boardRect.height / 2 }
            : { x: innerWidth / 2, y: innerHeight / 2 };
        const prism = addTemporaryOverlay(api, 'refracted-prism');
        const leftMirror = document.getElementById('mirror-board-left');
        const rightMirror = document.getElementById('mirror-board-right');
        api.addCleanup(() => [leftMirror, rightMirror].forEach(mirror => {
            mirror?.style.removeProperty('transform');
            mirror?.style.removeProperty('translate');
            mirror?.style.removeProperty('opacity');
        }));
        api.title('Domain Expansion', 'Refracted Rank: Infinite Files');
        emitSound(SOUND_CUES.DOMAIN_BEGIN, { domain: DOMAIN_IDS.REFRACTED, caster: context.caster });
        addCinematicIntro(tl, api, { darkness: .76 });
        tl.fromTo(prism, { opacity: 0, scale: .7 }, {
            opacity: 1, scale: 1, duration: .75, ease: 'power2.out'
        }, .5)
            .to(api.camera, {
                filter: 'hue-rotate(115deg) saturate(1.6)',
                duration: .65,
                yoyo: true,
                repeat: 1
            }, .9)
            .call(() => {
                document.body.classList.remove('domain-layout-pending');
                if (!context.session.skipAll) {
                    animationSystem.shake({ intensity: 7, duration: .25, pattern: 'horizontal' });
                }
            }, [], 1.35)
            .fromTo([leftMirror, rightMirror], { opacity: 0, x: index => index ? 60 : -60 }, {
                opacity: .68,
                x: 0,
                duration: .9,
                ease: 'expo.out'
            }, 1.4)
            .call(() => impactBeat(context, {
                x: center.x,
                y: center.y,
                color: '#96ffea',
                colors: ['#96ffea', '#c3a2ff', '#ffffff'],
                intensity: 16,
                duration: .52,
                cue: SOUND_CUES.REFRACTION_TICK
            }), [], 2.08)
            .fromTo(api.environment, { opacity: 0, scaleX: .3 }, {
                opacity: 1, scaleX: 1, duration: 1, ease: 'power3.out'
            }, 2.65);
        addCinematicTitle(tl, api, 4);
    },
    finalize() {
        document.body.classList.remove('domain-layout-pending');
    }
});

registerCutscene('domain-clash', {
    duration: 4.8,
    build(tl, api, context) {
        const overlay = document.getElementById('clash-overlay');
        const result = context.result;
        const contenders = Object.keys(result.scores || {});
        const firstId = contenders[0] || 'white';
        const secondId = contenders[1] || 'black';
        const firstKing = findKing(firstId);
        const secondKing = findKing(secondId);
        const firstScore = result.scores?.[firstId] ?? 0;
        const secondScore = result.scores?.[secondId] ?? 0;
        const winnerId = result.winnerId || result.winner;
        const balance = firstScore === secondScore
            ? '50%'
            : `${Math.max(18, Math.min(82, secondScore / Math.max(1, firstScore + secondScore) * 100))}%`;
        const winnerSide = winnerId === firstId ? 'white' : 'black';
        const loserSide = winnerSide === 'white' ? 'black' : 'white';
        const losingSphere = overlay.querySelector(`.clash-sphere.${loserSide}`);
        const winningSphere = overlay.querySelector(`.clash-sphere.${winnerSide}`);
        overlay.classList.remove('hidden');
        overlay.setAttribute('aria-hidden', 'false');
        overlay.querySelector('[data-score="white"]').textContent = firstScore;
        overlay.querySelector('[data-score="black"]').textContent = secondScore;
        const scoreLabels = overlay.querySelectorAll('.clash-scores > div > span');
        if (scoreLabels[0]) scoreLabels[0].textContent = firstId;
        if (scoreLabels[1]) scoreLabels[1].textContent = secondId;
        overlay.querySelector('.clash-winner').textContent = '';
        api.title('Domain Clash', '');
        firstKing?.classList.add('king-radiance', 'clash-king');
        secondKing?.classList.add('king-radiance', 'clash-king');
        const lightning = overlay.querySelector('#clash-lightning-path');
        overlay.querySelector('.clash-lightning')
            ?.setAttribute('viewBox', `0 0 ${innerWidth} ${innerHeight}`);
        const updateLightning = () => lightning?.setAttribute(
            'd',
            makeLightningPath(centerOf(firstKing), centerOf(secondKing))
        );
        updateLightning();
        const lightningTimer = setInterval(updateLightning, 72);
        api.addCleanup(() => {
            clearInterval(lightningTimer);
            firstKing?.classList.remove('king-radiance', 'clash-king');
            secondKing?.classList.remove('king-radiance', 'clash-king');
            overlay.classList.add('hidden');
            overlay.setAttribute('aria-hidden', 'true');
            overlay.querySelectorAll('[style]').forEach(element => element.removeAttribute('style'));
        });
        emitSound(SOUND_CUES.CLASH_BEGIN, context);
        const left = overlay.querySelector('.clash-sphere.white');
        const right = overlay.querySelector('.clash-sphere.black');
        const panel = overlay.querySelector('.clash-panel');
        tl.to(api.bars, { y: 0, duration: .4, ease: 'power3.out' }, 0)
            .to(api.backdrop, { opacity: 1, duration: .4 }, 0)
            .to(api.camera, { scale: .82, rotateX: 5, duration: .8, ease: 'power3.inOut' }, .2)
            .fromTo(left, { x: '-45vw', scale: .15, opacity: 0 }, { x: '-7vw', scale: 1.1, opacity: 1, duration: 1.25, ease: 'expo.out' }, .5)
            .fromTo(right, { x: '45vw', scale: .15, opacity: 0 }, { x: '7vw', scale: 1.1, opacity: 1, duration: 1.25, ease: 'expo.out' }, .5)
            .to([left, right], { x: 0, duration: .65, ease: 'power3.in' }, 1.7)
            .call(() => {
                if (context.session.skipAll) return;
                emitSound(SOUND_CUES.CLASH_IMPACT, { winner: winnerId });
                emitSound(SOUND_CUES.LIGHTNING, { clash: true });
                particles.shockwave(innerWidth / 2, innerHeight / 2, { color: '#efe4ff', size: 13 });
                particles.emit({ x: innerWidth / 2, y: innerHeight / 2, count: 130, colors: ['#fff', '#d7adff', '#9fd9ff'], speed: 240, life: 1.6, gravity: 22 });
                animationSystem.shake({ intensity: 24, duration: .85 });
                animationSystem.flash({ color: 'rgba(235,220,255,.9)', duration: .5 });
            }, [], 2.28)
            .fromTo(panel, { opacity: 0, scale: .8 }, { opacity: 1, scale: 1, duration: .35 }, 2.35)
            .fromTo(overlay.querySelector('.clash-balance-fill'), { width: '50%' }, { width: balance, duration: .9, ease: 'power2.inOut' }, 2.7)
            .to(losingSphere, { opacity: 0, scale: 1.8, rotate: 28, duration: .45, ease: 'power3.in' }, 3.45)
            .to(winningSphere, { scale: 3.2, opacity: .22, duration: .75, ease: 'expo.out' }, 3.5)
            .call(() => {
                if (context.session.skipAll) return;
                const rect = losingSphere?.getBoundingClientRect();
                if (rect) particles.disintegrate(rect, loserSide === 'white' ? '#f1d990' : '#a77bff', 150);
                if (result.collapse?.removed?.length) {
                    api.track(disintegrateRemovedPieces(context.beforeLayout, result.collapse.removed));
                }
                if (!context.activeDomain && context.beforeLayout) {
                    api.track(animateBoardResize(context.beforeLayout, 'collapse'));
                }
                overlay.querySelector('.clash-winner').textContent = `VICTOR — ${winnerId.toUpperCase()}`;
                api.title('Domain Clash', `Victor — ${domainLabel(context.activeDomain?.type)}`);
                emitSound(SOUND_CUES.CLASH_WIN, { winner: winnerId });
            }, [], 3.55)
            .fromTo(api.title, { opacity: 0, scale: .65 }, { opacity: 1, scale: 1, duration: .45, ease: 'back.out(1.7)' }, 3.72)
            .to(api.title, { opacity: 0, scale: 1.14, duration: .45 }, 4.3);
    },
    finalize() {}
});

export function updateDomainPresentation(activeDomain) {
    const body = document.body;
    Object.entries(DOMAIN_REGISTRY).forEach(([type, profile]) => {
        body.classList.toggle(profile.bodyClass, activeDomain?.type === type);
    });
    const profile = getDomainProfile(activeDomain?.type);
    const gameVisible = !document.getElementById('game-screen')?.classList.contains('hidden');
    particles.setAmbient(gameVisible, {
        intensity: profile?.ambient || 1,
        colors: profile?.colors
    });
    const countdown = document.getElementById('domain-countdown');
    if (!countdown) return;
    countdown.classList.toggle('hidden', !activeDomain);
    if (activeDomain) {
        countdown.querySelector('.countdown-domain').textContent = domainLabel(activeDomain.type);
        countdown.dataset.domain = activeDomain.type;
        countdown.querySelector('.countdown-value').textContent = activeDomain.turnsRemaining;
        const total = activeDomain.turnsTotal || 5;
        countdown.style.setProperty('--turn-progress', `${activeDomain.turnsRemaining / total}`);
    }
}

function isStoryBattle() {
    return document.body.classList.contains('story-battle');
}

/** Story duels: longer charge, heavier rumble, bigger portal burst. */
function storyDomainPulse(phase, detail = {}) {
    window.dispatchEvent(new CustomEvent('chess:story-domain', {
        detail: { phase, ...detail, timestamp: performance.now() }
    }));
}

async function playStoryDomainActivation(context) {
    const profile = getDomainProfile(context.domainType);
    const colors = profile?.colors || ['#91cfff', '#765cff', '#fff'];
    const label = domainLabel(context.domainType);
    emitSound(SOUND_CUES.DOMAIN_BEGIN, { domain: context.domainType, story: true });
    storyDomainPulse('charge', { domainType: context.domainType, colors });

    const root = document.getElementById('cinematic-layer');
    const title = root?.querySelector('.cinematic-title');
    const kicker = root?.querySelector('.cinematic-kicker');
    const name = root?.querySelector('.cinematic-name');
    const runes = root?.querySelector('.cinematic-runes');
    const distortion = root?.querySelector('.cinematic-distortion');
    const backdrop = root?.querySelector('.cinematic-backdrop');
    const bars = root ? [...root.querySelectorAll('.cinematic-letterbox')] : [];

    document.body.classList.add('cinematic-running', 'cinematic-dark', 'story-domain-cast');
    root?.classList.remove('hidden');
    root?.setAttribute('aria-hidden', 'false');
    if (kicker) kicker.textContent = 'Domain Expansion';
    if (name) name.textContent = label;
    title?.removeAttribute('style');

    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const cx = innerWidth / 2;
    const cy = innerHeight * 0.48;

    // Slow charge — the rift gathers before it tears.
    if (backdrop) backdrop.style.opacity = '0.92';
    bars.forEach(bar => { bar.style.transform = 'translateY(0)'; });
    if (runes) {
        runes.style.opacity = '0';
        runes.style.transform = 'scale(0.08) rotate(-80deg)';
    }
    await wait(420);
    storyDomainPulse('rumble', { intensity: 10, duration: 0.55 });
    animationSystem.shake({ intensity: 8, duration: 0.7, pattern: 'rumble' });
    emitSound(SOUND_CUES.RUNE, { domain: context.domainType, story: true });

    if (runes) {
        runes.style.transition = 'transform 2.1s cubic-bezier(.16,1,.3,1), opacity 1.4s ease';
        runes.style.opacity = '1';
        runes.style.transform = 'scale(1.55) rotate(18deg)';
    }
    if (distortion) {
        distortion.style.opacity = '0.85';
        distortion.style.transform = 'scale(0.2)';
        distortion.style.transition = 'transform 2.2s cubic-bezier(.12,.8,.2,1), opacity 2.2s ease';
    }
    await wait(1100);
    storyDomainPulse('rumble', { intensity: 16, duration: 0.7 });
    animationSystem.shake({ intensity: 14, duration: 0.85, pattern: 'rumble' });
    await wait(900);

    // Impact — portal blooms and the ground kicks.
    if (distortion) {
        distortion.style.transform = 'scale(2.4)';
        distortion.style.opacity = '0';
    }
    particles.shockwave(cx, cy, { color: colors[0], size: 18 });
    particles.emit({
        x: cx,
        y: cy,
        count: 160,
        colors,
        speed: 280,
        life: 1.8,
        gravity: -36,
        size: 3.2
    });
    emitSound(SOUND_CUES.SHOCKWAVE, { domain: context.domainType, story: true });
    animationSystem.flash({ color: `${colors[0]}99`, duration: 0.55 });
    animationSystem.shake({ intensity: 26, duration: 1.1, pattern: 'glitch' });
    storyDomainPulse('impact', {
        domainType: context.domainType,
        colors,
        intensity: 32,
        duration: 1.15
    });
    if (title) {
        title.style.opacity = '1';
        title.style.transform = 'scale(1)';
    }
    await wait(900);
    if (title) {
        title.style.transition = 'opacity .45s ease, transform .45s ease, filter .45s ease';
        title.style.opacity = '0';
        title.style.transform = 'scale(1.18)';
        title.style.filter = 'blur(10px)';
    }
    await wait(500);

    document.body.classList.remove('cinematic-running', 'cinematic-dark', 'story-domain-cast');
    root?.classList.add('hidden');
    root?.setAttribute('aria-hidden', 'true');
    [backdrop, runes, distortion, title, ...bars].forEach(el => el?.removeAttribute('style'));
    storyDomainPulse('settle', { domainType: context.domainType });
}

export async function playDomainActivation(context) {
    if (context.result?.clash) {
        const entries = [{ id: 'domain-clash' }];
        if (!context.gameOver && context.activeDomain?.type) {
            entries.push({
                id: context.activeDomain.type,
                context: {
                    caster: context.activeDomain.caster,
                    domainType: context.activeDomain.type
                }
            });
        }
        await runCutsceneSequence(entries, context);
        return;
    }
    if (isStoryBattle()) {
        await playStoryDomainActivation(context);
        return;
    }
    await runCutscene(context.domainType, context);
}

export async function playDomainExpiry({ type, collapse, beforeLayout }) {
    emitSound(SOUND_CUES.DOMAIN_END, { domain: type });
    if (type === BATTLEFIELD) {
        setSceneDarkened(true);
        try {
            await disintegrateRemovedPieces(beforeLayout, collapse?.removed || []);
            await Promise.all([
                animateBoardResize(beforeLayout, 'collapse'),
                animationSystem.shake({ intensity: 6, duration: 0.55 })
            ]);
        } finally {
            setSceneDarkened(false);
        }
    } else if (type === BOUNDARY) {
        const barrierGhosts = [...document.querySelectorAll('#chessboard .square')]
            .filter(square => square.querySelector('.piece'))
            .map(square => {
                const rect = square.getBoundingClientRect();
                const ghost = document.createElement('div');
                ghost.className = 'barrier-ghost';
                Object.assign(ghost.style, {
                    left: `${rect.left + rect.width * 0.11}px`,
                    top: `${rect.top + rect.height * 0.11}px`,
                    width: `${rect.width * 0.78}px`,
                    height: `${rect.height * 0.78}px`
                });
                document.body.appendChild(ghost);
                particles.emit({
                    x: rect.left + rect.width / 2,
                    y: rect.top + rect.height / 2,
                    count: 5,
                    colors: ['#a7efff', '#d9fbff'],
                    speed: 42,
                    life: 0.55,
                    gravity: -12,
                    size: 1.8
                });
                return ghost;
            });
        try {
            await animationSystem.animate(barrierGhosts, {
                opacity: 0,
                scale: 1.6,
                duration: 0.55,
                stagger: 0.012,
                ease: 'power2.out'
            });
        } finally {
            barrierGhosts.forEach(ghost => ghost.remove());
        }
    } else {
        const profile = getDomainProfile(type);
        const board = document.getElementById('chessboard');
        const rect = board?.getBoundingClientRect();
        if (rect) {
            particles.emit({
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
                count: 54,
                colors: profile?.colors || ['#ffffff', '#b486ff'],
                speed: 105,
                life: .9,
                gravity: -10,
                size: 2.3
            });
        }
        await Promise.all([
            animationSystem.flash({
                color: `${profile?.colors?.[0] || '#ffffff'}55`,
                duration: .42
            }),
            animationSystem.shake({ intensity: 9, duration: .42, pattern: 'rumble' })
        ]);
    }
}

export function playDomainTurn(activeDomain) {
    if (!activeDomain) return;
    emitSound(SOUND_CUES.DOMAIN_PULSE, {
        domain: activeDomain.type,
        remaining: activeDomain.turnsRemaining
    });
    pulseTurn();
    const profile = getDomainProfile(activeDomain.type);
    if (profile?.turnShake) animationSystem.shake(profile.turnShake);
    if (activeDomain.type === BOUNDARY) {
        const stage = document.getElementById('board-stage');
        stage?.classList.remove('boundary-ripple');
        requestAnimationFrame(() => stage?.classList.add('boundary-ripple'));
    }
    const countdown = document.getElementById('domain-countdown');
    countdown?.classList.remove('countdown-pulse');
    requestAnimationFrame(() => countdown?.classList.add('countdown-pulse'));
}

