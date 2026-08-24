/**
 * Chapter registry.
 *
 * Each chapter owns its own stages, cast, and world objects. Several names are
 * deliberately reused between chapters — Maria says different things at her
 * counter than she does at the town gate — so lookups check the chapter the
 * save is currently in before falling back to the others.
 */

import * as chapter1 from './chapter1.js';
import * as chapter2 from './chapter2.js';
import * as chapter3 from './chapter3.js';

export const CHAPTERS = [chapter1, chapter2, chapter3];

export const FIRST_CHAPTER = chapter1.CHAPTER;
export const FINAL_CHAPTER = CHAPTERS[CHAPTERS.length - 1].CHAPTER;
export const STARTING_CROWNS = chapter1.STARTING_CROWNS;

export function chapterModule(chapterId) {
    return CHAPTERS.find(entry => entry.CHAPTER.id === chapterId) || chapter1;
}

export function activeChapter(state) {
    return chapterModule(state?.chapter).CHAPTER;
}

export function stagesFor(state) {
    return chapterModule(state?.chapter).STAGES;
}

/** Active chapter first, then the rest, so shared ids resolve in context. */
function lookup(state, table, key) {
    if (!key) return null;
    const active = chapterModule(state?.chapter);
    if (active[table]?.[key]) return active[table][key];
    for (const entry of CHAPTERS) {
        if (entry === active) continue;
        if (entry[table]?.[key]) return entry[table][key];
    }
    return null;
}

export const actorScript = (state, id) => lookup(state, 'ACTOR_SCRIPTS', id);
export const interaction = (state, id) => lookup(state, 'INTERACTIONS', id);
export const mapScript = (state, id) => lookup(state, 'MAP_SCRIPTS', id);
export const battleFor = (state, id) => lookup(state, 'BATTLES', id);
export const cutsceneFor = (state, id) => lookup(state, 'CUTSCENES', id);

/** Every codex entry from every chapter; `requires` keeps future ones hidden. */
export const CODEX = CHAPTERS.flatMap(entry => entry.CODEX || []);

/** True once the last chapter has been finished. */
export function isRunComplete(state) {
    return Boolean(state?.flags?.[`${FINAL_CHAPTER.id}-complete`]);
}

/** Moves a save into a new chapter, restarting its objective list. */
export function enterChapter(state, chapterId) {
    const next = chapterModule(chapterId).CHAPTER;
    state.chapter = next.id;
    state.stageIndex = 0;
    return next;
}
