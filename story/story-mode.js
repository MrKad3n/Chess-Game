/**
 * Story mode controller.
 *
 * Owns the chapter lifecycle: asset loading, the overworld loop, script
 * execution, map travel, and handing battles to the composable chess engine.
 */

import { assets } from './assets.js';
import {
    actorScript,
    activeChapter,
    cutsceneFor,
    enterChapter,
    interaction,
    isRunComplete,
    mapScript
} from './chapters.js';
import { createOverworld } from './overworld.js';
import { createScriptRunner } from './script-runner.js';
import { StoryView } from './ui.js';
import {
    clearStoryState,
    createStoryState,
    hasSave,
    loadStoryState,
    saveStoryState,
    syncStage
} from './state.js';
import {
    canActivateDomain,
    createMatchConfig,
    createMatchState,
    getPlayerDeploymentZones,
    listReadyTechniques
} from '../engine/index.js';
import { createStoryAi } from './ai.js';
import { createBattleStage } from './battle-stage.js';
import { MIN_POINT_LIMIT } from '../engine/special-pieces.js';
import { budgetForLevel, ensureArmy, grantExp, pieceLabel } from './progression.js';
import { emitSound, SOUND_CUES } from '../js/audio/sound-hooks.js';
import { techniqueLabel } from '../engine/techniques.js';

const HERO_ID = 'hero';
const FOE_ID = 'foe';
const HERO_TEAM = 'A';
const FOE_TEAM = 'B';
// Formations stay sealed until the Academy teaches what the bosses demonstrated.
const TECHNIQUE_TRAINING_FLAG = 'technique-training';

const FOE_SPRITES = Object.freeze({
    'bandit-scout': 'sprite-bandit',
    'bandit-brute': 'sprite-bandit',
    'construct-a': 'sprite-construct',
    'construct-b': 'sprite-construct',
    elias: 'sprite-elias',
    roland: 'sprite-roland',
    'training-lucas': 'sprite-lucas',
    'magnus-lesson': 'sprite-magnus',
    'senior-pair': 'sprite-student',
    'survival-trial': 'sprite-student',
    'aria-duel': 'sprite-aria',
    'sleeping-statue': 'sprite-construct',
    'scroll-thief': 'sprite-bandit'
});

const id = value => document.getElementById(value);
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

export function createStoryMode({ showScreen, composableController }) {
    let view = null;
    let overworld = null;
    let runner = null;
    let battleStage = null;
    let state = null;
    let loaded = false;
    let travelling = false;
    let resolveBattle = null;
    let activeFocus = null;
    let lastBlockedToast = 0;
    // The end-of-content card only interrupts once per session.
    let completionShown = false;

    /* ------------------------------------------------------ setup --- */

    function refreshHud() {
        if (!state || !overworld) return;
        syncStage(state);
        // Flags may have moved an NPC or opened a festival since the last frame.
        overworld.syncVisibility();
        view.updateHud(state, overworld.mapName);
    }

    function persist() {
        if (!state || !overworld) return;
        state.map = overworld.map.id;
        state.position = overworld.position;
        saveStoryState(state);
    }

    /** Adds experience and announces every rank and form it unlocks. */
    function awardExp(amount) {
        if (!state || !amount) return;
        const { levels, unlocked } = grantExp(state, amount);
        view.toast(`+${amount} experience`, 'exp');
        levels.forEach(level => {
            const budget = budgetForLevel(level);
            const label = Number.isInteger(budget) ? budget : budget.toFixed(1);
            view.toast(`Rank ${level} — ${label} points of material`, 'level');
        });
        unlocked.forEach(type => view.toast(`${pieceLabel(type)} form unlocked`, 'piece'));
        if (levels.length) {
            state.journalAlert = true;
            ensureArmy(state);
            emitSound(SOUND_CUES.PROMOTE, { source: 'story-level' });
            if (view.journalOpen) view.setTab(view.tab);
        }
        refreshHud();
    }

    function openJournal(tab = null) {
        if (!state) return;
        view.openJournal(state, tab);
        overworld?.setPaused(true);
    }

    function closeJournal() {
        view.closeJournal();
        if (!runner?.busy && !travelling && !document.body.classList.contains('story-battle')) {
            overworld?.setPaused(false);
        }
    }

    function toggleJournal() {
        if (view.journalOpen) closeJournal();
        else openJournal();
    }

    /** Wipes the save and bails out. State is dropped first so nothing re-saves it. */
    function resetRun() {
        view.closeJournal();
        state = null;
        clearStoryState();
        overworld?.stop();
        composableController.reset();
        document.body.classList.remove('story-battle');
        id('story-duel-bar')?.classList.add('hidden');
        showScreen('main-menu');
    }

    async function loadAssets() {
        if (loaded) return;
        const bar = id('story-loading-bar');
        const label = id('story-loading-label');
        id('story-loading').classList.remove('hidden');
        await assets.load((done, total) => {
            const percent = Math.round((done / total) * 100);
            bar.style.width = `${percent}%`;
            label.textContent = `Mixing pigments… ${percent}%`;
        });
        id('story-loading').classList.add('hidden');
        loaded = true;
    }

    async function fade(direction) {
        const element = id('story-fade');
        element.classList.remove('hidden');
        // Let the element paint before flipping the class or the transition is skipped.
        await new Promise(resolve => requestAnimationFrame(resolve));
        element.classList.toggle('opaque', direction === 'out');
        await wait(430);
        if (direction === 'in') element.classList.add('hidden');
    }

    /* ----------------------------------------------------- travel --- */

    async function travel(mapId, entrance = 'default') {
        if (travelling) return;
        travelling = true;
        overworld.setPaused(true);
        await fade('out');
        overworld.load(mapId, entrance);
        state.map = mapId;
        state.entrance = entrance;
        refreshHud();
        persist();
        await fade('in');
        view.showTitleCard(activeChapter(state).act, overworld.map.name, overworld.map.subtitle || '');
        emitSound(SOUND_CUES.NAVIGATE, { screen: `story:${mapId}` });
        travelling = false;

        const arrival = mapScript(state, mapId)?.(state.flags, state) || [];
        if (arrival.length) {
            await runner.play(arrival, { mode: 'dialogue' });
            refreshHud();
            persist();
            if (isRunComplete(state)) {
                showCompletion();
                return;
            }
        }
        if (!view.journalOpen) overworld.setPaused(false);
    }

    function handleExit(exit) {
        if (travelling || runner.busy) return;
        if (exit.requires && !state.flags[exit.requires]) {
            const now = performance.now();
            if (now - lastBlockedToast > 2200) {
                lastBlockedToast = now;
                view.toast('The way is still blocked.', 'warn');
            }
            // Step back along whichever axis the exit strip spans.
            const map = overworld.map;
            const centreX = exit.x + exit.w / 2;
            const centreY = exit.y + exit.h / 2;
            const horizontalBand = exit.w >= exit.h;
            const nudgeX = horizontalBand ? 0 : Math.sign(map.width / 2 - centreX) * 1.6;
            const nudgeY = horizontalBand ? Math.sign(map.height / 2 - centreY) * 1.6 : 0;
            overworld.setPosition(overworld.position.x + nudgeX, overworld.position.y + nudgeY);
            return;
        }
        travel(exit.to, exit.entrance || 'default');
    }

    /* ---------------------------------------------------- battles --- */

    /** Techniques the hero may actually cast — sealed until the Academy trains them. */
    function usableTechniques() {
        if (!state?.flags?.[TECHNIQUE_TRAINING_FLAG]) return [];
        return Array.isArray(state.techniques) ? state.techniques.slice() : [];
    }

    /**
     * Multi-seat battles author armies in local coordinates: row 0 is that
     * seat's own back rank, row 1 their pawns, cols 0–7 their own eight files.
     * The engine hands each seat a lane, so translate into absolute squares.
     */
    function localToAbsolute(config, playerId, army) {
        const zone = getPlayerDeploymentZones(config, playerId);
        if (!zone) return army;
        const baseRow = zone.backSquares[0].row;
        const stride = zone.forward[0];
        const baseCol = Math.min(...zone.backSquares.map(square => square.col));
        return army.map(entry => ({
            ...entry,
            row: baseRow + stride * entry.row,
            col: baseCol + entry.col
        }));
    }

    function heroLocalArmy() {
        // Saved loadouts use absolute white coordinates (back rank 7, pawns 6).
        return ensureArmy(state).map(entry => ({ ...entry, row: 7 - entry.row }));
    }

    function battleSeats(battle) {
        const allies = Array.isArray(battle.allies) ? battle.allies : [];
        const foes = Array.isArray(battle.foes) && battle.foes.length
            ? battle.foes
            : [{ id: FOE_ID, name: battle.name, army: battle.army, techniques: battle.techniques }];
        return { allies, foes };
    }

    function isTeamBattle(battle) {
        const { allies, foes } = battleSeats(battle);
        return allies.length > 0 || foes.length > 1;
    }

    function battleConfig(battle) {
        const shared = {
            domains: Boolean(battle.domains),
            // Story Domains hang longer — seven caster turns instead of five.
            domainDuration: battle.domains ? 7 : undefined,
            techniques: true,
            techniquesUnlocked: usableTechniques(),
            snake: false,
            specialPieces: true,
            // The story budget is far below the engine's floor; the loadout
            // editor is what actually holds the hero to their rank.
            pointLimit: MIN_POINT_LIMIT
        };
        const heroDomain = battle.domains && state.domain ? state.domain : null;

        if (!isTeamBattle(battle)) {
            return createMatchConfig({
                ...shared,
                format: 'standard',
                players: [
                    {
                        id: HERO_ID,
                        name: 'You',
                        color: 'white',
                        domain: heroDomain,
                        army: ensureArmy(state)
                    },
                    {
                        id: FOE_ID,
                        name: battle.name,
                        color: 'black',
                        domain: battle.domains ? battle.domain : null,
                        army: battle.army
                    }
                ]
            });
        }

        const { allies, foes } = battleSeats(battle);
        const teams = [
            {
                id: HERO_TEAM,
                color: 'white',
                players: [
                    { id: HERO_ID, name: 'You', domain: heroDomain },
                    ...allies.map(ally => ({ id: ally.id, name: ally.name, domain: ally.domain || null }))
                ]
            },
            {
                id: FOE_TEAM,
                color: 'black',
                players: foes.map(foe => ({ id: foe.id, name: foe.name, domain: foe.domain || null }))
            }
        ];
        // Lanes are known once the roster exists, so shape the config twice:
        // first without armies to read deployment zones, then with real squares.
        const shape = createMatchConfig({ ...shared, format: 'teams', teams });
        const armies = new Map([[HERO_ID, heroLocalArmy()]]);
        allies.forEach(ally => armies.set(ally.id, ally.army || []));
        foes.forEach(foe => armies.set(foe.id, foe.army || []));
        const placed = teams.map(team => ({
            ...team,
            players: team.players.map(player => ({
                ...player,
                army: localToAbsolute(shape, player.id, armies.get(player.id) || [])
            }))
        }));
        return createMatchConfig({ ...shared, format: 'teams', teams: placed });
    }

    function refreshStoryTechniqueButton() {
        const button = id('story-technique-btn');
        const domainButton = id('story-domain-btn');
        if (!composableController.state) return;
        if (button) {
            // No point offering formations the hero has not been taught to read.
            button.classList.toggle('hidden', usableTechniques().length === 0);
            const ready = composableController.canAct()
                ? listReadyTechniques(composableController.state, HERO_ID)
                : [];
            button.disabled = !ready.length;
            button.textContent = ready.length ? `Technique (${ready.length})` : 'Technique';
        }
        if (domainButton) {
            const owned = Boolean(composableController.state.domains?.[HERO_ID]);
            domainButton.classList.toggle('hidden', !owned);
            domainButton.disabled = !composableController.canAct()
                || !canActivateDomain(composableController.state, HERO_ID);
        }
    }

    function finishBattle(outcome) {
        const resolve = resolveBattle;
        resolveBattle = null;
        composableController.onMatchEnd = null;
        resolve?.(outcome);
    }

    async function waitForBattleIntro() {
        const started = performance.now();
        while (!battleStage?.ready) {
            if (performance.now() - started > 8000) break;
            await wait(40);
        }
    }

    async function runBattle(battleId, battle) {
        overworld.setPaused(true);
        persist();

        document.body.classList.add('story-battle');
        id('story-duel-bar')?.classList.remove('hidden');
        id('story-battle-name').textContent = battle.name;
        id('story-battle-blurb').textContent = battle.blurb || '';

        const { allies, foes } = battleSeats(battle);
        const survival = Number(battle.survivalTurns) || 0;

        let matchState;
        try {
            matchState = createMatchState(battleConfig(battle));
            // Every AI seat brings its scripted kit; the hero uses trained unlocks.
            matchState.techniqueKits = { [HERO_ID]: usableTechniques() };
            [...allies, ...foes].forEach(seat => {
                matchState.techniqueKits[seat.id] = Array.isArray(seat.techniques)
                    ? seat.techniques.slice()
                    : [];
            });
        } catch (error) {
            console.error('Story battle could not be configured:', error);
            document.body.classList.remove('story-battle');
            id('story-duel-bar')?.classList.add('hidden');
            return 'win';
        }

        // Keep the overworld loop running so the duel paints in place.
        if (!overworld.world.running) overworld.start();
        overworld.setPaused(true);
        // Wider rosters need a wider board between the fighters.
        const crowd = 1 + allies.length + foes.length;
        overworld.beginDuel({
            foeId: activeFocus?.id,
            separation: crowd > 2 ? 5.2 : 3.6,
            zoomMult: crowd > 2 ? 1.35 : 1.95
        });
        battleStage?.bind(overworld);
        overworld.setBattleStage(battleStage);

        const primaryFoe = foes[0]?.id || FOE_ID;
        // One evaluator per computer seat: foes hunt the hero, allies hunt the foes.
        const drivers = [
            ...foes.map(foe => createStoryAi({
                controller: composableController,
                foeId: foe.id,
                heroId: HERO_ID,
                targetId: HERO_ID,
                techniques: Array.isArray(foe.techniques) ? foe.techniques : []
            })),
            ...allies.map(ally => createStoryAi({
                controller: composableController,
                foeId: ally.id,
                heroId: HERO_ID,
                targetId: primaryFoe,
                techniques: Array.isArray(ally.techniques) ? ally.techniques : []
            }))
        ];

        const outcome = await new Promise(async resolve => {
            resolveBattle = resolve;
            composableController.reset();
            composableController.presentationBlocked = true;
            let heroTurns = 0;
            let lastMover = null;
            composableController.onPresentationSync = () => {
                battleStage?.sync();
                refreshStoryTechniqueButton();
                if (!survival || !composableController.state) return;
                const live = composableController.state;
                if (lastMover === HERO_ID && live.currentPlayerId !== HERO_ID) heroTurns += 1;
                lastMover = live.currentPlayerId;
                const left = Math.max(0, survival - heroTurns);
                id('story-battle-blurb').textContent = left
                    ? `Hold the line — ${left} more ${left === 1 ? 'turn' : 'turns'}.`
                    : 'You held the line.';
                if (!left && !live.gameOver) {
                    live.gameOver = { winnerPlayerId: HERO_ID, reason: `survived ${survival} turns` };
                    composableController.emitMatchEnd();
                }
            };
            composableController.onPresentationMove = event => battleStage?.watchMove(event);
            composableController.onMatchEnd = gameOver => {
                const won = gameOver?.winnerPlayerId === HERO_ID
                    || gameOver?.winnerTeamId === HERO_TEAM;
                finishBattle(won ? 'win' : 'loss');
            };
            battleStage?.prepare({ foeSprite: FOE_SPRITES[battleId] || 'sprite-bandit' });
            composableController.startMatch(matchState, null, { stayOnScreen: true });
            battleStage?.start();
            await waitForBattleIntro();
            composableController.presentationBlocked = false;
            refreshStoryTechniqueButton();
            drivers.forEach(driver => driver.start());
        });

        drivers.forEach(driver => driver.stop());
        battleStage?.stop();
        overworld.setBattleStage(null);
        await wait(600);
        composableController.reset();
        document.body.classList.remove('story-battle');
        id('story-duel-bar')?.classList.add('hidden');
        document.activeElement?.blur?.();
        overworld.setPaused(true);
        if (outcome === 'loss' && activeFocus?.blocks) {
            const foe = overworld.world.actors.find(actor => actor.id === activeFocus.id);
            overworld.pushAwayFrom(foe?.x ?? activeFocus.x, foe?.y ?? activeFocus.y, 2.4);
        } else {
            overworld.suppressAggro(2.5);
        }
        if (outcome === 'win') awardExp(battle.exp || 0);
        return outcome;
    }

    /* ------------------------------------------------ interaction --- */

    async function handleInteract(focus) {
        if (runner.busy || travelling) return;
        const source = focus.kind === 'actor'
            ? actorScript(state, focus.id)
            : interaction(state, focus.id);
        if (typeof source !== 'function') return;
        activeFocus = focus;
        const beats = source(state.flags, state);
        if (!beats?.length) return;
        overworld.setPaused(true);
        await runner.play(beats, { mode: 'dialogue' });
        refreshHud();
        persist();
        if (isRunComplete(state)) {
            showCompletion();
            return;
        }
        // A beat may have opened the journal; leave the world paused behind it.
        if (!view.journalOpen) overworld.setPaused(false);
    }

    /**
     * Congratulate the player once when they reach the end of the written
     * story, then hand the world back — nobody gets kicked to the main menu.
     */
    function showCompletion() {
        if (completionShown) return;
        completionShown = true;
        overworld.setPaused(true);
        const chapter = activeChapter(state);
        const title = id('story-complete-title');
        if (title) title.textContent = `${chapter.title} Complete`;
        const line = id('story-complete-line');
        if (line) {
            line.textContent = 'That is every chapter written so far. '
                + 'Kingsreach stays open — keep exploring, or head back to the menu.';
        }
        id('story-complete').classList.remove('hidden');
    }

    function dismissCompletion() {
        id('story-complete').classList.add('hidden');
        if (!view.journalOpen && !runner?.busy && !travelling) overworld?.setPaused(false);
    }

    /* -------------------------------------------------- lifecycle --- */

    function build() {
        if (view) return;
        view = new StoryView();
        overworld = createOverworld({
            canvas: id('story-canvas'),
            prompt: id('story-prompt'),
            getState: () => state,
            onInteract: focus => handleInteract(focus),
            onExit: exit => handleExit(exit)
        });
        battleStage = createBattleStage({ controller: composableController });
        id('story-skip').addEventListener('click', event => {
            event.stopPropagation();
            runner?.skip();
        });
        view.onArmyChange = () => persist();
        view.onReset = () => resetRun();
        id('story-journal-btn').addEventListener('click', () => toggleJournal());
        id('story-journal-close').addEventListener('click', () => closeJournal());
        id('story-exit-btn').addEventListener('click', () => leave());
        id('story-forfeit-btn').addEventListener('click', () => {
            if (resolveBattle) finishBattle('loss');
        });
        id('story-technique-btn')?.addEventListener('click', () => {
            if (!document.body.classList.contains('story-battle')) return;
            composableController.openTechniqueMenu?.();
            refreshStoryTechniqueButton();
        });
        id('story-domain-btn')?.addEventListener('click', () => {
            if (!document.body.classList.contains('story-battle')) return;
            composableController.castDomain?.();
            refreshStoryTechniqueButton();
        });
        id('story-complete-btn').addEventListener('click', () => dismissCompletion());
        id('story-complete-menu-btn')?.addEventListener('click', () => {
            id('story-complete').classList.add('hidden');
            leave();
        });
        window.addEventListener('keydown', event => {
            if (id('story-screen').classList.contains('hidden')) return;
            const key = event.key.toLowerCase();
            if (key === 'j' && !runner?.busy) toggleJournal();
            if (key === 'escape' && view.journalOpen) closeJournal();
            if (key === ' ' || key === 'enter') {
                // The journal has real buttons; leave the keyboard alone there.
                if (view.journalOpen) return;
                event.preventDefault();   // Space would otherwise scroll the page.
                if (runner?.busy) view.advance();
            }
        });
    }

    function bindState(nextState) {
        state = nextState;
        overworld.load(state.map, state.entrance || 'default');
        if (state.position) overworld.setPosition(state.position.x, state.position.y);
        ensureArmy(state);
        runner = createScriptRunner({
            view,
            state,
            onBattle: runBattle,
            onTravel: travel,
            onRemoveActor: actorId => overworld.removeActor(actorId),
            onChange: refreshHud,
            onExp: awardExp,
            onJournal: tab => openJournal(tab),
            onChapter: chapterId => {
                const chapter = enterChapter(state, chapterId);
                view.toast(`${chapter.act}, ${chapter.title}`, 'level');
                persist();
            }
        });
    }

    async function enter(nextState, { intro = false } = {}) {
        build();
        showScreen('story-screen');
        await loadAssets();
        bindState(nextState);
        refreshHud();
        overworld.start();
        overworld.setPaused(true);
        // The screen transition auto-focuses the first button; Space would then
        // click it instead of advancing dialogue.
        document.activeElement?.blur?.();
        await fade('in');

        if (intro) {
            await runner.play(cutsceneFor(state, 'prologue') || [], { mode: 'cutscene' });
        }
        view.showTitleCard(activeChapter(state).act, overworld.map.name, overworld.map.subtitle || '');
        refreshHud();
        persist();
        overworld.setPaused(false);
    }

    function leave() {
        persist();
        overworld?.stop();
        battleStage?.stop();
        composableController.reset();
        document.body.classList.remove('story-battle');
        id('story-duel-bar')?.classList.add('hidden');
        showScreen('main-menu');
    }

    return {
        get hasSave() {
            return hasSave();
        },

        openMenu() {
            build();
            id('story-continue-btn').classList.toggle('hidden', !hasSave());
            showScreen('story-menu');
        },

        async startNew() {
            clearStoryState();
            const fresh = createStoryState();
            await enter(fresh, { intro: true });
        },

        async continueSave() {
            const saved = loadStoryState() || createStoryState();
            await enter(saved, { intro: false });
        },

        leave
    };
}
