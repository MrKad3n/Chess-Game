import { onSoundCue, SOUND_CUES } from './sound-hooks.js';

class WebAudioEngine {
    constructor() {
        this.context = null;
        this.buses = null;
        this.cinematicNodes = new Set();
        this.unsubscribe = onSoundCue(detail => this.play(detail));
        const unlock = () => this.unlock();
        window.addEventListener('pointerdown', unlock, { once: true, capture: true });
        window.addEventListener('keydown', unlock, { once: true, capture: true });
        window.addEventListener('chess:cinematic-stop', () => this.stopCinematics());
    }

    unlock() {
        if (!this.context) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (!AudioContext) return;
            this.context = new AudioContext();
            const master = this.context.createGain();
            const sfx = this.context.createGain();
            const music = this.context.createGain();
            master.gain.value = .58;
            sfx.gain.value = .82;
            music.gain.value = 1;
            sfx.connect(master);
            music.connect(master);
            master.connect(this.context.destination);
            this.buses = { master, sfx, music };
        }
        this.context.resume?.();
    }

    envelope(node, start, attack, sustain, release, peak = .22) {
        node.gain.cancelScheduledValues(start);
        node.gain.setValueAtTime(.0001, start);
        node.gain.exponentialRampToValueAtTime(Math.max(.0001, peak), start + attack);
        node.gain.setValueAtTime(Math.max(.0001, peak * .72), start + attack + sustain);
        node.gain.exponentialRampToValueAtTime(.0001, start + attack + sustain + release);
    }

    tone({ frequency = 440, endFrequency = frequency, duration = .18, type = 'sine', gain = .16, delay = 0, cinematic = false } = {}) {
        if (!this.context || !this.buses) return;
        const start = this.context.currentTime + delay;
        const oscillator = this.context.createOscillator();
        const volume = this.context.createGain();
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(frequency, start);
        oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + duration);
        this.envelope(volume, start, .008, Math.max(0, duration * .42), Math.max(.02, duration * .5), gain);
        oscillator.connect(volume).connect(this.buses.sfx);
        oscillator.start(start);
        oscillator.stop(start + duration + .04);
        if (cinematic) this.trackCinematic(oscillator);
    }

    noise({ duration = .28, gain = .16, cutoff = 900, delay = 0, cinematic = false } = {}) {
        if (!this.context || !this.buses) return;
        const length = Math.ceil(this.context.sampleRate * duration);
        const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
        const data = buffer.getChannelData(0);
        for (let index = 0; index < length; index++) data[index] = Math.random() * 2 - 1;
        const source = this.context.createBufferSource();
        const filter = this.context.createBiquadFilter();
        const volume = this.context.createGain();
        const start = this.context.currentTime + delay;
        source.buffer = buffer;
        filter.type = 'lowpass';
        filter.frequency.value = cutoff;
        this.envelope(volume, start, .01, duration * .35, duration * .55, gain);
        source.connect(filter).connect(volume).connect(this.buses.sfx);
        source.start(start);
        if (cinematic) this.trackCinematic(source);
    }

    trackCinematic(node) {
        this.cinematicNodes.add(node);
        node.addEventListener?.('ended', () => this.cinematicNodes.delete(node), { once: true });
    }

    duck(active = true) {
        if (!this.context || !this.buses) return;
        const now = this.context.currentTime;
        this.buses.music.gain.cancelScheduledValues(now);
        this.buses.music.gain.linearRampToValueAtTime(active ? .22 : 1, now + .18);
    }

    stopCinematics() {
        this.cinematicNodes.forEach(node => {
            try { node.stop(); } catch {}
        });
        this.cinematicNodes.clear();
        this.duck(false);
    }

    play({ cue } = {}) {
        this.unlock();
        if (!this.context) return;
        switch (cue) {
            case SOUND_CUES.CLICK:
            case SOUND_CUES.NAVIGATE:
                this.tone({ frequency: 520, endFrequency: 690, duration: .07, type: 'triangle', gain: .08 });
                break;
            case SOUND_CUES.SELECT:
                this.tone({ frequency: 420, endFrequency: 560, duration: .12, type: 'sine', gain: .09 });
                break;
            case SOUND_CUES.MOVE:
                this.noise({ duration: .09, gain: .06, cutoff: 650 });
                this.tone({ frequency: 170, endFrequency: 115, duration: .11, type: 'triangle', gain: .08 });
                break;
            case SOUND_CUES.CAPTURE:
                this.noise({ duration: .24, gain: .18, cutoff: 1300 });
                this.tone({ frequency: 160, endFrequency: 48, duration: .28, type: 'sawtooth', gain: .13 });
                break;
            case SOUND_CUES.CHECK:
                this.noise({ duration: .22, gain: .14, cutoff: 900 });
                this.tone({ frequency: 220, endFrequency: 140, duration: .38, type: 'sawtooth', gain: .12 });
                [330, 440, 554, 740].forEach((frequency, index) =>
                    this.tone({ frequency, duration: .42, delay: index * .04, type: 'triangle', gain: .1 }));
                break;
            case SOUND_CUES.PROMOTE:
                [330, 440, 660, 880].forEach((frequency, index) => this.tone({ frequency, duration: .42, delay: index * .08, gain: .09 }));
                break;
            case SOUND_CUES.DOMAIN_BEGIN:
            case SOUND_CUES.CLASH_BEGIN:
                this.duck(true);
                this.noise({ duration: 2.4, gain: .2, cutoff: 190, cinematic: true });
                this.tone({ frequency: 72, endFrequency: 38, duration: 2.5, type: 'sawtooth', gain: .13, cinematic: true });
                break;
            case SOUND_CUES.RUNE:
            case SOUND_CUES.DOMAIN_PULSE:
                this.tone({ frequency: 620, endFrequency: 940, duration: .7, type: 'sine', gain: .1, cinematic: cue === SOUND_CUES.RUNE });
                break;
            case SOUND_CUES.SHOCKWAVE:
            case SOUND_CUES.CLASH_IMPACT:
                this.noise({ duration: .8, gain: .32, cutoff: 700, cinematic: true });
                this.tone({ frequency: 130, endFrequency: 32, duration: .9, type: 'sawtooth', gain: .2, cinematic: true });
                break;
            case SOUND_CUES.LIGHTNING:
                this.noise({ duration: .18, gain: .26, cutoff: 4200, cinematic: true });
                break;
            case SOUND_CUES.GOTHAM_BELL:
                this.tone({ frequency: 220, endFrequency: 146, duration: 1.4, type: 'sine', gain: .16, cinematic: true });
                this.tone({ frequency: 440, endFrequency: 292, duration: 1.1, type: 'triangle', gain: .06, cinematic: true });
                break;
            case SOUND_CUES.DECREE_STAMP:
                [220, 330, 440, 554].forEach((frequency, index) =>
                    this.tone({ frequency, endFrequency: frequency * .82, duration: .48, delay: index * .025, type: 'sawtooth', gain: .055, cinematic: true }));
                this.noise({ duration: .22, gain: .12, cutoff: 900, cinematic: true });
                break;
            case SOUND_CUES.SINGULARITY_PULL:
                this.noise({ duration: .9, gain: .22, cutoff: 520, cinematic: true });
                this.tone({ frequency: 118, endFrequency: 24, duration: 1.05, type: 'sawtooth', gain: .18, cinematic: true });
                break;
            case SOUND_CUES.SINGULARITY_VANISH:
                this.tone({ frequency: 680, endFrequency: 45, duration: .65, type: 'square', gain: .09 });
                break;
            case SOUND_CUES.REFRACTION_TICK:
                this.tone({ frequency: 720, endFrequency: 980, duration: .16, type: 'triangle', gain: .1, cinematic: true });
                this.tone({ frequency: 735, endFrequency: 510, duration: .2, type: 'sine', gain: .07, cinematic: true });
                break;
            case SOUND_CUES.DOMAIN_END:
                this.tone({ frequency: 500, endFrequency: 90, duration: .65, type: 'triangle', gain: .1 });
                this.duck(false);
                break;
            case SOUND_CUES.CLASH_WIN:
            case SOUND_CUES.GAME_OVER:
                [220, 330, 440, 660].forEach((frequency, index) => this.tone({ frequency, duration: .72, delay: index * .11, gain: .1, cinematic: cue === SOUND_CUES.CLASH_WIN }));
                break;
            case SOUND_CUES.DUEL_SPAWN:
                // Heavy portal tear: sub boom, sustained rumble, crack, then a
                // bright chord that rings out like the board locking into place.
                this.duck(true);
                this.noise({ duration: 1.1, gain: .42, cutoff: 320, cinematic: true });
                this.tone({ frequency: 58, endFrequency: 22, duration: 1.15, type: 'sawtooth', gain: .32, cinematic: true });
                this.tone({ frequency: 110, endFrequency: 40, duration: .9, type: 'square', gain: .14, cinematic: true });
                this.noise({ duration: .28, gain: .34, cutoff: 3200, delay: .06, cinematic: true });
                this.tone({ frequency: 180, endFrequency: 55, duration: .55, delay: .05, type: 'sawtooth', gain: .2, cinematic: true });
                [262, 330, 392, 523, 659].forEach((frequency, index) =>
                    this.tone({
                        frequency,
                        endFrequency: frequency * 1.55,
                        duration: .75,
                        delay: 0.14 + index * .06,
                        type: index % 2 === 0 ? 'sine' : 'triangle',
                        gain: .11,
                        cinematic: true
                    }));
                this.tone({ frequency: 880, endFrequency: 1320, duration: .55, delay: .48, type: 'sine', gain: .09, cinematic: true });
                setTimeout(() => this.duck(false), 900);
                break;
        }
    }
}

export const webAudioEngine = new WebAudioEngine();
