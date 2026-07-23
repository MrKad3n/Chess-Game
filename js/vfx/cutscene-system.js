import { animationSystem } from './animation-system.js';
import { particles } from './particle-engine.js';

const registry = new Map();

export function registerCutscene(id, definition) {
    registry.set(id, definition);
}

function cinematicElements() {
    const root = document.getElementById('cinematic-layer');
    return {
        root,
        backdrop: root?.querySelector('.cinematic-backdrop'),
        environment: root?.querySelector('.cinematic-environment'),
        runes: root?.querySelector('.cinematic-runes'),
        cracks: root?.querySelector('.cinematic-cracks'),
        distortion: root?.querySelector('.cinematic-distortion'),
        title: root?.querySelector('.cinematic-title'),
        kicker: root?.querySelector('.cinematic-kicker'),
        name: root?.querySelector('.cinematic-name'),
        bars: root ? [...root.querySelectorAll('.cinematic-letterbox')] : [],
        skip: document.getElementById('cinematic-skip'),
        camera: document.getElementById('game-camera'),
        board: document.getElementById('chessboard')
    };
}

function resetPresentation(elements) {
    const { root, camera, board } = elements;
    root?.classList.add('hidden');
    root?.setAttribute('aria-hidden', 'true');
    root?.classList.remove('is-skippable');
    root?.style.removeProperty('opacity');
    root?.style.removeProperty('transform');
    document.body.classList.remove('cinematic-running', 'cinematic-dark');
    document.body.classList.remove('domain-cutscene-pending');
    document.body.classList.remove('domain-layout-pending');
    camera?.removeAttribute('style');
    const boardStage = document.getElementById('board-stage');
    boardStage?.style.removeProperty('transform');
    boardStage?.style.removeProperty('translate');
    boardStage?.style.removeProperty('scale');
    [
        'transform',
        'transform-origin',
        'translate',
        'rotate',
        'scale',
        'filter',
        'opacity'
    ].forEach(property => board?.style.removeProperty(property));
    board?.classList.remove('board-resize-staged');
    board?.querySelectorAll('.square').forEach(square => {
        square.style.removeProperty('transform');
        square.style.removeProperty('filter');
        square.style.removeProperty('opacity');
    });
    ['mirror-board-left', 'mirror-board-right'].forEach(id => {
        const mirror = document.getElementById(id);
        mirror?.style.removeProperty('transform');
        mirror?.style.removeProperty('translate');
        mirror?.style.removeProperty('opacity');
        mirror?.style.removeProperty('filter');
    });
    root?.querySelectorAll('[style]').forEach(element => element.removeAttribute('style'));
    root?.classList.forEach(name => {
        if (name.startsWith('scene-')) root.classList.remove(name);
    });
}

async function playOutro(elements, session) {
    const duration = session.skipAll || animationSystem.reducedMotion ? .12 : .48;
    if (!animationSystem.gsap) {
        const animation = elements.root?.animate?.(
            [{ opacity: 1 }, { opacity: 0 }],
            { duration: duration * 1000, easing: 'ease-in-out', fill: 'forwards' }
        );
        if (animation) {
            await animation.finished.catch(() => {});
            animation.cancel();
        }
        return;
    }
    await new Promise(resolve => {
        const timeline = animationSystem.gsap.timeline({
            onComplete: resolve,
            onInterrupt: resolve
        });
        animationSystem.ownTimeline(timeline);
        timeline
            .to(elements.root, { opacity: 0, duration, ease: 'power2.inOut' }, 0)
            .to(elements.bars, {
                y: index => index === 0 ? '-100%' : '100%',
                duration,
                ease: 'power3.inOut'
            }, 0)
            .to(elements.camera, {
                scale: 1,
                rotateX: 0,
                rotateZ: 0,
                filter: 'none',
                duration,
                ease: 'power2.inOut'
            }, 0);
    });
    animationSystem.releaseTimeline();
}

async function playEntry(entry, session, elements, { preserveStyle = false } = {}) {
    const scene = registry.get(entry.id);
    if (!scene) return;
    const context = { ...session.context, ...(entry.context || {}), session };
    elements.root.classList.add(`scene-${entry.id}`);
    if (session.skipAll || animationSystem.reducedMotion || !animationSystem.gsap) {
        await scene.finalize?.(context);
        if (!preserveStyle) elements.root.classList.remove(`scene-${entry.id}`);
        return;
    }

    const entryCleanups = [];
    try {
        await new Promise(resolve => {
            const timeline = animationSystem.gsap.timeline({
                onComplete: resolve,
                onInterrupt: resolve
            });
            animationSystem.ownTimeline(timeline);
            const api = {
                ...elements,
                particles,
                duration: scene.duration,
                addCleanup: cleanup => entryCleanups.push(cleanup),
                track(promise) {
                    if (!promise?.then) return promise;
                    session.pending.add(promise);
                    promise.then(
                        () => session.pending.delete(promise),
                        () => session.pending.delete(promise)
                    );
                    return promise;
                },
                title(kicker, name) {
                    elements.kicker.textContent = kicker;
                    elements.name.textContent = name;
                }
            };
            scene.build(timeline, api, context);
        });
        if (session.pending.size) await Promise.allSettled([...session.pending]);
        await scene.finalize?.(context);
    } finally {
        entryCleanups.reverse().forEach(cleanup => {
            try { cleanup(); } catch (error) { console.error('Scene cleanup failed:', error); }
        });
        animationSystem.releaseTimeline();
        if (!preserveStyle) elements.root.classList.remove(`scene-${entry.id}`);
    }
}

export async function runCutsceneSequence(entries, context = {}) {
    const elements = cinematicElements();
    if (!elements.root || !entries.length) return;
    const session = {
        context,
        cleanups: new Set(),
        pending: new Set(),
        skipAll: false,
        skippable: false
    };
    const requestSkip = event => {
        if (!session.skippable) return;
        if (event?.type === 'keydown' && !['Escape', ' ', 'Spacebar'].includes(event.key)) return;
        event?.preventDefault?.();
        session.skipAll = true;
        animationSystem.skipCurrent();
    };

    elements.root.classList.remove('hidden');
    elements.root.setAttribute('aria-hidden', 'false');
    document.body.classList.add('cinematic-running', 'cinematic-dark');
    elements.root.addEventListener('click', requestSkip);
    window.addEventListener('keydown', requestSkip);
    const skipDelay = setTimeout(() => {
        session.skippable = true;
        elements.root.classList.add('is-skippable');
    }, animationSystem.reducedMotion ? 0 : 500);

    try {
        for (let index = 0; index < entries.length; index++) {
            await playEntry(entries[index], session, elements, {
                preserveStyle: index === entries.length - 1
            });
        }
        await playOutro(elements, session);
    } finally {
        clearTimeout(skipDelay);
        elements.root.removeEventListener('click', requestSkip);
        window.removeEventListener('keydown', requestSkip);
        session.cleanups.forEach(cleanup => {
            try { cleanup(); } catch (error) { console.error('Cutscene cleanup failed:', error); }
        });
        animationSystem.releaseTimeline();
        resetPresentation(elements);
        window.dispatchEvent(new CustomEvent('chess:cinematic-stop', {
            detail: { skipped: session.skipAll }
        }));
    }
}

export function runCutscene(id, context = {}) {
    return runCutsceneSequence([{ id }], context);
}

export function cancelCutscene() {
    animationSystem.cancelAll();
    resetPresentation(cinematicElements());
}
