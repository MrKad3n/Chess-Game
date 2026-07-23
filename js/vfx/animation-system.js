/**
 * Central animation scheduler. It serializes cinematics, owns the UI lock,
 * and provides GSAP-backed effects with Web Animations fallbacks.
 */
class AnimationSystem {
    constructor() {
        this.queue = Promise.resolve();
        this.lockDepth = 0;
        this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.gsap = window.gsap || null;
        this.lockListeners = new Set();
        this.activeAnimations = new Set();
        this.activeTimeline = null;
        this.timelineCleanups = new Set();
        this.currentWasSkipped = false;
        this.flashRun = 0;
        this.motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
        this.motionQuery.addEventListener?.('change', event => {
            this.reducedMotion = event.matches;
        });
    }

    get locked() {
        return this.lockDepth > 0;
    }

    onLockChange(listener) {
        this.lockListeners.add(listener);
        return () => this.lockListeners.delete(listener);
    }

    setLocked(locked) {
        this.lockDepth = Math.max(0, this.lockDepth + (locked ? 1 : -1));
        document.body.classList.toggle('visual-lock', this.locked);
        this.lockListeners.forEach(listener => listener(this.locked));
    }

    resetLock() {
        this.lockDepth = 0;
        document.body.classList.remove('visual-lock');
        this.lockListeners.forEach(listener => listener(false));
    }

    ownTimeline(timeline) {
        if (this.activeTimeline && this.activeTimeline !== timeline) this.cancelAll();
        this.activeTimeline = timeline;
        this.currentWasSkipped = false;
        return timeline;
    }

    registerCleanup(cleanup) {
        this.timelineCleanups.add(cleanup);
        return () => this.timelineCleanups.delete(cleanup);
    }

    releaseTimeline(timeline = this.activeTimeline) {
        if (timeline && this.activeTimeline !== timeline) return;
        this.activeTimeline = null;
        const cleanups = [...this.timelineCleanups];
        this.timelineCleanups.clear();
        cleanups.reverse().forEach(cleanup => {
            try { cleanup(); } catch (error) { console.error('Cinematic cleanup failed:', error); }
        });
    }

    skipCurrent() {
        if (!this.activeTimeline) return false;
        this.currentWasSkipped = true;
        this.activeTimeline.progress?.(1, false);
        window.dispatchEvent(new CustomEvent('chess:cinematic-stop', { detail: { skipped: true } }));
        return true;
    }

    cancelAll() {
        this.activeTimeline?.kill?.();
        this.releaseTimeline();
        this.activeAnimations.forEach(animation => animation.cancel());
        this.activeAnimations.clear();
        this.flashTimeline?.kill?.();
        this.flashResolve?.();
        this.flashTimeline = null;
        this.flashResolve = null;
        document.getElementById('game-camera')?.removeAttribute('style');
        document.getElementById('board-stage')?.removeAttribute('style');
        window.dispatchEvent(new CustomEvent('chess:cinematic-stop', { detail: { cancelled: true } }));
        this.queue = Promise.resolve();
        this.resetLock();
    }

    enqueue(task, { lock = true } = {}) {
        const run = async () => {
            if (lock) this.setLocked(true);
            try {
                return await task();
            } finally {
                if (lock) this.setLocked(false);
            }
        };
        this.queue = this.queue.then(run, run);
        return this.queue;
    }

    duration(normal, reduced = 0.12) {
        return this.reducedMotion ? Math.min(normal, reduced) : normal;
    }

    wait(seconds) {
        return new Promise(resolve => setTimeout(resolve, this.duration(seconds) * 1000));
    }

    animate(targets, vars = {}) {
        const elements = typeof targets === 'string'
            ? [...document.querySelectorAll(targets)]
            : (targets instanceof Element ? [targets] : [...(targets || [])]);
        if (!elements.length) return Promise.resolve();
        const duration = this.duration(vars.duration ?? 0.35);

        if (this.gsap) {
            return new Promise(resolve => {
                this.gsap.to(elements, {
                    ...vars,
                    duration,
                    onComplete: resolve
                });
            });
        }

        const keyframe = {};
        const requestedEase = vars.ease || 'ease-out';
        const options = {
            duration: duration * 1000,
            easing: requestedEase.includes?.('.') || requestedEase.includes?.('(')
                ? 'cubic-bezier(.2,.8,.2,1)'
                : requestedEase,
            fill: 'both'
        };
        const transforms = [];
        if (vars.x !== undefined || vars.y !== undefined) {
            transforms.push(`translate(${typeof vars.x === 'number' ? `${vars.x}px` : (vars.x || 0)}, ${typeof vars.y === 'number' ? `${vars.y}px` : (vars.y || 0)})`);
        }
        if (vars.scale !== undefined) transforms.push(`scale(${vars.scale})`);
        if (vars.rotate !== undefined) transforms.push(`rotate(${typeof vars.rotate === 'number' ? `${vars.rotate}deg` : vars.rotate})`);
        if (transforms.length) keyframe.transform = transforms.join(' ');
        for (const [key, value] of Object.entries(vars)) {
            if (!['duration', 'ease', 'stagger', 'onComplete', 'x', 'y', 'scale', 'rotate', 'clearProps'].includes(key)) {
                keyframe[key] = value;
            }
        }
        return Promise.all(elements.map((element, index) => {
            const delay = typeof vars.stagger === 'number' ? vars.stagger * index * 1000 : 0;
            const animation = element.animate([{}, keyframe], { ...options, delay });
            this.activeAnimations.add(animation);
            return animation.finished.finally(() => this.activeAnimations.delete(animation));
        }));
    }

    timeline(build, { fallbackDuration = 0.5 } = {}) {
        if (!this.gsap) return this.wait(fallbackDuration);
        return new Promise(resolve => {
            const timeline = this.gsap.timeline({ onComplete: resolve });
            build(timeline, this.duration.bind(this));
        });
    }

    flash({ color = 'rgba(155, 111, 255, .65)', duration = 0.32 } = {}) {
        const layer = document.getElementById('screen-flash');
        if (!layer) return Promise.resolve();
        const run = ++this.flashRun;
        layer.style.setProperty('--flash-color', color);
        if (this.gsap) {
            this.flashTimeline?.kill();
            this.flashResolve?.();
            return new Promise(resolve => {
                this.flashResolve = resolve;
                this.flashTimeline = this.gsap.timeline({
                    onComplete: () => {
                        if (run === this.flashRun) layer.style.opacity = '0';
                        this.flashTimeline = null;
                        this.flashResolve = null;
                        resolve();
                    }
                });
                this.flashTimeline
                    .fromTo(layer, { opacity: 0 }, { opacity: 1, duration: this.duration(duration * 0.28) })
                    .to(layer, { opacity: 0, duration: this.duration(duration * 0.72) });
            });
        }
        const animation = layer.animate([
            { opacity: 0 },
            { opacity: 1, offset: .28 },
            { opacity: 0 }
        ], {
            duration: this.duration(duration) * 1000,
            easing: 'ease-out'
        });
        return animation.finished.finally(() => {
            if (run === this.flashRun) layer.style.opacity = '0';
        });
    }

    shake({
        intensity = 8,
        duration = 0.45,
        pattern = 'random',
        target = 'camera'
    } = {}) {
        const element = document.getElementById(target === 'board' ? 'board-stage' : 'game-camera');
        if (!element || this.reducedMotion) return Promise.resolve();
        if (!this.gsap) {
            element.classList.add('is-shaking');
            return this.wait(duration).finally(() => element.classList.remove('is-shaking'));
        }
        return this.timeline(tl => {
            const steps = Math.max(4, Math.round(duration * 18));
            for (let index = 0; index < steps; index++) {
                const horizontal = pattern === 'horizontal' || pattern === 'glitch';
                const vertical = pattern === 'vertical';
                const pulse = pattern === 'pulse';
                const amount = pattern === 'rumble' ? intensity * .55 : intensity;
                tl.to(element, {
                    x: vertical ? 0 : (Math.random() - 0.5) * amount,
                    y: horizontal ? 0 : (Math.random() - 0.5) * amount,
                    scale: pulse ? 1 + (index % 2 ? .008 : -.005) : 1,
                    duration: duration / steps,
                    ease: 'none'
                });
            }
            tl.to(element, { x: 0, y: 0, scale: 1, duration: 0.08 });
        }, { fallbackDuration: duration });
    }

    zoom(scale = 1.04, duration = 0.5) {
        const camera = document.getElementById('game-camera');
        return camera ? this.animate(camera, { scale, duration, ease: 'power2.out' }) : Promise.resolve();
    }

    async transitionScreen(outgoing, incoming) {
        if (outgoing === incoming) return;
        if (incoming) {
            incoming.classList.remove('hidden');
            incoming.classList.add('screen-entering');
        }
        if (outgoing) outgoing.classList.add('screen-leaving');

        await this.timeline(tl => {
            if (outgoing) tl.to(outgoing.firstElementChild || outgoing, {
                opacity: 0,
                y: -14,
                scale: 0.985,
                duration: this.duration(0.22),
                ease: 'power2.in'
            }, 0);
            if (incoming) tl.fromTo(incoming.firstElementChild || incoming, {
                opacity: 0,
                y: 18,
                scale: 0.975
            }, {
                opacity: 1,
                y: 0,
                scale: 1,
                duration: this.duration(0.36),
                ease: 'power3.out'
            }, outgoing ? 0.12 : 0);
        }, { fallbackDuration: 0.25 });

        if (outgoing) {
            outgoing.classList.add('hidden');
            outgoing.classList.remove('screen-leaving');
            const child = outgoing.firstElementChild;
            if (child) child.removeAttribute('style');
        }
        if (incoming) {
            incoming.classList.remove('screen-entering');
            const child = incoming.firstElementChild;
            if (child) child.removeAttribute('style');
            incoming.querySelector('button:not(:disabled), [tabindex="0"]')?.focus({ preventScroll: true });
        }
    }

    destroy() {
        this.cancelAll();
        this.gsap?.killTweensOf?.('*');
    }
}

export const animationSystem = new AnimationSystem();
