/**
 * Executes story beats (see chapter1.js for the beat vocabulary).
 *
 * The runner owns sequencing and side effects; presentation is delegated to
 * StoryView and world changes are delegated to callbacks supplied by the
 * story controller.
 */

import { battleFor, cutsceneFor } from './chapters.js';
import { formatCrowns, syncStage } from './state.js';
import { pieceLabel, unlockedPieces } from './progression.js';
import { techniqueLabel } from '../engine/index.js';

/** Set by the Academy's first lesson; unseals every recorded formation. */
export const TECHNIQUE_TRAINING_FLAG = 'technique-training';

export function createScriptRunner({
    view, state, onBattle, onTravel, onRemoveActor, onChange, onExp, onJournal, onChapter
}) {
    return {
        busy: false,
        mode: null,
        skipping: false,

        get canSkip() {
            return this.mode === 'cutscene';
        },

        skip() {
            if (!this.canSkip) return;
            this.skipping = true;
            view.beginSkip();
        },

        async play(beats, { mode = 'dialogue' } = {}) {
            if (!Array.isArray(beats) || !beats.length) return;
            const previousMode = this.mode;
            const wasBusy = this.busy;
            this.busy = true;
            this.mode = mode;
            // Only the outermost cutscene owns the letterbox and the skip flag.
            const ownsCutscene = mode === 'cutscene' && previousMode !== 'cutscene';
            if (ownsCutscene) view.enterCutscene();
            try {
                await this.run(beats);
            } finally {
                view.hideDialogue();
                if (ownsCutscene) {
                    view.exitCutscene();
                    view.endSkip();
                    this.skipping = false;
                }
                this.mode = previousMode;
                this.busy = wasBusy;
                onChange?.();
            }
        },

        async run(beats) {
            for (const beat of beats) {
                if (!beat) continue;

                if (beat.when !== undefined) {
                    const branch = state.flags[beat.when] ? beat.then : beat.otherwise;
                    await this.run(branch || []);
                    continue;
                }

                if (beat.scene) {
                    view.setScene(beat.scene);
                    continue;
                }

                if (beat.narrate !== undefined) {
                    if (this.skipping) continue;
                    await view.say({ text: beat.narrate, italic: true });
                    continue;
                }

                if (beat.say !== undefined) {
                    if (this.skipping) continue;
                    await view.say({ who: beat.who, portrait: beat.portrait, text: beat.say });
                    continue;
                }

                if (beat.choose) {
                    const options = beat.choose.options || [];
                    const index = this.skipping ? 0 : await view.choose(beat.choose.prompt, options);
                    await this.run(options[index]?.then || []);
                    continue;
                }

                if (beat.set) {
                    state.flags[beat.set] = true;
                    syncStage(state);
                    onChange?.();
                    continue;
                }

                if (beat.clear) {
                    delete state.flags[beat.clear];
                    onChange?.();
                    continue;
                }

                if (beat.give) {
                    this.grant(beat.give);
                    continue;
                }

                if (beat.unlockTechnique) {
                    const ids = Array.isArray(beat.unlockTechnique)
                        ? beat.unlockTechnique
                        : [beat.unlockTechnique];
                    if (!Array.isArray(state.techniques)) state.techniques = [];
                    let learned = 0;
                    ids.forEach(id => {
                        if (!state.techniques.includes(id)) {
                            state.techniques.push(id);
                            learned += 1;
                        }
                    });
                    // Before the Academy's lesson these are only half-remembered
                    // shapes: recorded in the save, unreadable in the journal.
                    if (learned && state.flags[TECHNIQUE_TRAINING_FLAG]) {
                        state.journalAlert = true;
                        view.toast(beat.toast || `${techniqueLabel(ids[0])} learned`, 'piece');
                    } else if (learned) {
                        view.toast(beat.sealedToast || 'A formation you cannot read yet', 'warn');
                    }
                    onChange?.();
                    continue;
                }

                // The Academy lesson that finally makes those shapes legible.
                if (beat.revealTechniques) {
                    state.flags[TECHNIQUE_TRAINING_FLAG] = true;
                    const known = Array.isArray(state.techniques) ? state.techniques : [];
                    known.forEach(id => view.toast(`${techniqueLabel(id)} understood`, 'piece'));
                    state.journalAlert = true;
                    syncStage(state);
                    onChange?.();
                    continue;
                }

                if (beat.grantDomain) {
                    if (state.domain !== beat.grantDomain) {
                        state.domain = beat.grantDomain;
                        state.journalAlert = true;
                        view.toast(beat.toast || 'Domain Expansion granted', 'level');
                    }
                    onChange?.();
                    continue;
                }

                if (beat.remove) {
                    if (!state.removed.includes(beat.remove)) state.removed.push(beat.remove);
                    onRemoveActor?.(beat.remove);
                    continue;
                }

                if (beat.travel) {
                    await onTravel?.(beat.travel.to, beat.travel.entrance);
                    continue;
                }

                if (beat.chapter) {
                    onChapter?.(beat.chapter);
                    onChange?.();
                    continue;
                }

                if (beat.cutscene) {
                    await this.play(cutsceneFor(state, beat.cutscene) || [], { mode: 'cutscene' });
                    continue;
                }

                if (beat.battle) {
                    await this.fight(beat.battle);
                    continue;
                }

                if (beat.journal) {
                    onJournal?.(beat.journal);
                    continue;
                }
            }
        },

        grant({ crowns = 0, piece = null, exp = 0 }) {
            if (crowns) {
                state.crowns += crowns;
                view.toast(`+${formatCrowns(crowns)}`, 'coin');
            }
            // Forms already granted by rank are flavour, not a reward.
            if (piece && !unlockedPieces(state.level, state.pieces).includes(piece)) {
                state.pieces.push(piece);
                state.journalAlert = true;
                view.toast(`${pieceLabel(piece)} form learned`, 'piece');
            }
            if (exp) onExp?.(exp);
            onChange?.();
        },

        async fight(battleId) {
            const battle = battleFor(state, battleId);
            if (!battle) return;
            const resumeMode = this.mode;
            await this.run(battle.before || []);
            view.hideDialogue();
            if (resumeMode === 'cutscene') view.exitCutscene();

            const outcome = await onBattle(battleId, battle);

            if (resumeMode === 'cutscene') view.enterCutscene();
            await this.run((outcome === 'win' ? battle.after : battle.loss) || []);
        }
    };
}
