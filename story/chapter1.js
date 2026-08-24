/**
 * Chapter 1 — The World After the Gambit.
 *
 * Content only. The runner in ./story-engine.js interprets these beats:
 *
 *   { narrate }                     italic narration
 *   { say, who, portrait }          spoken line
 *   { scene }                       swap cutscene backdrop
 *   { choose: { prompt, options } } branch; each option has { label, then }
 *   { set } / { clear }             story flags
 *   { give: { crowns, piece, exp } } rewards
 *   { journal }                     open the journal on a named tab
 *   { battle }                      hand off to the chess engine
 *   { cutscene }                    play a named cutscene
 *   { travel: { to, entrance } }    move the party to another map
 *   { remove }                      despawn an overworld actor
 *   { stage }                       advance the chapter objective
 *   { when, then, otherwise }       conditional on a flag
 */

import { DOMAIN_TYPES } from '../engine/constants.js';
import { SPECIAL_PIECE_TYPES } from '../engine/special-pieces.js';

export const CHAPTER = Object.freeze({
    id: 'chapter-1',
    act: 'Act I',
    title: 'The World After the Gambit',
    startMap: 'whitehaven',
    startEntrance: 'home'
});

/** Ordered objectives. `done` decides when the stage advances. */
export const STAGES = [
    {
        id: 'wake',
        objective: 'Go inside your house and read your mother\'s journal.',
        done: flags => flags['read-journal']
    },
    {
        id: 'town',
        objective: 'Visit Maria\'s bakery, Edgar\'s forge, and Owen\'s workshop.',
        done: flags => flags['met-maria'] && flags['met-edgar'] && flags['met-owen']
    },
    {
        id: 'chapel',
        objective: 'Visit your parents\' graves behind the Riverside Chapel.',
        done: flags => flags['visited-graves']
    },
    {
        id: 'keep',
        objective: 'Report to the guard outside the White Keep.',
        done: flags => flags['took-forest-contract']
    },
    {
        id: 'forest',
        objective: 'Drive the bandits out of Whitehaven Forest.',
        done: flags => flags['forest-cleared']
    },
    {
        id: 'tower',
        objective: 'Search the Forgotten Watchtower.',
        done: flags => flags['elias-defeated']
    },
    {
        id: 'home',
        objective: 'Return to your house in Whitehaven.',
        done: flags => flags['chapter-1-complete']
    },
    {
        id: 'complete',
        objective: 'Chapter 1 complete.',
        done: () => false
    }
];

const P = {
    player: 'portrait-player',
    edgar: 'portrait-edgar',
    maria: 'portrait-maria',
    owen: 'portrait-owen',
    priest: 'portrait-priest',
    guard: 'portrait-guard',
    child: 'portrait-child',
    bandit: 'portrait-bandit',
    construct: 'portrait-construct',
    elias: 'portrait-elias',
    magnus: 'portrait-magnus'
};

const you = text => ({ say: text, who: 'You', portrait: P.player });

/* ------------------------------------------------------------------ */
/* Cutscenes                                                           */
/* ------------------------------------------------------------------ */

export const CUTSCENES = {
    prologue: [
        { scene: 'scene-gambit-memory' },
        { narrate: 'Seventeen years ago the sky over the old capital turned the colour of a bruise.' },
        { narrate: 'They call it the Gambit. Nobody agrees on what it was. Everybody agrees on what it cost.' },
        { narrate: 'Bobby Fischer defeated the Mad Grandmaster. The Mad Grandmaster was imprisoned forever. Children are taught this and most people never question it.' },
        { scene: 'scene-whitehaven-dawn' },
        { narrate: 'Whitehaven never mattered enough to be destroyed. Four thousand people, a slow river, wheat, oak, and parchment.' },
        { narrate: 'The cracks in the White Keep were never repaired. Nobody in town can quite say why.' },
        { narrate: 'This morning, the light comes in through your window the way it always does.' }
    ],

    'elias-fall': [
        { scene: 'scene-elias-fall' },
        { say: 'You play like someone who has never lost anything.', who: 'Elias', portrait: P.elias },
        you('Who are you working for?'),
        { narrate: 'Elias smiles. He looks toward the sky.' },
        { say: 'The King...', who: 'Elias', portrait: P.elias },
        { say: '...will return.', who: 'Elias', portrait: P.elias },
        { narrate: 'He dies with the dust still turning in the light.' },
        { narrate: 'Anatoly, you think. He must have meant Anatoly.' }
    ],

    'chapter-end': [
        { scene: 'scene-magnus-arrival' },
        { narrate: 'Night. Rain on the clay rooftops. The river runs louder than usual.' },
        { narrate: 'Someone knocks. Nobody knocks in Whitehaven after dark.' },
        { say: 'Magnus Carlsen.', who: '???', portrait: P.magnus },
        { say: 'I\'ve been searching for promising players.', who: 'Magnus', portrait: P.magnus },
        { say: 'I believe you have potential.', who: 'Magnus', portrait: P.magnus },
        { narrate: 'You do not answer. There is nothing to say. He is one of the most respected Chessmasters alive, and he is standing in your doorway with rain in his collar.' },
        { narrate: 'His eyes drift past you, to the corner of the room. To your father\'s unfinished chessboard.' },
        { narrate: 'For just a moment his expression changes. Not cruelty. Recognition — the look of a man who has found something he has been looking for.' },
        { narrate: 'Then he smiles, warmly, and the moment is gone.' },
        { say: 'Would you allow me to teach you?', who: 'Magnus', portrait: P.magnus },
        { set: 'chapter-1-complete' },
        { narrate: 'End of Act I, Chapter 1.' },
        { chapter: 'chapter-2' },
        { cutscene: 'chapter-2-open' }
    ]
};

/* ------------------------------------------------------------------ */
/* Battles                                                             */
/* ------------------------------------------------------------------ */

const back = (types, row) => types
    .map((type, col) => (type ? { row, col, type } : null))
    .filter(Boolean);

const pawns = (cols, row, type = 'pawn') => cols.map(col => ({ row, col, type }));

/*
 * Enemy armies are costed against the hero's budget at the point the player
 * is likely to meet them (10 points at rank 1, +1 per rank). Ordinary foes sit
 * at or just under that line; only Elias is allowed to overmatch it.
 */
export const BATTLES = {
    'bandit-scout': {
        name: 'Ragged Bandit',
        portrait: P.bandit,
        blurb: 'A hungry man with a stolen board.',
        exp: 14,
        // 7 points.
        army: [
            ...back([null, 'knight', null, null, 'king', null, null, null], 0),
            ...pawns([2, 3, 4, 5], 1)
        ],
        before: [
            { say: 'Road\'s closed. Concord business.', who: 'Bandit', portrait: P.bandit },
            you('You\'re not Concord.'),
            { say: 'No. But I\'ve got a board and you\'ve got somewhere to be.', who: 'Bandit', portrait: P.bandit }
        ],
        after: [
            { say: 'Fine. Fine! It\'s not worth this.', who: 'Bandit', portrait: P.bandit },
            { narrate: 'He leaves his pieces in the dirt and runs north.' },
            { set: 'bandit-scout-defeated' },
            { give: { crowns: 6, exp: 4 } },
            { remove: 'bandit-scout' }
        ],
        loss: [
            { say: 'Go home, kid.', who: 'Bandit', portrait: P.bandit },
            { narrate: 'You limp back down the path. The forest can wait an hour.' }
        ]
    },

    'bandit-brute': {
        name: 'Bandit Ringleader',
        portrait: P.bandit,
        blurb: 'Deserter. Trained in formations, badly.',
        exp: 30,
        // 12 points.
        army: [
            ...back([null, 'knight', 'bishop', null, 'king', null, null, null], 0),
            ...pawns([1, 2, 3, 4, 5, 6], 1)
        ],
        before: [
            { say: 'You\'re the one who scared off my scout.', who: 'Ringleader', portrait: P.bandit },
            you('He scared himself.'),
            { say: 'We were soldiers once. Now we\'re this. Don\'t mistake that for weakness.', who: 'Ringleader', portrait: P.bandit }
        ],
        after: [
            { say: 'Formations. Always the formations.', who: 'Ringleader', portrait: P.bandit },
            { narrate: 'He gathers what is left of his people and goes east, away from the tower.' },
            you('Why not north? What\'s north?'),
            { say: 'The tower has someone in it. Someone who does not blink.', who: 'Ringleader', portrait: P.bandit },
            { set: 'bandit-brute-defeated' },
            { set: 'forest-cleared' },
            { give: { crowns: 14, exp: 6 } },
            { remove: 'bandit-brute' }
        ],
        loss: [
            { say: 'Formations, boy. Learn them.', who: 'Ringleader', portrait: P.bandit }
        ]
    },

    'construct-a': {
        name: 'Pawn Construct',
        portrait: P.construct,
        blurb: 'Conjured. Obedient. Endless.',
        exp: 22,
        // 11 points of nothing but infantry.
        army: [
            ...back([null, null, null, null, 'king', null, null, null], 0),
            ...pawns([0, 1, 2, 3, 4, 5, 6, 7], 1),
            ...pawns([3, 4], 2, SPECIAL_PIECE_TYPES.SPEARMAN)
        ],
        before: [
            { narrate: 'The construct does not speak. Chalk-white pieces assemble themselves out of the dust.' }
        ],
        after: [
            { narrate: 'The construct folds inward and becomes ordinary dust again.' },
            { set: 'construct-a-defeated' },
            { give: { crowns: 5, exp: 4 } },
            { remove: 'construct-a' }
        ],
        loss: [
            { narrate: 'The construct simply resets its pieces and waits. It has nowhere else to be.' }
        ]
    },

    'construct-b': {
        name: 'Warden Construct',
        portrait: P.construct,
        blurb: 'Someone taught this one to hold a line.',
        exp: 34,
        // 14 points: two golems anchoring a thin line.
        army: [
            ...back([null, 'knight', null, null, 'king', null, null, null], 0),
            ...pawns([1, 2, 3, 4, 5, 6], 1),
            { row: 2, col: 3, type: SPECIAL_PIECE_TYPES.GOLEM },
            { row: 2, col: 4, type: SPECIAL_PIECE_TYPES.GOLEM }
        ],
        before: [
            { narrate: 'This one is heavier. Two squat golems stand in front of it like closed doors.' },
            you('Someone is maintaining these.')
        ],
        after: [
            { narrate: 'The golems crack, then crumble. Behind them the stair to the final chamber stands open.' },
            { set: 'construct-b-defeated' },
            { give: { crowns: 9, exp: 6 } },
            { remove: 'construct-b' }
        ],
        loss: [
            { narrate: 'The line holds. You back out of the corridor.' }
        ]
    },

    elias: {
        name: 'Elias',
        portrait: P.elias,
        blurb: 'Former Concord investigator. Exhausted, not evil.',
        // Act I finales demo Formations — Domains wait for the end of the act.
        domains: false,
        techniques: ['march-endless-legion', 'dragons-horizon'],
        exp: 70,
        // King off the rim so formations are legal; March ready on turn one,
        // Dragons waiting on the forward diagonals for Dragon's Horizon.
        army: [
            { row: 1, col: 3, type: SPECIAL_PIECE_TYPES.DRAGON },
            { row: 1, col: 5, type: SPECIAL_PIECE_TYPES.DRAGON },
            { row: 1, col: 4, type: 'pawn' },
            { row: 2, col: 3, type: 'pawn' },
            { row: 2, col: 4, type: 'king' },
            { row: 2, col: 5, type: 'pawn' },
            { row: 3, col: 4, type: 'pawn' },
            { row: 0, col: 1, type: 'knight' },
            { row: 0, col: 6, type: 'bishop' }
        ],
        before: [
            { narrate: 'The final chamber is quiet. Dust hangs in the light. A man sits at a table with an old board strapped across his back.' },
            { say: 'Do you know what happened seventeen years ago?', who: 'Elias', portrait: P.elias },
            you('Everyone knows.'),
            { narrate: 'Elias laughs quietly.' },
            { say: 'No.', who: 'Elias', portrait: P.elias },
            { say: 'You know the story.', who: 'Elias', portrait: P.elias },
            { say: 'Not what happened.', who: 'Elias', portrait: P.elias },
            { narrate: 'He stands. His pieces settle into a shape you have never been taught — king in the heart of four pawns.' },
            { say: 'Formation Technique. March of the Endless Legion.', who: 'Elias', portrait: P.elias },
            { narrate: 'Watch carefully. The Concord will want you to learn this. He will not ask your permission first.' }
        ],
        after: [
            { set: 'elias-defeated' },
            { give: { crowns: 40, exp: 10 } },
            {
                unlockTechnique: ['march-endless-legion', 'dragons-horizon'],
                toast: 'Battlefield formations learned'
            },
            { remove: 'elias' },
            { cutscene: 'elias-fall' },
            { travel: { to: 'whitehaven', entrance: 'from-forest' } }
        ],
        loss: [
            { say: 'You are not ready. That is not an insult.', who: 'Elias', portrait: P.elias },
            { narrate: 'He lets you leave. That is somehow worse.' }
        ]
    }
};

/* ------------------------------------------------------------------ */
/* NPC conversations                                                   */
/* ------------------------------------------------------------------ */

export const ACTOR_SCRIPTS = {
    maria: flags => {
        if (!flags['met-maria']) {
            return [
                { say: 'You look pale.', who: 'Maria', portrait: P.maria },
                { say: 'Sit.', who: 'Maria', portrait: P.maria },
                { say: 'Eat.', who: 'Maria', portrait: P.maria },
                { say: 'Heroes forget breakfast more often than monsters.', who: 'Maria', portrait: P.maria },
                { narrate: 'She presses warm bread into your hands before you can refuse.' },
                you('I\'m not a hero.'),
                { say: 'No. You\'re hungry. Those look the same from here.', who: 'Maria', portrait: P.maria },
                { set: 'met-maria' },
                { give: { crowns: 4, exp: 6 } }
            ];
        }
        return [
            { say: 'Edgar\'s in a mood. He gets that way in the spring.', who: 'Maria', portrait: P.maria },
            { say: 'Seventeen years this month, if you\'re counting. He counts.', who: 'Maria', portrait: P.maria }
        ];
    },

    edgar: flags => {
        if (!flags['met-edgar']) {
            return [
                { say: 'A sword\'s only as useful as the fool holding it.', who: 'Edgar', portrait: P.edgar },
                { narrate: 'He sets down a length of steel with his one hand, without looking up.' },
                you('Then why make them?'),
                { say: 'Because fools keep needing them.', who: 'Edgar', portrait: P.edgar },
                { say: 'Magic wins battles.', who: 'Edgar', portrait: P.edgar },
                { say: 'Steel keeps you alive long enough to use it.', who: 'Edgar', portrait: P.edgar },
                { narrate: 'He pushes a short spear across the bench toward you and makes you hold it wrong twice before you hold it right.' },
                { say: 'Spearman form. Forward only — one or two squares every step — and it only spears what is dead ahead. No diagonal bite. Knowing it and drilling it are different animals.', who: 'Edgar', portrait: P.edgar },
                { narrate: 'You drill it until your shoulder aches.' },
                { set: 'met-edgar' },
                { give: { piece: SPECIAL_PIECE_TYPES.SPEARMAN, crowns: 4, exp: 12 } }
            ];
        }
        if (flags['elias-defeated']) {
            return [
                { say: 'Heard you came back down that hill on your own feet.', who: 'Edgar', portrait: P.edgar },
                { say: 'Your father would have said something clever. I\'ll just say good.', who: 'Edgar', portrait: P.edgar }
            ];
        }
        return [
            { say: 'The arm? Gambit took it. Took a lot of arms that day.', who: 'Edgar', portrait: P.edgar },
            { say: 'Don\'t make that face. I still work faster than any two-armed apprentice in the Concord.', who: 'Edgar', portrait: P.edgar }
        ];
    },

    owen: flags => {
        if (!flags['met-owen']) {
            return [
                { narrate: 'A half-circle of children sits in the wood shavings.' },
                { say: 'Bobby once checkmated a dragon.', who: 'Owen', portrait: P.owen },
                { say: '...well...', who: 'Owen', portrait: P.owen },
                { say: 'I think it was a dragon.', who: 'Owen', portrait: P.owen },
                { say: 'It was a DRAGON!', who: 'Child', portrait: P.child },
                { narrate: 'Owen catches your eye and shrugs, and for a heartbeat he does not look like he is joking.' },
                { narrate: 'He sets a carved knight in your palm. The mane is wrong. The stance is not.' },
                { say: 'Two squares, then one. Over anything in the way. It\'s the only form that doesn\'t care what\'s in front of it.', who: 'Owen', portrait: P.owen },
                { say: 'Be the piece that doesn\'t care what\'s in front of it.', who: 'Owen', portrait: P.owen },
                { set: 'met-owen' },
                { give: { piece: 'knight', crowns: 4, exp: 12 } }
            ];
        }
        return [
            { say: 'Another story? Ask me about the Mad Grandmaster.', who: 'Owen', portrait: P.owen },
            { say: '...on second thought, ask me tomorrow.', who: 'Owen', portrait: P.owen }
        ];
    },

    'child-a': () => [
        { say: 'My father says Domains are illegal in Whitehaven.', who: 'Child', portrait: P.child },
        { say: 'My mother says my father talks too much.', who: 'Child', portrait: P.child }
    ],

    'child-b': () => [
        { say: 'I can do a Knight Step! Watch!', who: 'Child', portrait: P.child },
        { narrate: 'She hops two squares of cobblestone and one to the left. It is, technically, correct.' }
    ],

    priest: flags => {
        if (!flags['met-priest']) {
            return [
                { narrate: 'The chapel smells of river damp and old candle smoke.' },
                { say: 'You have not been here since the spring.', who: 'Priest', portrait: P.priest },
                you('I know.'),
                { say: 'Some wounds aren\'t meant to close.', who: 'Priest', portrait: P.priest },
                { say: 'We simply learn to carry them.', who: 'Priest', portrait: P.priest },
                { narrate: 'He does not offer comfort beyond that. You are grateful for it.' },
                { set: 'met-priest' },
                { give: { exp: 8 } }
            ];
        }
        return [
            { say: 'The markers are behind the chapel. Take your time. Nobody here is in a hurry.', who: 'Priest', portrait: P.priest }
        ];
    },

    guard: flags => {
        if (!flags['visited-graves']) {
            return [
                { say: 'Keep\'s open if you need shelter. Cracks and all.', who: 'Guard', portrait: P.guard },
                { say: 'Nobody repairs them. Captain says a town should remember.', who: 'Guard', portrait: P.guard }
            ];
        }
        if (!flags['took-forest-contract']) {
            return [
                { say: 'You. You know the Arts, don\'t you. Enough of them.', who: 'Guard', portrait: P.guard },
                { say: 'There are men in the north woods. Deserters, we think. They\'ve stopped two parchment carts this month.', who: 'Guard', portrait: P.guard },
                { say: 'Concord won\'t send anyone for bandits. We\'d pay. Not well.', who: 'Guard', portrait: P.guard },
                { choose: {
                    prompt: 'Take the contract?',
                    options: [
                        {
                            label: 'I\'ll clear the road.',
                            then: [
                                { say: 'Good. Take the north road out of town. Watch the treeline.', who: 'Guard', portrait: P.guard },
                                { set: 'took-forest-contract' },
                                { give: { crowns: 10 } }
                            ]
                        },
                        {
                            label: 'Not today.',
                            then: [{ say: 'Fair. Come back when your hands stop shaking.', who: 'Guard', portrait: P.guard }]
                        }
                    ]
                } }
            ];
        }
        if (flags['elias-defeated']) {
            return [
                { say: 'A Domain. In the watchtower. In OUR woods.', who: 'Guard', portrait: P.guard },
                { say: 'I sent word to the Concord. They already knew. That\'s the part I don\'t like.', who: 'Guard', portrait: P.guard }
            ];
        }
        return [
            { say: 'North road. Treeline. Try not to die on Concord paperwork.', who: 'Guard', portrait: P.guard }
        ];
    },

    'bandit-scout': () => [{ battle: 'bandit-scout' }],
    'bandit-brute': () => [{ battle: 'bandit-brute' }],
    'construct-a': () => [{ battle: 'construct-a' }],
    'construct-b': () => [{ battle: 'construct-b' }],
    elias: () => [{ battle: 'elias' }]
};

/* ------------------------------------------------------------------ */
/* World objects                                                       */
/* ------------------------------------------------------------------ */

const enter = (to, entrance = 'door') => [{ travel: { to, entrance } }];

export const INTERACTIONS = {
    /* ---------------------------------------------------- doorways --- */

    'enter-home': () => enter('home-interior'),
    'enter-bakery': () => enter('bakery-interior'),
    'enter-forge': () => enter('forge-interior'),
    'enter-toyshop': () => enter('toyshop-interior'),
    'enter-chapel': () => enter('chapel-interior'),
    'enter-keep': () => enter('keep-interior'),

    /* -------------------------------------------------- your house --- */

    'home-journal': flags => {
        if (!flags['read-journal']) {
            return [
                { narrate: 'Your mother\'s journal is where it always is, squared to the edge of the desk.' },
                { narrate: '"Rain again. Owen sold two sets at market. The river is high. Nothing to report."' },
                { narrate: '"The boy asked about the cracks in the Keep. I told him the truth, or most of it."' },
                { narrate: 'Ordinary pages, in ordinary handwriting, about an ordinary life.' },
                { narrate: 'You close it without noticing the torn edge where one page used to be.' },
                { set: 'read-journal' },
                { give: { exp: 6 } }
            ];
        }
        return [
            { narrate: 'You read the last entry again. It is still about the river being high.' }
        ];
    },

    'home-board': () => [
        { narrate: 'Your father\'s board. Four squares of inlay still missing, seventeen years on.' },
        { narrate: 'You set out your pieces on it the way he taught you: king first, then whatever you can afford to carry.' },
        { journal: 'army' }
    ],

    'home-bed': () => [
        { narrate: 'A narrow bed under the window. You have not slept properly since the spring and you are not going to start this morning.' }
    ],

    'home-hearth': flags => [
        {
            narrate: flags['elias-defeated']
                ? 'The fire has burned down to embers. Outside, the rain has started.'
                : 'Banked embers from last night. You add a log out of habit, then remember you are leaving.'
        }
    ],

    'home-photos': () => [
        { narrate: 'Three photographs on the shelf, all of them slightly out of focus.' },
        { narrate: 'Your mother is laughing in two of them. Your father is looking at the board in all three.' }
    ],

    'home-portrait': () => [
        { narrate: 'A cheap painted portrait of a man you do not recognise, left by whoever lived here before.' },
        { narrate: 'Your mother refused to take it down. She said the house should remember more than one family.' }
    ],

    'home-chest': flags => {
        if (!flags['took-house-purse']) {
            return [
                { narrate: 'Winter clothes, a cracked whetstone, and a cloth purse you had forgotten about.' },
                { give: { crowns: 6 } },
                { set: 'took-house-purse' }
            ];
        }
        return [{ narrate: 'Winter clothes and a cracked whetstone. Nothing you need in the spring.' }];
    },

    /* ------------------------------------------------------ bakery --- */

    'bakery-oven': () => [
        { narrate: 'The great oven. Maria lights it at four in the morning and has done for thirty years.' },
        { narrate: 'The bricks nearest the door have been replaced twice. The rest are original.' }
    ],
    'bakery-counter': () => [
        { narrate: 'Yesterday\'s loaves at half price, today\'s at full, and a bowl of something free for children who look hungry.' }
    ],
    'bakery-shelf': () => [
        { narrate: 'Cooling racks, all full. Whitehaven eats well even when it cannot pay well.' }
    ],
    'bakery-flour': () => [
        { narrate: 'Flour barrels stamped with the mark of a mill three towns over. The Gambit took the local one.' }
    ],

    /* ------------------------------------------------------- forge --- */

    'forge-fire': () => [
        { narrate: 'The forge fire, banked low. Edgar works it with a foot bellows he built himself after the Gambit.' }
    ],
    'forge-anvil': () => [
        { narrate: 'The anvil face is polished mirror-bright in one spot and pitted everywhere else.' },
        { narrate: 'Seventeen years of one-handed hammering, always landing in the same place.' }
    ],
    'forge-bench': () => [
        { narrate: 'Files, tongs, and a half-finished hinge. Everything is arranged so it can be reached without turning.' }
    ],
    'forge-rack': flags => {
        if (!flags['edgar-gift']) {
            return [
                { narrate: 'Finished work, waiting for owners. A short blade near the end has your family\'s mark scratched into the tang.' },
                { narrate: 'Edgar does not look up. "Your father\'s order. Never collected. Take it or don\'t."' },
                { give: { crowns: 8, exp: 6 } },
                { set: 'edgar-gift' }
            ];
        }
        return [{ narrate: 'Finished work, waiting for owners.' }];
    },
    'forge-quench': () => [
        { narrate: 'The quenching barrel. The water is black and smells of iron.' }
    ],

    /* ---------------------------------------------------- workshop --- */

    'toy-bench': () => [
        { narrate: 'Shavings to the ankle. A knight, half-carved, clamped and waiting.' },
        { narrate: 'Owen carves the horses last. He says they are the only part anyone looks at.' }
    ],
    'toy-shelf': () => [
        { narrate: 'Kings and knights line every shelf. None of them match. None of them are for sale as sets.' },
        { narrate: 'A child could pick any two of these and start a war.' }
    ],
    'toy-set': () => [
        { narrate: 'One finished set, laid out mid-game. White is losing badly and has been for weeks.' },
        { narrate: 'The children move a piece whenever they pass. Owen has never once corrected them.' }
    ],

    /* ------------------------------------------------------ chapel --- */

    'chapel-altar': () => [
        { narrate: 'A plain stone altar with a gold-leafed marker, most of the leaf worn away by thumbs.' },
        { narrate: 'Whitehaven worships the river, the harvest, and the dead, roughly in that order.' }
    ],
    'chapel-candles': flags => [
        {
            narrate: flags['visited-graves']
                ? 'You light one more candle. You do not say who it is for.'
                : 'Votive candles, most of them burned down. Somebody keeps replacing them.'
        }
    ],
    'chapel-plaque': () => [
        { narrate: 'A board of names. Whitehaven\'s dead from the Gambit, carved small so they would all fit.' },
        { narrate: 'They did not all fit. The last eleven are painted on in a different hand.' }
    ],

    /* --------------------------------------------------- the keep --- */

    'keep-notices': flags => [
        { narrate: 'The contract board. Wool prices, a lost dog, and one notice pinned crooked over the rest.' },
        {
            narrate: flags['took-forest-contract']
                ? '"NORTH ROAD — BANDITRY. Enquire with the gate guard. Payment on completion. Payment is not good."'
                : '"NORTH ROAD — CARTS STOPPED. Third this month. Enquire with the gate guard."'
        }
    ],
    'keep-maptable': () => [
        { narrate: 'A survey map of the valley, weighted at the corners with river stones.' },
        { narrate: 'The forest north of town is drawn in careful detail up to a point, then simply stops. Nobody has updated it since the Gambit.' },
        { narrate: 'Someone has inked a small square where the watchtower should be, and crossed it out.' }
    ],
    'keep-crack': () => [
        { narrate: 'Inside, the crack is worse: it runs the full height of the hall and you can see daylight through it.' },
        { narrate: 'A bucket sits underneath, for the rain. Nobody repairs it. That is the point.' }
    ],
    'keep-strongbox': () => [
        { narrate: 'The town strongbox, locked with a mechanism that Edgar made and only Edgar can open.' },
        { narrate: 'The Captain likes to say that is the most secure thing in the valley. She is probably right.' }
    ],

    /* ------------------------------------------------ outdoor bits --- */

    graves: flags => {
        if (!flags['visited-graves']) {
            return [
                { narrate: 'Two weathered limestone markers behind the chapel. No statues. Whitehaven never had money for statues.' },
                { narrate: 'You do not pray. You are not sure anyone is listening, and you were never taught the words.' },
                { narrate: 'You stand there until the cold comes up through your boots.' },
                { narrate: 'Nothing happens. No sign, no voice, no light. Just grief, doing what grief does.' },
                { narrate: 'When you leave, you find you are standing straighter.' },
                { set: 'visited-graves' },
                { give: { exp: 10 } }
            ];
        }
        return [{ narrate: 'Two markers. The moss has been cleared away recently. Not by you.' }];
    },

    well: () => [
        { narrate: 'The old stone well. Someone has scratched a knight\'s move into the rim, badly.' }
    ],

    'market-stall': flags => [
        { narrate: 'Parchment, turnips, river fish, and a great deal of opinion.' },
        {
            say: flags['forest-cleared']
                ? 'Road north is safe again, they say. That\'s you, is it?'
                : 'Carts stopped coming down the north road. Third one this month.',
            who: 'Merchant',
            portrait: P.child
        }
    ],

    'forest-shrine': flags => {
        if (!flags['found-shrine']) {
            return [
                { narrate: 'An abandoned shrine, half swallowed by moss. Nobody has left an offering here in a generation.' },
                { narrate: 'The inscription is in the old chess script. Nobody alive can fully read it.' },
                { narrate: 'You trace one glyph with your thumb and something in your chest steps sideways.' },
                { narrate: 'You do not learn a Domain. You learn that there is a door, and that you are not tall enough to reach the handle yet.' },
                { set: 'found-shrine' },
                { give: { crowns: 10, exp: 15 } }
            ];
        }
        return [{ narrate: 'The shrine is quiet again. Whatever it was willing to give, it gave.' }];
    },

    'forest-statue': () => [
        { narrate: 'A moss-covered statue of a figure holding a board flat against its chest. The face has weathered away entirely.' }
    ],

    'forest-ruins': () => [
        { narrate: 'Broken staircases climbing to nothing. Some forests were permanently altered by rogue Chess Magic. This one only remembers.' }
    ],

    'carved-table': () => [
        { narrate: 'A chessboard carved directly into the tabletop, worn smooth by decades of use.' },
        { narrate: 'The pieces are gone. The position is still scratched into the wood: a losing endgame, played out to the last move.' }
    ],

    'weapon-rack': flags => {
        if (!flags['looted-rack']) {
            return [
                { narrate: 'Old Concord issue. Rusted through, all of it — except a small purse someone forgot.' },
                { give: { crowns: 12 } },
                { set: 'looted-rack' }
            ];
        }
        return [{ narrate: 'Rust and leather straps. Nothing left worth carrying.' }];
    }
};

/**
 * Beats that fire on arrival at a map, after the screen fades back in.
 * Return an empty list to say nothing.
 */
export const MAP_SCRIPTS = {
    'home-interior': flags => {
        if (flags['elias-defeated'] && !flags['chapter-1-complete']) {
            return [{ cutscene: 'chapter-end' }];
        }
        if (!flags['read-journal']) {
            return [
                { narrate: 'Small. Empty. Simple. It has been simple for a long time now.' },
                { narrate: 'Your father\'s unfinished chessboard is on the table. Your mother\'s journal is on the desk.' }
            ];
        }
        return [];
    },

    'keep-interior': flags => (flags['visited-keep'] ? [] : [
        { narrate: 'Town hall, guard post, and emergency shelter, all in one cold stone room.' },
        { set: 'visited-keep' }
    ]),

    'chapel-interior': flags => (flags['met-priest'] ? [] : [
        { narrate: 'River damp and old candle smoke. The door is never locked.' }
    ])
};

/** Codex entries unlocked as the chapter progresses; shown in the journal panel. */
export const CODEX = [
    {
        id: 'gambit', title: 'The Gambit',
        body: 'Seventeen years ago. The single greatest catastrophe in recorded history. Nearly everyone alive lost family or grew up on the stories. Civilization recovered; the scars did not.'
    },
    {
        id: 'arts', title: 'The Chess Arts',
        body: 'Most citizens know the basics — a farmer moves a cart, a guard summons a simple Pawn construct. Professional Chessmasters spend decades on Domains and Piece Manifestation. Most people never learn a Domain at all.'
    },
    {
        id: 'concord', title: 'The Grand Concord',
        body: 'A political alliance of kingdoms formed after the Gambit to prevent another. It regulates Chessmasters, shares dangerous knowledge, destroys forbidden Domains, and investigates rogue practitioners. Not every kingdom obeys equally.'
    },
    {
        id: 'domains', title: 'Public Opinion of Domains',
        body: 'Domains are associated with war. Many towns outlaw their use outright. Larger cities require a license. Whitehaven simply assumes nobody here has one.',
        requires: 'took-forest-contract'
    },
    {
        id: 'forms', title: 'Forms and Ranks',
        body: 'A practitioner can only hold so much in the field at once. Rank widens what you can carry by a single point at a time, and a handful of forms are only taught at particular ranks. Everything else is bought, found, or given.'
    },
    {
        id: 'crowns', title: 'Crowns',
        body: '1 Gold Crown = 10 Silver = 100 Copper. You began this morning with eight copper: enough for food, not enough for equipment.'
    },
    {
        id: 'elias', title: 'Elias',
        body: 'Former Concord investigator, roughly thirty-five, grey before his time. He carried an old board across his back and looked exhausted rather than evil. His last words named a King who has not been named in seventeen years.',
        requires: 'elias-defeated'
    }
];

export const STARTING_CROWNS = 8;
