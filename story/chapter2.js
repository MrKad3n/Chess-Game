/**
 * Act I, Chapter 2 — The Grand Road.
 *
 * Content only; the beat vocabulary is documented in ./chapter1.js. This
 * chapter is deliberately unhurried: the point is that the world is larger
 * than Whitehaven, and that Magnus is worth trusting.
 */

import { DOMAIN_TYPES } from '../engine/constants.js';
import { SPECIAL_PIECE_TYPES } from '../engine/special-pieces.js';

export const CHAPTER = Object.freeze({
    id: 'chapter-2',
    act: 'Act I',
    title: 'The Grand Road',
    startMap: 'whitehaven-gate',
    startEntrance: 'from-town'
});

export const STAGES = [
    {
        id: 'farewell',
        objective: 'Walk the east road to Whitehaven Gate, say your goodbyes, then speak to Magnus.',
        done: flags => flags['said-goodbyes']
    },
    {
        id: 'road',
        objective: "Follow the King's Road south with the caravan.",
        done: flags => flags['reached-bridge']
    },
    {
        id: 'bridge',
        objective: 'Cross the Broken Bridge.',
        done: flags => flags['crossed-bridge']
    },
    {
        id: 'inn',
        objective: "Rest at Wayfarer's Rest. Meet Harold and Selene.",
        done: flags => flags['met-harold'] && flags['met-selene']
    },
    {
        id: 'landslide',
        objective: 'Ask Magnus about the road ahead.',
        done: flags => flags['road-blocked']
    },
    {
        id: 'ashwood',
        objective: 'Climb Ashwood Pass and find out what emptied the mine.',
        done: flags => flags['miner-defeated']
    },
    {
        id: 'roland',
        objective: 'Something is waiting at the top of the pass.',
        done: flags => flags['roland-defeated']
    },
    {
        id: 'approach',
        objective: 'Follow the road out of Ashwood to the hill above Kingsreach.',
        done: flags => flags['chapter-2-complete']
    },
    {
        id: 'complete',
        objective: 'Chapter 2 complete.',
        done: () => false
    }
];

const P = {
    player: 'portrait-player',
    magnus: 'portrait-magnus',
    elric: 'portrait-elric',
    emma: 'portrait-emma',
    harold: 'portrait-harold',
    selene: 'portrait-selene',
    harper: 'portrait-harper',
    worker: 'portrait-worker',
    traveler: 'portrait-traveler',
    miner: 'portrait-miner',
    roland: 'portrait-roland',
    wolf: 'portrait-wolf',
    maria: 'portrait-maria',
    edgar: 'portrait-edgar',
    priest: 'portrait-priest',
    child: 'portrait-child',
    guard: 'portrait-guard',
    bandit: 'portrait-bandit',
    construct: 'portrait-construct'
};

const you = text => ({ say: text, who: 'You', portrait: P.player });

/* ------------------------------------------------------------------ */
/* Cutscenes                                                           */
/* ------------------------------------------------------------------ */

export const CUTSCENES = {
    'chapter-2-open': [
        { scene: 'scene-whitehaven-farewell' },
        { narrate: 'The argument lasts three days and happens almost entirely in other people\u2019s kitchens.' },
        { say: 'Whitehaven cannot keep you safe.', who: 'Magnus', portrait: P.magnus },
        { say: 'That is not an insult to Whitehaven. It is arithmetic.', who: 'Magnus', portrait: P.magnus },
        { say: 'Rogue Chess users know your name now. More will come, and they will not come one at a time forever.', who: 'Magnus', portrait: P.magnus },
        you('So what do you suggest?'),
        { say: 'Kingsreach. A regional city of the Grand Concord.', who: 'Magnus', portrait: P.magnus },
        { say: 'You will be examined, licensed, and \u2014 if you are willing \u2014 taught properly.', who: 'Magnus', portrait: P.magnus },
        { narrate: 'The town does not agree so much as run out of objections.' },
        { narrate: 'You pack what is left of your parents\u2019 house: two shirts, a whetstone, a purse, and a board with four squares of inlay still missing.' },
        { narrate: 'It fits in one bag. You sit with that fact for a while.' },
        { set: 'chapter-2-open' },
        // Townsfolk gather at the gate — shops stay empty until you leave town.
        { set: 'townsfolk-at-gate' },
        { narrate: 'The east road out of the square leads to the gate. Walk it when you are ready.' },
        { travel: { to: 'whitehaven', entrance: 'default' } }
    ],

    'leave-whitehaven': [
        { scene: 'scene-whitehaven-farewell' },
        { narrate: 'Nobody makes a speech.' },
        { narrate: 'Maria fusses with the strap of your bag until it is objectively worse. Edgar shakes your hand once, hard, and then looks at the ground.' },
        { narrate: 'The priest says four words you do not quite catch and will think about for years.' },
        { narrate: 'Then you are walking, and the gate is behind you, and it keeps being behind you.' },
        { narrate: 'You do not look back until the road bends. When you do, Whitehaven is small.' },
        { set: 'said-goodbyes' },
        { clear: 'townsfolk-at-gate' },
        { give: { exp: 20 } }
    ],

    'miner-death': [
        { scene: 'scene-ashwood-mist' },
        { narrate: 'The old foreman goes down on one knee among his own scattered pieces.' },
        { say: 'Seal it...', who: 'The Miner', portrait: P.miner },
        { say: 'Seal it before\u2014', who: 'The Miner', portrait: P.miner },
        { narrate: 'He does not finish. The mist takes the sound of it almost immediately.' },
        { say: 'Madness takes many forms.', who: 'Magnus', portrait: P.magnus },
        { narrate: 'Magnus says it kindly, and without hesitating, and does not look at the tunnel once.' },
        { set: 'miner-defeated' }
    ],

    'roland-fall': [
        { scene: 'scene-ashwood-mist' },
        { say: 'Another piece removed...', who: 'Roland', portrait: P.roland },
        { say: 'The board grows smaller.', who: 'Roland', portrait: P.roland },
        { narrate: 'He laughs softly, as though the two of you have shared something, and then he collapses.' },
        { narrate: 'Magnus watches the body for longer than seems necessary.' },
        you('He knew he was going to lose.'),
        { say: 'Yes.', who: 'Magnus', portrait: P.magnus },
        { say: 'Ask yourself why he played anyway. Then ask who benefits from the answer.', who: 'Magnus', portrait: P.magnus },
        { set: 'roland-defeated' }
    ],

    'kingsreach-arrival': [
        { scene: 'scene-kingsreach' },
        { narrate: 'The pass lets you out onto a hill in the late afternoon, and the caravan stops without anyone calling a halt.' },
        { narrate: 'Kingsreach sprawls across the river valley below: stone walls around bustling districts, castle towers over red rooftops, barges strung along the water like beads.' },
        { narrate: 'Church bells are ringing somewhere in the middle of it. The sound arrives late.' },
        { narrate: 'You have spent your whole life in a town of four thousand people. You count rooftops until you lose your place, twice.' },
        { say: 'It is bigger in the winter. The markets move indoors and it all folds up like a fan.', who: 'Emma', portrait: P.emma },
        { narrate: 'Magnus smiles.' },
        { say: 'Welcome to Kingsreach.', who: 'Magnus', portrait: P.magnus },
        { say: 'Your real education begins here.', who: 'Magnus', portrait: P.magnus },
        { narrate: 'The evening lights come on district by district while you are still standing there.' },
        { set: 'chapter-2-complete' },
        { narrate: 'End of Act I, Chapter 2.' },
        { chapter: 'chapter-3' },
        { cutscene: 'chapter-3-open' }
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
 * The hero should reach this chapter around rank 4-6, so a 14-16 point budget.
 * Roadside fights sit under that line; the pass climbs above it; Roland is the
 * only army allowed to be clearly heavier than yours.
 */
export const BATTLES = {
    'road-bandit': {
        name: 'Toll Collector',
        portrait: P.bandit,
        blurb: 'Charges a toll on a road he did not build.',
        exp: 30,
        // 13 points.
        army: [
            ...back([null, 'knight', 'bishop', null, 'king', null, 'knight', null], 0),
            ...pawns([2, 3, 4, 5], 1)
        ],
        before: [
            { say: 'Road tax. Two silver, and I forget your face.', who: 'Toll Collector', portrait: P.bandit },
            you('The Concord maintains this road.'),
            { say: 'The Concord is forty miles away and I am right here.', who: 'Toll Collector', portrait: P.bandit },
            { narrate: 'Behind you, Magnus does not move. He is watching the way a man watches a student, not a threat.' }
        ],
        after: [
            { say: 'Fine. Keep your silver. Keep the road.', who: 'Toll Collector', portrait: P.bandit },
            { narrate: 'He collects his pieces slowly, the way people do when they want to look unhurried.' },
            { say: 'You did not need me for that.', who: 'Magnus', portrait: P.magnus },
            { say: 'Notice that. It matters more than the win.', who: 'Magnus', portrait: P.magnus },
            { set: 'road-bandit-defeated' },
            { give: { crowns: 18, exp: 8 } },
            { remove: 'road-bandit' }
        ],
        loss: [
            { say: 'Two silver. Or the long way round.', who: 'Toll Collector', portrait: P.bandit },
            { narrate: 'Magnus offers no comment at all, which is somehow the comment.' }
        ]
    },

    'woods-wolf': {
        name: 'Grey Wolf',
        portrait: P.wolf,
        blurb: 'Thin, quick, and entirely uninterested in your licence.',
        exp: 26,
        // 12 points of nothing but speed.
        army: [
            ...back([null, 'knight', null, null, 'king', null, 'knight', null], 0),
            ...pawns([2, 5], 1),
            ...pawns([3, 4], 1, SPECIAL_PIECE_TYPES.SPEARMAN)
        ],
        before: [
            { narrate: 'It does not growl. It simply stops being somewhere else and starts being in front of you.' },
            { narrate: 'The pieces it summons are lean, low, and they all move first.' }
        ],
        after: [
            { narrate: 'The wolf breaks off, unhurried, and is gone between two trees.' },
            { narrate: 'Emma\u2019s package is where it dropped it, chewed at one corner and otherwise intact.' },
            { set: 'wolf-driven-off' },
            { give: { exp: 8 } },
            { remove: 'woods-wolf' }
        ],
        loss: [
            { narrate: 'You back out of the clearing. The wolf lets you, which is worse than if it had chased you.' }
        ]
    },

    'ash-pawn': {
        name: 'Rogue Pawns',
        portrait: P.construct,
        blurb: 'Nobody has told them the mine closed.',
        exp: 32,
        // 14 points; all infantry, no plan.
        army: [
            ...back([null, null, null, null, 'king', null, null, null], 0),
            ...pawns([0, 1, 2, 3, 4, 5, 6, 7], 1),
            ...pawns([2, 3, 4, 5], 2, SPECIAL_PIECE_TYPES.SPEARMAN)
        ],
        before: [
            { narrate: 'Four white pawns stand in the track like fence posts. They have been standing there a long time.' },
            { say: 'Left behind by whoever worked here. Nobody dismissed them.', who: 'Magnus', portrait: P.magnus },
            { say: 'A construct without an owner keeps its last order forever. Remember that.', who: 'Magnus', portrait: P.magnus }
        ],
        after: [
            { narrate: 'They fold up neatly, one after another, like a task being completed.' },
            { set: 'ash-pawn-defeated' },
            { give: { crowns: 8, exp: 8 } },
            { remove: 'ash-pawn' }
        ],
        loss: [
            { narrate: 'They reset. They have nothing else to do and nowhere else to be.' }
        ]
    },

    'ash-wolves': {
        name: 'Ashwood Pack',
        portrait: P.wolf,
        blurb: 'Three of them, and they hunt the way wolves do.',
        exp: 38,
        // 15 points, heavy on knights.
        army: [
            ...back([null, 'knight', null, null, 'king', null, 'knight', null], 0),
            ...pawns([1, 2, 5, 6], 1),
            ...pawns([3, 4], 2, SPECIAL_PIECE_TYPES.ASSASSIN)
        ],
        before: [
            { narrate: 'Mist, then eyes, then the rest of them.' },
            { say: 'Do not back toward the trees. They want you to.', who: 'Magnus', portrait: P.magnus }
        ],
        after: [
            { narrate: 'The pack withdraws in good order. Even losing, they do not panic.' },
            { set: 'ash-wolves-defeated' },
            { give: { crowns: 10, exp: 10 } },
            { remove: 'ash-wolves' }
        ],
        loss: [
            { narrate: 'You give ground until they lose interest. It takes a long time.' }
        ]
    },

    'ash-labor': {
        name: 'Corrupted Labor Construct',
        portrait: P.construct,
        blurb: 'Built to lift beams. Repurposed by something.',
        exp: 44,
        // 16 points: two golems and a slow, mean line.
        army: [
            ...back([null, 'knight', null, null, 'king', null, 'rook', null], 0),
            ...pawns([1, 2, 3, 4, 5], 1),
            { row: 2, col: 3, type: SPECIAL_PIECE_TYPES.GOLEM },
            { row: 2, col: 4, type: SPECIAL_PIECE_TYPES.GOLEM }
        ],
        before: [
            { narrate: 'It is still holding a beam. It has been holding it for years.' },
            { narrate: 'When it notices you, it sets the beam down carefully first. That is the part that stays with you.' }
        ],
        after: [
            { narrate: 'The construct sags, then stops. The beam remains exactly where it was placed.' },
            { set: 'ash-labor-defeated' },
            { give: { crowns: 12, exp: 10 } },
            { remove: 'ash-labor' }
        ],
        loss: [
            { narrate: 'It picks the beam back up and returns to work. You are not important enough to pursue.' }
        ]
    },

    'ash-bandit': {
        name: 'Ashwood Bandit',
        portrait: P.bandit,
        blurb: 'Low-level Chess bandit. Roland pays badly.',
        exp: 46,
        // 16 points.
        army: [
            ...back([null, 'knight', 'bishop', null, 'king', SPECIAL_PIECE_TYPES.ASSASSIN, null, null], 0),
            ...pawns([1, 2, 3, 4, 5, 6], 1)
        ],
        before: [
            { say: 'You are the one the Bishop is waiting for.', who: 'Bandit', portrait: P.bandit },
            you('The Bishop?'),
            { say: 'Up top. He told us to slow you down. He did not say we had to win.', who: 'Bandit', portrait: P.bandit }
        ],
        after: [
            { say: 'Told you. Did not have to win.', who: 'Bandit', portrait: P.bandit },
            { narrate: 'He goes down the track past you without hurrying and without looking back.' },
            { set: 'ash-bandit-defeated' },
            { give: { crowns: 16, exp: 12 } },
            { remove: 'ash-bandit' }
        ],
        loss: [
            { narrate: 'He steps aside anyway, which tells you exactly how little this fight was ever about you.' }
        ]
    },

    'the-miner': {
        name: 'The Miner',
        portrait: P.miner,
        blurb: 'Excavation foreman. Not a follower of anyone.',
        exp: 70,
        // 18 points, played frantically.
        army: [
            ...back(['rook', 'knight', 'bishop', null, 'king', null, 'knight', null], 0),
            ...pawns([1, 2, 3, 4, 5, 6], 1)
        ],
        before: [
            { narrate: 'A man in a mining coat has built a barricade across the track out of cart wheels and prayer.' },
            { say: 'No. No, no \u2014 you go back down. Go back DOWN.', who: 'The Miner', portrait: P.miner },
            you('We only want the pass.'),
            { say: 'Everyone only wants the pass!', who: 'The Miner', portrait: P.miner },
            { narrate: 'His pieces come out crooked and too fast, like a man setting a table during a fire.' },
            { say: 'Don\u2019t let them finish the game!', who: 'The Miner', portrait: P.miner }
        ],
        after: [
            { give: { crowns: 24, exp: 14 } },
            { remove: 'the-miner' },
            { set: 'tunnel-open' },
            { cutscene: 'miner-death' }
        ],
        loss: [
            { say: 'Go back down. Please. Please go back down.', who: 'The Miner', portrait: P.miner },
            { narrate: 'He does not pursue. He goes back to watching the tunnel.' }
        ]
    },

    roland: {
        name: 'Roland, the Ashwood Bishop',
        portrait: P.roland,
        blurb: 'One of Anatoly\u2019s lesser followers. Charming about it.',
        // Boundary Domain waits for act-end; he teaches with Assassin / Sentinel formations.
        domains: false,
        techniques: ['event-horizon', 'gravity-well'],
        exp: 130,
        army: [
            // Event Horizon ready: Assassins on the king's forward diagonals.
            { row: 1, col: 3, type: SPECIAL_PIECE_TYPES.ASSASSIN },
            { row: 1, col: 5, type: SPECIAL_PIECE_TYPES.ASSASSIN },
            // Sentinels staged to form Gravity Well after a short rearrange.
            { row: 0, col: 2, type: SPECIAL_PIECE_TYPES.SENTINEL },
            { row: 0, col: 6, type: SPECIAL_PIECE_TYPES.SENTINEL },
            { row: 2, col: 4, type: 'king' },
            { row: 3, col: 1, type: 'pawn' },
            { row: 3, col: 2, type: 'pawn' },
            { row: 3, col: 3, type: 'pawn' },
            { row: 3, col: 5, type: 'pawn' },
            { row: 3, col: 6, type: 'pawn' },
            { row: 3, col: 7, type: 'pawn' },
            { row: 0, col: 0, type: 'rook' },
            { row: 0, col: 7, type: 'bishop' }
        ],
        before: [
            { narrate: 'He is sitting on a fallen crane arm with his coat folded beside him, and he stands when he sees you, like a host.' },
            { say: 'You made better time than I expected. Genuinely \u2014 well done.', who: 'Roland', portrait: P.roland },
            { say: 'Magnus. You look tired.', who: 'Roland', portrait: P.roland },
            { say: 'You look employed.', who: 'Magnus', portrait: P.magnus },
            { narrate: 'Roland laughs at that, properly, and it is the least comfortable moment of the day.' },
            { say: 'History calls Bobby a hero.', who: 'Roland', portrait: P.roland },
            { say: 'History has always belonged to the winner.', who: 'Roland', portrait: P.roland },
            { say: 'When the King returns, the record gets corrected. That is all this is. Bookkeeping.', who: 'Roland', portrait: P.roland },
            { narrate: 'His Assassins slide to the corners of his king. The mist tightens like a noose drawn carefully.' },
            { say: 'Formation Technique. Event Horizon.', who: 'Roland', portrait: P.roland },
            { narrate: 'Event Horizon draws Endless Boundary’s leash across the board — only what is close may be harmed.' }
        ],
        after: [
            { give: { crowns: 60, exp: 18 } },
            {
                unlockTechnique: ['event-horizon', 'gravity-well'],
                toast: 'Boundary formations learned'
            },
            { remove: 'roland' },
            { cutscene: 'roland-fall' },
            { narrate: 'The mist thins north of the landing. A road continues out of the pass toward Kingsreach.' },
            { say: 'We walk the last stretch. You should see the city before it sees you.', who: 'Magnus', portrait: P.magnus }
        ],
        loss: [
            { say: 'No, no \u2014 that was good. That was genuinely good.', who: 'Roland', portrait: P.roland },
            { say: 'Come back when the ending is less obvious.', who: 'Roland', portrait: P.roland },
            { narrate: 'He lets the formation fall and turns away. Magnus puts a hand on your shoulder and says nothing at all.' }
        ]
    }
};

/* ------------------------------------------------------------------ */
/* NPC conversations                                                   */
/* ------------------------------------------------------------------ */

const goodbyesDone = flags => flags['gate-bread'] && flags['gate-blade'] && flags['gate-blessing'];

export const ACTOR_SCRIPTS = {
    magnus: (flags, state) => {
        if (state.map === 'whitehaven-gate') {
            if (!goodbyesDone(flags)) {
                return [
                    { say: 'Take your time. They have all come out here for you, not for me.', who: 'Magnus', portrait: P.magnus },
                    { say: 'Maria, Edgar, and the priest are waiting. Leaving badly is a thing people carry for decades.', who: 'Magnus', portrait: P.magnus }
                ];
            }
            return [
                { say: 'Ready?', who: 'Magnus', portrait: P.magnus },
                { choose: {
                    prompt: 'Leave Whitehaven?',
                    options: [
                        {
                            label: 'I\u2019m ready.',
                            then: [
                                { say: 'Good. Then we walk. Kingsreach is nine days at a caravan\u2019s pace.', who: 'Magnus', portrait: P.magnus },
                                { cutscene: 'leave-whitehaven' }
                            ]
                        },
                        {
                            label: 'Give me another minute.',
                            then: [{ say: 'Take five. The road has been there a thousand years.', who: 'Magnus', portrait: P.magnus }]
                        }
                    ]
                } }
            ];
        }

        if (state.map === 'broken-bridge') {
            return [
                { narrate: 'Magnus is watching the work crews rather than the gorge.' },
                { say: 'People remember wars. They forget how much rebuilding follows.', who: 'Magnus', portrait: P.magnus },
                { say: 'Seventeen years, and this crossing is still made of planks and goodwill.', who: 'Magnus', portrait: P.magnus },
                { say: 'Whoever ends the next one will be remembered. Whoever repairs it will not. Decide early which you want to be.', who: 'Magnus', portrait: P.magnus }
            ];
        }

        if (state.map === 'rest-interior') {
            if (!flags['met-harold'] || !flags['met-selene']) {
                return [
                    { say: 'Eat something. Talk to Harold about supplies, and to Selene about everything else.', who: 'Magnus', portrait: P.magnus },
                    { say: 'A Chessmaster who only knows Chess is a very expensive fool.', who: 'Magnus', portrait: P.magnus }
                ];
            }
            if (!flags['road-blocked']) {
                return [
                    { narrate: 'Magnus turns a cup he has not drunk from.' },
                    { say: 'The road south is gone. Landslides took two miles of it above the quarry cut.', who: 'Magnus', portrait: P.magnus },
                    you('So we wait?'),
                    { say: 'We could. Or we take Ashwood Pass, through the old mining settlement, and lose a day instead of three weeks.', who: 'Magnus', portrait: P.magnus },
                    { say: 'I will not pretend it is pleasant. It is only shorter.', who: 'Magnus', portrait: P.magnus },
                    { set: 'road-blocked' },
                    { give: { exp: 14 } }
                ];
            }
            return [
                { say: 'Ashwood, then. Sleep first. The pass is a poor place to be tired.', who: 'Magnus', portrait: P.magnus }
            ];
        }

        if (state.map === 'kingsreach-approach') {
            if (flags['chapter-2-complete']) {
                return [
                    { say: 'Look as long as you like. The city will still be there when you blink.', who: 'Magnus', portrait: P.magnus }
                ];
            }
            return [
                { narrate: 'Magnus stands at the lip of the hill with his hands behind his back, as if he has been waiting for you to catch up.' },
                { say: 'Come see.', who: 'Magnus', portrait: P.magnus },
                { cutscene: 'kingsreach-arrival' }
            ];
        }

        if (flags['miner-defeated'] && !flags['roland-defeated']) {
            return [
                { say: 'Keep climbing. Whatever is at the top has been waiting for us, not for the mine.', who: 'Magnus', portrait: P.magnus }
            ];
        }

        return [
            { say: 'A good Chessmaster learns from every move.', who: 'Magnus', portrait: P.magnus },
            { say: 'A great Chessmaster learns from every mistake.', who: 'Magnus', portrait: P.magnus },
            { say: 'Which of those did you do last?', who: 'Magnus', portrait: P.magnus }
        ];
    },

    elric: flags => {
        if (!flags['met-elric']) {
            return [
                { narrate: 'The captain of the town guard has put on a breastplate he clearly has not worn in years.' },
                { say: 'Captain Elric. I served with your father. Badly, mostly.', who: 'Elric', portrait: P.elric },
                { say: 'I want it on record that I do not like this.', who: 'Elric', portrait: P.elric },
                you('You don\u2019t trust Magnus.'),
                { say: 'Legends have a habit of arriving exactly when trouble starts.', who: 'Elric', portrait: P.elric },
                { narrate: 'He looks at Magnus for a long moment. Magnus inclines his head, unbothered.' },
                { say: 'But I trusted your father, and he would have gone. So.', who: 'Elric', portrait: P.elric },
                { narrate: 'He presses a folded Concord travel writ into your hand, stamped with Whitehaven\u2019s seal.' },
                { say: 'That gets you through patrol checkpoints without a lecture. Do not lose it.', who: 'Elric', portrait: P.elric },
                { set: 'met-elric' },
                { give: { crowns: 25, exp: 16 } }
            ];
        }
        return [
            { say: 'Write. Not to me \u2014 to Maria. She will read it out at market and pretend she is not.', who: 'Elric', portrait: P.elric }
        ];
    },

    emma: (flags, state) => {
        if (!flags['met-emma']) {
            return [
                { narrate: 'A courier not much older than you is checking a satchel for the fourth time.' },
                { say: 'You\u2019re the one from the watchtower! Everyone\u2019s heard. Well \u2014 everyone on this road, which is basically everyone.', who: 'Emma', portrait: P.emma },
                { say: 'Emma. Courier, second class, which is a rank they invented so they could pay me less.', who: 'Emma', portrait: P.emma },
                { say: 'I run Whitehaven to Kingsreach and back. Nine days down, seven up, if the weather behaves and I don\u2019t.', who: 'Emma', portrait: P.emma },
                you('You\u2019ve seen Kingsreach?'),
                { say: 'Seen it? I have been thrown out of three of its districts.', who: 'Emma', portrait: P.emma },
                { say: 'Stick with the caravan. I\u2019ll point out the good bits and lie about the rest.', who: 'Emma', portrait: P.emma },
                { set: 'met-emma' },
                { give: { exp: 10 } }
            ];
        }

        if (state.map === 'rest-interior' && !flags['emma-quest']) {
            return [
                { narrate: 'Emma is going through her satchel with the specific energy of someone who already knows.' },
                { say: 'Okay. Do not react. I have lost a package.', who: 'Emma', portrait: P.emma },
                you('React how?'),
                { say: 'Loudly. Harold reacts loudly and I would rather he didn\u2019t.', who: 'Emma', portrait: P.emma },
                { say: 'It came off the strap somewhere in the woods behind the inn. Small, waxed cloth, Concord seal.', who: 'Emma', portrait: P.emma },
                { say: 'Find it and it never happened. Fifty Crowns and I owe you a favour that is worth more than fifty Crowns.', who: 'Emma', portrait: P.emma },
                { set: 'emma-quest' }
            ];
        }

        if (flags['emma-quest'] && flags['found-package'] && !flags['emma-quest-done']) {
            return [
                { narrate: 'You hand over a waxed-cloth bundle with one chewed corner.' },
                { say: 'That is \u2014 okay. Okay! That corner was always like that.', who: 'Emma', portrait: P.emma },
                { say: 'It was not always like that. Thank you.', who: 'Emma', portrait: P.emma },
                { narrate: 'She counts out coins, then adds a small roll of wire, tacks, and waxed thread from her own kit.' },
                { say: 'Crafting bits. Everyone on the road needs them and nobody ever has them.', who: 'Emma', portrait: P.emma },
                { say: 'And listen \u2014 anywhere I run, you can send word through me. Free. Forever. That\u2019s the real payment.', who: 'Emma', portrait: P.emma },
                { set: 'emma-quest-done' },
                { give: { crowns: 50, exp: 24 } }
            ];
        }

        if (flags['emma-quest'] && !flags['found-package']) {
            return [
                { say: 'Woods behind the inn. Waxed cloth, Concord seal. And Emma sent you, if anything asks.', who: 'Emma', portrait: P.emma },
                { say: 'Nothing should ask. That was a joke. Mostly.', who: 'Emma', portrait: P.emma }
            ];
        }

        return [
            { say: 'Rumour from up north: a whole village moved itself two miles east and nobody will say why.', who: 'Emma', portrait: P.emma },
            { say: 'Probably nonsense. It is always probably nonsense.', who: 'Emma', portrait: P.emma }
        ];
    },

    harold: flags => {
        if (!flags['met-harold']) {
            return [
                { narrate: 'A wide man in a flour-grey apron is restocking a shelf that does not need restocking.' },
                { say: 'Harold. I keep the store, the beds, and the peace, in that order.', who: 'Harold', portrait: P.harold },
                { say: 'Bandages, rope, lantern oil, whetstones, dried everything. If it keeps you alive on a road, I have it.', who: 'Harold', portrait: P.harold },
                { say: 'If it makes you interesting, talk to Selene. She is the one with the good coat.', who: 'Harold', portrait: P.harold },
                { narrate: 'He pushes a small oilcloth bundle across the counter without being asked.' },
                { say: 'Traveller\u2019s kit. First one is on the house because your face says first road.', who: 'Harold', portrait: P.harold },
                { set: 'met-harold' },
                { give: { crowns: 12, exp: 12 } }
            ];
        }
        return [
            { say: 'Lantern oil before rope. Everyone buys rope. Nobody buys oil until it is dark.', who: 'Harold', portrait: P.harold }
        ];
    },

    selene: flags => {
        if (!flags['met-selene']) {
            return [
                { narrate: 'A travelling merchant has a flat case open on the table. Inside, in fitted velvet, are pieces you do not recognise.' },
                { say: 'Selene. I buy strange chess pieces and sell them to people who deserve them.', who: 'Selene', portrait: P.selene },
                you('Those aren\u2019t standard forms.'),
                { say: 'No. They are not.', who: 'Selene', portrait: P.selene },
                { say: 'Standard armies win battles.', who: 'Selene', portrait: P.selene },
                { say: 'Strange armies win legends.', who: 'Selene', portrait: P.selene },
                { narrate: 'She closes the case before you finish looking, which is obviously deliberate.' },
                you('How much?'),
                { say: 'Not today. You are not licensed, you are not ranked, and you have eaten a whole loaf of Harold\u2019s bread in front of me.', who: 'Selene', portrait: P.selene },
                { say: 'Find me in Kingsreach. Bring a licence and a reputation and we will talk properly.', who: 'Selene', portrait: P.selene },
                { set: 'met-selene' },
                { give: { exp: 18 } },
                { journal: 'notes' }
            ];
        }
        return [
            { say: 'A Spearman is worth more than a knight in the right formation. Most people never build the formation.', who: 'Selene', portrait: P.selene },
            { say: 'Kingsreach. Licence. Reputation. In that order.', who: 'Selene', portrait: P.selene }
        ];
    },

    maria: flags => {
        if (!flags['gate-bread']) {
            return [
                { narrate: 'Maria has brought bread. Of course Maria has brought bread.' },
                { say: 'Four loaves. Two for the road, one for whoever you meet, one because you will forget to eat.', who: 'Maria', portrait: P.maria },
                you('Maria\u2014'),
                { say: 'Don\u2019t.', who: 'Maria', portrait: P.maria },
                { narrate: 'She holds it together admirably for a moment and then fusses with your bag strap instead.' },
                { say: 'Kingsreach bread is air and ambition. Write when you get tired of it.', who: 'Maria', portrait: P.maria },
                { set: 'gate-bread' },
                { give: { crowns: 6, exp: 10 } }
            ];
        }
        return [{ say: 'Go on. Standing here longer only makes it heavier.', who: 'Maria', portrait: P.maria }];
    },

    edgar: flags => {
        if (!flags['gate-blade']) {
            return [
                { narrate: 'Edgar has set a whetstone on the wall of the gate and is working the edge of your blade one-handed.' },
                { say: 'You were carrying this blunt. Down a road. Past bandits.', who: 'Edgar', portrait: P.edgar },
                you('How much?'),
                { say: 'Don\u2019t insult me at a gate.', who: 'Edgar', portrait: P.edgar },
                { narrate: 'He works in silence for a while. It takes longer than it needs to.' },
                { say: 'Magic wins battles. Steel keeps you alive long enough to use it. You remember that part.', who: 'Edgar', portrait: P.edgar },
                { say: 'Come back with both arms. That is the whole speech.', who: 'Edgar', portrait: P.edgar },
                { set: 'gate-blade' },
                { give: { exp: 12 } }
            ];
        }
        return [{ say: 'Edge holds for about three hundred miles. After that, find an honest smith and pay him properly.', who: 'Edgar', portrait: P.edgar }];
    },

    priest: flags => {
        if (!flags['gate-blessing']) {
            return [
                { narrate: 'The priest walks out to the gate without his stole, which is how you know it is not official.' },
                { say: 'I will not pretend to know what is ahead of you.', who: 'Priest', portrait: P.priest },
                { say: 'The river, the harvest, and the dead. Whitehaven only ever asks for three things.', who: 'Priest', portrait: P.priest },
                { say: 'Go safely. Come back changed. Both of those are allowed.', who: 'Priest', portrait: P.priest },
                { narrate: 'He touches your forehead with his thumb, briefly, and that is the entire blessing.' },
                { set: 'gate-blessing' },
                { give: { exp: 12 } }
            ];
        }
        return [{ say: 'The markers behind the chapel will keep. So will we.', who: 'Priest', portrait: P.priest }];
    },

    'child-a': () => [
        { say: 'Are you going to fight the Mad Grandmaster?', who: 'Child', portrait: P.child },
        { say: 'Owen says he\u2019s in a box under a mountain.', who: 'Child', portrait: P.child }
    ],

    'child-b': () => [
        { say: 'Bring me back a Kingsreach knight! A real one! Not a carved one!', who: 'Child', portrait: P.child },
        { narrate: 'You promise, which is how promises like that always start.' }
    ],

    'road-pilgrim': () => [
        { say: 'Nine shrines in eleven days. My feet have opinions about it.', who: 'Pilgrim', portrait: P.traveler },
        { say: 'Every one of them rebuilt after the Gambit. Every one of them slightly wrong.', who: 'Pilgrim', portrait: P.traveler }
    ],

    'road-patrol': () => [
        { say: 'Concord patrol. Writ, please.', who: 'Patrol', portrait: P.guard },
        { narrate: 'You show Elric\u2019s folded writ. The patrol reads two lines and hands it back.' },
        { say: 'Whitehaven seal. Long way from home.', who: 'Patrol', portrait: P.guard },
        { say: 'Road\u2019s clear to the bridge. After that it is somebody else\u2019s district.', who: 'Patrol', portrait: P.guard }
    ],

    'road-farmer': () => [
        { narrate: 'A farmer is moving a cart wheel with a slow, careful Pawn Step, one hand out flat.' },
        { say: 'Two squares a push. That is the whole of my Chess Arts and it has fed four children.', who: 'Farmer', portrait: P.worker },
        { say: 'Everyone wants Domains. Nobody wants to move a cart.', who: 'Farmer', portrait: P.worker }
    ],

    'road-refugee': () => [
        { say: 'Ellsmere. You will not have heard of it. Nobody has.', who: 'Refugee', portrait: P.traveler },
        { say: 'A man with a board came through and asked who the strongest player in the village was.', who: 'Refugee', portrait: P.traveler },
        { say: 'We did not have one. He seemed disappointed. We left the next morning anyway.', who: 'Refugee', portrait: P.traveler }
    ],

    'road-performer': () => [
        { narrate: 'A performer is playing the Gambit as a comic song, and the refugees three carts back are singing along.' },
        { say: 'Grief pays badly. Grief with a chorus pays for supper.', who: 'Performer', portrait: P.harper }
    ],

    'road-merchant': () => [
        { say: 'Wool north, salt south, and a great deal of standing about in between.', who: 'Merchant', portrait: P.harold },
        { say: 'Prices are up at the crossing. They are always up at the crossing.', who: 'Merchant', portrait: P.harold }
    ],

    'bridge-foreman': flags => {
        if (!flags['met-foreman']) {
            return [
                { narrate: 'Four workers are walking a stone beam across the gap. Nobody is touching it.' },
                { narrate: 'It moves two squares, stops, and settles \u2014 the same clean geometry you use to take a piece.' },
                { say: 'Rook Step. Straight lines, no lifting.', who: 'Foreman', portrait: P.worker },
                { say: 'Twelve of us can put a span back up in a season. Before the Gambit it took eighty men and a year.', who: 'Foreman', portrait: P.worker },
                you('Where did you learn it?'),
                { say: 'Army. Same as everyone my age.', who: 'Foreman', portrait: P.worker },
                { narrate: 'He says it flatly, and goes back to the beam.' },
                { set: 'met-foreman' },
                { give: { exp: 14 } }
            ];
        }
        return [{ say: 'Mind the planks. They are temporary in the way that things are temporary for eleven years.', who: 'Foreman', portrait: P.worker }];
    },

    'bridge-worker': () => [
        { say: 'They say the old span was cut by a Domain, not by weather.', who: 'Worker', portrait: P.worker },
        { say: 'They say a lot of things. I get paid either way.', who: 'Worker', portrait: P.worker }
    ],

    'rest-hunter': () => [
        { say: 'Wolves are early this year. Thin, too.', who: 'Hunter', portrait: P.traveler },
        { say: 'Something up in Ashwood is pushing them down to the road.', who: 'Hunter', portrait: P.traveler }
    ],

    'rest-carter': () => [
        { say: 'Nobody hauls through Ashwood. Nobody has for years.', who: 'Carter', portrait: P.worker },
        { say: 'Not haunted. Just \u2014 not worth it. Ask anyone and they will all say that, in exactly those words.', who: 'Carter', portrait: P.worker }
    ],

    'inn-harper': () => [
        { narrate: 'The fiddler is playing something old and unbothered while rain taps the windows.' },
        { say: 'Requests are a copper. Requests I actually know are two.', who: 'Fiddler', portrait: P.harper }
    ],

    'road-bandit': () => [{ battle: 'road-bandit' }],
    'woods-wolf': () => [{ battle: 'woods-wolf' }],
    'ash-pawn': () => [{ battle: 'ash-pawn' }],
    'ash-wolves': () => [{ battle: 'ash-wolves' }],
    'ash-labor': () => [{ battle: 'ash-labor' }],
    'ash-bandit': () => [{ battle: 'ash-bandit' }],
    'the-miner': () => [{ battle: 'the-miner' }],
    roland: () => [{ battle: 'roland' }]
};

/* ------------------------------------------------------------------ */
/* World objects                                                       */
/* ------------------------------------------------------------------ */

export const INTERACTIONS = {
    'enter-inn': () => [{ travel: { to: 'rest-interior', entrance: 'door' } }],

    /* -------------------------------------------------------- gate --- */

    'caravan-wagon': () => [
        { narrate: 'The Kingsreach caravan: four wagons, eleven people, and a mule with strong opinions.' },
        { narrate: 'Your bag is already on the second wagon. Someone has tied it down better than you did.' }
    ],

    'first-marker': () => [
        { narrate: 'MILE I \u2014 WHITEHAVEN. Cut deep, then worn shallow again by a century of hands.' },
        { narrate: 'You have walked past this stone your entire life. You have never once been on the far side of it.' }
    ],

    'kingsreach-marker': () => [
        { narrate: 'KINGSREACH \u2014 CITY LIMIT. The lettering is new enough that the edges still catch the light.' },
        { narrate: 'Behind you, Ashwood. Ahead, the valley. Between them, one hill and a decision you already made.' }
    ],

    'arrival-wagon': () => [
        { narrate: 'The caravan has stopped of its own accord. Even the mule is looking at the city.' },
        { narrate: 'Magnus is waiting further up the hill.' }
    ],

    /* -------------------------------------------------------- road --- */

    'mile-marker': (flags, state) => [
        { narrate: 'Another mile marker, same mason\u2019s mark as the last, laid before anyone alive was born.' },
        {
            narrate: state.flags['crossed-bridge']
                ? 'The count keeps going up. Kingsreach keeps not appearing.'
                : 'The numbers climb. Whitehaven is already several stones behind you.'
        }
    ],

    'road-sign': () => [
        { narrate: 'KINGSREACH \u2014 214 MILES. ASHWOOD \u2014 40. Below both, scratched by a knife: "TURN BACK", then, in a different hand, "no".' }
    ],

    'road-windmill': () => [
        { narrate: 'A windmill turning over a field that runs to the horizon. Somebody up there waves. You wave back.' },
        { narrate: 'Whitehaven had one mill. This valley has nine, and this is not a rich valley.' }
    ],

    'road-tower': () => [
        { narrate: 'An abandoned watchtower, roofless, its stair open to the sky. Birds have made the top floor theirs.' },
        { narrate: 'Two more stand further down the road, evenly spaced. Somebody once expected to need warning.' }
    ],

    'refugee-camp': () => [
        { narrate: 'Six tents off the verge, arranged in a neat square out of habit rather than fear.' },
        { narrate: 'The children here play a version of chess with river stones and no board. They are extremely serious about it.' }
    ],

    'merchant-wagon': () => [
        { narrate: 'A merchant\u2019s wagon, axle-deep in the verge, with three people arguing about whose fault that is.' },
        { narrate: 'A fourth quietly moves it with a Rook Step while they argue. Nobody notices.' }
    ],

    /* ------------------------------------------------------ bridge --- */

    'old-span': () => [
        { narrate: 'The original span lies in the gorge in three pieces, still recognisably an arch.' },
        { narrate: 'The break is too clean for weather. Nobody working here mentions that, and you decide not to either.' }
    ],

    'bridge-crane': () => [
        { narrate: 'A timber crane, rope-worn and repaired everywhere. It is being used to steady beams, not lift them.' },
        { narrate: 'The lifting is done by four people and a great deal of concentration.' }
    ],

    'crossing-works': () => [
        { narrate: 'Planks, rope, and pinned beams: the temporary crossing, eleven years temporary.' },
        { narrate: 'A tally board at the end counts spans completed along this road. It reads 34. The road has 51.' }
    ],

    'bridge-sign': () => [
        { narrate: 'ONE CART AT A TIME. NO RUNNING. THE RIVER IS FURTHER DOWN THAN IT LOOKS.' }
    ],

    /* --------------------------------------------------- the rest --- */

    'rest-fire': () => [
        { narrate: 'A cooking fire in the yard with a pot on it that nobody claims and everybody stirs.' }
    ],

    'rest-tent': () => [
        { narrate: 'A trader\u2019s tent, flap tied back. Salt, nails, boot leather, and a bowl of small carved pawns for children.' }
    ],

    'rest-sign': () => [
        { narrate: 'NORTH: THE CROSSING. SOUTH: ASHWOOD PASS. The southern arm has been unscrewed and rehung upside down.' }
    ],

    'rest-well': () => [
        { narrate: 'The coaching well. A hundred years of rope has cut grooves into the stone lip, deep enough to hold a finger.' }
    ],

    'inn-fire': () => [
        { narrate: 'A stone fireplace big enough to stand in, and beams overhead blackened by generations of smoke.' },
        { narrate: 'Rain taps the windows. Nine conversations are happening and none of them are about you.' }
    ],

    'inn-bar': () => [
        { narrate: 'The bar: ale, cider, hot water for those who ask, and a ledger of debts written in four hands.' }
    ],

    'harold-stock': () => [
        { narrate: 'Rope, lantern oil, bandage linen, tallow, dried apple, fish hooks, and a crate of whetstones.' },
        { narrate: 'Every price is chalked twice \u2014 once for locals, once for the road. The road price is lower. You ask. Harold shrugs.' }
    ],

    'inn-table': () => [
        { narrate: 'Hunters, mid-argument, using cutlery to represent a ridge line. The knife is losing.' }
    ],

    'selene-table': flags => [
        {
            narrate: flags['met-selene']
                ? 'Selene\u2019s case is closed and latched. She keeps one hand flat on the lid while she talks to you.'
                : 'A flat travelling case in fitted velvet. Whatever is in it is not standard issue.'
        }
    ],

    'inn-board': () => [
        { narrate: 'Notices: a lost dog, two escorts wanted, a warning about the southern road, and a Concord bulletin nobody has read.' },
        { narrate: 'The bulletin lists four names of interest. Three are crossed out. The fourth is torn away.' }
    ],

    'lost-package': flags => {
        if (!flags['found-package']) {
            return [
                { narrate: 'A waxed-cloth bundle with a Concord seal, half under a stump, one corner chewed.' },
                { narrate: 'You brush the pine needles off it and tuck it under your arm.' },
                { set: 'found-package' },
                { give: { exp: 12 } }
            ];
        }
        return [{ narrate: 'Nothing else out here but needles and quiet.' }];
    },

    /* ----------------------------------------------------- ashwood --- */

    'ashwood-bell': () => [
        { narrate: 'An old warning bell on a frame, swinging very slightly. There is no wind down here.' },
        { narrate: 'You steady it with one hand. When you let go, it starts again.' }
    ],

    'rusted-cart': () => [
        { narrate: 'A mine cart, still loaded, rusted onto rails that go into a tunnel and stop.' },
        { narrate: 'Full carts do not get abandoned. Full carts get emptied first. That is what a full cart means.' }
    ],

    'broken-crane': () => [
        { narrate: 'The lifting crane has been snapped at the boom \u2014 outward, away from the shaft.' },
        { narrate: 'Whatever did that was inside, pushing.' }
    ],

    'miner-camp': () => [
        { narrate: 'A camp still set up: bedrolls, a cold pot, boots paired neatly at the tent mouth.' },
        { narrate: 'People who flee take their boots. Nobody explains this to you and nobody has to.' }
    ],

    'mine-notice': flags => [
        { narrate: 'ASHWOOD COLLIERY \u2014 OPERATIONS SUSPENDED. Below it, the Concord seal, and a date four years after the Gambit.' },
        {
            narrate: flags['miner-defeated']
                ? 'Underneath, in chalk, in a shaking hand: "WE DID NOT FIND ORE." Nothing crossed it out.'
                : 'Underneath, in chalk, in a shaking hand, something has been scrubbed almost away.'
        }
    ],

    'mine-mouth': flags => {
        if (!flags['tunnel-open']) {
            return [
                { narrate: 'The main tunnel is packed to the roof with fallen rock. It was not shored badly. It was brought down deliberately.' },
                { narrate: 'The props are cut on the inside face. Someone sealed this from out here, in a hurry.' }
            ];
        }
        return [
            { narrate: 'Where the foreman\u2019s barricade stood, the rubble has shifted. A gap runs back into the dark, just wide enough.' },
            { narrate: 'Cold air comes out of it steadily, at the same temperature, as though it is being supplied.' }
        ];
    },

    'black-board': flags => {
        if (!flags['touched-black-board']) {
            return [
                { narrate: 'The chamber is dry, square, and perfectly clean. No dust. No damp. No tool marks on the walls.' },
                { narrate: 'A chessboard is carved into a single slab of black stone in the floor. Sixty-four squares, cut to a tolerance you could not match with a year and a good chisel.' },
                { narrate: 'There are no pieces. There is no altar, no inscription, no treasure, and no door but the one you came through.' },
                { narrate: 'You put your palm flat on it.' },
                { narrate: 'Nothing happens.' },
                { say: 'We should go.', who: 'Magnus', portrait: P.magnus },
                { narrate: 'He says it quietly, from the doorway, and he does not come in.' },
                { set: 'touched-black-board' },
                { give: { exp: 30 } }
            ];
        }
        return [
            { narrate: 'Sixty-four squares of black stone. Still clean. Still nothing.' },
            { narrate: 'You find you are counting them again anyway.' }
        ];
    }
};

/* ------------------------------------------------------------------ */
/* Arrival beats                                                       */
/* ------------------------------------------------------------------ */

export const MAP_SCRIPTS = {
    'whitehaven-gate': flags => (flags['gate-arrival'] ? [] : [
        { narrate: 'Half the town has found a reason to be at the south gate this morning.' },
        { narrate: 'Nobody is making a fuss. Everybody is here.' },
        { set: 'gate-arrival' }
    ]),

    'kings-road': (flags, state) => {
        if (!flags['road-arrival']) {
            return [
                { narrate: 'The King\u2019s Road is four wagons wide and older than the Concord that maintains it.' },
                { narrate: 'Wheat to the horizon on both sides. Mile markers every mile, exactly. Somebody, once, was extremely serious about this road.' },
                { say: 'Dozens of settlements on this stretch alone. Most people will never leave the one they were born in.', who: 'Magnus', portrait: P.magnus },
                { say: 'You already have. Try to notice it while it is still strange.', who: 'Magnus', portrait: P.magnus },
                { set: 'road-arrival' },
                { give: { exp: 12 } }
            ];
        }
        if (state.flags['crossed-bridge']) return [];
        return [];
    },

    'broken-bridge': flags => (flags['reached-bridge'] ? [] : [
        { narrate: 'The road ends in air.' },
        { narrate: 'A stone bridge crossed this gorge for four hundred years. Two of its arches are in the river now.' },
        { narrate: 'A temporary wooden crossing has been pinned across the gap, and a crew is at work on the permanent one.' },
        { set: 'reached-bridge' }
    ]),

    'wayfarers-rest': flags => {
        if (!flags['crossed-bridge']) {
            return [
                { narrate: 'You cross one cart at a time, the way the sign says, and the planks talk the whole way.' },
                { narrate: 'By late afternoon there is an inn: stone below, timber above, lamps already lit against the rain.' },
                { set: 'crossed-bridge' },
                { give: { exp: 16 } }
            ];
        }
        return [];
    },

    'rest-interior': flags => (flags['entered-inn'] ? [] : [
        { narrate: 'Heat, noise, wet wool, and the smell of a fire that has not gone out in a century.' },
        { narrate: 'A fiddler in the corner. Hunters arguing. Merchants negotiating. Rain on the windows.' },
        { narrate: 'Nobody looks up when you come in. It is the first time in weeks that has felt like a kindness.' },
        { set: 'entered-inn' },
        { give: { exp: 10 } }
    ]),

    'kingsreach-approach': flags => (flags['reached-overlook'] ? [] : [
        { narrate: 'The pass lets you out onto a hill in the late afternoon, and the caravan stops without anyone calling a halt.' },
        { narrate: 'Magnus is already ahead, at the crest. The valley beyond him is all light and stone.' },
        { set: 'reached-overlook' },
        { give: { exp: 12 } }
    ]),

    'ashwood-pass': flags => (flags['entered-ashwood'] ? [] : [
        { narrate: 'The evergreens close over the track within fifty paces and the temperature drops with them.' },
        { narrate: 'Mist rolls between the trunks at knee height. Somewhere above, a warning bell moves without wind.' },
        { say: 'Stay on the track. Do not take anything.', who: 'Magnus', portrait: P.magnus },
        { narrate: 'It is the first order he has given you.' },
        { set: 'entered-ashwood' }
    ]),

    'ashwood-chamber': flags => (flags['touched-black-board'] ? [] : [
        { narrate: 'The gap runs twenty feet and opens into a room that was not cut by miners.' }
    ])
};

/* ------------------------------------------------------------------ */
/* Codex                                                               */
/* ------------------------------------------------------------------ */

export const CODEX = [
    {
        id: 'kingsreach', title: 'Kingsreach',
        body: 'A regional city of the Grand Concord, built across a river valley two hundred miles south of Whitehaven. Licences are issued there, and the Concord keeps a training hall. Emma claims it is smaller in winter.',
        requires: 'chapter-2-open'
    },
    {
        id: 'licence', title: 'The Chess Licence',
        body: 'Concord cities require a licence to practise the Arts publicly, and a second endorsement to use a Domain at all. Unlicensed practitioners are not usually arrested. They are usually watched.',
        requires: 'chapter-2-open'
    },
    {
        id: 'magnus', title: 'Magnus Carlsen',
        body: 'Among the most respected Chessmasters alive, and the calmest person you have met. He asks questions instead of giving answers, treats stable hands the way he treats captains, and has never once mentioned his own record. Captain Elric does not trust him. Captain Elric has not said why.',
        requires: 'chapter-2-open'
    },
    {
        id: 'elric', title: 'Captain Elric',
        body: 'Commander of the Whitehaven guard and an old friend of your father. Distrusts legends on principle: in his experience they turn up exactly when the trouble does. Gave you a travel writ anyway.',
        requires: 'met-elric'
    },
    {
        id: 'emma', title: 'Emma',
        body: 'Courier, second class, on the Whitehaven-Kingsreach run. Talks quickly, knows every settlement on the road, and collects rumours the way other people collect debts. Says she can carry word for you anywhere she runs.',
        requires: 'met-emma'
    },
    {
        id: 'selene', title: 'Selene',
        body: 'A travelling merchant who buys unusual chess pieces between kingdoms. She carries forms you have never seen and would not sell you one \u2014 not yet. "Standard armies win battles. Strange armies win legends."',
        requires: 'met-selene'
    },
    {
        id: 'rebuilding', title: 'After the Gambit',
        body: 'The Broken Bridge is one of fifty-one spans on this road; thirty-four have been rebuilt. Work crews use basic Chess Arts as ordinary labour. Nearly every worker over thirty-five learned them in an army.',
        requires: 'met-foreman'
    },
    {
        id: 'ashwood', title: 'Ashwood Colliery',
        body: 'Suspended four years after the Gambit, undamaged. The carts were left loaded, the camps left standing, the boots left paired at the tent mouths. Nobody in the region will say what emptied it, and everybody phrases their refusal the same way.',
        requires: 'entered-ashwood'
    },
    {
        id: 'chamber', title: 'The Sealed Chamber',
        body: 'A dry, square room behind a deliberately collapsed tunnel, containing one chessboard cut into black stone and nothing else. No dust, no tool marks, no second door. Touching it does nothing. Magnus would not step inside.',
        requires: 'touched-black-board'
    },
    {
        id: 'roland', title: 'Roland, the Ashwood Bishop',
        body: 'A lesser follower of Anatoly: composed, charming, entirely certain. He believes the King\u2019s return will leave only the strongest standing, and treats that as a matter of record-keeping rather than cruelty. He knew he would lose and played anyway.',
        requires: 'roland-defeated'
    }
];
