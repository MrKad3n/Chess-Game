/**
 * Act I, Chapter 3 — The Academy of Kingsreach.
 *
 * Content only; the beat vocabulary is documented in ./chapter1.js, plus two
 * beats this chapter introduces:
 *
 *   { revealTechniques: true }        the lesson that unseals recorded formations
 *   { grantDomain: DOMAIN_TYPES.X }   the Academy issuing a Domain Expansion
 *
 * The chapter argues one thing from four directions: material is the cheapest
 * kind of strength. Every lesson takes something away from the player — their
 * formations are illegible, their Domain loses anyway, their partner needs
 * protecting, their victory condition is merely surviving.
 */

import { DOMAIN_TYPES } from '../engine/constants.js';
import { SPECIAL_PIECE_TYPES } from '../engine/special-pieces.js';

export const CHAPTER = Object.freeze({
    id: 'chapter-3',
    act: 'Act I',
    title: 'The Academy of Kingsreach',
    startMap: 'kingsreach-city',
    startEntrance: 'from-hill'
});

export const STAGES = [
    {
        id: 'arrival',
        objective: 'Follow Magnus through Kingsreach to the Royal Academy of the Chess Arts.',
        done: flags => flags['registered-student']
    },
    {
        id: 'lesson-1',
        objective: 'Lesson one: meet Magnus in the Combat Arena and learn what Techniques are.',
        done: flags => flags['lesson-1-done']
    },
    {
        id: 'lesson-2',
        objective: 'Lesson two: hear Professor Voss in the Domain Garden, then face Magnus in the arena.',
        done: flags => flags['lesson-2-done']
    },
    {
        id: 'lesson-3',
        objective: 'Lesson three: partner with Lucas against two senior students.',
        done: flags => flags['lesson-3-done']
    },
    {
        id: 'lesson-4',
        objective: "Lesson four: survive ten turns alone against Voss's chosen pair.",
        done: flags => flags['lesson-4-done']
    },
    {
        id: 'festival',
        objective: 'The Demonstration Festival is open in Kingsreach. Take the afternoon.',
        done: flags => flags['festival-climax']
    },
    {
        id: 'climax',
        objective: 'A Concord messenger is waiting in the Combat Arena.',
        done: flags => flags['expedition-ready']
    },
    {
        id: 'complete',
        objective: 'Chapter 3 complete. Kingsreach stays open — the Academy is yours to wander.',
        done: () => false
    }
];

const P = {
    player: 'portrait-player',
    magnus: 'portrait-magnus',
    helena: 'portrait-helena',
    lucas: 'portrait-lucas',
    aria: 'portrait-aria',
    gideon: 'portrait-gideon',
    rowan: 'portrait-rowan',
    iris: 'portrait-iris',
    selene: 'portrait-selene',
    student: 'portrait-student',
    messenger: 'portrait-messenger',
    guard: 'portrait-guard',
    construct: 'portrait-construct',
    bandit: 'portrait-bandit',
    emma: 'portrait-emma'
};

const you = text => ({ say: text, who: 'You', portrait: P.player });
const magnus = text => ({ say: text, who: 'Magnus', portrait: P.magnus });
const voss = text => ({ say: text, who: 'Professor Voss', portrait: P.helena });
const lucas = text => ({ say: text, who: 'Lucas', portrait: P.lucas });
const aria = text => ({ say: text, who: 'Aria', portrait: P.aria });
const gideon = text => ({ say: text, who: 'Brother Gideon', portrait: P.gideon });

/* ------------------------------------------------------------------ */
/* Cutscenes                                                           */
/* ------------------------------------------------------------------ */

export const CUTSCENES = {
    'chapter-3-open': [
        { scene: 'scene-kingsreach' },
        { narrate: 'You come down off the hill in the last of the light, and Kingsreach takes you the way a river takes a stone.' },
        { narrate: 'Four gates. Six bridges. A market street so long you cannot see both ends of it at once. Somebody is selling fried bread; somebody else is arguing about barley futures in three languages.' },
        magnus('Stay on my left and do not stop walking. If you stop walking here, you become furniture.'),
        { narrate: 'A pair of Concord wardens salute him without being asked. He does not appear to notice, which tells you something.' },
        you('They know you.'),
        magnus('They know the coat.'),
        magnus('Tomorrow they will know your face too, and you will like that less than you expect.'),
        { narrate: 'At the north end of the avenue the city stops pretending to be a city. Limestone walls run up out of the rooftops, blue banners hanging in rows, and behind them: towers, halls, a bell.' },
        magnus('The Royal Academy of the Chess Arts. Practitioners come here from thirty kingdoms and most of them go home again humbler.'),
        magnus('You are going to be registered as a provisional student. You will be examined, insulted, and taught. In roughly that order.'),
        { set: 'chapter-3-open' },
        { set: 'magnus-escort' },
        { narrate: 'The avenue north leads to the Academy gates. Magnus falls into step beside you.' },
        { travel: { to: 'kingsreach-city', entrance: 'from-hill' } }
    ],

    'academy-registration': [
        { scene: 'scene-academy-gates' },
        { narrate: 'The Grand Courtyard is the size of Whitehaven\u2019s entire market square and about four times as loud.' },
        { narrate: 'Students spar on flagstones worn into shallow bowls by two centuries of feet. Piece constructs clatter through drills under bronze statues of people who almost certainly deserved them.' },
        { narrate: 'A clerk takes your name twice, spells it wrong twice, and hands you a crest on a blue cord.' },
        { say: 'Provisional. Do not lose it. Do not sell it. Do not enchant it.', who: 'Academy Clerk', portrait: P.guard },
        you('Provisional means what, exactly?'),
        magnus('It means the Academy has not decided whether you are a student or an incident.'),
        { narrate: 'A woman in an ultramarine coat crosses the courtyard on a line that suggests the crowd is her subordinate.' },
        voss('So this is the one from Whitehaven.'),
        voss('Professor Helena Voss. Battlefield Theory. You will be in my hall three mornings out of five.'),
        you('Magnus said I would be taught properly.'),
        voss('Magnus says a great many things. Some of them are even scheduled.'),
        { narrate: 'She studies you the way Edgar used to study a bad weld \u2014 not unkindly, but with a very specific list.' },
        voss('You have never had a lesson in your life and you have beaten two Domain users. Do you know what that tells me?'),
        you('That I am talented?'),
        voss('That you are lucky, and that luck is a resource you have been spending without counting.'),
        voss('Talent wins tournaments. Discipline survives wars.'),
        magnus('She is right. She is also enjoying it.'),
        { narrate: 'Behind them the Academy is stringing banners across the avenue. Something is being prepared on a scale that suggests nobles.' },
        voss('The Kingsreach Demonstration Festival. Eleven days. Nobles, generals, merchants, and every child in the district who can climb a wall.'),
        voss('Magnus has entered you in it. Against my recorded objection.'),
        magnus('Noted, as always, and overruled.'),
        { set: 'registered-student' },
        { set: 'selene-moved-in' },
        { set: 'lesson-1-open' },
        { give: { crowns: 40, exp: 30 } },
        { narrate: 'Your quarters are in the dormitories on the east side. Magnus will be in the Combat Arena when you are ready to begin.' }
    ],

    'lesson-one-brief': [
        { narrate: 'The arena floor is stone that has been re-cut so many times it reads like a sanded scar.' },
        magnus('You have watched two men fold their armies into shapes and change the whole board with it.'),
        magnus('You could not read either shape. That is not a failure of talent. Nobody is born literate.'),
        you('Elias moved his pawns four squares at once.'),
        magnus('He did. And you have been carrying the memory of it around unread, like a letter in a language you do not speak.'),
        magnus('Pieces define what you can bring.'),
        magnus('Techniques define how you fight.'),
        { narrate: 'He sets six pieces on the demonstration board without looking at his hands.' },
        magnus('A Technique is a formation your king stands inside. Hold the shape, and the board obeys you once.'),
        magnus('Four rules. Your king must not stand on the rim. The shape must be exact. Casting spends your turn. And while the shape holds, you may cast again.'),
        you('That is all?'),
        magnus('That is all, and it is why half the Concord is afraid of the other half.'),
        { revealTechniques: true },
        { narrate: 'Something settles into place. The shapes you have been on the receiving end of stop being shapes and become sentences.' },
        { journal: 'manual' }
    ],

    'lesson-two-brief': [
        { scene: 'scene-domain-garden' },
        { narrate: 'The Domain Garden is older than the walls around it: nine stone boards set into moss, and a barrier stone at the head of the path with the carving worn to suggestion.' },
        voss('Domains cannot be opened inside Kingsreach. The Concord banned it after the third time a Domain took a street with it.'),
        voss('This garden is the exception. The barrier stones hold whatever you open here inside the hedge. Mostly.'),
        you('Mostly.'),
        voss('Read the plaques by the west wall sometime.'),
        { narrate: 'She walks the row of boards and stops at the one with the deepest wear.' },
        voss('A Domain is not a spell. It is an argument with the battlefield about what the battlefield is.'),
        voss('Most students never open one. Of those who do, most open one they cannot close.'),
        voss('So the Academy teaches control before power. Which means you will be given a Domain today and beaten with it immediately.'),
        you('Given one.'),
        voss('Endless Battlefield. The gentlest of the six and the easiest to survive owning.'),
        { narrate: 'She presses her palm flat on the stone board. The air over it thickens, and for a moment the nine boards are one board, and it is very much larger than the garden.' },
        { grantDomain: DOMAIN_TYPES.BATTLEFIELD, toast: 'Endless Battlefield granted' },
        voss('It expands the field by two squares on every side. More room, more lines, more ways to be wrong.'),
        voss('Magnus is waiting in the arena. He will open his and take yours apart with it.'),
        you('That seems like the opposite of a lesson.'),
        voss('It is the entire lesson.'),
        { set: 'lesson-2-open' },
        { give: { exp: 40 } }
    ],

    'magnus-consequences': [
        { narrate: 'The Domain closes the way a held breath ends.' },
        magnus('Well. That was expensive for both of us.'),
        magnus('A Domain does not guarantee victory.'),
        magnus('It guarantees consequences.'),
        { narrate: 'He sits down on the edge of the demonstration board, which you have never seen him do.' },
        magnus('Every Domain you open tells the whole field what you are. Mine tells them I intend to be somewhere they cannot reach.'),
        magnus('Yours tells them you want space. Anyone patient will simply take the space back from you two squares at a time.'),
        you('Then why give it to me at all?'),
        magnus('Because a poor Chessmaster blames his army. A great one masters the battlefield.'),
        magnus('You cannot master a battlefield you have never been allowed to touch.'),
        { set: 'lesson-2-done' },
        { set: 'lesson-3-open' },
        { give: { exp: 60 } },
        { narrate: 'Lucas will be on the arena floor tomorrow. Voss has paired you.' }
    ],

    'lesson-three-brief': [
        lucas('Right. Right. Okay. So I have written out four contingencies and I want to walk you through all of them\u2014'),
        you('How long is that list?'),
        lucas('Fourteen items, but three of them are just \u201Cdo not panic\u201D in different words.'),
        { narrate: 'Lucas Ferrow is a head shorter than you and carries himself like a man expecting weather.' },
        lucas('Look, I am genuinely good at exactly one thing, and it is not attacking. Put me on your flank and nothing gets through it.'),
        voss('Two seats to a side. You share a board and you share consequences.'),
        voss('Coordinated movement. Protecting an ally who cannot protect himself. If your partner dies, you are simply outnumbered, and outnumbered is how most Chessmasters actually die.'),
        lucas('That is a great pep talk, Professor. Really warming.')
    ],

    'lesson-three-after': [
        { narrate: 'The seniors shake hands with the professional stiffness of people who expected a shorter afternoon.' },
        lucas('We won. We actually\u2014 I did not lose a single piece on the left. Not one.'),
        you('You held the flank.'),
        lucas('I held the flank!'),
        { narrate: 'He looks like he is going to say something else and then just laughs at the floor.' },
        voss('Adequate. Your partner covered ground you left open twice and you did not thank him either time.'),
        magnus('She means well.'),
        voss('I mean precisely.'),
        { set: 'lesson-3-done' },
        { set: 'lesson-4-open' },
        { give: { crowns: 60, exp: 70 } },
        { narrate: 'Voss is already writing tomorrow\u2019s pairing. It has one name on your side of the page.' }
    ],

    'lesson-four-brief': [
        voss('Two experienced students. One of you.'),
        you('That is not a duel.'),
        voss('No. It is a Tuesday on the border.'),
        voss('You are not required to win. You are required to still be on the board in ten turns.'),
        voss('Withdraw, trade badly on purpose, give up the centre, run. I do not care what it costs you. I care that it costs them time.'),
        { narrate: 'The pair take opposite corners and do not speak to each other, which is worse than if they had.' }
    ],

    'lesson-four-after': [
        { narrate: 'The bell rings on the tenth turn. Your army is a ruin and your king is standing.' },
        voss('Ten turns. Recorded.'),
        { narrate: 'She writes something short, closes the ledger, and leaves without another word, which from Helena Voss is close to a parade.' },
        magnus('Do you know what you just did?'),
        you('Lost slowly.'),
        magnus('Knowing when not to lose is a skill.'),
        magnus('Half the Chessmasters in the field are alive because somebody, somewhere, chose to be boring for nine turns.'),
        { narrate: 'Outside, the avenue has filled with scaffolding and bunting overnight. The Festival opens at the noon bell.' },
        { set: 'lesson-4-done' },
        { set: 'festival-open' },
        { set: 'magnus-escort' },
        { give: { crowns: 80, exp: 90 } }
    ],

    'festival-opens': [
        { scene: 'scene-festival-night' },
        { narrate: 'The Kingsreach Demonstration Festival takes the whole avenue and most of the plaza.' },
        { narrate: 'Speed trials on one side, puzzle boards on the other, a piece parade at every bell, and food vendors filling the gaps with smoke and noise.' },
        { narrate: 'Nobles watch from balconies with paid seats. Generals watch from the ground for free, which tells you which group is actually shopping.' },
        magnus('Eat something. Lose money on the speed trials. Let somebody sketch you.'),
        you('You are ordering me to have an afternoon.'),
        magnus('I am ordering you to remember one, later.'),
        { set: 'festival-seen' },
        { give: { exp: 30 } }
    ],

    'festival-climax': [
        { scene: 'scene-academy-arena' },
        { narrate: 'The last demonstration of the festival is a four-board exhibition, and it is going beautifully until the arena doors open the wrong way.' },
        { narrate: 'A Concord messenger comes through them at a dead run, still in road mud, and does not wait to be announced.' },
        { say: 'Ravensmoor has gone quiet.', who: 'Concord Messenger', portrait: P.messenger },
        { say: 'Border village, eleven days\u2019 ride. No signal fires, no couriers, no market traffic for six days.', who: 'Concord Messenger', portrait: P.messenger },
        { say: 'Three licensed Chessmasters were sent in. Then two more after them.', who: 'Concord Messenger', portrait: P.messenger },
        { say: 'All five are missing. Every one.', who: 'Concord Messenger', portrait: P.messenger },
        { narrate: 'The arena does the thing crowds do when they all decide at once to be quiet.' },
        voss('Five. In sequence. Somebody was watching the road and taking them as they arrived.'),
        magnus('Yes.'),
        { narrate: 'The Academy assembles teams inside the hour. Names go up on a slate in chalk, which strikes you as a strange way to spend people.' },
        magnus('I am going. And I am taking the provisional student.'),
        voss('Absolutely not.'),
        voss('They are not ready.'),
        magnus('They never will be.'),
        { narrate: 'Voss does not raise her voice. That is somehow the loudest part of it.' },
        voss('That is a sentence people say at funerals, Magnus.'),
        magnus('It is a sentence I said at mine.'),
        { narrate: 'The argument ends the way arguments end when one person has already packed.' },
        voss('Temporary field authorization. Exceptional performance, four lessons, one recorded survival trial. It is legal. It is not wise.'),
        voss('You will keep the crest visible and you will do exactly what he says.'),
        you('And if he is wrong?'),
        voss('Then you will be the only person there who noticed.'),
        { set: 'festival-climax' },
        { set: 'expedition-ready' },
        { give: { crowns: 100, exp: 80 } }
    ],

    'expedition-departs': [
        { scene: 'scene-expedition-rain' },
        { narrate: 'The expedition leaves at night, because the Concord has learned that daylight departures draw crowds and crowds draw questions.' },
        { narrate: 'Rain starts as the caravan forms up: four wagons, nine Chessmasters, a Concord banner nobody bothers to unroll.' },
        { narrate: 'Lucas presses a folded paper into your hand. It is the contingency list. He has added a fifteenth item and underlined it twice.' },
        lucas('Come back and tell me which ones were stupid.'),
        { narrate: 'Aria watches from the gatehouse steps and does not wave, but she is there, in the rain, at that hour.' },
        aria('Do not embarrass the Academy.'),
        aria('...Or die. Either one reflects badly on us.'),
        { narrate: 'The gates open. The city noise drops away behind the wall in one step, the way it always does.' },
        magnus('Sleep in the wagon while the road is good. It stops being good on the fourth day.'),
        { narrate: 'Behind you, Kingsreach glows in the rain, a whole lit valley of people who are going to have an ordinary week.' }
    ],

    'gideon-epilogue': [
        { scene: 'scene-gideon-tower' },
        { narrate: 'The highest tower of the Academy has one lamp burning in it.' },
        { narrate: 'Brother Gideon stands at the window with his hands behind his back, watching the caravan lights crawl east into the mountains until the rain closes over them.' },
        { narrate: 'On the reading stand behind him lies a book that is not in the Archive catalogue.' },
        { narrate: 'The open page bears a faded illustration: a vortex, wide as a sky, closing around a broken chessboard. Pieces caught in the spiral, mid-fall, all of them the same colour.' },
        { narrate: 'The title has been torn away. Three words remain legible.' },
        { narrate: '\u201C...The Infinite Checkmate...\u201D' },
        gideon('Some doors should remain closed.'),
        { narrate: 'He shuts the book before anyone else can come up the stair, and puts out the lamp.' },
        { narrate: 'Nobody in the caravan sees any of this.' },
        { set: 'chapter-3-complete' },
        { narrate: 'End of Act I, Chapter 3.' }
    ],

    'statue-wakes': [
        { narrate: 'The knight statue on the east plinth has been cracked across the shoulder since before the Academy was chartered.' },
        { narrate: 'You touch the plinth. The crack keeps going.' },
        { narrate: 'Two centuries of moss comes off in one sheet, and the statue puts a hand down on the flagstones to take its own weight.' },
        { say: 'ORDERS.', who: 'The Statue', portrait: P.construct },
        { say: 'ORDERS. NAME. RANK. ORDERS.', who: 'The Statue', portrait: P.construct },
        { set: 'statue-woken' }
    ],

    'scrolls-returned': [
        { say: 'Six scrolls. Six. Out of a cage I locked myself.', who: 'Iris', portrait: P.iris },
        { narrate: 'Iris flattens the recovered pages with the heel of her hand, one at a time, and reads the seals before she looks at you.' },
        { say: 'Two of these were sealed by the Archive in the year of the Gambit. They should not be copyable at all.', who: 'Iris', portrait: P.iris },
        { say: 'Somebody outside the Academy is collecting Techniques. Which is fine. Which is normal. Which I am going to think about all night.', who: 'Iris', portrait: P.iris },
        { set: 'scrolls-recovered' },
        { give: { crowns: 90, exp: 60 } }
    ]
};

/* ------------------------------------------------------------------ */
/* Battles                                                             */
/*                                                                     */
/* Standard duels use absolute board rows (foe back rank 0, pawns 1),  */
/* exactly like chapters 1 and 2. Team battles (allies/foes arrays)     */
/* author every seat in local coordinates instead: row 0 is that seat's */
/* own back rank, row 1 their pawns, columns 0-7 their own eight files. */
/* The engine translates each seat into its lane on the wide board.     */
/* ------------------------------------------------------------------ */

const back = (types, row) => types
    .map((type, col) => (type ? { row, col, type } : null))
    .filter(Boolean);

const pawns = (cols, row, type = 'pawn') => cols.map(col => ({ row, col, type }));

/*
 * The hero should reach the Academy around rank 6-8, so an 18-22 point army.
 * Lessons sit at or under that line except Magnus, who is deliberately over it:
 * losing to him is the scripted outcome and the script survives a win.
 */
export const BATTLES = {
    'training-lucas': {
        name: 'Lucas Ferrow',
        portrait: P.lucas,
        blurb: 'First-year. Defensive specialist. Overthinks everything.',
        exp: 70,
        // 18 points, arranged as a wall rather than a threat.
        army: [
            ...back([null, 'knight', 'bishop', 'king', null, 'bishop', 'knight', null], 0),
            ...pawns([1, 2, 3, 4, 5, 6], 1)
        ],
        before: [
            lucas('Okay so \u2014 fair warning \u2014 I am going to be very boring at you.'),
            you('Boring how?'),
            lucas('Structurally boring. Nothing you do on the left will work and I want you to know that in advance so you do not waste time.'),
            magnus('Try a formation. You can read them now. Reading is not the same as using.')
        ],
        after: [
            lucas('That was the shape. You built the shape while I was setting up my second wall.'),
            lucas('I hate that. I am writing that down.'),
            magnus('Good. Now unlearn the habit of casting the moment you can.'),
            magnus('A Technique spends a turn. A wasted Technique is a gift.'),
            { set: 'lesson-1-done' },
            { set: 'magnus-escort' },
            { give: { crowns: 40, exp: 30 } },
            { narrate: 'Professor Voss is expected in the Domain Garden at the fourth bell.' }
        ],
        loss: [
            lucas('Oh. Oh no, I am so sorry, I did not mean to actually\u2014'),
            magnus('He absolutely meant to.'),
            magnus('Again. Hold the shape longer before you spend it.')
        ]
    },

    'magnus-lesson': {
        name: 'Magnus',
        portrait: P.magnus,
        blurb: 'Your teacher, demonstrating what a Domain actually costs.',
        domains: true,
        domain: DOMAIN_TYPES.BATTLEFIELD,
        techniques: ['march-endless-legion', 'dragons-horizon'],
        exp: 120,
        // 38 points, and the formations are pre-built: king on rank 1 with
        // pawns on all four sides and both Dragons on the back diagonals.
        army: [
            { row: 0, col: 0, type: 'rook' },
            { row: 0, col: 3, type: SPECIAL_PIECE_TYPES.DRAGON },
            { row: 0, col: 4, type: 'pawn' },
            { row: 0, col: 5, type: SPECIAL_PIECE_TYPES.DRAGON },
            { row: 0, col: 7, type: 'rook' },
            { row: 1, col: 2, type: 'bishop' },
            { row: 1, col: 3, type: 'pawn' },
            { row: 1, col: 4, type: 'king' },
            { row: 1, col: 5, type: 'pawn' },
            { row: 1, col: 6, type: 'bishop' },
            ...pawns([2, 4, 6], 2)
        ],
        before: [
            magnus('Open yours first. I want you to feel the room before I take it.'),
            you('You are going to win.'),
            magnus('Almost certainly. That is not the interesting part of this afternoon.'),
            { narrate: 'He does not settle into a stance. He simply stops being casual, and the difference is considerable.' }
        ],
        after: [
            { narrate: 'Magnus looks at the board for a long moment, and then at you, and then laughs once — a short, surprised sound.' },
            magnus('Well. That will be in the Academy gossip by supper.'),
            magnus('Do not take the wrong lesson from it. You won because I let a Domain do my thinking for four turns.'),
            { cutscene: 'magnus-consequences' }
        ],
        loss: [
            { narrate: 'Endless Battlefield gives him the same two squares it gave you, and he uses them like a man who has read the room a hundred times.' },
            magnus('There. Now the lesson can start.'),
            { cutscene: 'magnus-consequences' }
        ]
    },

    'senior-pair': {
        name: 'Senior Pair',
        portrait: P.student,
        blurb: 'Two third-years who have done this exercise forty times.',
        exp: 140,
        allies: [
            {
                id: 'lucas',
                name: 'Lucas Ferrow',
                // 18 points of stubborn geometry.
                army: [
                    ...back([null, 'knight', 'bishop', 'king', null, SPECIAL_PIECE_TYPES.SENTINEL, 'knight', null], 0),
                    ...pawns([1, 2, 3, 4, 5, 6], 1)
                ]
            }
        ],
        foes: [
            {
                id: 'senior-a',
                name: 'Senior Hale',
                // 16 points.
                army: [
                    ...back(['rook', null, 'bishop', 'king', null, 'bishop', null, null], 0),
                    ...pawns([2, 3, 4, 5, 6], 1)
                ]
            },
            {
                id: 'senior-b',
                name: 'Senior Ferris',
                // 16 points.
                army: [
                    ...back([null, 'knight', null, 'king', null, 'knight', 'rook', null], 0),
                    ...pawns([1, 2, 3, 4, 5], 1)
                ]
            }
        ],
        before: [
            { say: 'Provisional and a first-year. Voss is being funny.', who: 'Senior Hale', portrait: P.student },
            lucas('She is not, actually. She never is. That is what makes her frightening.'),
            { narrate: 'Four seats, one board, two banners. Your pieces and Lucas\u2019s share a colour and nothing else.' },
            lucas('Left side is mine. Do not help me. Genuinely, do not, you will get in the way.')
        ],
        after: [{ cutscene: 'lesson-three-after' }],
        loss: [
            lucas('That was my fault. Turn nine. I over-defended a square nobody wanted.'),
            voss('It was turn seven, and it was both of you. Again tomorrow.')
        ]
    },

    'survival-trial': {
        name: "Voss's Chosen Pair",
        portrait: P.helena,
        blurb: 'Survive ten of your own turns. Winning is not required.',
        exp: 160,
        survivalTurns: 10,
        foes: [
            {
                id: 'veteran-a',
                name: 'Adept Corrin',
                // 21 points.
                army: [
                    ...back(['rook', 'knight', 'bishop', 'king', null, 'bishop', 'knight', null], 0),
                    ...pawns([2, 3, 4, 5, 6], 1)
                ]
            },
            {
                id: 'veteran-b',
                name: 'Adept Vale',
                // 21 points.
                army: [
                    ...back([null, 'knight', 'bishop', 'king', null, 'bishop', 'knight', 'rook'], 0),
                    ...pawns([1, 2, 3, 4, 5], 1)
                ]
            }
        ],
        before: [{ cutscene: 'lesson-four-brief' }],
        after: [{ cutscene: 'lesson-four-after' }],
        loss: [
            { narrate: 'Your king falls on the seventh turn, or the eighth, or whichever one you were being brave on.' },
            voss('Bravery. How useful.'),
            voss('Again. And this time try to be a disappointment for the full ten.')
        ]
    },

    'aria-duel': {
        name: 'Aria Deveraux',
        portrait: P.aria,
        blurb: 'Ranked fourth in her year and extremely aware of it.',
        techniques: ['march-endless-legion'],
        exp: 150,
        // 30 points; her king sits on rank 1 inside a pawn cross on purpose.
        army: [
            { row: 0, col: 0, type: 'rook' },
            { row: 0, col: 2, type: 'bishop' },
            { row: 0, col: 4, type: 'pawn' },
            { row: 0, col: 6, type: 'bishop' },
            { row: 0, col: 7, type: 'rook' },
            { row: 1, col: 1, type: 'knight' },
            { row: 1, col: 3, type: 'pawn' },
            { row: 1, col: 4, type: 'king' },
            { row: 1, col: 5, type: 'pawn' },
            { row: 1, col: 6, type: 'knight' },
            ...pawns([2, 4, 6], 2)
        ],
        before: [
            aria('You have had Magnus Aldricht to yourself for four months.'),
            aria('I have had six instructors, two hundred recorded matches, and a ranking I earned in front of witnesses.'),
            you('Is that a challenge or a complaint?'),
            aria('It is a correction. Sit down.')
        ],
        after: [
            { narrate: 'Aria resets her pieces without being asked, which is either courtesy or a way to keep her hands busy.' },
            aria('Fine. You are not a rumour.'),
            aria('You are still undertrained, and I am still going to beat you in front of the whole Academy eventually. Write that down.'),
            you('You could just say good game.'),
            aria('I could.'),
            { narrate: 'She does not. But she walks with you as far as the fountain, which the Academy will discuss for a week.' },
            { set: 'aria-duel-done' },
            { set: 'reputation-earned' },
            { give: { crowns: 120, exp: 80 } }
        ],
        loss: [
            aria('Overrated. Recorded, witnessed, and overrated.'),
            aria('Come back when Magnus has taught you something you did not already have.')
        ]
    },

    'sleeping-statue': {
        name: 'The Sleeping Statue',
        portrait: P.construct,
        blurb: 'A garden ornament running two-hundred-year-old orders.',
        exp: 130,
        // 26 points of slow, heavy nonsense.
        army: [
            ...back(['rook', null, SPECIAL_PIECE_TYPES.GOLEM, 'king', null, SPECIAL_PIECE_TYPES.GOLEM, null, 'rook'], 0),
            ...pawns([2, 3, 4, 5], 1)
        ],
        before: [
            { say: 'PERIMETER. HOLD. HOLD.', who: 'The Statue', portrait: P.construct },
            { narrate: 'It fights the way an instruction fights: without preference, without hurry, and without any interest in your reasoning.' }
        ],
        after: [
            { narrate: 'The statue sets itself down on the plinth in almost exactly its original pose, and stops.' },
            { say: 'RELIEVED.', who: 'The Statue', portrait: P.construct },
            { narrate: 'Underneath the moss on the plinth there is a name, and a date eleven years before the Academy was chartered, and a set of engraved knight-plates worked loose by two centuries of frost.' },
            { set: 'statue-beaten' },
            { give: { crowns: 70, exp: 50 } },
            { narrate: 'You keep the plates. They fit nothing you own and look magnificent anyway.' }
        ],
        loss: [
            { say: 'PERIMETER HELD.', who: 'The Statue', portrait: P.construct },
            { narrate: 'It escorts you off the flagstones with the patience of masonry and returns to its post.' }
        ]
    },

    'scroll-thief': {
        name: 'Archive Courier',
        portrait: P.bandit,
        blurb: 'Academy grey, wrong boots, six scrolls under the coat.',
        exp: 110,
        // 20 points.
        army: [
            ...back([null, 'knight', 'bishop', 'king', null, SPECIAL_PIECE_TYPES.ASSASSIN, 'knight', null], 0),
            ...pawns([2, 3, 4, 5, 6], 1)
        ],
        before: [
            { say: 'Transfer requisition. Fourth floor to the city archive. Signed.', who: 'Courier', portrait: P.bandit },
            you('The fourth floor does not lend.'),
            { say: 'Then it should lock better.', who: 'Courier', portrait: P.bandit }
        ],
        after: [
            { narrate: 'The scrolls come out of the coat lining in a bundle tied with Academy cord that has been cut and re-tied by somebody in a hurry.' },
            { say: 'I am paid per page. I do not read them. I do not want to.', who: 'Courier', portrait: P.bandit },
            you('Paid by whom?'),
            { say: 'A voice in a rented room. Sounded educated. Sounded local.', who: 'Courier', portrait: P.bandit },
            { remove: 'scroll-thief' },
            { set: 'scrolls-found' },
            { give: { exp: 40 } },
            { narrate: 'Iris should see these before anyone else does.' }
        ],
        loss: [
            { say: 'Per page. Every page.', who: 'Courier', portrait: P.bandit },
            { narrate: 'They are gone down the alley before you can stand, and the Archive is six scrolls poorer for another day.' }
        ]
    }
};

/* ------------------------------------------------------------------ */
/* Actor scripts                                                       */
/* ------------------------------------------------------------------ */

const REST_LINE = [{ narrate: 'You sleep badly, the way you do in a bed that belongs to an institution.' }];

export const ACTOR_SCRIPTS = {
    magnus: (flags, state) => {
        if (state.map === 'combat-arena') {
            if (!flags['lesson-1-done']) {
                return [
                    { clear: 'magnus-escort' },
                    { cutscene: 'lesson-one-brief' },
                    { battle: 'training-lucas' }
                ];
            }
            if (flags['lesson-2-open'] && !flags['lesson-2-done']) {
                return [
                    magnus('You have a Domain. Open it and lose with it. That is the assignment.'),
                    { battle: 'magnus-lesson' }
                ];
            }
            if (!flags['lesson-2-done']) {
                return [
                    magnus('Not yet. Voss has the Domain Garden until the fourth bell and she does not share it.')
                ];
            }
        }
        if (flags['expedition-ready']) {
            return [
                magnus('Sleep while the road is good.'),
                magnus('Ravensmoor will still be quiet when we arrive. That is the part I dislike.')
            ];
        }
        if (flags['festival-open'] && !flags['festival-climax']) {
            return [
                magnus('The Festival runs until the evening bell. Spend some of it.'),
                magnus('When the demonstrations end, the Academy will want everyone in the arena. Do not be the last one through the door.')
            ];
        }
        if (flags['lesson-3-open'] && !flags['lesson-3-done']) {
            return [
                magnus('Two seats a side today. Lucas is your partner, not your responsibility \u2014 there is a difference and you will find it the hard way.')
            ];
        }
        if (flags['lesson-1-done'] && !flags['lesson-2-done']) {
            return [
                magnus('Professor Voss, Domain Garden. Go and be talked at. It is genuinely worth it.')
            ];
        }
        if (!flags['registered-student']) {
            return [
                magnus('North avenue. The Academy will not come to us.')
            ];
        }
        return [
            magnus('A poor Chessmaster blames his army.'),
            magnus('A great one masters the battlefield. Go and walk the campus until that sentence annoys you less.')
        ];
    },

    helena: (flags, state) => {
        if (state.map === 'domain-garden') {
            if (!flags['lesson-2-open']) return [{ cutscene: 'lesson-two-brief' }];
            return [
                voss('The barrier stones will hold whatever you open here. Practise where the hedge can pay for your mistakes.')
            ];
        }
        if (state.map === 'combat-arena') {
            if (flags['lesson-3-open'] && !flags['lesson-3-done']) {
                return [
                    voss('Your partner is on the floor and the seniors are waiting. Take the far seats.')
                ];
            }
            if (flags['lesson-4-open'] && !flags['lesson-4-done']) {
                return [
                    voss('Two of them, one of you, ten turns. My chosen pair are already seated.')
                ];
            }
            if (flags['lesson-4-done']) {
                return [
                    voss('Ten turns, recorded. It is the only line in your file I would defend in front of the Concord.')
                ];
            }
        }
        if (flags['expedition-ready']) {
            return [
                voss('I signed your authorization. I want that on the record twice: I signed it, and I objected.'),
                voss('Come back and be insufferable about it.')
            ];
        }
        if (!flags['lesson-1-done']) {
            return [
                voss('Battlefield Theory, three mornings in five. Formation Analysis on the fourth if you survive it.'),
                voss('Magnus will teach you Techniques first, because Magnus teaches in the order things become dangerous.')
            ];
        }
        return [
            voss('Talent wins tournaments. Discipline survives wars.'),
            voss('Say it back to me at the end of the month and mean it.')
        ];
    },

    lucas: (flags, state) => {
        if (state.map === 'combat-arena' && flags['lesson-3-open'] && !flags['lesson-3-done']) {
            return [
                { cutscene: 'lesson-three-brief' },
                { battle: 'senior-pair' }
            ];
        }
        if (flags['expedition-ready']) {
            return [
                lucas('I put a fifteenth item on the list. It just says \u201Cwrite down what actually happens.\u201D'),
                lucas('Everyone comes back with stories and nobody comes back with notes.')
            ];
        }
        if (flags['lesson-3-done']) {
            return [
                lucas('Do you know how many of my contingencies we used? Two. Two out of fourteen.'),
                lucas('I am cutting it down to six. Six is a reasonable number of ways for an afternoon to go wrong.')
            ];
        }
        if (flags['lesson-1-done']) {
            return [
                lucas('Voss paired us for the cooperative exercise. I have concerns. Not about you. Well. Mostly not.'),
                lucas('Defensive formations are the only thing I am actually good at, and nobody claps for a wall.')
            ];
        }
        return [
            lucas('You are the Whitehaven one. Everyone has a theory about you.'),
            lucas('Mine is that you have never been taught anything and it is going to catch up with you all at once.'),
            you('That is my theory too.'),
            lucas('Oh good. Comforting. Lovely.')
        ];
    },

    aria: (flags, state) => {
        if (flags['festival-open'] && !flags['aria-duel-done'] && state.map === 'kingsreach-city') {
            return [
                aria('There is a board free and half the Academy watching. Convenient.'),
                { battle: 'aria-duel' }
            ];
        }
        if (flags['aria-duel-done']) {
            return [
                aria('People keep asking me about that match. I keep telling them the truth, which is that it was close.'),
                aria('They keep hearing that I lost. Both are technically accurate and only one is interesting.')
            ];
        }
        if (flags['lesson-3-done']) {
            return [
                aria('Two seats and you took the harder side. Reasonable choice. Badly executed.'),
                aria('When the Festival opens I want a board and an audience. Do not make me chase you.')
            ];
        }
        return [
            aria('Magnus Aldricht does not mentor people. He assesses them and leaves.'),
            aria('So either you are extraordinary, or he is doing something else with you and has not told you what.'),
            you('Which do you think?'),
            aria('I think it would be embarrassing for both of us if it turned out to be the second one.')
        ];
    },

    gideon: (flags, state) => {
        if (state.map === 'domain-garden') {
            return [
                gideon('Nine boards. Do you know why nine?'),
                you('Space for nine students?'),
                gideon('Space for eight students and one mistake.'),
                { narrate: 'He says it without emphasis, the way other people mention the weather.' }
            ];
        }
        if (flags['basement-seen']) {
            return [
                gideon('You went down the unlit stair.'),
                you('The door was open.'),
                gideon('Doors are like that. It is the only argument they have.'),
                gideon('Some doors should remain closed.'),
                { narrate: 'He returns to his text. The page he is on is not in any script you recognise.' }
            ];
        }
        return [
            gideon('Domain research. Historical, mostly. The living ones are better studied at a distance.'),
            gideon('You have opened one, or you will. I can tell by how you look at the ceiling.'),
            you('That is a strange thing to be able to tell.'),
            gideon('It is a strange thing to be able to do.')
        ];
    },

    rowan: () => [
        { say: 'Rowan. Boards, engravings, fittings. If you break it on a field I can usually make it worse cheaper.', who: 'Master Rowan', portrait: P.rowan },
        { say: 'Your board has four squares of inlay missing.', who: 'Master Rowan', portrait: P.rowan },
        you('It has been like that since I was six.'),
        { say: 'Then it stays like that. Sentiment holds a board together better than resin.', who: 'Master Rowan', portrait: P.rowan }
    ],

    iris: (flags) => {
        if (flags['scrolls-found'] && !flags['scrolls-recovered']) {
            return [{ cutscene: 'scrolls-returned' }];
        }
        if (flags['scrolls-recovered']) {
            return [
                { say: 'Two sealed scrolls, copied by somebody local. I have written to the Concord twice and been thanked twice.', who: 'Iris', portrait: P.iris },
                { say: 'Thanked is what they say instead of investigated.', who: 'Iris', portrait: P.iris }
            ];
        }
        if (flags['scrolls-quest']) {
            return [
                { say: 'Grey coat, Academy cord, wrong boots. Somewhere on the Row or the avenue.', who: 'Iris', portrait: P.iris }
            ];
        }
        return [
            { say: 'Iris. Technique Scribe. I copy formations, correct them, and refuse to sell the interesting ones.', who: 'Iris', portrait: P.iris },
            { say: 'Which brings me to a problem. Six scrolls left the Archive cage this week and none of them left with me.', who: 'Iris', portrait: P.iris },
            you('You want them back.'),
            { say: 'I want to know who wanted them. The scrolls are just how I find out.', who: 'Iris', portrait: P.iris },
            { set: 'scrolls-quest' },
            { narrate: 'She sketches the courier from memory in about nine lines. It is unkind and extremely useful.' }
        ];
    },

    selene: (flags, state) => {
        if (state.map === 'kingsreach-city' && !flags['selene-settled']) {
            return [
                { say: 'You made it. I had a small wager with a wheelwright about that.', who: 'Selene', portrait: P.selene },
                { say: 'I am moving the wagon inside the Academy walls. Artisan Row. Better roof, worse company.', who: 'Selene', portrait: P.selene },
                { set: 'selene-settled' },
                { give: { crowns: 20 } }
            ];
        }
        if (flags['reputation-earned']) {
            return [
                { say: 'Half the Academy watched you take a ranked student apart. That changes my inventory.', who: 'Selene', portrait: P.selene },
                { say: 'Not Special Pieces. Not yet. But I will show you the case they live in.', who: 'Selene', portrait: P.selene },
                { give: { crowns: 60, exp: 20 } }
            ];
        }
        return [
            { say: 'Full shop now: cord, resin, travel boards, ink that survives rain.', who: 'Selene', portrait: P.selene },
            you('And Special Pieces?'),
            { say: 'Earn a reputation first.', who: 'Selene', portrait: P.selene },
            { say: 'I do not mean that unkindly. I mean I sell to people whose names arrive before they do.', who: 'Selene', portrait: P.selene }
        ];
    },

    'arena-seniors': () => [
        { cutscene: 'lesson-three-brief' },
        { battle: 'senior-pair' }
    ],

    'arena-veterans': () => [{ battle: 'survival-trial' }],

    'sleeping-statue': () => [{ battle: 'sleeping-statue' }],

    'scroll-thief': () => [{ battle: 'scroll-thief' }],

    messenger: () => [{ cutscene: 'festival-climax' }],

    'festival-herald': (flags) => {
        if (flags['festival-climax']) {
            return [
                { say: 'Demonstrations are closed. Everything after this is the Concord\u2019s business.', who: 'Festival Herald', portrait: P.messenger }
            ];
        }
        if (!flags['festival-seen']) {
            return [
                { say: 'Speed trials at the fountain, puzzle boards under the awning, parade at every bell!', who: 'Festival Herald', portrait: P.messenger },
                { say: 'Provisional students go free. Provisional students also lose free, which is the real attraction.', who: 'Festival Herald', portrait: P.messenger }
            ];
        }
        return [
            { say: 'Last demonstration of the day is in the arena. Four boards, eight masters, standing room only.', who: 'Festival Herald', portrait: P.messenger },
            you('Should I be there?'),
            { say: 'Everyone should be there. That is rather the point of a demonstration.', who: 'Festival Herald', portrait: P.messenger },
            { set: 'festival-climax-called' },
            { narrate: 'The arena doors are open across the plaza. People are already filing in.' }
        ];
    },

    'city-crier': (flags) => (flags['festival-open']
        ? [
            { say: 'Festival! Eleven days! Nobles in the balconies and honest people on the ground!', who: 'City Crier', portrait: P.guard }
        ]
        : [
            { say: 'Concord notice: five licensed practitioners unaccounted for along the eastern border.', who: 'City Crier', portrait: P.guard },
            { say: 'The Academy says rogues. Rogues do not go missing in fives.', who: 'City Crier', portrait: P.guard }
        ]),

    'quad-warden': () => [
        { say: 'Crest visible at all times inside the walls. Domains are illegal in the city, garden excepted.', who: 'Academy Warden', portrait: P.guard },
        { say: 'And if a statue speaks to you in the garden, that is a groundskeeping matter, not a guard matter.', who: 'Academy Warden', portrait: P.guard }
    ],

    'quad-student-a': () => [
        { say: 'Thirty kingdoms in one courtyard and we all still queue for the same four boards.', who: 'Student', portrait: P.student }
    ],

    'quad-student-b': () => [
        { say: 'Piece Synergy at second bell, Domain History at fourth. Domain History is just four hundred years of people regretting things.', who: 'Student', portrait: P.student }
    ],

    'quad-student-c': () => [
        { say: 'You are the one Aria keeps mentioning. She does not mention people.', who: 'Student', portrait: P.student }
    ],

    'hall-student-a': () => [
        { say: 'Voss failed eleven of us on Formation Analysis last term. Eleven.', who: 'Student', portrait: P.student }
    ],

    'hall-student-b': () => [
        { say: 'Chess Philosophy is the easy one until the essay question, which is always the same question.', who: 'Student', portrait: P.student },
        { say: '\u201CWhat is a king worth?\u201D Nobody has ever got full marks.', who: 'Student', portrait: P.student }
    ],

    'arena-student-a': () => [
        { say: 'The floor changes terrain if an instructor asks it to. I have been thrown off a ledge that did not exist in the morning.', who: 'Student', portrait: P.student }
    ],

    'arena-student-b': () => [
        { say: 'Squad work is the whole profession. Nobody hires a lone Chessmaster except to find out why they are alone.', who: 'Student', portrait: P.student }
    ],

    archivist: () => [
        { say: 'Ground floor only for provisional crests. Second floor with a licence, third with a sponsor.', who: 'Archivist', portrait: P.student },
        { say: 'Fourth floor is not a floor you ask about twice.', who: 'Archivist', portrait: P.student }
    ],

    'garden-student': () => [
        { say: 'I have been trying to open a Domain for two years. I get as far as the noise it makes.', who: 'Student', portrait: P.student }
    ],

    'row-student': () => [
        { say: 'Rowan will re-engrave your pieces for the price of a week of meals. It is worth it. I have eaten bread since Tuesday.', who: 'Student', portrait: P.student }
    ],

    'city-student-a': () => [
        { say: 'Careful on the avenue at bell-change. The whole Academy comes out at once and none of it looks up.', who: 'Student', portrait: P.student }
    ],

    'city-student-b': () => [
        { say: 'People keep disappearing east of here. The Academy calls them rogues who wandered off.', who: 'Student', portrait: P.student },
        { say: 'My cousin patrols that road. He says rogues leave camps behind.', who: 'Student', portrait: P.student }
    ],

    'quad-construct': () => [
        { narrate: 'The drill construct completes a knight\u2019s tour on the flagstones, resets, and starts again. It has worn a faint groove.' }
    ]
};

/* ------------------------------------------------------------------ */
/* World objects                                                       */
/* ------------------------------------------------------------------ */

const enter = (to, entrance = 'default') => [{ travel: { to, entrance } }];

export const INTERACTIONS = {
    'enter-hall': () => enter('hall-strategy', 'door'),
    'enter-arena': () => enter('combat-arena', 'door'),
    'enter-archive': () => enter('technique-archive', 'door'),
    'enter-dorm': () => enter('dormitory', 'door'),
    'enter-basement': flags => (flags['registered-student']
        ? [
            { narrate: 'The stair behind the shelving has no lamp bracket, which means nobody official has been down it in a very long time.' },
            ...enter('archive-basement')
        ]
        : [{ narrate: 'A reading cage blocks the stair. Provisional crests do not open it.' }]),

    'quest-board': flags => {
        const lines = [
            { narrate: 'The notice board is four layers deep in paper and somebody has been enforcing a rough order on it with a knife.' }
        ];
        if (!flags['scrolls-quest']) {
            lines.push({ narrate: '\u201CARCHIVE: six technique scrolls unaccounted for. Speak to Iris, Artisan Row. Discretion appreciated.\u201D' });
        }
        if (!flags['statue-beaten']) {
            lines.push({ narrate: '\u201CGROUNDSKEEPING: the east garden statue is subsiding. Do not touch the plinth.\u201D' });
        }
        if (flags['registered-student'] && !flags['aria-duel-done']) {
            lines.push({ narrate: '\u201CRANKING LADDER: open challenges accepted during Festival week. Ranked students are not obliged to accept provisional crests.\u201D' });
        }
        lines.push({ narrate: '\u201CFESTIVAL ROTA \u2014 all students to assemble in the Combat Arena at the closing demonstration.\u201D' });
        return lines;
    },

    'campus-signs': () => [
        { narrate: 'HALL OF STRATEGY \u2014 north-west. COMBAT ARENA \u2014 north-east. TECHNIQUE ARCHIVE \u2014 west. DORMITORIES \u2014 east.' },
        { narrate: 'DOMAIN GARDEN \u2014 through the east arch, and a smaller sign beneath it: NOT A SHORTCUT.' },
        { narrate: 'ARTISAN ROW \u2014 west arch. Somebody has scratched \u201CBRING MONEY\u201D under it.' }
    ],

    'quad-fountain': () => [
        { narrate: 'The Founders\u2019 fountain runs over a carved board with nine of its squares deliberately left blank.' },
        { narrate: 'The inscription reads: WE DO NOT KNOW WHAT THE REST OF IT LOOKS LIKE. Two centuries of students have found that funny and then, later, less funny.' }
    ],

    'city-fountain': () => [
        { narrate: 'Kingsreach\u2019s fountain is a working one: laundry on the near side, horses on the far, children in the middle in defiance of everyone.' }
    ],

    'city-notices': flags => (flags['festival-open']
        ? [{ narrate: 'FESTIVAL: speed trials, puzzle boards, piece parade, merchant fair. Pickpockets will be pressed into the parade as punishment.' }]
        : [
            { narrate: 'CONCORD NOTICE: practitioners travelling east of Ravensmoor should register their route with the nearest warden post.' },
            { narrate: 'Somebody has written underneath: THEY DID.' }
        ]),

    'statue-varek': () => [
        { narrate: 'VAREK THE PATIENT. He is cast holding no pieces at all, hands open, which was apparently his entire method.' },
        { narrate: 'The plaque records eleven victories and one hundred and forty draws. The draws are listed first.' }
    ],

    'statue-ilsabet': () => [
        { narrate: 'ILSABET OF THE NINE FILES. Cast mid-stride, coat flaring, one hand already moving.' },
        { narrate: 'She opened a Domain across a river to stop an army crossing it, and could not open one again for the rest of her life.' }
    ],

    'theory-board': () => [
        { narrate: 'The chalk on the theory board is three lessons deep. The top layer is a position with the same square circled four times in four colours.' },
        { narrate: 'Beneath it, in Voss\u2019s handwriting: MATERIAL IS THE CHEAPEST FORM OF ADVANTAGE. IT IS ALSO THE ONLY ONE MOST OF YOU COUNT.' }
    ],

    'hall-lectern': () => [
        { narrate: 'The lectern holds a term plan: Battlefield Theory, Piece Synergy, Domain History, Formation Analysis, Chess Philosophy.' },
        { narrate: 'Every entry has a date. Half have a second date in red, which appears to mean the class was cancelled for a funeral.' }
    ],

    'arena-lectern': () => [
        { narrate: 'The instructor\u2019s stand has a bell, a ledger, and a lever that changes the arena floor.' },
        { narrate: 'The ledger\u2019s last entry is in Voss\u2019s hand: SURVIVAL TRIAL. TEN TURNS. TERRAIN NEUTRAL. NO MERCY BUDGETED.' }
    ],

    'arena-board': flags => (flags['lesson-1-done']
        ? [{ narrate: 'The demonstration board is set with a formation you can now read at a glance, which is a strange and slightly disappointing feeling.' }]
        : [{ narrate: 'The demonstration board is set with six pieces in a shape that means nothing to you yet.' }]),

    'archive-lectern': flags => (flags['lesson-1-done']
        ? [
            { narrate: 'The open scroll diagrams a king inside a cross of pawns, with the annotation: THE SHAPE IS THE INSTRUCTION. THE KING IS THE SIGNATURE.' },
            { narrate: 'You read the whole thing without needing the glossary, which you notice, and are quietly pleased about.' },
            { give: { exp: 25 } }
        ]
        : [{ narrate: 'The open scroll is dense with formation diagrams. You can see they are instructions. You cannot see what they instruct.' }]),

    'locked-stacks': () => [
        { narrate: 'The reading cage holds nine scrolls, three ledgers, and a wooden case with no label.' },
        { narrate: 'A card on the bars reads: FOURTH FLOOR MATERIAL. LICENSED CHESSMASTERS ONLY. TWO SIGNATURES REQUIRED.' },
        { narrate: 'The cord on the cage has been cut and retied. Recently, and not by a librarian.' }
    ],

    'ancient-board': flags => (flags['basement-seen']
        ? [{ narrate: 'The black glass board is still cold, and the cold still does not spread to the air around it.' }]
        : [
            { narrate: 'Three boards down here predate the Academy. One of them predates the city.' },
            { narrate: 'It is cut from black glass, and the squares are not squares — they run off the edge in both directions as though the board is a window onto something larger.' },
            { narrate: 'You can see forty-one squares. There should be sixty-four. The count does not improve when you try again.' },
            { narrate: 'Somewhere upstairs, a bell rings for the fourth bell, and you become aware that you have been standing here for a while.' },
            { set: 'basement-seen' },
            { give: { exp: 45 } },
            { narrate: 'Magnus finds you on the stair on the way up. He does not ask what you were doing.' },
            magnus('Leave those alone.'),
            magnus('Not because they are dangerous. Because nobody who has studied them has been able to stop.')
        ]),

    'garden-shrine': () => [
        { narrate: 'The barrier stone is carved with a ring of nine boards and a tenth space left empty.' },
        { narrate: 'The plaques on the west wall list eleven names and eleven dates. Nine of them are in the same year.' }
    ],

    'garden-board': flags => (flags['lesson-2-done']
        ? [
            { narrate: 'You set your king inside a formation on the carved board and hold it, and the stone under your hands warms very slightly.' },
            { narrate: 'Practice is not glamorous. It is, however, the only thing in this garden that is free.' },
            { give: { exp: 20 } }
        ]
        : [{ narrate: 'A stone board worn into a shallow dish by two centuries of hands, all of them practising the same nine shapes.' }]),

    'sleeping-statue-plinth': flags => (flags['statue-woken']
        ? [{ narrate: 'The plinth is empty. The statue is on the flagstones, and it is looking at you.' }]
        : [{ cutscene: 'statue-wakes' }]),

    'sparring-board': () => [
        { narrate: 'Two students are playing at speed with a third calling illegal moves in a tone that suggests he is enjoying it.' }
    ],

    'dorm-bed': () => REST_LINE,

    'dorm-chest': () => [
        { narrate: 'Your entire life fits in the chest with room left over: two shirts, a whetstone, a purse, and a board with four squares of inlay missing.' }
    ],

    'training-journal': (flags, state) => {
        const lines = [{ narrate: 'The Academy issues every student a training journal and expects it filled.' }];
        lines.push({
            narrate: `Rank ${state.level}. Crest: provisional. Formations recorded: ${(state.techniques || []).length}.`
                + (state.domain ? ' Domain: Endless Battlefield.' : ' Domain: none issued.')
        });
        if (flags['lesson-4-done']) {
            lines.push({ narrate: 'Under RESULTS you have written: survived ten turns. It is the shortest entry on the page and the only one Voss initialled.' });
        }
        lines.push({ journal: 'manual' });
        return lines;
    },

    'rowan-anvil': () => [
        { narrate: 'The anvil is cold and the hammer is hung up. Rowan works to a schedule and the schedule is not negotiable.' }
    ],

    'iris-desk': () => [
        { narrate: 'The ledger tracks every scroll copied out of the Archive this year: two hundred and six entries, six of them struck through in red.' }
    ],

    'festival-speed': flags => (flags['festival-open']
        ? [
            { narrate: 'The speed trials run on a sand-glass the size of a fist. Four moves before it empties or you forfeit the board.' },
            { narrate: 'You win two, lose three, and spend the entire time thinking two moves behind your own hands.' },
            { give: { crowns: 25, exp: 20 } }
        ]
        : [{ narrate: 'A folded trestle table, waiting for a festival.' }]),

    'festival-puzzles': flags => (flags['festival-open']
        ? [
            { narrate: 'The puzzle boards are set to positions from real matches, with the losing side\u2019s name filed off.' },
            { narrate: 'The last one takes you eleven minutes and the answer is a move that loses material immediately.' },
            { give: { exp: 35 } }
        ]
        : [{ narrate: 'A folded trestle table, waiting for a festival.' }]),

    'festival-food': flags => (flags['festival-open']
        ? [
            { narrate: 'Fried bread, river fish, honeyed nuts, and a spiced drink that is legal for approximately four more days.' },
            { narrate: 'You eat standing up in a crowd of thirty kingdoms and nobody asks you a single question about Whitehaven.' },
            { give: { exp: 15 } }
        ]
        : [{ narrate: 'An empty stall frame.' }]),

    'festival-fair': flags => (flags['festival-open']
        ? [
            { narrate: 'The merchant fair sells boards, cord, resin, dubious relics, and one case of pieces that Selene refuses to look at directly.' },
            { narrate: 'A dealer offers you a \u201Cgenuine Gambit-era rook\u201D that was cast about nine months ago.' },
            { give: { crowns: 30 } }
        ]
        : [{ narrate: 'An empty stall frame.' }])
};

/* ------------------------------------------------------------------ */
/* Map arrivals                                                        */
/* ------------------------------------------------------------------ */

export const MAP_SCRIPTS = {
    'kingsreach-city': (flags, state) => {
        if (flags['festival-open'] && !flags['festival-seen']) {
            return [{ cutscene: 'festival-opens' }];
        }
        if (!flags['seen-kingsreach-streets']) {
            return [
                { narrate: 'Kingsreach at street level is mostly elbows. The avenue runs north from the gate to the Academy walls and it does not stop moving.' },
                { set: 'seen-kingsreach-streets' }
            ];
        }
        if (flags['expedition-ready'] && !flags['chapter-3-complete']) {
            return [
                { narrate: 'The city is packing the Festival away in the dark. Somewhere north of you, nine Chessmasters are being counted onto four wagons.' },
                { cutscene: 'expedition-departs' },
                { cutscene: 'gideon-epilogue' }
            ];
        }
        return [];
    },

    'academy-quad': (flags) => {
        if (!flags['registered-student']) return [{ cutscene: 'academy-registration' }];
        if (!flags['seen-quad-life'] && flags['lesson-1-done']) {
            return [
                { narrate: 'The courtyard rotates through the day: drills at first bell, theory at second, and by fourth it is entirely arguments.' },
                { set: 'seen-quad-life' }
            ];
        }
        return [];
    },

    'combat-arena': (flags) => {
        // The closing demonstration catches you whether the herald sent you or not.
        if (flags['festival-seen'] && !flags['expedition-ready']) {
            return [{ cutscene: 'festival-climax' }];
        }
        if (!flags['seen-arena']) {
            return [
                { narrate: 'The Combat Arena is a stone bowl with seating for eight hundred and a floor that has been re-cut more times than the Academy admits.' },
                { narrate: 'Almost every lesson that matters happens down there.' },
                { set: 'seen-arena' }
            ];
        }
        return [];
    },

    'domain-garden': (flags) => (flags['seen-garden'] ? [] : [
        { narrate: 'The Domain Garden is quiet in a way the rest of the campus is not, and the quiet has an edge to it, like the air near a bell that has just stopped.' },
        { set: 'seen-garden' }
    ]),

    'technique-archive': (flags) => (flags['seen-archive'] ? [] : [
        { narrate: 'The Archive is four floors of scroll cases and you are permitted one of them.' },
        { narrate: 'Above the first landing the stairs are gated, and the gate is not decorative.' },
        { set: 'seen-archive' }
    ]),

    'archive-basement': () => [
        { narrate: 'The stair ends in a room with no lamps, no catalogue, and no dust — which is worse.' }
    ],

    dormitory: (flags) => (flags['seen-dorm'] ? [] : [
        { narrate: 'A bed, a desk, a chest, and a window that looks at the arena wall. It is the first room that has ever been only yours.' },
        { set: 'seen-dorm' },
        { give: { exp: 15 } }
    ]),

    'artisan-row': (flags) => (flags['seen-row'] ? [] : [
        { narrate: 'Artisan Row is one street of specialists who have all decided the Academy needs them more than it admits.' },
        { set: 'seen-row' }
    ]),

    'hall-strategy': (flags) => (flags['seen-hall'] ? [] : [
        { narrate: 'The Hall of Strategy smells of chalk and wet wool. Thirty desks, one blackboard, and a term plan that assumes you will keep up.' },
        { set: 'seen-hall' }
    ])
};

/* ------------------------------------------------------------------ */
/* Codex                                                               */
/* ------------------------------------------------------------------ */

export const CODEX = [
    {
        id: 'academy',
        title: 'Royal Academy of the Chess Arts',
        body: 'A university with a fortress\u2019s bones, chartered by the Grand Concord and staffed from thirty kingdoms. '
            + 'Seven districts inside its own wall: Grand Courtyard, Hall of Strategy, Combat Arena, Technique Archive, '
            + 'Domain Garden, Dormitories, and Artisan Row. Provisional students may use one floor of the Archive and none of the others.',
        requires: 'registered-student'
    },
    {
        id: 'techniques-lesson',
        title: 'Techniques',
        body: 'A formation your king stands inside. Hold the exact shape off the rim and the board obeys you once; casting spends the turn, '
            + 'and the shape may be spent again while it holds. Watching a Technique teaches you nothing — the Academy exists because '
            + 'the shapes have to be taught.',
        requires: 'technique-training'
    },
    {
        id: 'domain-expansion',
        title: 'Domain Expansion',
        body: 'An argument with the battlefield about what the battlefield is. Domains are illegal inside Kingsreach; the Domain Garden\u2019s '
            + 'barrier stones are the single exception, and the plaques on its west wall list the eleven times the stones were not enough. '
            + 'The Academy issues Endless Battlefield first because it is the easiest one to survive owning.',
        requires: 'lesson-2-open'
    },
    {
        id: 'squad-doctrine',
        title: 'Squad Doctrine',
        body: 'Professional Chessmasters work in pairs and fours. Shared boards mean shared consequences: an eliminated partner does not '
            + 'simply leave, they leave you outnumbered. Concord field doctrine rates a surviving pair above a victorious individual.',
        requires: 'lesson-3-done'
    },
    {
        id: 'kingsreach-festival',
        title: 'The Demonstration Festival',
        body: 'Eleven days of exhibitions before nobles, generals, merchants and anyone who can climb a wall. Officially a celebration of '
            + 'the Arts. Practically a hiring fair, held annually, with the entire graduating cohort on display.',
        requires: 'festival-open'
    },
    {
        id: 'ravensmoor',
        title: 'Ravensmoor',
        body: 'A border village eleven days east of Kingsreach. Silent for six days: no signal fires, no couriers, no market traffic. '
            + 'Five licensed Chessmasters were sent in sequence to find out why. None returned, and none of them left a camp behind.',
        requires: 'festival-climax'
    },
    {
        id: 'infinite-checkmate',
        title: 'The Infinite Checkmate',
        body: 'Three legible words on a torn title page, in a book that is not in the Archive catalogue. The illustration beneath them '
            + 'shows a vortex closing around a broken board, every falling piece the same colour. You have never seen this book. '
            + 'Brother Gideon has read it more than once.',
        requires: 'chapter-3-complete'
    }
];
