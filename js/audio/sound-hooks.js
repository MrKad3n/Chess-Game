/**
 * Sound event bus consumed by the procedural Web Audio engine.
 * Other audio backends can also subscribe to `chess:sound`.
 */
export const SOUND_CUES = Object.freeze({
    NAVIGATE: 'ui.navigate',
    CLICK: 'ui.click',
    SELECT: 'piece.select',
    MOVE: 'piece.move',
    CAPTURE: 'piece.capture',
    CHECK: 'game.check',
    PROMOTE: 'piece.promote',
    DOMAIN_BEGIN: 'domain.begin',
    DOMAIN_PULSE: 'domain.pulse',
    DOMAIN_END: 'domain.end',
    RUNE: 'domain.rune',
    SHOCKWAVE: 'domain.shockwave',
    LIGHTNING: 'domain.lightning',
    GOTHAM_BELL: 'domain.gotham.bell',
    DECREE_STAMP: 'domain.royal.stamp',
    SINGULARITY_PULL: 'domain.singularity.pull',
    SINGULARITY_VANISH: 'domain.singularity.vanish',
    REFRACTION_TICK: 'domain.refraction.tick',
    CLASH_BEGIN: 'clash.begin',
    CLASH_IMPACT: 'clash.impact',
    CLASH_WIN: 'clash.win',
    GAME_OVER: 'game.over',
    DUEL_SPAWN: 'duel.spawn'
});

export function emitSound(cue, detail = {}) {
    window.dispatchEvent(new CustomEvent('chess:sound', {
        detail: { cue, ...detail, timestamp: performance.now() }
    }));
}

export function onSoundCue(listener) {
    const handler = event => listener(event.detail);
    window.addEventListener('chess:sound', handler);
    return () => window.removeEventListener('chess:sound', handler);
}
