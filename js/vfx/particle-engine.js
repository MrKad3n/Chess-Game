/**
 * Lightweight pooled Canvas2D particle engine.
 * One fixed canvas serves ambient motes, bursts, trails and shockwaves.
 */
class ParticleEngine {
    constructor() {
        this.canvas = null;
        this.context = null;
        this.particles = [];
        this.pool = [];
        this.maxParticles = 520;
        this.running = false;
        this.lastTime = 0;
        this.ambient = true;
        this.ambientAccumulator = 0;
        this.motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
        this.reducedMotion = this.motionQuery.matches;
        this.motionQuery.addEventListener?.('change', event => {
            this.reducedMotion = event.matches;
            if (event.matches && this.particles.length > 30) {
                this.particles.splice(30).forEach(particle => this.release(particle));
            }
            this.start();
        });
        this.frame = this.frame.bind(this);
    }

    init(canvas = document.getElementById('fx-canvas')) {
        if (!canvas || this.canvas) return;
        this.canvas = canvas;
        this.context = canvas.getContext('2d', { alpha: true });
        this.resize();
        this.resizeObserver = new ResizeObserver(() => this.resize());
        this.resizeObserver.observe(document.documentElement);
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) this.start();
        });
        this.start();
    }

    resize() {
        if (!this.canvas) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
        this.canvas.width = Math.floor(innerWidth * dpr);
        this.canvas.height = Math.floor(innerHeight * dpr);
        this.canvas.style.width = `${innerWidth}px`;
        this.canvas.style.height = `${innerHeight}px`;
        this.context.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.dpr = dpr;
    }

    acquire() {
        return this.pool.pop() || {};
    }

    release(particle) {
        this.pool.push(particle);
    }

    emit({
        x,
        y,
        count = 18,
        color = '#a77bff',
        colors = null,
        speed = 90,
        spread = Math.PI * 2,
        angle = -Math.PI / 2,
        life = 0.75,
        size = 3,
        gravity = 18,
        drag = 0.97,
        glow = 10,
        shape = 'circle',
        isAmbient = false
    }) {
        const allowed = Math.min(this.reducedMotion ? Math.ceil(count * 0.25) : count, this.maxParticles - this.particles.length);
        for (let index = 0; index < allowed; index++) {
            const particle = this.acquire();
            const theta = angle + (Math.random() - 0.5) * spread;
            const velocity = speed * (0.35 + Math.random() * 0.75);
            Object.assign(particle, {
                x,
                y,
                vx: Math.cos(theta) * velocity,
                vy: Math.sin(theta) * velocity,
                life: life * (0.65 + Math.random() * 0.7),
                maxLife: life,
                size: size * (0.55 + Math.random() * 0.9),
                color: colors ? colors[Math.floor(Math.random() * colors.length)] : color,
                gravity,
                drag,
                glow,
                shape,
                rotation: Math.random() * Math.PI,
                vr: (Math.random() - 0.5) * 7,
                isAmbient
            });
            this.particles.push(particle);
        }
        this.start();
    }

    burstAtElement(element, options = {}) {
        if (!element) return;
        const rect = element.getBoundingClientRect();
        this.emit({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, ...options });
    }

    disintegrate(rect, color = '#d7c0ff', count = 34) {
        this.emit({
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
            count,
            colors: [color, '#7f4ce0', '#f0c96d'],
            speed: 120,
            life: 1,
            size: 3.4,
            gravity: -18,
            drag: 0.965,
            shape: 'shard'
        });
    }

    shockwave(x, y, { color = '#b796ff', size = 16 } = {}) {
        this.emit({
            x,
            y,
            count: 54,
            color,
            speed: 230,
            spread: Math.PI * 2,
            life: 0.65,
            size,
            gravity: 0,
            drag: 0.985,
            glow: 18
        });
    }

    vortex(x, y, { colors = ['#9c78ff', '#ffffff'], count = 72, radius = 180 } = {}) {
        const rings = Math.max(8, Math.min(count, this.reducedMotion ? 18 : count));
        for (let index = 0; index < rings; index++) {
            const theta = index / rings * Math.PI * 2;
            const distance = radius * (.45 + Math.random() * .55);
            this.emit({
                x: x + Math.cos(theta) * distance,
                y: y + Math.sin(theta) * distance,
                count: 1,
                colors,
                speed: distance * .85,
                spread: .28,
                angle: theta + Math.PI,
                life: 1.1,
                size: 2.5,
                gravity: 0,
                drag: .994,
                shape: 'shard'
            });
        }
    }

    setAmbient(enabled, profile = 1) {
        this.ambient = enabled;
        this.ambientIntensity = typeof profile === 'number' ? profile : profile.intensity || 1;
        this.ambientColors = typeof profile === 'number'
            ? ['#8f68d8', '#d7b96a', '#5e3e94']
            : profile.colors || ['#8f68d8', '#d7b96a', '#5e3e94'];
        if (enabled) this.start();
    }

    start() {
        if (this.running || !this.context || document.hidden) return;
        this.running = true;
        this.lastTime = performance.now();
        requestAnimationFrame(this.frame);
    }

    spawnAmbient(delta) {
        if (!this.ambient || this.reducedMotion) return;
        this.ambientAccumulator += delta * (this.ambientIntensity || 1);
        if (this.ambientAccumulator < 0.12 || this.particles.length >= this.maxParticles) return;
        this.ambientAccumulator = 0;
        this.emit({
            x: Math.random() * innerWidth,
            y: innerHeight + 8,
            count: 1,
            colors: this.ambientColors,
            speed: 18 + Math.random() * 22,
            spread: 0.5,
            angle: -Math.PI / 2,
            life: 5 + Math.random() * 3,
            size: 1.2 + Math.random() * 1.8,
            gravity: -2,
            drag: 0.998,
            glow: 8,
            isAmbient: true
        });
    }

    frame(time) {
        if (document.hidden) {
            this.running = false;
            return;
        }
        const ambientOnly = this.ambient && this.particles.every(particle => particle.isAmbient);
        if (ambientOnly && time - this.lastTime < 32) {
            requestAnimationFrame(this.frame);
            return;
        }
        const delta = Math.min((time - this.lastTime) / 1000, 0.034);
        this.lastTime = time;
        this.context.clearRect(0, 0, innerWidth, innerHeight);
        this.spawnAmbient(delta);

        for (let index = this.particles.length - 1; index >= 0; index--) {
            const particle = this.particles[index];
            particle.life -= delta;
            if (particle.life <= 0) {
                this.particles.splice(index, 1);
                this.release(particle);
                continue;
            }
            particle.vx *= Math.pow(particle.drag, delta * 60);
            particle.vy = particle.vy * Math.pow(particle.drag, delta * 60) + particle.gravity * delta;
            particle.x += particle.vx * delta;
            particle.y += particle.vy * delta;
            particle.rotation += particle.vr * delta;
            const alpha = Math.max(0, particle.life / particle.maxLife);

            this.context.save();
            this.context.globalAlpha = Math.min(1, alpha * 1.4);
            this.context.fillStyle = particle.color;
            this.context.shadowColor = particle.color;
            this.context.shadowBlur = this.particles.length > 140 ? 0 : Math.min(12, particle.glow);
            this.context.translate(particle.x, particle.y);
            this.context.rotate(particle.rotation);
            if (particle.shape === 'shard') {
                this.context.fillRect(-particle.size / 2, -particle.size, particle.size, particle.size * 2.2);
            } else {
                this.context.beginPath();
                this.context.arc(0, 0, particle.size * alpha, 0, Math.PI * 2);
                this.context.fill();
            }
            this.context.restore();
        }
        if ((!this.ambient || this.reducedMotion) && this.particles.length === 0) {
            this.running = false;
            return;
        }
        requestAnimationFrame(this.frame);
    }

    destroy() {
        this.running = false;
        this.resizeObserver?.disconnect();
        this.particles.length = 0;
        this.pool.length = 0;
    }
}

export const particles = new ParticleEngine();
