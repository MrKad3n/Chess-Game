/** Story-mode save state: flags, currency, rank, army, and position. */

import { FIRST_CHAPTER, STARTING_CROWNS, stagesFor } from './chapters.js';
import { STARTING_LEVEL, defaultArmy, ensureArmy } from './progression.js';

const SAVE_KEY = 'chuchustu.story.v2';
const LEGACY_KEYS = ['chuchustu.story.v1'];

export function createStoryState() {
    return {
        version: 2,
        chapter: FIRST_CHAPTER.id,
        map: FIRST_CHAPTER.startMap,
        entrance: FIRST_CHAPTER.startEntrance,
        position: null,
        flags: {},
        crowns: STARTING_CROWNS,
        level: STARTING_LEVEL,
        exp: 0,
        pieces: [],
        army: defaultArmy(STARTING_LEVEL),
        // Formation techniques witnessed in the field. They stay sealed until
        // the Academy teaches the player how to read them.
        techniques: [],
        // Domain Expansion granted by the Academy, if any.
        domain: null,
        // Set when a new form is learned so the journal can ask to be opened.
        journalAlert: false,
        removed: [],
        stageIndex: 0,
        startedAt: Date.now(),
        savedAt: null
    };
}

export function loadStoryState() {
    try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed?.version !== 2) return null;
        const state = { ...createStoryState(), ...parsed };
        if (!Array.isArray(state.techniques)) state.techniques = [];
        if (!state.flags) state.flags = {};
        // Migrate saves from before exclusive NPC placement: if Ch2 farewell
        // is open and the player has not left town, townsfolk are at the gate.
        if (state.flags['chapter-2-open']
            && !state.flags['said-goodbyes']
            && !state.flags['townsfolk-at-gate']) {
            state.flags['townsfolk-at-gate'] = true;
        }
        ensureArmy(state);
        return state;
    } catch {
        return null;
    }
}

export function saveStoryState(state) {
    try {
        localStorage.setItem(SAVE_KEY, JSON.stringify({ ...state, savedAt: Date.now() }));
        return true;
    } catch {
        return false;
    }
}

export function clearStoryState() {
    try {
        localStorage.removeItem(SAVE_KEY);
        LEGACY_KEYS.forEach(key => localStorage.removeItem(key));
    } catch {
        /* storage unavailable; nothing to clear */
    }
}

export function hasSave() {
    return Boolean(loadStoryState());
}

/** Advance past every stage whose completion condition is already satisfied. */
export function syncStage(state) {
    const stages = stagesFor(state);
    while (state.stageIndex < stages.length - 1 && stages[state.stageIndex].done(state.flags)) {
        state.stageIndex += 1;
    }
    return stages[state.stageIndex];
}

export function currentObjective(state) {
    const stages = stagesFor(state);
    return stages[Math.min(state.stageIndex, stages.length - 1)].objective;
}

export function formatCrowns(total) {
    const gold = Math.floor(total / 100);
    const silver = Math.floor((total % 100) / 10);
    const copper = total % 10;
    const parts = [];
    if (gold) parts.push(`${gold}g`);
    if (silver) parts.push(`${silver}s`);
    if (copper || !parts.length) parts.push(`${copper}c`);
    return parts.join(' ');
}
