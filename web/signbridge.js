/**
 * SignBridge — webcam sign recognition + speech-to-sign avatar.
 */
(function () {
    'use strict';

    document.addEventListener('click', function (event) {
        var btn = event.target.closest('[data-page]');
        if (!btn || btn === document.body) return;
        event.preventDefault();
        var page = btn.getAttribute('data-page');
        if (page === 'learn') closeLearnGroup();
        showPage(page);
    });

    var BIM_SIGNS = {
        hello: 'Hello',
        thank_you: 'Thank You',
        yes: 'Yes',
        no: 'No',
        help: 'Help',
        sorry: 'Sorry',
        please: 'Please',
        water: 'Water',
        food: 'Food',
        hospital: 'Hospital',
        school: 'School',
        home: 'Home',
        emergency: 'Emergency',
        good: 'Good',
        need: 'Need',
        stop: 'Stop'
    };
    var CLASS_TO_GLOSS = {
        hello: 'HELLO',
        thank_you: 'THANK_YOU',
        yes: 'YES',
        no: 'NO',
        help: 'HELP',
        sorry: 'SORRY',
        please: 'PLEASE',
        water: 'WATER',
        food: 'FOOD',
        emergency: 'EMERGENCY',
        good: 'GOOD',
        stop: 'STOP'
    };

    var boot = window.CC_SIGNBRIDGE || {};
    var profileKey = 'cc-signbridge-profile-' + String(boot.userId || 'guest');

    var HAND_EDGES = [
        [0, 1], [1, 2], [2, 3], [3, 4],
        [0, 5], [5, 6], [6, 7], [7, 8],
        [0, 9], [9, 10], [10, 11], [11, 12],
        [0, 13], [13, 14], [14, 15], [15, 16],
        [0, 17], [17, 18], [18, 19], [19, 20],
        [5, 9], [9, 13], [13, 17]
    ];

    /* ASL vocabulary — handshapes & movements follow common ASL citations (Lifeprint / Handspeak). */
    var VOCAB = [
        { id: 'HELLO', label: 'HELLO', speak: 'Hello', how: 'ASL: open B-hand at the forehead, move out in a small salute.', fingers: [1, 1, 1, 1, 1], motion: 'thrust', holdOk: true, high: true },
        { id: 'GOODBYE', label: 'GOODBYE', speak: 'Goodbye', how: 'ASL: open hand waves side to side (friendly farewell).', fingers: [1, 1, 1, 1, 1], motion: 'wave', holdOk: false },
        { id: 'YES', label: 'YES', speak: 'Yes', how: 'ASL: S-hand (fist) nods up and down like a head nodding.', fingers: [0, 0, 0, 0, 0], motion: 'nod', holdOk: true },
        { id: 'NO', label: 'NO', speak: 'No', how: 'ASL: thumb, index, and middle snap closed together (like a mouth saying no).', fingers: [1, 1, 1, 0, 0], pinch: true, motion: 'hold' },
        { id: 'THANK_YOU', label: 'THANK YOU', speak: 'Thank you', how: 'ASL: flat hand touches the chin, then moves forward toward the person.', fingers: [1, 1, 1, 1, 1], motion: 'thrust', holdOk: false, high: true },
        { id: 'PLEASE', label: 'PLEASE', speak: 'Please', how: 'ASL: flat open hand circles on the center of the chest.', fingers: [1, 1, 1, 1, 1], motion: 'circle' },
        { id: 'GOOD', label: 'GOOD', speak: 'Good', how: 'ASL: flat dominant hand from the chin/lips down onto the open non-dominant palm.', fingers: [1, 1, 1, 1, 1], twoHands: 'flat-on-palm', motion: 'thrust', high: true },
        { id: 'BAD', label: 'BAD', speak: 'Bad', how: 'ASL: fingertips touch the chin, then the hand flips palm-down away from the face.', fingers: [1, 1, 1, 1, 1], motion: 'thrust', high: true },
        { id: 'YOU', label: 'YOU', speak: 'You', how: 'ASL: index finger points toward the other person.', fingers: [0, 1, 0, 0, 0], motion: 'hold' },
        { id: 'I', label: 'ME', speak: 'I', how: 'ASL: index finger points to your own chest (ME / I).', fingers: [0, 1, 0, 0, 0], motion: 'hold' },
        { id: 'WANT', label: 'WANT', speak: 'want', how: 'ASL: both claw hands, palms up, pull toward the body.', fingers: [0, 0, 0, 0, 0], claw: true, motion: 'pull', twoHands: 'both-claw' },
        { id: 'WHERE', label: 'WHERE', speak: 'Where', how: 'ASL: index finger points up and shakes side to side.', fingers: [0, 1, 0, 0, 0], motion: 'wave' },
        { id: 'WHAT', label: 'WHAT', speak: 'What', how: 'ASL: both open hands, palms up, with a slight side-to-side shake.', fingers: [1, 1, 1, 1, 1], motion: 'wave', palmUp: true, twoHands: 'both-open-wave' },
        { id: 'HELP', label: 'HELP', speak: 'Help', how: 'ASL: A-hand (fist, thumb up) rests on the flat palm, then both rise together.', twoHands: 'fist-on-palm' },
        { id: 'WATER', label: 'WATER', speak: 'water', how: 'ASL: W-hand taps the side of the chin.', fingers: [0, 1, 1, 1, 0], high: true, motion: 'nod' },
        { id: 'FOOD', label: 'FOOD', speak: 'food', how: 'ASL: flattened O / tips of fingers touch the mouth (EAT / FOOD).', pinch: true, high: true },
        { id: 'LIBRARY', label: 'LIBRARY', speak: 'library', how: 'ASL: L-hand circles near the side of the body.', fingers: [1, 1, 0, 0, 0], shape: 'L', motion: 'circle' },
        { id: 'BATHROOM', label: 'BATHROOM', speak: 'bathroom', how: 'ASL: T-hand (thumb tucked in fist) shakes side to side.', fingers: [0, 0, 0, 0, 0], motion: 'wave' },
        { id: 'STOP', label: 'STOP', speak: 'Stop', how: 'ASL: flat dominant hand chops down onto the open non-dominant palm.', fingers: [1, 1, 1, 1, 1], twoHands: 'chop-palm' },
        { id: 'OK', label: 'OK', speak: 'OK', how: 'ASL: F-hand (OK circle) shown toward the viewer.', pinch: true, fingers: [1, 1, 1, 1, 1], ok: true },
        { id: 'LOVE', label: 'LOVE', speak: 'love', how: 'ASL: cross both fists over the heart / chest.', fingers: [0, 0, 0, 0, 0], twoHands: 'cross-chest' },
        { id: 'ILY', label: 'I LOVE YOU', speak: 'I love you', how: 'ASL: ILY handshape — thumb, index, and pinky extended.', fingers: [1, 1, 0, 0, 1] },
        { id: 'PHONE', label: 'PHONE', speak: 'phone', how: 'ASL: Y-hand at the ear like a telephone.', fingers: [1, 0, 0, 0, 1], high: true },
        { id: 'SORRY', label: 'SORRY', speak: 'Sorry', how: 'ASL: A-hand circles on the chest.', fingers: [0, 0, 0, 0, 0], motion: 'circle' },
        { id: 'REPEAT', label: 'AGAIN', speak: 'again', how: 'ASL: bent dominant hand taps into the open non-dominant palm (AGAIN / REPEAT).', fingers: [1, 1, 1, 1, 1], twoHands: 'bent-on-palm' },
        { id: 'UNDERSTAND', label: 'UNDERSTAND', speak: 'understand', how: 'ASL: flick index finger up at the temple (idea popping up).', fingers: [0, 1, 0, 0, 0], motion: 'up', high: true },
        { id: 'NAME', label: 'NAME', speak: 'name', how: 'ASL: U/H fingers of both hands tap across each other (H-hand name).', fingers: [0, 1, 1, 0, 0], together: true, twoHands: 'name-tap' },
        { id: 'COMMUNITY', label: 'COMMUNITY', speak: 'community', how: 'ASL: C-hands outline a group / circle together.', fingers: [1, 1, 0, 0, 0], shape: 'C', twoHands: 'both-c' },
        { id: 'EMERGENCY', label: 'EMERGENCY', speak: 'Emergency', how: 'ASL: both open hands wave urgently.', twoHands: 'both-open-wave', fingers: [1, 1, 1, 1, 1], motion: 'wave' },
        { id: 'TIME', label: 'TIME', speak: 'time', how: 'ASL: tap the wrist (watch) with the index finger.', twoHands: 'tap-wrist' },
        { id: 'COAT', label: 'COAT', speak: 'coat', how: 'ASL: both A-hands near the shoulders, pull down and in as if putting on a coat.', fingers: [0, 0, 0, 0, 0], motion: 'pull', twoHands: 'both-fist' }
    ];

    /* Learn page categories. Extra words are meanings, not handshape instructions. */
    var LEARN_GROUPS = [
        {
            id: 'greetings',
            label: 'Greetings',
            image: 'images/learn/learn-greetings.jpg',
            blurb: 'Start and close a conversation politely.',
            words: [
                { id: 'HELLO', label: 'Hello', speak: 'Hello' },
                { id: 'GOODBYE', label: 'Goodbye', speak: 'Goodbye' },
                { id: 'GOOD_MORNING', label: 'Good morning', speak: 'Good morning', note: 'A greeting for the morning.' },
                { id: 'GOOD_NIGHT', label: 'Good night', speak: 'Good night', note: 'A greeting when the day is ending.' },
                { id: 'HOW_ARE_YOU', label: 'How are you', speak: 'How are you', note: 'Ask how someone is.' },
                { id: 'THANK_YOU', label: 'Thank you', speak: 'Thank you' },
                { id: 'PLEASE', label: 'Please', speak: 'Please' },
                { id: 'SORRY', label: 'Sorry', speak: 'Sorry' },
                { id: 'EXCUSE_ME', label: 'Excuse me', speak: 'Excuse me', note: 'Get attention, or pass someone politely.' },
                { id: 'WELCOME', label: 'Welcome', speak: 'Welcome', note: 'A warm reply when someone arrives or thanks you.' }
            ]
        },
        {
            id: 'safety',
            label: 'Help & safety',
            image: 'images/learn/learn-help.jpg',
            blurb: 'Words for asking for help or urgent care.',
            words: [
                { id: 'HELP', label: 'Help', speak: 'Help' },
                { id: 'NEED', label: 'Need', speak: 'Need', note: 'Say that something is necessary.' },
                { id: 'EMERGENCY', label: 'Emergency', speak: 'Emergency' },
                { id: 'STOP', label: 'Stop', speak: 'Stop' },
                { id: 'PAIN', label: 'Pain', speak: 'Pain', note: 'Say that something hurts.' },
                { id: 'SICK', label: 'Sick', speak: 'Sick', note: 'Say that you feel unwell.' },
                { id: 'DOCTOR', label: 'Doctor', speak: 'Doctor', note: 'Ask for a doctor.' },
                { id: 'MEDICINE', label: 'Medicine', speak: 'Medicine', note: 'Ask for medicine.' },
                { id: 'POLICE', label: 'Police', speak: 'Police', note: 'Ask for the police.' },
                { id: 'HOSPITAL', label: 'Hospital', speak: 'Hospital', note: 'Ask the way to a hospital.' }
            ]
        },
        {
            id: 'needs',
            label: 'Daily needs',
            image: 'images/learn/learn-needs.jpg',
            blurb: 'Food, water, rest, and things people ask for often.',
            words: [
                { id: 'WANT', label: 'Want', speak: 'Want' },
                { id: 'WATER', label: 'Water', speak: 'Water' },
                { id: 'FOOD', label: 'Food', speak: 'Food' },
                { id: 'HUNGRY', label: 'Hungry', speak: 'Hungry', note: 'Say that you need food.' },
                { id: 'THIRSTY', label: 'Thirsty', speak: 'Thirsty', note: 'Say that you need a drink.' },
                { id: 'BATHROOM', label: 'Bathroom', speak: 'Bathroom' },
                { id: 'PHONE', label: 'Phone', speak: 'Phone' },
                { id: 'MONEY', label: 'Money', speak: 'Money', note: 'Talk about payment or cash.' },
                { id: 'SLEEP', label: 'Sleep', speak: 'Sleep', note: 'Say that you need to rest.' }
            ]
        },
        {
            id: 'places',
            label: 'Places',
            image: 'images/learn/learn-places.jpg',
            blurb: 'Places people ask for in a town.',
            words: [
                { id: 'HOME', label: 'Home', speak: 'Home', note: 'Talk about home, or ask to go home.' },
                { id: 'SCHOOL', label: 'School', speak: 'School', note: 'Ask the way to a school.' },
                { id: 'LIBRARY', label: 'Library', speak: 'Library' },
                { id: 'MARKET', label: 'Market', speak: 'Market', note: 'Ask the way to a market.' },
                { id: 'WORK', label: 'Work', speak: 'Work', note: 'Talk about a job or workplace.' },
                { id: 'STATION', label: 'Station', speak: 'Station', note: 'Ask the way to a bus or train station.' }
            ]
        },
        {
            id: 'people',
            label: 'People',
            image: 'images/learn/learn-people.jpg',
            blurb: 'People and relationships.',
            words: [
                { id: 'I', label: 'I', speak: 'I' },
                { id: 'YOU', label: 'You', speak: 'You' },
                { id: 'NAME', label: 'Name', speak: 'Name' },
                { id: 'FRIEND', label: 'Friend', speak: 'Friend', note: 'Talk about a friend.' },
                { id: 'MOTHER', label: 'Mother', speak: 'Mother', note: 'Talk about mother.' },
                { id: 'FATHER', label: 'Father', speak: 'Father', note: 'Talk about father.' },
                { id: 'FAMILY', label: 'Family', speak: 'Family', note: 'Talk about family.' },
                { id: 'TEACHER', label: 'Teacher', speak: 'Teacher', note: 'Ask for a teacher.' }
            ]
        },
        {
            id: 'answers',
            label: 'Questions',
            image: 'images/learn/learn-questions.jpg',
            blurb: 'Short answers and the questions that follow them.',
            words: [
                { id: 'YES', label: 'Yes', speak: 'Yes' },
                { id: 'NO', label: 'No', speak: 'No' },
                { id: 'OK', label: 'OK', speak: 'OK' },
                { id: 'GOOD', label: 'Good', speak: 'Good' },
                { id: 'BAD', label: 'Bad', speak: 'Bad' },
                { id: 'UNDERSTAND', label: 'Understand', speak: 'Understand' },
                { id: 'REPEAT', label: 'Again', speak: 'Again' },
                { id: 'WHERE', label: 'Where', speak: 'Where' },
                { id: 'WHAT', label: 'What', speak: 'What' },
                { id: 'WHO', label: 'Who', speak: 'Who', note: 'Ask which person.' },
                { id: 'WHEN', label: 'When', speak: 'When', note: 'Ask about a time.' },
                { id: 'WHY', label: 'Why', speak: 'Why', note: 'Ask for a reason.' },
                { id: 'TIME', label: 'Time', speak: 'Time' }
            ]
        },
        {
            id: 'feelings',
            label: 'Feelings',
            image: 'images/learn/learn-feelings.jpg',
            blurb: 'Words for how someone feels.',
            words: [
                { id: 'HAPPY', label: 'Happy', speak: 'Happy', note: 'Say that you feel glad.' },
                { id: 'SAD', label: 'Sad', speak: 'Sad', note: 'Say that you feel unhappy.' },
                { id: 'ANGRY', label: 'Angry', speak: 'Angry', note: 'Say that you feel upset.' },
                { id: 'TIRED', label: 'Tired', speak: 'Tired', note: 'Say that you need rest.' },
                { id: 'SCARED', label: 'Scared', speak: 'Scared', note: 'Say that you feel afraid.' },
                { id: 'LOVE', label: 'Love', speak: 'Love' },
                { id: 'GOOD', label: 'Good', speak: 'Good' },
                { id: 'BAD', label: 'Bad', speak: 'Bad' },
                { id: 'FINE', label: 'Fine', speak: 'Fine', note: 'Say that you are all right.' },
                { id: 'CONFUSED', label: 'Confused', speak: 'Confused', note: 'Say that you do not understand yet.' }
            ]
        },
        {
            id: 'time',
            label: 'Time',
            image: 'images/learn/learn-time.jpg',
            blurb: 'Words for days, hours, and when something happens.',
            words: [
                { id: 'TIME', label: 'Time', speak: 'Time' },
                { id: 'TODAY', label: 'Today', speak: 'Today', note: 'Talk about this day.' },
                { id: 'TOMORROW', label: 'Tomorrow', speak: 'Tomorrow', note: 'Talk about the next day.' },
                { id: 'YESTERDAY', label: 'Yesterday', speak: 'Yesterday', note: 'Talk about the day before.' },
                { id: 'MORNING', label: 'Morning', speak: 'Morning', note: 'Talk about the early part of the day.' },
                { id: 'NIGHT', label: 'Night', speak: 'Night', note: 'Talk about the evening or night.' },
                { id: 'NOW', label: 'Now', speak: 'Now', note: 'Say that something is happening at this moment.' },
                { id: 'LATER', label: 'Later', speak: 'Later', note: 'Say that something will happen after now.' },
                { id: 'WEEK', label: 'Week', speak: 'Week', note: 'Talk about a week.' },
                { id: 'YEAR', label: 'Year', speak: 'Year', note: 'Talk about a year.' }
            ]
        },
        {
            id: 'numbers',
            label: 'Numbers',
            image: 'images/learn/learn-numbers.jpg',
            blurb: 'Count from one to ten.',
            words: [
                { id: 'ONE', label: 'One', speak: 'One', note: 'The number 1.' },
                { id: 'TWO', label: 'Two', speak: 'Two', note: 'The number 2.' },
                { id: 'THREE', label: 'Three', speak: 'Three', note: 'The number 3.' },
                { id: 'FOUR', label: 'Four', speak: 'Four', note: 'The number 4.' },
                { id: 'FIVE', label: 'Five', speak: 'Five', note: 'The number 5.' },
                { id: 'SIX', label: 'Six', speak: 'Six', note: 'The number 6.' },
                { id: 'SEVEN', label: 'Seven', speak: 'Seven', note: 'The number 7.' },
                { id: 'EIGHT', label: 'Eight', speak: 'Eight', note: 'The number 8.' },
                { id: 'NINE', label: 'Nine', speak: 'Nine', note: 'The number 9.' },
                { id: 'TEN', label: 'Ten', speak: 'Ten', note: 'The number 10.' }
            ]
        },
        {
            id: 'colors',
            label: 'Colours',
            image: 'images/learn/learn-colors.jpg',
            blurb: 'Name everyday colours.',
            words: [
                { id: 'RED', label: 'Red', speak: 'Red', note: 'The colour red.' },
                { id: 'BLUE', label: 'Blue', speak: 'Blue', note: 'The colour blue.' },
                { id: 'GREEN', label: 'Green', speak: 'Green', note: 'The colour green.' },
                { id: 'YELLOW', label: 'Yellow', speak: 'Yellow', note: 'The colour yellow.' },
                { id: 'ORANGE', label: 'Orange', speak: 'Orange', note: 'The colour orange.' },
                { id: 'PINK', label: 'Pink', speak: 'Pink', note: 'The colour pink.' },
                { id: 'BLACK', label: 'Black', speak: 'Black', note: 'The colour black.' },
                { id: 'WHITE', label: 'White', speak: 'White', note: 'The colour white.' },
                { id: 'BROWN', label: 'Brown', speak: 'Brown', note: 'The colour brown.' },
                { id: 'PURPLE', label: 'Purple', speak: 'Purple', note: 'The colour purple.' }
            ]
        },
        {
            id: 'school',
            label: 'School',
            image: 'images/learn/learn-school.jpg',
            blurb: 'Words used in class.',
            words: [
                { id: 'SCHOOL', label: 'School', speak: 'School', note: 'Ask the way to a school.' },
                { id: 'TEACHER', label: 'Teacher', speak: 'Teacher', note: 'Ask for a teacher.' },
                { id: 'STUDENT', label: 'Student', speak: 'Student', note: 'Talk about a learner.' },
                { id: 'BOOK', label: 'Book', speak: 'Book', note: 'Talk about a book.' },
                { id: 'CLASS', label: 'Class', speak: 'Class', note: 'Talk about a lesson.' },
                { id: 'READ', label: 'Read', speak: 'Read', note: 'Say that you want to read.' },
                { id: 'WRITE', label: 'Write', speak: 'Write', note: 'Say that you want to write.' },
                { id: 'HOMEWORK', label: 'Homework', speak: 'Homework', note: 'Talk about schoolwork done at home.' },
                { id: 'EXAM', label: 'Exam', speak: 'Exam', note: 'Talk about a test.' },
                { id: 'LIBRARY', label: 'Library', speak: 'Library' }
            ]
        },
        {
            id: 'transport',
            label: 'Transport',
            image: 'images/learn/learn-transport.jpg',
            blurb: 'Ways to travel and ask for a ride.',
            words: [
                { id: 'BUS', label: 'Bus', speak: 'Bus', note: 'Ask for a bus.' },
                { id: 'TRAIN', label: 'Train', speak: 'Train', note: 'Ask for a train.' },
                { id: 'CAR', label: 'Car', speak: 'Car', note: 'Talk about a car.' },
                { id: 'TAXI', label: 'Taxi', speak: 'Taxi', note: 'Ask for a taxi.' },
                { id: 'STATION', label: 'Station', speak: 'Station', note: 'Ask the way to a bus or train station.' },
                { id: 'AIRPORT', label: 'Airport', speak: 'Airport', note: 'Ask the way to an airport.' },
                { id: 'TICKET', label: 'Ticket', speak: 'Ticket', note: 'Ask for a ticket.' },
                { id: 'WALK', label: 'Walk', speak: 'Walk', note: 'Say that you will walk.' },
                { id: 'BICYCLE', label: 'Bicycle', speak: 'Bicycle', note: 'Talk about a bicycle.' },
                { id: 'ROAD', label: 'Road', speak: 'Road', note: 'Ask about the road or the way.' }
            ]
        }
    ];

    var PRACTICE_LESSON = [
        { id: 'HELLO', level: 4, cheer: 'Clear ASL HELLO — nice salute!' },
        { id: 'THANK_YOU', level: 4, cheer: 'Beautiful THANK-YOU from the chin!' },
        { id: 'COAT', level: 4, cheer: 'Excellent! Hope it keeps you warm!' },
        { id: 'PLEASE', level: 4, cheer: 'Smooth PLEASE circle on the chest!' },
        { id: 'WATER', level: 4, cheer: 'Solid W-hand WATER at the chin!' },
        { id: 'ILY', level: 4, cheer: 'Perfect ILY — I love you!' }
    ];

    var PHRASES = [
        { keys: ['WHERE', 'LIBRARY'], text: 'Where is the library?' },
        { keys: ['WHERE', 'BATHROOM'], text: 'Where is the bathroom?' },
        { keys: ['WHERE', 'FOOD'], text: 'Where is the food?' },
        { keys: ['I', 'WANT', 'WATER'], text: 'I want water.' },
        { keys: ['I', 'WANT', 'FOOD'], text: 'I want food.' },
        { keys: ['I', 'WANT', 'HELP'], text: 'I want help.' },
        { keys: ['THANK_YOU'], text: 'Thank you.' },
        { keys: ['PLEASE', 'HELP'], text: 'Please help me.' },
        { keys: ['PLEASE', 'REPEAT'], text: 'Please repeat.' },
        { keys: ['HELP', 'I'], text: 'Help me.' },
        { keys: ['I', 'UNDERSTAND'], text: 'I understand.' },
        { keys: ['WHAT', 'TIME'], text: 'What time is it?' },
        { keys: ['ILY'], text: 'I love you.' }
    ];

    var STOPWORDS = {
        the: 1, a: 1, an: 1, is: 1, are: 1, am: 1, to: 1, of: 1, for: 1, on: 1, at: 1, in: 1, and: 1, or: 1, it: 1, this: 1, that: 1, with: 1
    };

    var WORD_MAP = {
        hello: 'HELLO', hi: 'HELLO', hey: 'HELLO',
        goodbye: 'GOODBYE', bye: 'GOODBYE',
        yes: 'YES', yeah: 'YES', yep: 'YES',
        no: 'NO', nope: 'NO',
        thank: 'THANK_YOU', thanks: 'THANK_YOU',
        please: 'PLEASE',
        good: 'GOOD', great: 'GOOD',
        bad: 'BAD',
        you: 'YOU', your: 'YOU',
        i: 'I', me: 'I', my: 'I',
        want: 'WANT', need: 'WANT',
        where: 'WHERE',
        what: 'WHAT',
        help: 'HELP',
        water: 'WATER', drink: 'WATER',
        food: 'FOOD', eat: 'FOOD', hungry: 'FOOD',
        library: 'LIBRARY',
        bathroom: 'BATHROOM', toilet: 'BATHROOM', restroom: 'BATHROOM',
        stop: 'STOP',
        ok: 'OK', okay: 'OK',
        love: 'LOVE',
        ily: 'ILY',
        phone: 'PHONE', call: 'PHONE',
        sorry: 'SORRY',
        repeat: 'REPEAT', again: 'REPEAT',
        understand: 'UNDERSTAND',
        name: 'NAME',
        community: 'COMMUNITY', campus: 'COMMUNITY',
        emergency: 'EMERGENCY',
        time: 'TIME',
        coat: 'COAT', jacket: 'COAT'
    };

    var QUICK_PHRASES = [
        'Hello',
        'Thank you',
        'Where is the library?',
        'I want water',
        'Please help me',
        'I love you',
        'Goodbye'
    ];

    var CAL_SIGNS = ['HELLO', 'YES', 'NO', 'THANK_YOU', 'PLEASE', 'WATER', 'COAT', 'ILY', 'HELP', 'SORRY'];

    var state = {
        hands: null,
        stream: null,
        raf: 0,
        running: false,
        ttsOn: true,
        history: [],
        committed: [],
        pending: null,
        pendingCount: 0,
        lastCommitAt: 0,
        lastHandAt: 0,
        spokenFor: '',
        historyRowId: null,
        historySignsKey: '',
        profile: loadProfile(),
        calIndex: 0,
        calBuffer: [],
        avatarAnim: null,
        listenRec: null,
        listening: false,
        practiceIndex: 2,
        practiceMatch: 0,
        practiceDone: false,
        lastCueAt: 0,
        camTracking: false,
        userWantsCamera: false,
        cameraStarting: false,
        recognizing: false,
        lastRecognition: null,
        recognitionStatus: null
    };

    function $(id) { return document.getElementById(id); }

    function dist(a, b) {
        var dx = a.x - b.x;
        var dy = a.y - b.y;
        var dz = (a.z || 0) - (b.z || 0);
        return Math.sqrt(dx * dx + dy * dy + dz * dz);
    }

    function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

    function now() { return Date.now(); }

    function toast(msg) {
        var el = $('sbToast');
        if (!el) return;
        el.textContent = msg;
        el.classList.add('show');
        clearTimeout(toast._t);
        toast._t = setTimeout(function () { el.classList.remove('show'); }, 2200);
    }

    function loadProfile() {
        try {
            var raw = localStorage.getItem(profileKey);
            if (!raw) return { templates: {} };
            var parsed = JSON.parse(raw);
            return parsed && parsed.templates ? parsed : { templates: {} };
        } catch (e) {
            return { templates: {} };
        }
    }

    function saveProfile() {
        var updatedAt = new Date().toISOString();
        localStorage.setItem(profileKey, JSON.stringify({
            version: 1,
            templates: state.profile.templates,
            updatedAt: updatedAt
        }));
        dbRequest('/api/profile', 'PUT', {
            userId: dbUser(),
            templates: state.profile.templates,
            updatedAt: updatedAt
        }).catch(function () { /* keep the local copy if the database is offline */ });
        updateCalSummary();
    }

    function dbUser() {
        return String(boot.userId || 'local');
    }

    function dbRequest(path, method, body) {
        return fetch(path, {
            method: method || 'GET',
            headers: body ? { 'Content-Type': 'application/json' } : undefined,
            body: body ? JSON.stringify(body) : undefined
        }).then(function (res) {
            if (!res.ok) throw new Error('Database request failed');
            if (res.status === 204) return null;
            return res.json();
        });
    }

    function connectDatabase() {
        dbRequest('/api/profile?user=' + encodeURIComponent(dbUser())).then(function (profile) {
            var remote = profile && profile.templates;
            var remoteCount = remote ? Object.keys(remote).length : 0;
            var localCount = Object.keys(state.profile.templates || {}).length;
            if (remoteCount) {
                state.profile = { templates: remote };
                localStorage.setItem(profileKey, JSON.stringify({
                    version: 1,
                    templates: remote,
                    updatedAt: profile.updatedAt
                }));
                updateCalSummary();
            } else if (localCount) {
                saveProfile();
            }
        }).catch(function () { /* local profile remains available */ });
    }

    function saveSentenceToDatabase(text) {
        if (boot.mode !== 'translate' || !text) return;
        var signs = state.committed.slice();
        var key = signs.join('|');
        if (!key || (key === state.historySignsKey && state.historyRowId)) return;
        var payload = {
            userId: dbUser(),
            signs: signs,
            translation: text,
            language: outputLangId(),
            confidence: null,
            createdAt: Date.now()
        };
        var updating = state.historyRowId && state.historySignsKey && key.indexOf(state.historySignsKey + '|') === 0;
        var path = updating ? '/api/history/' + state.historyRowId : '/api/history';
        dbRequest(path, updating ? 'PATCH' : 'POST', payload).then(function (row) {
            if (!row || !row.id) return;
            state.historyRowId = row.id;
            state.historySignsKey = key;
        }).catch(function () { /* sentence stays on screen even if the save fails */ });
    }

    function vocabById(id) {
        for (var i = 0; i < VOCAB.length; i++) {
            if (VOCAB[i].id === id) return VOCAB[i];
        }
        return null;
    }

    function fingerExtended(lm, tip, pip, mcp) {
        return dist(lm[tip], lm[0]) > dist(lm[pip], lm[0]) * 1.12;
    }

    function fingerCurl(lm, tip, pip, mcp) {
        var straight = dist(lm[mcp], lm[tip]);
        var via = dist(lm[mcp], lm[pip]) + dist(lm[pip], lm[tip]);
        if (via < 0.0001) return 0;
        return clamp(1 - (straight / via), 0, 1);
    }

    function extractFeatures(lm) {
        var ext = [
            dist(lm[4], lm[0]) > dist(lm[2], lm[0]) * 1.08 ? 1 : 0,
            fingerExtended(lm, 8, 6, 5) ? 1 : 0,
            fingerExtended(lm, 12, 10, 9) ? 1 : 0,
            fingerExtended(lm, 16, 14, 13) ? 1 : 0,
            fingerExtended(lm, 20, 18, 17) ? 1 : 0
        ];
        var curls = [
            fingerCurl(lm, 4, 3, 2),
            fingerCurl(lm, 8, 6, 5),
            fingerCurl(lm, 12, 10, 9),
            fingerCurl(lm, 16, 14, 13),
            fingerCurl(lm, 20, 18, 17)
        ];
        var pinch = dist(lm[4], lm[8]) < 0.055;
        var avgCurl = (curls[1] + curls[2] + curls[3] + curls[4]) / 4;
        var thumbUp = lm[4].y < lm[2].y - 0.05 && ext[0] && !ext[1];
        var thumbDown = lm[4].y > lm[2].y + 0.05 && ext[0] && !ext[1];
        var together = dist(lm[8], lm[12]) < 0.045;
        var vector = ext.concat([
            pinch ? 1 : 0,
            thumbUp ? 1 : 0,
            thumbDown ? 1 : 0,
            lm[0].x, lm[0].y, lm[0].z || 0,
            avgCurl
        ]);
        return {
            extended: ext,
            curls: curls,
            pinch: pinch,
            avgCurl: avgCurl,
            thumbDir: thumbUp ? 'up' : (thumbDown ? 'down' : 'side'),
            together: together,
            high: lm[0].y < 0.42,
            wrist: { x: lm[0].x, y: lm[0].y, z: lm[0].z || 0 },
            vector: vector,
            palmUp: (lm[9].y > lm[0].y)
        };
    }

    function motionFromHistory(samples) {
        if (samples.length < 6) return 'hold';
        var xs = samples.map(function (s) { return s.x; });
        var ys = samples.map(function (s) { return s.y; });
        var zs = samples.map(function (s) { return s.z; });
        var ampX = Math.max.apply(null, xs) - Math.min.apply(null, xs);
        var ampY = Math.max.apply(null, ys) - Math.min.apply(null, ys);
        var netX = xs[xs.length - 1] - xs[0];
        var netY = ys[ys.length - 1] - ys[0];
        var netZ = zs[zs.length - 1] - zs[0];
        var zx = 0;
        var zy = 0;
        for (var i = 2; i < xs.length; i++) {
            if ((xs[i] - xs[i - 1]) * (xs[i - 1] - xs[i - 2]) < 0) zx++;
            if ((ys[i] - ys[i - 1]) * (ys[i - 1] - ys[i - 2]) < 0) zy++;
        }
        if (ampX > 0.045 && zx >= 2 && ampX > ampY * 0.8) return 'wave';
        if (ampY > 0.04 && zy >= 2 && ampY > ampX) return 'nod';
        if (ampX > 0.03 && ampY > 0.03 && zx >= 1 && zy >= 1) return 'circle';
        if (netY < -0.06) return 'up';
        if (netZ < -0.04 || netY < -0.04) return 'thrust';
        if (netZ > 0.035) return 'pull';
        if (Math.abs(netX) < 0.02 && Math.abs(netY) < 0.02) return 'hold';
        return 'hold';
    }

    function cosine(a, b) {
        var dot = 0, na = 0, nb = 0, i;
        var n = Math.min(a.length, b.length);
        for (i = 0; i < n; i++) {
            dot += a[i] * b[i];
            na += a[i] * a[i];
            nb += b[i] * b[i];
        }
        if (na < 0.0001 || nb < 0.0001) return 0;
        return dot / (Math.sqrt(na) * Math.sqrt(nb));
    }

    function fingerScore(expected, actual) {
        if (!expected) return 0.5;
        var hits = 0, total = 0;
        for (var i = 0; i < 5; i++) {
            if (expected[i] === null || expected[i] === undefined) continue;
            total++;
            if (expected[i] === actual[i]) hits++;
        }
        return total ? hits / total : 0.5;
    }

    function classify(hands, motion) {
        if (!hands || !hands.length) return [];

        var feats = hands.map(function (h) { return extractFeatures(h); });
        var primary = feats[0];
        var two = feats.length > 1 ? feats[1] : null;
        var scores = [];

        for (var i = 0; i < VOCAB.length; i++) {
            var item = VOCAB[i];
            var s = 0.15;

            if (item.twoHands === 'fist-on-palm' && two) {
                var aFist = primary.extended.reduce(function (n, v) { return n + v; }, 0) <= 1;
                var bOpen = two.extended.reduce(function (n, v) { return n + v; }, 0) >= 3;
                var bFist = two.extended.reduce(function (n, v) { return n + v; }, 0) <= 1;
                var aOpen = primary.extended.reduce(function (n, v) { return n + v; }, 0) >= 3;
                s = ((aFist && bOpen) || (bFist && aOpen)) ? 0.92 : 0.1;
            } else if (item.twoHands === 'flat-on-palm' && two) {
                var flatA = primary.extended.reduce(function (n, v) { return n + v; }, 0) >= 4;
                var flatB = two.extended.reduce(function (n, v) { return n + v; }, 0) >= 4;
                s = flatA && flatB ? 0.9 : 0.15;
                if (motion === 'thrust') s += 0.06;
            } else if (item.twoHands === 'chop-palm' && two) {
                var chopA = primary.extended.reduce(function (n, v) { return n + v; }, 0) >= 4;
                var chopB = two.extended.reduce(function (n, v) { return n + v; }, 0) >= 4;
                s = chopA && chopB && dist(hands[0][9], hands[1][9]) < 0.18 ? 0.9 : 0.12;
            } else if (item.twoHands === 'bent-on-palm' && two) {
                s = dist(hands[0][9], hands[1][9]) < 0.16 ? 0.86 : 0.12;
            } else if (item.twoHands === 'name-tap' && two) {
                var uA = primary.extended[1] && primary.extended[2] && !primary.extended[3];
                var uB = two.extended[1] && two.extended[2] && !two.extended[3];
                s = uA && uB ? 0.88 : 0.15;
            } else if (item.twoHands === 'both-c' && two) {
                s = (primary.extended[0] && primary.extended[1] && two.extended[0] && two.extended[1]) ? 0.86 : 0.12;
            } else if (item.twoHands === 'both-claw' && two) {
                var clawA = !primary.pinch && primary.avgCurl > 0.25 && primary.avgCurl < 0.75;
                var clawB = !two.pinch && two.avgCurl > 0.25 && two.avgCurl < 0.75;
                s = clawA && clawB ? 0.88 : 0.12;
                if (motion === 'pull') s += 0.08;
            } else if (item.twoHands === 'cross-chest' && two) {
                var fistL = primary.extended.reduce(function (n, v) { return n + v; }, 0) <= 1;
                var fistR = two.extended.reduce(function (n, v) { return n + v; }, 0) <= 1;
                var near = dist(hands[0][0], hands[1][0]) < 0.22;
                s = fistL && fistR && near ? 0.9 : 0.1;
            } else if (item.twoHands === 'both-open-wave' && two) {
                var openA = primary.extended.reduce(function (n, v) { return n + v; }, 0) >= 4;
                var openB = two.extended.reduce(function (n, v) { return n + v; }, 0) >= 4;
                s = openA && openB ? (motion === 'wave' ? 0.9 : 0.7) : 0.2;
            } else if (item.twoHands === 'tap-wrist' && two) {
                s = dist(hands[0][8], hands[1][0]) < 0.12 ? 0.88 : 0.15;
            } else if (item.twoHands === 'both-fist' && two) {
                var fistA = primary.extended.reduce(function (n, v) { return n + v; }, 0) <= 1;
                var fistB = two.extended.reduce(function (n, v) { return n + v; }, 0) <= 1;
                var highish = primary.high || two.high || primary.wrist.y < 0.55;
                s = fistA && fistB ? (highish ? 0.9 : 0.72) : 0.12;
                if (motion === 'pull') s += 0.08;
            } else {
                s = fingerScore(item.fingers, primary.extended);

                if (item.pinch) s = s * 0.45 + (primary.pinch ? 0.55 : 0.05);
                if (item.ok) s = primary.pinch && primary.extended[2] && primary.extended[3] ? 0.9 : s * 0.4;
                if (item.claw) s = (!primary.pinch && primary.avgCurl > 0.28 && primary.avgCurl < 0.7) ? 0.82 : s * 0.35;
                if (item.together) s = primary.together ? Math.max(s, 0.8) : s * 0.6;
                if (item.thumb === 'up') s = primary.thumbDir === 'up' ? 0.93 : 0.08;
                if (item.thumb === 'down') s = primary.thumbDir === 'down' ? 0.93 : 0.08;
                if (item.shape === 'L') {
                    s = primary.extended[0] && primary.extended[1] && !primary.extended[2] ? 0.88 : s * 0.4;
                }
                if (item.shape === 'C') {
                    s = primary.extended[0] && primary.extended[1] && primary.curls[1] > 0.18 ? 0.8 : s * 0.45;
                }
                if (item.high) s += primary.high ? 0.08 : -0.05;
                if (item.palmUp) s += primary.palmUp ? 0.06 : 0;

                if (item.motion) {
                    if (motion === item.motion) s += 0.18;
                    else if (motion === 'hold' && (item.holdOk || item.motion === 'hold')) s += 0.06;
                    else if (item.motion !== 'hold') s -= 0.08;
                }
            }

            var tpl = state.profile.templates[item.id];
            if (tpl && tpl.vector) {
                var sim = cosine(primary.vector, tpl.vector);
                s = s * 0.55 + ((sim + 1) / 2) * 0.45;
            }

            scores.push({ id: item.id, label: item.label, speak: item.speak, score: clamp(s, 0, 1) });
        }

        scores.sort(function (a, b) { return b.score - a.score; });

        if (scores[0] && scores[1]) {
            if (scores[0].id === 'HELLO' && scores[1].id === 'GOODBYE' && motion === 'wave') {
                scores[0] = scores.find(function (x) { return x.id === 'GOODBYE'; }) || scores[0];
            }
            if (scores[0].id === 'YOU' && motion === 'wave') {
                var where = scores.find(function (x) { return x.id === 'WHERE'; });
                var noh = scores.find(function (x) { return x.id === 'NO'; });
                if (where) scores[0] = where;
                else if (noh) scores[0] = noh;
            }
            if (scores[0].id === 'YES' && motion === 'wave') {
                var bath = scores.find(function (x) { return x.id === 'BATHROOM'; });
                if (bath) scores[0] = bath;
            }
        }

        scores.sort(function (a, b) { return b.score - a.score; });
        return scores;
    }

    function outputLangId() {
        var sel = $('outLang');
        if (sel && sel.value) return sel.value;
        try {
            return localStorage.getItem('sb-out-lang') || 'en';
        } catch (err) {
            return 'en';
        }
    }

    function outputLang() {
        var pack = window.SB_LANGS;
        var id = outputLangId();
        if (!pack) return { id: 'en', speech: 'en-US' };
        var i;
        for (i = 0; i < pack.list.length; i++) {
            if (pack.list[i].id === id) return pack.list[i];
        }
        return pack.list[0];
    }

    function glossOf(id, lang) {
        var pack = window.SB_LANGS;
        var row = pack && pack.gloss && pack.gloss[id];
        if (row && row[lang]) return row[lang];
        var item = vocabById(id);
        return item ? item.speak : id;
    }

    function phraseLine(keys, lang) {
        var pack = window.SB_LANGS;
        var row = pack && pack.phrases && pack.phrases[keys.join('|')];
        if (row && row[lang]) return row[lang];
        return '';
    }

    function expandSentence(ids) {
        if (!ids.length) return '';
        var lang = outputLangId();
        var best = null;
        var bestLen = 0;
        var p;
        for (p = 0; p < PHRASES.length; p++) {
            var keys = PHRASES[p].keys;
            if (keys.length > ids.length) continue;
            var ok = true;
            var k;
            for (k = 0; k < keys.length; k++) {
                if (ids[k] !== keys[k]) { ok = false; break; }
            }
            if (ok && keys.length > bestLen) {
                best = PHRASES[p];
                bestLen = keys.length;
            }
        }
        if (best && bestLen === ids.length) {
            var phrase = phraseLine(best.keys, lang);
            if (phrase) return phrase;
        }
        var words = ids.map(function (id) { return glossOf(id, lang); });
        var tight = lang === 'zh' || lang === 'ja';
        var joined = words.join(tight ? '' : ' ');
        if (!joined) return '';
        if (tight) return joined;
        return joined.charAt(0).toUpperCase() + joined.slice(1) + (joined.indexOf('?') >= 0 ? '' : '.');
    }

    function speak(text) {
        if (!state.ttsOn || !text || !window.speechSynthesis) return;
        window.speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(text);
        var lang = outputLang();
        u.rate = 0.95;
        u.lang = lang.speech || 'en-US';
        var voices = window.speechSynthesis.getVoices();
        var code = (lang.speech || 'en').slice(0, 2).toLowerCase();
        var match = voices.filter(function (voice) {
            return voice.lang && voice.lang.toLowerCase().indexOf(code) === 0;
        })[0];
        if (match) u.voice = match;
        window.speechSynthesis.speak(u);
    }

    function setGuess(label, meta, conf) {
        if ($('liveGuess')) $('liveGuess').textContent = label;
        if ($('liveGuessMeta')) $('liveGuessMeta').textContent = meta;
        if ($('confBar')) $('confBar').style.width = Math.round(clamp(conf, 0, 1) * 100) + '%';
    }

    function recognizedText() {
        var last = state.lastRecognition;
        if (!last || !last.success) return '';
        var lang = outputLangId();
        var glossId = CLASS_TO_GLOSS[last.prediction];
        if (glossId) {
            var gloss = glossOf(glossId, lang);
            if (gloss) return gloss;
        }
        var map = last.translations || null;
        if (map && map[lang]) return map[lang];
        if (map && map.en) return map.en;
        return last.translatedText || last.label || '';
    }

    function renderSentence() {
        var text = state.liveSentence || recognizedText() || expandSentence(state.committed);
        var emptyMsg = 'Sign to see the translation here…';
        var display = text || emptyMsg;
        var box = $('sentenceBox');
        if (box) {
            box.textContent = display;
            box.classList.toggle('is-empty', !text);
        }
        var side = $('sentenceBoxSide');
        if (side) side.textContent = display;
        var caption = $('captionBar');
        if (caption) caption.classList.toggle('has-text', !!text);
        var chips = $('signChips');
        if (chips) {
            chips.innerHTML = '';
            state.committed.forEach(function (id) {
                var item = vocabById(id);
                var pill = document.createElement('span');
                pill.className = 'sb-sign-pill';
                pill.textContent = item ? item.label : id;
                chips.appendChild(pill);
            });
        }
        return text;
    }

    function pushLog(containerId, title, body) {
        var box = $(containerId);
        if (!box) return;
        var item = document.createElement('div');
        item.className = 'sb-log-item';
        item.innerHTML = '<strong>' + title + '</strong>' + escapeHtml(body);
        box.prepend(item);
        while (box.children.length > 8) box.removeChild(box.lastChild);
    }

    function escapeHtml(s) {
        return String(s).replace(/[&<>"']/g, function (c) {
            return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
        });
    }

    function showClarify(top) {
        var box = $('clarifyBox');
        var chips = $('clarifyChips');
        if (!box || !chips) return;
        chips.innerHTML = '';
        var options = top.slice(0, 3);
        options.forEach(function (opt) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'sb-chip';
            btn.textContent = opt.label + ' · ' + Math.round(opt.score * 100) + '%';
            btn.addEventListener('click', function () {
                commitSign(opt.id, 1, true);
                hideClarify();
            });
            chips.appendChild(btn);
        });
        box.classList.add('show');
        state.pendingClarify = top;
    }

    function hideClarify() {
        var box = $('clarifyBox');
        if (box) box.classList.remove('show');
        state.pendingClarify = null;
    }

    function commitSign(id, conf, fromClarify) {
        var last = state.committed[state.committed.length - 1];
        if (last === id && now() - state.lastCommitAt < 900) return;
        state.committed.push(id);
        state.lastCommitAt = now();
        state.pending = null;
        state.pendingCount = 0;
        var item = vocabById(id);
        var label = item ? item.label : id;
        pushLog('signLog', fromClarify ? 'Corrected' : 'Recognised', label + ' (' + Math.round(conf * 100) + '%)');
        renderSentence();
        setGuess(label, 'Added to translation', conf);
        if (boot.mode === 'translate' && item) {
            speak(glossOf(id, outputLangId()));
        }
        placeCue($('cueA'), 0.5, 0.18, label);
        clearTimeout(commitSign._cue);
        commitSign._cue = setTimeout(function () { placeCue($('cueA'), 0, 0, ''); }, 900);
    }

    function maybeFinaliseSentence() {
        if (!state.committed.length) return;
        if (now() - state.lastCommitAt < 1200) return;
        if (now() - state.lastHandAt < 500) return;
        var text = renderSentence();
        if (text && text !== state.spokenFor) {
            state.spokenFor = text;
            if (boot.mode === 'translate') {
                saveSentenceToDatabase(text);
                toast('Translated: ' + text);
            } else {
                speak(text);
            }
            pushLog('signLog', 'Sentence', text);
        }
    }

    function onHands(landmarksList) {
        var overlay = $('sbOverlay');
        if (!overlay) return;
        var ctx = overlay.getContext('2d');
        overlay.width = overlay.clientWidth;
        overlay.height = overlay.clientHeight;
        ctx.clearRect(0, 0, overlay.width, overlay.height);

        if (!landmarksList || !landmarksList.length) {
            if (!state.lastRecognition && !state.recognizing) {
                setGuess('—', 'Hold a sign in frame', 0);
            }
            placeCue($('cueB'), 0, 0, '');
            return;
        }

        state.lastHandAt = now();
        drawFaceBox(ctx, overlay, landmarksList);
        landmarksList.forEach(function (lm, i) {
            drawHand(ctx, overlay, lm, i === 0 ? 'rgba(192,132,252,0.95)' : 'rgba(96,165,250,0.95)');
        });
    }

    function drawHand(ctx, canvas, lm, tint) {
        var isPink = tint && String(tint).indexOf('192') !== -1;
        var stroke = isPink ? 'rgba(244, 162, 184, 0.95)' : 'rgba(79, 149, 194, 0.95)';
        var fill = isPink ? 'rgba(244, 180, 198, 0.45)' : 'rgba(126, 184, 218, 0.4)';
        var joint = isPink ? '#ffe4ec' : '#e8f5fc';
        ctx.fillStyle = fill;
        ctx.beginPath();
        [0, 5, 9, 13, 17].forEach(function (hi, i) {
            var p = lm[hi];
            var x = (1 - p.x) * canvas.width;
            var y = p.y * canvas.height;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.fill();
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = stroke;
        ctx.lineCap = 'round';
        ctx.shadowColor = stroke;
        ctx.shadowBlur = 8;
        HAND_EDGES.forEach(function (edge) {
            var a = lm[edge[0]];
            var b = lm[edge[1]];
            ctx.beginPath();
            ctx.moveTo((1 - a.x) * canvas.width, a.y * canvas.height);
            ctx.lineTo((1 - b.x) * canvas.width, b.y * canvas.height);
            ctx.stroke();
        });
        ctx.shadowBlur = 0;
        ctx.fillStyle = joint;
        lm.forEach(function (p) {
            ctx.beginPath();
            ctx.arc((1 - p.x) * canvas.width, p.y * canvas.height, 3.8, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    function drawFaceBox(ctx, canvas, landmarksList) {
        if (!landmarksList || !landmarksList.length) return;
        var xs = [], ys = [];
        landmarksList.forEach(function (lm) {
            [0, 5, 9, 13, 17].forEach(function (i) {
                xs.push(1 - lm[i].x);
                ys.push(lm[i].y);
            });
        });
        var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs), minY = Math.min.apply(null, ys);
        var faceW = clamp((maxX - minX) * 1.4, 0.2, 0.44) * canvas.width;
        var faceH = faceW * 1.28;
        var cx = ((minX + maxX) / 2) * canvas.width;
        var cy = Math.max(faceH * 0.58, (minY * canvas.height) - faceH * 0.88);
        var x = cx - faceW / 2, y = cy - faceH / 2, len = Math.min(faceW, faceH) * 0.18, r = 14;
        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.lineWidth = 2.6;
        ctx.shadowColor = 'rgba(31, 59, 87, 0.25)';
        ctx.shadowBlur = 4;
        function corner(cx0, cy0, dx, dy) {
            ctx.beginPath();
            ctx.moveTo(cx0 + dx * len, cy0);
            ctx.arcTo(cx0, cy0, cx0, cy0 + dy * len, r * 0.55);
            ctx.lineTo(cx0, cy0 + dy * len);
            ctx.stroke();
        }
        corner(x, y, 1, 1);
        corner(x + faceW, y, -1, 1);
        corner(x, y + faceH, 1, -1);
        corner(x + faceW, y + faceH, -1, -1);
        ctx.shadowBlur = 0;
    }

    function placeCue(el, x, y, text) {
        if (!el) return;
        if (!text) { el.hidden = true; return; }
        el.hidden = false;
        el.textContent = text;
        el.style.left = (x * 100) + '%';
        el.style.top = (y * 100) + '%';
    }

    var FINGER_NAMES = ['thumb', 'index finger', 'middle finger', 'ring finger', 'pinky'];
    var MOTION_TIPS = {
        wave: 'Move your hand side to side.',
        nod: 'Move your hand up and down.',
        circle: 'Trace a small circle with your hand.',
        thrust: 'Move your hand forward, away from your body.',
        pull: 'Pull your hand in toward your body.',
        up: 'Lift your hand upward.',
        hold: 'Hold your hand still.'
    };

    function practiceTargetScore(ranked, targetId) {
        if (!ranked) return 0;
        for (var i = 0; i < ranked.length; i++) {
            if (ranked[i].id === targetId) return ranked[i].score;
        }
        return 0;
    }

    function practiceTips(landmarks, motion, target) {
        var tips = [];
        if (!landmarks || !landmarks.length || !target) {
            return ['Place your hand in front of the camera, with the palm easy to see.'];
        }
        var seen = extractFeatures(landmarks[0]);
        if (target.twoHands && landmarks.length < 2) {
            tips.push('This sign uses both hands. Bring your other hand into the frame.');
        }
        if (target.fingers && !target.twoHands) {
            target.fingers.forEach(function (expected, index) {
                if (expected === null || expected === undefined) return;
                if (expected === seen.extended[index]) return;
                tips.push(expected
                    ? 'Straighten your ' + FINGER_NAMES[index] + '.'
                    : 'Curl your ' + FINGER_NAMES[index] + ' in.');
            });
        }
        if (target.pinch && !seen.pinch) tips.push('Touch your thumb and index finger together.');
        if (target.high && !seen.high) tips.push('Raise the hand higher, closer to your face.');
        if (target.motion && target.motion !== 'hold' && motion !== target.motion && !(motion === 'hold' && target.holdOk)) {
            tips.push(MOTION_TIPS[target.motion] || 'Copy the movement shown on the model.');
        }
        return tips.slice(0, 3);
    }

    function renderPracticeScore(percent, tips, ready) {
        var value = $('practiceScoreValue');
        var bar = $('practiceScoreBar');
        var note = $('practiceScoreNote');
        var list = $('practiceTips');
        var shown = ready ? Math.round(clamp(percent, 0, 100)) : null;
        if (value) value.textContent = shown === null ? '—' : shown + '%';
        if (bar) bar.style.width = (shown === null ? 0 : shown) + '%';
        if (note) {
            note.textContent = shown === 100
                ? 'That matches the practice model.'
                : 'Show the sign to the camera. This score comes from the hand tracker.';
        }
        if (!list) return;
        list.innerHTML = '';
        (tips || []).forEach(function (tip) {
            var item = document.createElement('li');
            item.textContent = tip;
            list.appendChild(item);
        });
    }

    function updatePracticeCues(landmarksList, ranked, targetId) {
        var cueA = $('cueA'), cueB = $('cueB'), hold = $('holdRing');
        if (!landmarksList || !landmarksList.length) {
            placeCue(cueA, 0, 0, '');
            placeCue(cueB, 0, 0, '');
            if (hold) hold.hidden = true;
            return;
        }
        var wrist = { x: 1 - landmarksList[0][0].x, y: landmarksList[0][0].y };
        var best = ranked && ranked[0];
        var tip = (!best || best.score < 0.4) ? 'Show the ASL sign'
            : (best.id !== targetId) ? 'Match the model'
            : (best.score < 0.62) ? 'Adjust Hand Rotation' : 'Hold steady';
        placeCue(cueA, clamp(wrist.x, 0.12, 0.88), clamp(wrist.y - 0.06, 0.08, 0.85), tip);
        if (landmarksList[1]) {
            var w1 = { x: 1 - landmarksList[1][0].x, y: landmarksList[1][0].y };
            placeCue(cueB, clamp(w1.x, 0.12, 0.88), clamp(w1.y - 0.06, 0.08, 0.85),
                best && best.id === targetId && best.score >= 0.55 ? 'Wait' : 'Follow ASL demo');
        } else placeCue(cueB, 0, 0, '');
        if (hold) hold.hidden = !(best && best.id === targetId && best.score >= 0.5 && best.score < 0.78);
    }

    function showFeedback(msg) {
        var pill = $('feedbackPill'), line = $('feedbackText');
        if (!pill || !line) return;
        line.textContent = msg;
        pill.hidden = false;
        pill.classList.add('show');
        clearTimeout(showFeedback._t);
        showFeedback._t = setTimeout(function () { pill.classList.remove('show'); }, 2600);
    }

    function currentPractice() { return PRACTICE_LESSON[state.practiceIndex] || PRACTICE_LESSON[0]; }

    function titleCase(s) {
        return String(s || '').toLowerCase().replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    }

    function updatePracticeHeader() {
        var item = currentPractice();
        var vocab = vocabById(item.id);
        if ($('levelBadge')) $('levelBadge').textContent = 'Level ' + item.level;
        if ($('lessonMeta')) $('lessonMeta').textContent = 'Sign ' + (state.practiceIndex + 1) + ' of ' + PRACTICE_LESSON.length;
        if ($('nowSigning')) $('nowSigning').textContent = vocab ? titleCase(vocab.label) : item.id;
        if ($('howHint')) $('howHint').textContent = vocab ? vocab.how : 'Copy the model.';
        renderPracticeScore(0, ['Show this sign to the camera.'], false);
    }

    function replayPracticeDemo() {
        var item = currentPractice();
        var vocab = vocabById(item.id);
        playText(vocab ? vocab.speak : item.id);
        clearTimeout(replayPracticeDemo._t);
        replayPracticeDemo._t = setTimeout(function () {
            if (!state.practiceDone && boot.mode === 'practice') replayPracticeDemo();
        }, 2800);
    }

    function advancePractice(fromSuccess) {
        state.practiceMatch = 0;
        state.practiceDone = false;
        if (state.practiceIndex < PRACTICE_LESSON.length - 1) state.practiceIndex++;
        else {
            state.practiceIndex = 0;
            if (fromSuccess) showFeedback('ASL lesson complete — looping again!');
        }
        updatePracticeHeader();
        replayPracticeDemo();
    }

    function onPracticeHands(landmarksList) {
        var overlay = $('sbOverlay');
        if (!overlay) return;
        var ctx = overlay.getContext('2d');
        overlay.width = overlay.clientWidth;
        overlay.height = overlay.clientHeight;
        ctx.clearRect(0, 0, overlay.width, overlay.height);
        var target = currentPractice().id;
        if (!landmarksList || !landmarksList.length) {
            updatePracticeCues([], null, target);
            setGuess('—', 'No hand in view', 0);
            renderPracticeScore(0, practiceTips([], 'hold', vocabById(target)), true);
            return;
        }
        state.lastHandAt = now();
        drawFaceBox(ctx, overlay, landmarksList);
        landmarksList.forEach(function (lm, i) {
            drawHand(ctx, overlay, lm, i === 0 ? 'rgba(192,132,252,0.95)' : 'rgba(96,165,250,0.95)');
        });
        var wrist = landmarksList[0][0];
        state.history.push({ x: wrist.x, y: wrist.y, z: wrist.z || 0, t: now() });
        if (state.history.length > 14) state.history.shift();
        var motion = motionFromHistory(state.history);
        var ranked = classify(landmarksList, motion);
        updatePracticeCues(landmarksList, ranked, target);
        var vocab = vocabById(target);
        var tips = practiceTips(landmarksList, motion, vocab);
        var raw = Math.round(clamp(practiceTargetScore(ranked, target), 0, 1) * 100);
        var matched = !tips.length && raw >= 85;
        var percent = state.practiceDone || matched ? 100 : Math.min(raw, 99);
        if (!tips.length && !matched) tips = ['Make the handshape clearer and hold it for a moment.'];
        renderPracticeScore(percent, percent === 100 ? ['Hold that shape. Nothing else to change.'] : tips, true);
        if (!ranked.length) return;
        setGuess(vocab ? titleCase(vocab.label) : target, 'Accuracy ' + percent + '%', percent / 100);
        if (state.practiceDone) return;
        if (percent >= 92) state.practiceMatch++;
        else state.practiceMatch = Math.max(0, state.practiceMatch - 1);
        if (state.practiceMatch >= 8) {
            state.practiceDone = true;
            renderPracticeScore(100, ['Hold that shape. This one matches.'], true);
            showFeedback(currentPractice().cheer || 'That matches.');
            speak(vocab ? vocab.speak : 'Excellent');
            setTimeout(function () { advancePractice(true); }, 2200);
        }
    }

    async function createHands() {
        if (state.hands) return state.hands;
        if (typeof Hands === 'undefined') {
            throw new Error('Hand tracking library failed to load.');
        }
        var hands = new Hands({
            locateFile: function (file) {
                return 'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/' + file;
            }
        });
        hands.setOptions({
            maxNumHands: 2,
            modelComplexity: 1,
            minDetectionConfidence: 0.65,
            minTrackingConfidence: 0.55
        });
        if (typeof hands.initialize === 'function') {
            await hands.initialize();
        }
        state.hands = hands;
        return hands;
    }

    async function startVideoPreview(videoEl) {
        if (!videoEl) return;
        try {
            var stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
                audio: false
            });
            if (state.stream) {
                state.stream.getTracks().forEach(function (t) { t.stop(); });
            }
            state.stream = stream;
            videoEl.srcObject = stream;
            await videoEl.play();
            if ($('cameraOff')) $('cameraOff').classList.remove('show');
        } catch (err) {
            if ($('cameraOff')) $('cameraOff').classList.add('show');
            toast('Allow the camera to see yourself.');
        }
    }

    function cameraErrorMessage(err) {
        var name = err && err.name;
        if (!window.isSecureContext) {
            return 'Open http://127.0.0.1:8080 in Chrome or Safari. This address cannot use the camera.';
        }
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
            return 'Please allow camera access to recognize BIM signs.';
        }
        if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
            return 'No camera was found. Connect a camera and turn it on again.';
        }
        if (name === 'NotReadableError' || name === 'TrackStartError') {
            return 'The camera is already in use by another app. Close that app and press the button again.';
        }
        return (err && err.message) || 'Could not open the camera.';
    }

    function requestCameraNow() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            return Promise.reject(new Error('This browser cannot open a camera. Try Chrome or Safari.'));
        }
        if (!window.isSecureContext) {
            return Promise.reject(new Error('Open http://127.0.0.1:8080 in Chrome or Safari. This address cannot use the camera.'));
        }
        var attempts = [
            { video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
            { video: true, audio: false }
        ];
        function tryAt(index) {
            return navigator.mediaDevices.getUserMedia(attempts[index]).catch(function (err) {
                var blocked = err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError');
                if (!blocked && index + 1 < attempts.length) return tryAt(index + 1);
                throw err;
            });
        }
        return tryAt(0);
    }

    function showCameraMessage(text) {
        var off = $('cameraOff');
        if (!off) return;
        off.textContent = text;
        off.classList.add('show');
    }

    function hideCameraMessage() {
        var off = $('cameraOff');
        if (off) off.classList.remove('show');
    }

    async function startCamera(videoEl, overlayEl, idleEl, liveEl, onLandmarks, streamPromise) {
        if (!videoEl) throw new Error('Camera view is missing.');
        if (!streamPromise) streamPromise = requestCameraNow();
        var stream;
        try {
            stream = await streamPromise;
        } catch (err) {
            throw new Error(cameraErrorMessage(err));
        }
        if (!state.userWantsCamera) {
            stream.getTracks().forEach(function (track) { track.stop(); });
            return false;
        }
        if (state.stream && state.stream !== stream) {
            state.stream.getTracks().forEach(function (track) { track.stop(); });
        }
        state.stream = stream;
        state.cameraStarting = false;
        videoEl.muted = true;
        videoEl.playsInline = true;
        videoEl.srcObject = stream;
        try { await videoEl.play(); } catch (playErr) { /* preview can still attach */ }
        if (idleEl) idleEl.classList.add('hidden');
        if (liveEl) liveEl.classList.add('on');
        hideCameraMessage();
        if ($('liveDot')) $('liveDot').classList.add('on');
        setCamIcon(true);
        var stage = $('cameraStage');
        if (stage) {
            stage.classList.add('is-starting');
            setTimeout(function () { stage.classList.remove('is-starting'); }, 500);
        }

        try {
            var hands = await createHands();
            if (!state.userWantsCamera || state.stream !== stream) return true;
            hands.onResults(function (results) {
                if (onLandmarks) onLandmarks(results.multiHandLandmarks || []);
            });
            state.running = true;
            var loop = async function () {
                if (!state.running || state.stream !== stream) return;
                if (videoEl.readyState >= 2) {
                    try { await hands.send({ image: videoEl }); } catch (e) { /* ignore frame errors */ }
                }
                if (state.running && state.stream === stream) state.raf = requestAnimationFrame(loop);
            };
            loop();
        } catch (trackErr) {
            toast((trackErr && trackErr.message) || 'The camera is on, but hand tracking did not start.');
        }
        return true;
    }

    function showLiveSentence(text) {
        state.liveSentence = text;
        renderSentence();
        setGuess(text, 'Live translation', 0);
    }

    function stopLiveSign() {
        var recorder = state.liveRecorder;
        state.liveRecorder = null;
        state.liveStream = null;
        if (recorder && recorder.state !== 'inactive') {
            try { recorder.stop(); } catch (err) { /* recorder already ended */ }
        }
        var socket = state.liveSocket;
        state.liveSocket = null;
        if (socket) {
            try {
                if (socket.readyState === 1) socket.send('DONE');
                socket.close();
            } catch (err) { /* socket already closed */ }
        }
    }

    function startLiveSign(stream) {
        if (boot.mode !== 'translate' || !stream) return;
        if (state.liveStream === stream && state.liveSocket) return;
        var status = state.recognitionStatus;
        if (status && !status.signSpeak) {
            if ($('camHelp')) {
                $('camHelp').textContent = 'Add SIGN_SPEAK_API_KEY in the server .env, then restart, for live translation.';
            }
            return;
        }
        stopLiveSign();
        var mime = '';
        if (window.MediaRecorder && MediaRecorder.isTypeSupported) {
            if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9')) mime = 'video/webm;codecs=vp9';
            else if (MediaRecorder.isTypeSupported('video/webm;codecs=vp8')) mime = 'video/webm;codecs=vp8';
            else if (MediaRecorder.isTypeSupported('video/mp4')) mime = 'video/mp4';
        }
        if (!window.MediaRecorder) return;
        var options = { bitsPerSecond: 1000000 };
        if (mime) options.mimeType = mime;
        var recorder;
        try {
            recorder = new MediaRecorder(stream, options);
        } catch (err) {
            return;
        }
        var socket = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/live-translate');
        state.liveSocket = socket;
        state.liveRecorder = recorder;
        state.liveStream = stream;
        socket.onmessage = function (event) {
            var data;
            try { data = JSON.parse(event.data); } catch (err) { return; }
            if (data && data.text) showLiveSentence(data.text);
            else if (data && data.error && $('camHelp')) $('camHelp').textContent = data.error;
        };
        socket.onerror = function () {
            if ($('camHelp')) $('camHelp').textContent = 'Live translation is not connected. Check the Sign-Speak key and restart the server.';
        };
        recorder.ondataavailable = function (event) {
            if (!event.data || !event.data.size || socket.readyState !== 1) return;
            event.data.arrayBuffer().then(function (buffer) {
                if (socket.readyState === 1) socket.send(buffer);
            }).catch(function () { /* skip a dropped slice */ });
        };
        socket.onopen = function () {
            if (state.liveRecorder === recorder && recorder.state === 'inactive') recorder.start(700);
        };
    }

    function stopCamera() {
        stopLiveSign();
        state.running = false;
        cancelAnimationFrame(state.raf);
        if (state.stream) {
            state.stream.getTracks().forEach(function (t) { t.stop(); });
            state.stream = null;
        }
        ['sbVideo', 'sbCalVideo'].forEach(function (id) {
            var v = $(id);
            if (v) v.srcObject = null;
        });
        var live = $('liveChip');
        if (live) live.classList.remove('on');
        var idle = $('cameraIdle');
        if (idle) idle.classList.remove('hidden');
        var calIdle = $('calIdle');
        if (calIdle) calIdle.classList.remove('hidden');
    }

    /* ── Avatar ── */

    function handShapeFingers(shape) {
        var map = {
            open: [1, 1, 1, 1, 1],
            fist: [0, 0, 0, 0, 0],
            point: [0, 1, 0, 0, 0],
            thumb_up: [1, 0, 0, 0, 0],
            thumb_down: [1, 0, 0, 0, 0],
            v: [0, 1, 1, 0, 0],
            w: [0, 1, 1, 1, 0],
            l: [1, 1, 0, 0, 0],
            c: [1, 1, 0, 0, 0],
            ily: [1, 1, 0, 0, 1],
            y: [1, 0, 0, 0, 1],
            pinch: [1, 1, 0, 0, 0],
            pinky: [0, 0, 0, 0, 1]
        };
        return map[shape] || map.open;
    }

    var SIGN_ANIM = {
        HELLO: { ms: 1200, frames: [
            { t: 0, rh: { x: 0.58, y: 0.18, shape: 'open' } },
            { t: 1, rh: { x: 0.78, y: 0.26, shape: 'open' } }
        ]},
        GOODBYE: { ms: 1400, frames: [
            { t: 0, rh: { x: 0.66, y: 0.28, shape: 'open' } },
            { t: 0.5, rh: { x: 0.84, y: 0.24, shape: 'open' } },
            { t: 1, rh: { x: 0.64, y: 0.30, shape: 'open' } }
        ]},
        YES: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.70, y: 0.34, shape: 'fist' } },
            { t: 0.45, rh: { x: 0.70, y: 0.46, shape: 'fist' } },
            { t: 1, rh: { x: 0.70, y: 0.32, shape: 'fist' } }
        ]},
        NO: { ms: 900, frames: [
            { t: 0, rh: { x: 0.70, y: 0.34, shape: 'open' } },
            { t: 1, rh: { x: 0.70, y: 0.34, shape: 'pinch' } }
        ]},
        THANK_YOU: { ms: 1200, frames: [
            { t: 0, rh: { x: 0.56, y: 0.22, shape: 'open' } },
            { t: 1, rh: { x: 0.78, y: 0.36, shape: 'open' } }
        ]},
        PLEASE: { ms: 1400, frames: [
            { t: 0, rh: { x: 0.56, y: 0.42, shape: 'open' } },
            { t: 0.33, rh: { x: 0.64, y: 0.36, shape: 'open' } },
            { t: 0.66, rh: { x: 0.56, y: 0.48, shape: 'open' } },
            { t: 1, rh: { x: 0.56, y: 0.42, shape: 'open' } }
        ]},
        GOOD: { ms: 1200, frames: [
            { t: 0, lh: { x: 0.42, y: 0.52, shape: 'open' }, rh: { x: 0.56, y: 0.24, shape: 'open' } },
            { t: 1, lh: { x: 0.42, y: 0.52, shape: 'open' }, rh: { x: 0.46, y: 0.48, shape: 'open' } }
        ]},
        BAD: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.56, y: 0.24, shape: 'open' } },
            { t: 1, rh: { x: 0.72, y: 0.42, shape: 'open', rot: 0.6 } }
        ]},
        YOU: { ms: 800, frames: [{ t: 0, rh: { x: 0.78, y: 0.38, shape: 'point' } }, { t: 1, rh: { x: 0.82, y: 0.38, shape: 'point' } }] },
        I: { ms: 900, frames: [
            { t: 0, rh: { x: 0.62, y: 0.36, shape: 'point' } },
            { t: 1, rh: { x: 0.52, y: 0.44, shape: 'point' } }
        ]},
        WANT: { ms: 1100, frames: [
            { t: 0, lh: { x: 0.34, y: 0.48, shape: 'pinch' }, rh: { x: 0.66, y: 0.48, shape: 'pinch' } },
            { t: 1, lh: { x: 0.40, y: 0.50, shape: 'pinch' }, rh: { x: 0.60, y: 0.50, shape: 'pinch' } }
        ]},
        WHERE: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.66, y: 0.28, shape: 'point' } },
            { t: 0.5, rh: { x: 0.78, y: 0.28, shape: 'point' } },
            { t: 1, rh: { x: 0.66, y: 0.28, shape: 'point' } }
        ]},
        WHAT: { ms: 1100, frames: [
            { t: 0, lh: { x: 0.34, y: 0.46, shape: 'open' }, rh: { x: 0.66, y: 0.46, shape: 'open' } },
            { t: 0.5, lh: { x: 0.30, y: 0.48, shape: 'open' }, rh: { x: 0.70, y: 0.48, shape: 'open' } },
            { t: 1, lh: { x: 0.34, y: 0.46, shape: 'open' }, rh: { x: 0.66, y: 0.46, shape: 'open' } }
        ]},
        HELP: { ms: 1200, frames: [
            { t: 0, lh: { x: 0.40, y: 0.52, shape: 'open' }, rh: { x: 0.44, y: 0.42, shape: 'fist' } },
            { t: 1, lh: { x: 0.40, y: 0.42, shape: 'open' }, rh: { x: 0.44, y: 0.32, shape: 'fist' } }
        ]},
        WATER: { ms: 1000, frames: [
            { t: 0, rh: { x: 0.56, y: 0.24, shape: 'w' } },
            { t: 0.5, rh: { x: 0.56, y: 0.22, shape: 'w' } },
            { t: 1, rh: { x: 0.56, y: 0.24, shape: 'w' } }
        ]},
        FOOD: { ms: 1000, frames: [
            { t: 0, rh: { x: 0.56, y: 0.30, shape: 'pinch' } },
            { t: 1, rh: { x: 0.54, y: 0.24, shape: 'pinch' } }
        ]},
        LIBRARY: { ms: 1200, frames: [
            { t: 0, rh: { x: 0.70, y: 0.34, shape: 'l' } },
            { t: 0.5, rh: { x: 0.76, y: 0.28, shape: 'l' } },
            { t: 1, rh: { x: 0.70, y: 0.34, shape: 'l' } }
        ]},
        BATHROOM: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.66, y: 0.36, shape: 'fist' } },
            { t: 0.5, rh: { x: 0.78, y: 0.36, shape: 'fist' } },
            { t: 1, rh: { x: 0.66, y: 0.36, shape: 'fist' } }
        ]},
        STOP: { ms: 900, frames: [
            { t: 0, lh: { x: 0.42, y: 0.50, shape: 'open' }, rh: { x: 0.58, y: 0.30, shape: 'open' } },
            { t: 1, lh: { x: 0.42, y: 0.50, shape: 'open' }, rh: { x: 0.46, y: 0.46, shape: 'open' } }
        ]},
        OK: { ms: 900, frames: [{ t: 0, rh: { x: 0.72, y: 0.34, shape: 'pinch' } }, { t: 1, rh: { x: 0.72, y: 0.32, shape: 'pinch' } }] },
        LOVE: { ms: 1200, frames: [
            { t: 0, lh: { x: 0.40, y: 0.36, shape: 'fist' }, rh: { x: 0.60, y: 0.36, shape: 'fist' } },
            { t: 1, lh: { x: 0.44, y: 0.42, shape: 'fist' }, rh: { x: 0.56, y: 0.42, shape: 'fist' } }
        ]},
        ILY: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.70, y: 0.32, shape: 'ily' } },
            { t: 1, rh: { x: 0.72, y: 0.28, shape: 'ily' } }
        ]},
        PHONE: { ms: 1100, frames: [{ t: 0, rh: { x: 0.60, y: 0.22, shape: 'y' } }, { t: 1, rh: { x: 0.58, y: 0.20, shape: 'y' } }] },
        SORRY: { ms: 1300, frames: [
            { t: 0, rh: { x: 0.54, y: 0.42, shape: 'fist' } },
            { t: 0.5, rh: { x: 0.62, y: 0.38, shape: 'fist' } },
            { t: 1, rh: { x: 0.54, y: 0.46, shape: 'fist' } }
        ]},
        REPEAT: { ms: 1100, frames: [
            { t: 0, lh: { x: 0.42, y: 0.50, shape: 'open' }, rh: { x: 0.58, y: 0.36, shape: 'open' } },
            { t: 1, lh: { x: 0.42, y: 0.50, shape: 'open' }, rh: { x: 0.46, y: 0.46, shape: 'open' } }
        ]},
        UNDERSTAND: { ms: 1000, frames: [
            { t: 0, rh: { x: 0.58, y: 0.22, shape: 'point' } },
            { t: 1, rh: { x: 0.60, y: 0.14, shape: 'point' } }
        ]},
        NAME: { ms: 1000, frames: [
            { t: 0, lh: { x: 0.44, y: 0.40, shape: 'v' }, rh: { x: 0.56, y: 0.36, shape: 'v' } },
            { t: 1, lh: { x: 0.46, y: 0.40, shape: 'v' }, rh: { x: 0.52, y: 0.40, shape: 'v' } }
        ]},
        COMMUNITY: { ms: 1100, frames: [
            { t: 0, lh: { x: 0.38, y: 0.40, shape: 'c' }, rh: { x: 0.62, y: 0.40, shape: 'c' } },
            { t: 1, lh: { x: 0.44, y: 0.40, shape: 'c' }, rh: { x: 0.56, y: 0.40, shape: 'c' } }
        ]},
        EMERGENCY: { ms: 1300, frames: [
            { t: 0, lh: { x: 0.28, y: 0.30, shape: 'open' }, rh: { x: 0.72, y: 0.30, shape: 'open' } },
            { t: 0.5, lh: { x: 0.22, y: 0.24, shape: 'open' }, rh: { x: 0.78, y: 0.24, shape: 'open' } },
            { t: 1, lh: { x: 0.28, y: 0.32, shape: 'open' }, rh: { x: 0.72, y: 0.32, shape: 'open' } }
        ]},
        TIME: { ms: 1100, frames: [
            { t: 0, lh: { x: 0.40, y: 0.46, shape: 'fist' }, rh: { x: 0.48, y: 0.40, shape: 'point' } },
            { t: 1, lh: { x: 0.40, y: 0.46, shape: 'fist' }, rh: { x: 0.42, y: 0.44, shape: 'point' } }
        ]},
        COAT: { ms: 1600, frames: [
            { t: 0, lh: { x: 0.38, y: 0.26, shape: 'fist' }, rh: { x: 0.62, y: 0.26, shape: 'fist' } },
            { t: 0.55, lh: { x: 0.40, y: 0.40, shape: 'fist' }, rh: { x: 0.60, y: 0.40, shape: 'fist' } },
            { t: 1, lh: { x: 0.42, y: 0.50, shape: 'fist' }, rh: { x: 0.58, y: 0.50, shape: 'fist' } }
        ]}
    };

    var LETTER_SHAPE = {
        A: 'fist', B: 'open', C: 'c', D: 'point', E: 'fist', F: 'pinch', G: 'l', H: 'v',
        I: 'pinky', K: 'v', L: 'l', M: 'fist', N: 'fist', O: 'pinch', P: 'v', Q: 'l',
        R: 'v', S: 'fist', T: 'fist', U: 'v', V: 'v', W: 'w', X: 'point', Y: 'y', Z: 'point'
    };

    function restPose() {
        return {
            lh: { x: 0.30, y: 0.62, shape: 'open', rot: -0.42 },
            rh: { x: 0.70, y: 0.36, shape: 'open', rot: 0.28 }
        };
    }

    function lerp(a, b, t) { return a + (b - a) * t; }

    function interpHand(a, b, t) {
        a = a || restPose().rh;
        b = b || a;
        return {
            x: lerp(a.x, b.x, t),
            y: lerp(a.y, b.y, t),
            rot: lerp(a.rot || 0, b.rot || 0, t),
            shape: t < 0.5 ? a.shape : b.shape
        };
    }

    function poseAt(anim, t) {
        var frames = anim.frames;
        if (t <= 0) return { lh: frames[0].lh || restPose().lh, rh: frames[0].rh || restPose().rh };
        if (t >= 1) {
            var last = frames[frames.length - 1];
            return { lh: last.lh || restPose().lh, rh: last.rh || restPose().rh };
        }
        for (var i = 0; i < frames.length - 1; i++) {
            if (t >= frames[i].t && t <= frames[i + 1].t) {
                var u = (t - frames[i].t) / (frames[i + 1].t - frames[i].t || 1);
                return {
                    lh: interpHand(frames[i].lh || restPose().lh, frames[i + 1].lh || restPose().lh, u),
                    rh: interpHand(frames[i].rh, frames[i + 1].rh, u)
                };
            }
        }
        var f = frames[frames.length - 1];
        return { lh: f.lh || restPose().lh, rh: f.rh || restPose().rh };
    }

    function drawSigner(ctx, w, h, pose) {
        ctx.clearRect(0, 0, w, h);
        var cx = w * 0.5;
        var cy = h * 0.55;
        var s = Math.min(w, h) / 380;
        var ambience = ctx.createRadialGradient(cx, cy, 10 * s, cx, cy + 20 * s, Math.max(w, h) * 0.48);
        ambience.addColorStop(0, 'rgba(167, 216, 240, 0.35)');
        ambience.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = ambience;
        ctx.fillRect(0, 0, w, h);
        var skin = ctx.createLinearGradient(cx, cy - 100 * s, cx, cy + 150 * s);
        skin.addColorStop(0, '#e8f5fc');
        skin.addColorStop(0.45, '#b7daf2');
        skin.addColorStop(1, '#7eb8da');
        ctx.fillStyle = skin;
        ctx.beginPath();
        ctx.moveTo(cx - 62 * s, cy - 28 * s);
        ctx.bezierCurveTo(cx - 88 * s, cy + 20 * s, cx - 82 * s, cy + 90 * s, cx - 74 * s, cy + 148 * s);
        ctx.lineTo(cx + 74 * s, cy + 148 * s);
        ctx.bezierCurveTo(cx + 82 * s, cy + 90 * s, cx + 88 * s, cy + 20 * s, cx + 62 * s, cy - 28 * s);
        ctx.bezierCurveTo(cx + 20 * s, cy - 58 * s, cx - 20 * s, cy - 58 * s, cx - 62 * s, cy - 28 * s);
        ctx.fill();
        drawJointGlow(ctx, cx, cy + 8 * s, 78 * s, 'rgba(255, 255, 255, 0.55)');
        ctx.fillStyle = '#b7daf2';
        roundRect(ctx, cx - 16 * s, cy - 88 * s, 32 * s, 42 * s, 12 * s);
        ctx.fill();
        ctx.fillStyle = skin;
        ctx.beginPath();
        ctx.ellipse(cx, cy - 118 * s, 46 * s, 52 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        drawMannequinArm(ctx, cx - 56 * s, cy - 12 * s, pose.lh, -1, s);
        drawMannequinArm(ctx, cx + 56 * s, cy - 12 * s, pose.rh, 1, s);
        drawJointGlow(ctx, pose.lh.x * w, pose.lh.y * h, 36 * s, 'rgba(167, 216, 240, 0.55)');
        drawJointGlow(ctx, pose.rh.x * w, pose.rh.y * h, 36 * s, 'rgba(126, 184, 218, 0.5)');
        drawMannequinHand(ctx, pose.lh.x * w, pose.lh.y * h, pose.lh.shape, -1, s, pose.lh.rot || -0.15);
        drawMannequinHand(ctx, pose.rh.x * w, pose.rh.y * h, pose.rh.shape, 1, s, pose.rh.rot || 0.15);
    }

    function drawJointGlow(ctx, x, y, r, color) {
        var g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
    }

    function drawMannequinArm(ctx, sx, sy, hand, dir, s) {
        var hx = hand.x * ctx.canvas.width;
        var hy = hand.y * ctx.canvas.height;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#7eb8da';
        ctx.lineWidth = 30 * s;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo((sx + hx) / 2 + dir * 22 * s, (sy + hy) / 2 + 14 * s, hx, hy);
        ctx.stroke();
    }

    function drawMannequinHand(ctx, x, y, shape, dir, scale, rot) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot || 0);
        ctx.scale(dir, 1);
        var s = scale;
        ctx.fillStyle = '#d4ebfa';
        ctx.beginPath();
        ctx.ellipse(2 * s, -2 * s, 24 * s, 20 * s, 0.1, 0, Math.PI * 2);
        ctx.fill();
        [
            { x: -20 * s, y: -2 * s, a: -1.05, w: 7 * s, len: 28 * s },
            { x: -9 * s, y: -18 * s, a: -0.18, w: 7.2 * s, len: 34 * s },
            { x: 2 * s, y: -20 * s, a: 0, w: 7.5 * s, len: 36 * s },
            { x: 13 * s, y: -18 * s, a: 0.16, w: 7 * s, len: 32 * s },
            { x: 20 * s, y: -10 * s, a: 0.4, w: 6.2 * s, len: 26 * s }
        ].forEach(function (f, i) {
            var curl = fingerCurlFor(shape, i);
            ctx.save();
            ctx.translate(f.x, f.y);
            ctx.rotate(f.a + curl * 1.1);
            ctx.strokeStyle = '#9ec9e8';
            ctx.lineCap = 'round';
            ctx.lineWidth = f.w;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(curl * f.w, -f.len * 0.55, 0, -f.len * (1 - curl * 0.4));
            ctx.stroke();
            ctx.restore();
        });
        ctx.restore();
    }

    function roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    function drawGloveArm(ctx, hx, hy, rot, dir, scale) {
        var len = 180 * scale;
        var ang = (rot || 0) + (dir < 0 ? Math.PI * 0.62 : Math.PI * 0.38);
        ctx.strokeStyle = '#9aa3ad';
        ctx.lineCap = 'round';
        ctx.lineWidth = 48 * scale;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx + Math.cos(ang) * len, hy + Math.sin(ang) * len);
        ctx.stroke();
    }

    function drawSensorPad(ctx, x, y, w, h, ang) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang || 0);
        var g = ctx.createRadialGradient(-w * 0.2, -h * 0.2, 2, 0, 0, Math.max(w, h));
        g.addColorStop(0, '#6b7280');
        g.addColorStop(0.55, '#374151');
        g.addColorStop(1, '#111827');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 0, w, h, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        for (var i = -5; i <= 5; i++) {
            for (var j = -4; j <= 4; j++) {
                if ((i + j) % 2 === 0) ctx.fillRect(i * 3.5, j * 3.5, 1.8, 1.8);
            }
        }
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(w * 0.28, 0, Math.max(6, w * 0.22), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(w * 0.28, 0, Math.max(3, w * 0.1), -0.9, 0.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w * 0.28, 0, Math.max(5, w * 0.15), -0.9, 0.9);
        ctx.stroke();
        ctx.restore();
    }

    function fingerCurlFor(shape, i) {
        var ext = handShapeFingers(shape)[i];
        if (shape === 'c' && (i === 0 || i === 1)) return 0.38;
        if (shape === 'pinch' && (i === 0 || i === 1)) return 0.62;
        if (shape === 'thumb_down' && i === 0) return 0;
        return ext ? 0.08 : 0.88;
    }

    function drawGloveFinger(ctx, x, y, ang, len, width, curl) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        var g = ctx.createLinearGradient(0, 0, 0, -len);
        g.addColorStop(0, '#dbe2ea');
        g.addColorStop(0.45, '#f8fafc');
        g.addColorStop(1, '#e5eaf0');
        ctx.strokeStyle = g;
        ctx.lineCap = 'round';
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(curl * width * 1.5, -len * 0.55, curl * width * 0.5, -len);
        ctx.stroke();
        ctx.fillStyle = '#f1f5f9';
        ctx.beginPath();
        ctx.arc(curl * width * 0.5, -len, width * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    function drawSensorGlove(ctx, x, y, shape, dir, scale, rot) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot || 0);
        ctx.scale(dir, 1);
        var s = scale;

        ctx.fillStyle = '#e8edf2';
        roundRect(ctx, -28 * s, 18 * s, 56 * s, 22 * s, 8 * s);
        ctx.fill();
        ctx.fillStyle = '#111827';
        ctx.font = 'bold ' + Math.max(7, 8 * s) + 'px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SIGNBRIDGE GLOVE', 0, 33 * s);
        ctx.fillStyle = '#ef4444';
        roundRect(ctx, 22 * s, 20 * s, 7 * s, 12 * s, 2 * s);
        ctx.fill();

        var palm = ctx.createLinearGradient(-30 * s, -20 * s, 30 * s, 24 * s);
        palm.addColorStop(0, '#ffffff');
        palm.addColorStop(0.5, '#eef2f6');
        palm.addColorStop(1, '#d5dbe3');
        ctx.fillStyle = palm;
        ctx.beginPath();
        ctx.ellipse(2 * s, -6 * s, 28 * s, 24 * s, 0.15, 0, Math.PI * 2);
        ctx.fill();

        var fingers = [
            { x: -26 * s, y: -4 * s, a: -1.15, w: 8 * s, len: 34 * s },
            { x: -12 * s, y: -26 * s, a: -0.18, w: 8.2 * s, len: 42 * s },
            { x: 0, y: -28 * s, a: 0, w: 8.6 * s, len: 46 * s },
            { x: 12 * s, y: -26 * s, a: 0.16, w: 8 * s, len: 42 * s },
            { x: 22 * s, y: -18 * s, a: 0.42, w: 7.2 * s, len: 32 * s }
        ];
        fingers.forEach(function (f, i) {
            var curl = fingerCurlFor(shape, i);
            if (shape === 'thumb_down' && i === 0) {
                drawGloveFinger(ctx, f.x, f.y, 1.2, f.len, f.w, 0.05);
                return;
            }
            drawGloveFinger(ctx, f.x, f.y, f.a + curl * 1.15, f.len * (1 - curl * 0.35), f.w, curl);
        });
        drawSensorPad(ctx, 4 * s, -4 * s, 18 * s, 14 * s, 0.05);
        ctx.restore();
    }

    function startAvatarLoop() {
        var canvas = $('sbAvatar');
        if (!canvas || startAvatarLoop.started) return;
        startAvatarLoop.started = true;
        var idle = restPose();
        var tick = function (ts) {
            var ctx = canvas.getContext('2d');
            var w = canvas.width = canvas.clientWidth || 400;
            var h = canvas.height = canvas.clientHeight || 400;
            var pose = idle;
            if (state.avatarAnim) {
                var a = state.avatarAnim;
                var t = (ts - a.start) / a.ms;
                if (t >= 1) {
                    if (a.queue && a.queue.length) {
                        playNextInQueue(a.queue, ts);
                        a = state.avatarAnim;
                        t = 0;
                    } else {
                        state.avatarAnim = null;
                        setFlowStep(1);
                    }
                }
                if (state.avatarAnim) {
                    pose = poseAt(state.avatarAnim.def, clamp(t, 0, 1));
                }
            }
            drawSigner(ctx, w, h, pose);
            requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    }

    function playNextInQueue(queue, ts) {
        var next = queue.shift();
        state.avatarAnim = {
            def: next.def,
            ms: next.ms,
            start: ts || performance.now(),
            queue: queue,
            label: next.label
        };
        if (boot.mode !== 'practice' && $('nowSigning')) {
            $('nowSigning').textContent = next.label;
        }
    }

    function tokeniseToSigns(text) {
        var cleaned = text.toLowerCase().replace(/[^a-z0-9\s']/g, ' ');
        cleaned = cleaned.replace(/thank you/g, 'thank').replace(/i love you/g, 'ily');
        var words = cleaned.split(/\s+/).filter(Boolean);
        var tokens = [];
        words.forEach(function (w) {
            if (STOPWORDS[w]) return;
            if (Object.prototype.hasOwnProperty.call(WORD_MAP, w)) {
                if (WORD_MAP[w]) {
                    var mapped = vocabById(WORD_MAP[w]);
                    tokens.push({ type: 'sign', id: WORD_MAP[w], label: mapped ? mapped.label : WORD_MAP[w] });
                }
                return;
            }
            w.replace(/[^a-z]/g, '').split('').forEach(function (ch) {
                tokens.push({ type: 'letter', id: ch.toUpperCase(), label: ch.toUpperCase() });
            });
        });
        return tokens;
    }

    function animationForToken(token) {
        if (token.type === 'sign' && SIGN_ANIM[token.id]) {
            return { def: SIGN_ANIM[token.id], ms: SIGN_ANIM[token.id].ms, label: token.label };
        }
        var shape = LETTER_SHAPE[token.id] || 'open';
        return {
            def: { ms: 420, frames: [
                { t: 0, rh: { x: 0.72, y: 0.34, shape: shape } },
                { t: 1, rh: { x: 0.74, y: 0.32, shape: shape } }
            ]},
            ms: 420,
            label: token.label
        };
    }

    function setFlowStep(step) {
        document.querySelectorAll('.sb-progress-step').forEach(function (el) {
            var n = Number(el.getAttribute('data-step'));
            el.classList.toggle('is-active', n === step);
            el.classList.toggle('is-done', n < step);
        });
    }

    function playText(text) {
        var tokens = tokeniseToSigns(text);
        if (!tokens.length) {
            toast('Try a short sentence, like “Hello” or “Where is the library?”');
            setFlowStep(1);
            return;
        }
        setHeard(text, false);
        setFlowStep(3);
        var queue = tokens.map(animationForToken);
        playNextInQueue(queue, performance.now());
        pushLog('speechLog', 'Signed', text);
        startAvatarLoop();
    }

    function switchTab(name) {
        document.querySelectorAll('.sb-tab').forEach(function (btn) {
            var on = btn.getAttribute('data-tab') === name;
            btn.classList.toggle('active', on);
            btn.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        document.querySelectorAll('.sb-panel').forEach(function (panel) {
            panel.classList.toggle('active', panel.getAttribute('data-panel') === name);
        });
        if (name === 'speech') startAvatarLoop();
    }

    function updateCalSummary() {
        var n = Object.keys(state.profile.templates).length;
        var el = $('calSummary');
        if (el) el.textContent = n ? n + ' personalised sign' + (n === 1 ? '' : 's') + ' saved on this device.' : 'No personalised signs saved yet.';
        var bar = $('calBar');
        if (bar) bar.style.width = Math.round((state.calIndex / CAL_SIGNS.length) * 100) + '%';
        var item = vocabById(CAL_SIGNS[state.calIndex]);
        if ($('calSignName')) $('calSignName').textContent = item ? item.label : '';
        if ($('calHint')) $('calHint').textContent = item ? item.how + ' Then press Capture.' : '';
    }

    function renderGuide() {
        var grid = $('guideGrid');
        if (!grid) return;
        grid.innerHTML = '';
        VOCAB.forEach(function (item) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'sb-guide-card';
            btn.innerHTML = '<h3>' + escapeHtml(item.label) + '</h3><p>' + escapeHtml(item.how) + '</p>';
            btn.addEventListener('click', function () {
                playText(item.speak);
            });
            grid.appendChild(btn);
        });
    }

    function renderQuickPhrases() {
        var box = $('quickPhrases');
        if (!box) return;
        QUICK_PHRASES.forEach(function (p) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'sb-chip';
            btn.textContent = p;
            btn.addEventListener('click', function () {
                $('speechText').value = p;
                playText(p);
            });
            box.appendChild(btn);
        });
    }

    function startCallTimer() {
        var el = $('callTimer');
        if (!el || startCallTimer.started) return;
        startCallTimer.started = true;
        var t0 = Date.now();
        var tick = function () {
            var s = Math.floor((Date.now() - t0) / 1000);
            var hh = String(Math.floor(s / 3600)).padStart(2, '0');
            var mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
            var ss = String(s % 60).padStart(2, '0');
            el.textContent = hh + ':' + mm + ':' + ss;
        };
        tick();
        setInterval(tick, 1000);
    }

    function setHeard(text, live) {
        var box = $('heardBox');
        var line = $('heardText');
        var label = $('heardLabel');
        if (line) line.textContent = text || 'Tap the mic and speak';
        if (box) box.classList.toggle('live', !!live);
        if (label) label.textContent = live ? 'Listening' : 'Your words';
        if (live) setFlowStep(1);
        else if (text && text !== 'Tap the mic and speak') setFlowStep(2);
    }

    function setMicUi(on) {
        var btn = $('btnListen');
        var hint = $('micHint');
        if (btn) {
            btn.classList.toggle('listening', on);
            btn.innerHTML = on ? '<i class="bi bi-stop-fill"></i>' : '<i class="bi bi-mic-fill"></i>';
            btn.setAttribute('aria-label', on ? 'Stop listening' : 'Tap to speak');
        }
        if (hint) hint.textContent = on ? 'Listening…' : 'Speak';
    }

    async function startListen() {
        var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) {
            toast('This browser cannot hear you. Open Chrome or Edge.');
            return;
        }
        if (state.listening) {
            state.listening = false;
            if (state.listenRec) {
                try { state.listenRec.stop(); } catch (e) {}
            }
            setMicUi(false);
            return;
        }

        try {
            var stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            stream.getTracks().forEach(function (t) { t.stop(); });
        } catch (err) {
            toast('Please allow the microphone, then tap it again.');
            setHeard('Microphone was blocked. Tap the mic again.', false);
            return;
        }

        var rec = new SR();
        rec.lang = 'en-US';
        rec.interimResults = true;
        rec.continuous = false;
        rec.maxAlternatives = 1;
        state.listenDraft = '';
        rec.onresult = function (ev) {
            var text = '';
            for (var i = 0; i < ev.results.length; i++) text += ev.results[i][0].transcript;
            text = text.trim();
            state.listenDraft = text;
            $('speechText').value = text;
            setHeard(text, !ev.results[ev.results.length - 1].isFinal);
            if (ev.results[ev.results.length - 1].isFinal) {
                setHeard(text, false);
                playText(text);
            }
        };
        rec.onend = function () {
            var leftover = (state.listenDraft || '').trim();
            state.listening = false;
            setMicUi(false);
            if (leftover && !state.avatarAnim) playText(leftover);
        };
        rec.onerror = function (ev) {
            state.listening = false;
            setMicUi(false);
            var msg = (ev && ev.error === 'not-allowed')
                ? 'Microphone was blocked. Allow it, then tap the mic again.'
                : 'I did not catch that. Tap the mic and try again.';
            toast(msg);
            setHeard(msg, false);
        };
        state.listenRec = rec;
        state.listening = true;
        setMicUi(true);
        setHeard('Listening…', true);
        rec.start();
    }

    var MIC_ON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>';
    var MIC_OFF = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 10 0"/><path d="M12 18v3"/><path d="M4 4l16 16"/></svg>';
    var CAM_ON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M15 10l4.5-3v10L15 14"/><rect x="3" y="7" width="12" height="10" rx="2"/></svg>';
    var CAM_OFF = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M15 10l4.5-3v7"/><rect x="3" y="7" width="12" height="10" rx="2"/><path d="M3 3l18 18"/></svg>';

    function setMicIcon(on) {
        var btn = $('btnMuteTts');
        if (!btn) return;
        btn.innerHTML = on ? MIC_ON : MIC_OFF;
        btn.setAttribute('aria-label', on ? 'Mute microphone' : 'Unmute microphone');
    }

    function setCamIcon(on) {
        var btn = $('btnCamToggle');
        if (!btn) return;
        btn.innerHTML = on ? CAM_ON : CAM_OFF;
        btn.setAttribute('aria-label', on ? 'Turn camera off' : 'Turn camera on');
    }

    function setRecognitionStatus(label, kind) {
        var el = $('rfStatus');
        if (!el) return;
        el.textContent = 'Status: ' + label;
        el.classList.toggle('is-busy', kind === 'busy');
        el.classList.toggle('is-error', kind === 'error');
    }

    function showProcessingCard(show) {
        var card = $('resultCard');
        var spinner = $('resultSpinner');
        var stage = $('cameraStage');
        if (stage) stage.classList.toggle('is-scanning', !!show);
        if (!card) return;
        if (show) {
            card.hidden = false;
            card.classList.remove('is-switching');
            if ($('resultKicker')) $('resultKicker').textContent = 'Processing';
            if ($('resultWord')) $('resultWord').textContent = '…';
            if ($('resultConf')) $('resultConf').textContent = 'Confidence: —';
            if ($('resultTranslation')) $('resultTranslation').textContent = 'Looking at this frame…';
        }
        if (spinner) spinner.hidden = !show;
    }

    function paintRecognition(data) {
        state.lastRecognition = data && data.success ? data : null;
        var card = $('resultCard');
        if (!card) return;
        if (!data || !data.success) {
            card.hidden = true;
            return;
        }
        var label = data.label || BIM_SIGNS[data.prediction] || data.prediction || '—';
        var percent = typeof data.confidence === 'number' ? Math.round(data.confidence * 100) + '%' : '—';
        var translated = recognizedText();
        card.hidden = false;
        if ($('resultKicker')) $('resultKicker').textContent = 'Sign recognized';
        if ($('resultWord')) $('resultWord').textContent = String(label).toUpperCase();
        if ($('resultConf')) $('resultConf').textContent = 'Confidence: ' + percent;
        if ($('resultTranslation')) $('resultTranslation').textContent = translated ? '"' + translated + '"' : '—';
        setGuess(label, 'Confidence: ' + percent, data.confidence || 0);
        renderSentence();
    }

    function clearRecognition() {
        state.lastRecognition = null;
        var card = $('resultCard');
        if (card) card.hidden = true;
        var spinner = $('resultSpinner');
        if (spinner) spinner.hidden = true;
        if ($('cameraStage')) $('cameraStage').classList.remove('is-scanning');
        setGuess('—', 'Confidence: —', 0);
    }

    function applyRecognition(data) {
        showProcessingCard(false);
        if (!data || data.success !== true) {
            var message = (data && data.message) || 'The recognition service had a problem. Please try again.';
            setRecognitionStatus('Error', 'error');
            clearRecognition();
            toast(message);
            if ($('liveGuessMeta')) $('liveGuessMeta').textContent = message;
            return;
        }
        setRecognitionStatus('Ready', '');
        paintRecognition(data);
        if (boot.mode === 'translate') speak(recognizedText());
    }

    function captureFrameBlob() {
        var video = $('sbVideo');
        var canvas = $('sbCapture');
        if (!video || !canvas || !state.stream) return Promise.resolve(null);
        if (video.readyState < 2 || !video.videoWidth) return Promise.resolve(null);
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        var ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        return new Promise(function (resolve) {
            canvas.toBlob(function (blob) { resolve(blob); }, 'image/jpeg', 0.85);
        });
    }

    function recognizeFrame() {
        if (state.recognizing) return;
        if (!state.stream) {
            setRecognitionStatus('Error', 'error');
            toast('Start the camera before recognizing a sign.');
            return;
        }
        state.recognizing = true;
        setCamIcon(true);
        setRecognitionStatus('Recognizing', 'busy');
        showProcessingCard(true);
        captureFrameBlob().then(function (blob) {
            if (!blob) {
                state.recognizing = false;
                setCamIcon(!!state.stream);
                showProcessingCard(false);
                setRecognitionStatus('Error', 'error');
                toast('The captured image could not be read. Try again.');
                return;
            }
            setRecognitionStatus('Processing', 'busy');
            var body = new FormData();
            body.append('image', blob, 'frame.jpg');
            body.append('language', outputLangId());
            var controller = new AbortController();
            var timer = setTimeout(function () { controller.abort(); }, 25000);
            fetch('/api/recognize', { method: 'POST', body: body, signal: controller.signal })
                .then(function (res) {
                    return res.json().catch(function () { return null; }).then(function (data) {
                        if (!data) {
                            return {
                                success: false,
                                message: 'The recognition service had a problem. Please try again.'
                            };
                        }
                        return data;
                    });
                })
                .then(function (data) { applyRecognition(data); })
                .catch(function (err) {
                    showProcessingCard(false);
                    clearRecognition();
                    var message = err && err.name === 'AbortError'
                        ? 'The recognition service took too long to respond. Please try again.'
                        : 'Unable to connect to the recognition service.';
                    setRecognitionStatus('Error', 'error');
                    toast(message);
                    if ($('liveGuessMeta')) $('liveGuessMeta').textContent = message;
                })
                .then(function () {
                    clearTimeout(timer);
                    state.recognizing = false;
                    setCamIcon(!!state.stream);
                });
        });
    }

    function loadRecognitionStatus() {
        fetch('/api/recognition/status')
            .then(function (res) { return res.json(); })
            .then(function (data) {
                state.recognitionStatus = data;
                if (data && data.signSpeak && boot.mode === 'translate' && state.stream) {
                    startLiveSign(state.stream);
                }
            })
            .catch(function () { /* status line stays Ready until a request is made */ });
    }

    function wireUi() {
        document.querySelectorAll('.sb-tab').forEach(function (btn) {
            btn.addEventListener('click', function () {
                switchTab(btn.getAttribute('data-tab'));
            });
        });

        $('btnStartCam').addEventListener('click', async function () {
            try {
                await startCamera($('sbVideo'), $('sbOverlay'), $('cameraIdle'), $('liveChip'), onHands);
                $('btnStartCam').disabled = true;
                $('btnStopCam').disabled = false;
            } catch (err) {
                toast(err.message || 'Could not start the camera.');
            }
        });
        $('btnStopCam').addEventListener('click', function () {
            stopCamera();
            $('btnStartCam').disabled = false;
            $('btnStopCam').disabled = true;
        });
        var muteBtn = $('btnMuteTts');
        if (muteBtn) {
            muteBtn.addEventListener('click', function () {
                state.ttsOn = !state.ttsOn;
                setMicIcon(state.ttsOn);
                toast(state.ttsOn ? 'Microphone on' : 'Microphone muted');
            });
        }
        $('btnSpeak').addEventListener('click', function () {
            speak(state.liveSentence || expandSentence(state.committed));
        });

        $('btnSignText').addEventListener('click', function () {
            playText($('speechText').value.trim());
        });
        $('speechText').addEventListener('keydown', function (e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                playText($('speechText').value.trim());
            }
        });
        $('btnListen').addEventListener('click', startListen);
        $('btnStopSign').addEventListener('click', function () {
            state.avatarAnim = null;
            $('nowSigning').textContent = 'Camera';
            setFlowStep(1);
        });

        $('btnCalStart').addEventListener('click', async function () {
            try {
                await startCamera($('sbCalVideo'), $('sbCalOverlay'), $('calIdle'), null, function (lms) {
                    var overlay = $('sbCalOverlay');
                    var ctx = overlay.getContext('2d');
                    overlay.width = overlay.clientWidth;
                    overlay.height = overlay.clientHeight;
                    ctx.clearRect(0, 0, overlay.width, overlay.height);
                    if (!lms.length) return;
                    lms.forEach(function (lm) { drawHand(ctx, overlay, lm); });
                    state.calLast = extractFeatures(lms[0]);
                });
                $('btnCalCapture').disabled = false;
            } catch (err) {
                toast(err.message || 'Could not start the camera.');
            }
        });
        $('btnCalCapture').addEventListener('click', function () {
            if (!state.calLast) {
                toast('Show the sign in the camera first.');
                return;
            }
            var id = CAL_SIGNS[state.calIndex];
            state.profile.templates[id] = { vector: state.calLast.vector.slice(), savedAt: Date.now() };
            saveProfile();
            toast('Saved ' + (vocabById(id) || {}).label);
            if (state.calIndex < CAL_SIGNS.length - 1) {
                state.calIndex++;
                updateCalSummary();
            }
        });
        $('btnCalPrev').addEventListener('click', function () {
            state.calIndex = Math.max(0, state.calIndex - 1);
            updateCalSummary();
        });
        $('btnCalNext').addEventListener('click', function () {
            state.calIndex = Math.min(CAL_SIGNS.length - 1, state.calIndex + 1);
            updateCalSummary();
        });
        $('btnCalReset').addEventListener('click', function () {
            state.profile = { templates: {} };
            saveProfile();
            toast('Calibration profile cleared.');
        });

        renderGuide();
        renderQuickPhrases();
        updateCalSummary();
        startAvatarLoop();
        renderSentence();

        document.querySelectorAll('.sb-mode-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                setAppMode(btn.getAttribute('data-mode'));
            });
        });

        async function startLiveCam(streamPromise) {
            try {
                var opened = await startCamera(
                    $('sbVideo'),
                    $('sbOverlay'),
                    $('cameraIdle'),
                    $('liveChip'),
                    function (marks) {
                        if (boot.mode === 'practice') onPracticeHands(marks);
                        else onHands(marks);
                    },
                    streamPromise
                );
                state.cameraStarting = false;
                if (!opened || !state.stream) return;
                state.camTracking = true;
                if (boot.mode === 'translate') startLiveSign(state.stream);
                hideCameraMessage();
                if ($('liveDot')) $('liveDot').classList.add('on');
                setCamIcon(true);
            } catch (err) {
                state.userWantsCamera = false;
                state.cameraStarting = false;
                state.camTracking = false;
                stopCamera();
                if ($('liveDot')) $('liveDot').classList.remove('on');
                setCamIcon(false);
                showCameraMessage(err.message || 'Allow the camera to translate signs.');
            }
        }
        state.startLiveCam = startLiveCam;

        function turnCameraOff() {
            state.userWantsCamera = false;
            state.cameraStarting = false;
            stopCamera();
            state.camTracking = false;
            if ($('liveDot')) $('liveDot').classList.remove('on');
            setCamIcon(false);
            showCameraMessage(boot.mode === 'practice'
                ? 'Turn on the camera in the corner to practice'
                : 'Turn on the camera in the corner to begin');
        }

        function turnCameraOn() {
            if (state.cameraStarting || state.stream) return;
            state.userWantsCamera = true;
            state.cameraStarting = true;
            showCameraMessage('Allow the camera when the browser asks…');
            var streamPromise = requestCameraNow();
            startLiveCam(streamPromise);
        }

        var camBtn = $('btnCamToggle');
        setCamIcon(false);
        if (camBtn) {
            camBtn.addEventListener('click', function (event) {
                event.preventDefault();
                event.stopPropagation();
                if (state.stream) turnCameraOff();
                else turnCameraOn();
            });
        }
        var camPrompt = $('cameraOff');
        if (camPrompt) {
            camPrompt.addEventListener('click', function (event) {
                event.preventDefault();
                event.stopPropagation();
                if (!state.stream) turnCameraOn();
            });
        }

        renderLearn();
        initOutputLang();
        connectDatabase();
        loadRecognitionStatus();
        showPage('home');
        window.addEventListener('beforeunload', stopCamera);
    }

    function initOutputLang() {
        var sel = $('outLang');
        var pack = window.SB_LANGS;
        if (!sel || !pack) return;
        sel.innerHTML = '';
        pack.list.forEach(function (lang) {
            var option = document.createElement('option');
            option.value = lang.id;
            option.textContent = lang.label;
            sel.appendChild(option);
        });
        var saved = 'en';
        try { saved = localStorage.getItem('sb-out-lang') || 'en'; } catch (err) { saved = 'en'; }
        sel.value = pack.gloss.HELLO[saved] ? saved : 'en';
        sel.addEventListener('change', function () {
            try { localStorage.setItem('sb-out-lang', sel.value); } catch (err) { /* ignore */ }
            renderSentence();
            var card = $('resultCard');
            if (card && state.lastRecognition) {
                card.classList.remove('is-switching');
                void card.offsetWidth;
                card.classList.add('is-switching');
                paintRecognition(state.lastRecognition);
            }
            if (window.paintLangMenu) window.paintLangMenu();
        });
        mountLangMenu(sel);
    }

    function mountLangMenu(sel) {
        var root = $('langMenu');
        var btn = $('langMenuBtn');
        var list = $('langMenuList');
        if (!root || !btn || !list) return;

        function paintLangMenu() {
            var current = sel.options[sel.selectedIndex];
            btn.textContent = current ? current.textContent : '';
            list.innerHTML = '';
            Array.prototype.forEach.call(sel.options, function (option) {
                var item = document.createElement('li');
                var on = option.value === sel.value;
                item.setAttribute('role', 'option');
                item.id = 'langOpt-' + option.value;
                item.setAttribute('aria-selected', on ? 'true' : 'false');
                item.tabIndex = -1;
                item.textContent = option.textContent;
                item.addEventListener('click', function () {
                    if (sel.value !== option.value) {
                        sel.value = option.value;
                        sel.dispatchEvent(new Event('change'));
                    } else {
                        paintLangMenu();
                    }
                    closeLangMenu();
                });
                list.appendChild(item);
            });
            if (current) btn.setAttribute('aria-activedescendant', 'langOpt-' + current.value);
        }

        function placeLangMenu() {
            var rect = btn.getBoundingClientRect();
            list.style.left = Math.round(rect.left) + 'px';
            list.style.top = Math.round(rect.bottom + 8) + 'px';
            list.style.width = Math.round(rect.width) + 'px';
        }

        function openLangMenu() {
            placeLangMenu();
            list.hidden = false;
            root.classList.add('is-open');
            btn.setAttribute('aria-expanded', 'true');
            var selected = list.querySelector('[aria-selected="true"]');
            if (selected) selected.focus();
        }

        function closeLangMenu() {
            list.hidden = true;
            root.classList.remove('is-open');
            btn.setAttribute('aria-expanded', 'false');
        }

        window.paintLangMenu = paintLangMenu;
        btn.addEventListener('click', function () {
            if (list.hidden) openLangMenu();
            else closeLangMenu();
        });
        btn.addEventListener('keydown', function (event) {
            if (event.key === 'ArrowDown') {
                event.preventDefault();
                openLangMenu();
            }
        });
        list.addEventListener('keydown', function (event) {
            var items = Array.prototype.slice.call(list.querySelectorAll('[role="option"]'));
            var index = items.indexOf(document.activeElement);
            if (event.key === 'Escape') {
                event.preventDefault();
                closeLangMenu();
                btn.focus();
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                var next = event.key === 'ArrowDown' ? index + 1 : index - 1;
                if (next < 0) next = items.length - 1;
                if (next >= items.length) next = 0;
                if (items[next]) items[next].focus();
            } else if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                if (document.activeElement && document.activeElement.click) document.activeElement.click();
            }
        });
        document.addEventListener('click', function (event) {
            if (!root.contains(event.target)) closeLangMenu();
        });
        window.addEventListener('resize', function () {
            if (!list.hidden) placeLangMenu();
        });
        paintLangMenu();
    }

    function showPage(page) {
        if (page !== 'home') {
            window.scrollTo(0, 0);
            document.dispatchEvent(new CustomEvent('sb-page', { detail: { page: page } }));
        }
        document.body.setAttribute('data-page', page);
        document.querySelectorAll('.sb-nav-link').forEach(function (link) {
            link.classList.toggle('is-active', link.getAttribute('data-page') === page);
        });
        document.querySelectorAll('.sb-page').forEach(function (section) {
            var view = section.getAttribute('data-page-view');
            var on = view === page || (view === 'translate' && page === 'practice');
            section.hidden = !on;
        });
        var keepCam = (page === 'translate' || page === 'practice') && state.userWantsCamera;
        if (!keepCam) {
            state.userWantsCamera = false;
            state.cameraStarting = false;
            stopCamera();
            state.camTracking = false;
            if ($('cameraOff')) $('cameraOff').classList.add('show');
            if ($('liveDot')) $('liveDot').classList.remove('on');
            setCamIcon(false);
        }
        if (page === 'translate' || page === 'practice') {
            setAppMode(page);
        }
        if (page === 'home') {
            window.scrollTo(0, 0);
            document.dispatchEvent(new CustomEvent('sb-page', { detail: { page: page } }));
        }
    }

    var learnGroupId = 'greetings';

    function learnGroupById(id) {
        for (var i = 0; i < LEARN_GROUPS.length; i++) {
            if (LEARN_GROUPS[i].id === id) return LEARN_GROUPS[i];
        }
        return LEARN_GROUPS[0];
    }

    function scrollRow(row, direction) {
        if (!row) return;
        var card = row.querySelector(':scope > :not([hidden])') || row.firstElementChild;
        var amount = card ? card.getBoundingClientRect().width + 20 : row.clientWidth;
        row.scrollBy({ left: direction * amount, behavior: 'smooth' });
    }

    var learnQuery = '';
    var learnFilter = 'all';

    function learnHaystack(group) {
        return (group.label + ' ' + group.blurb + ' ' + group.words.map(function (word) {
            return word.label + ' ' + (word.note || '');
        }).join(' ')).toLowerCase();
    }

    function fillCategoryLinks(card, group, query) {
        var list = card.querySelector('ul');
        if (!list) return;
        list.innerHTML = '';
        var words = group.words.slice();
        if (query) {
            var hits = [];
            var rest = [];
            words.forEach(function (word) {
                if (word.label.toLowerCase().indexOf(query) !== -1) hits.push(word);
                else rest.push(word);
            });
            words = hits.concat(rest);
        }
        words.slice(0, 4).forEach(function (word) {
            var item = document.createElement('li');
            var link = document.createElement('button');
            link.type = 'button';
            link.className = 'sb-cat-link';
            link.textContent = word.label;
            link.addEventListener('click', function () { openLearnGroup(group.id, word.id); });
            item.appendChild(link);
            list.appendChild(item);
        });
    }

    function applyLearnFilter() {
        var row = $('learnCats');
        var empty = $('learnEmpty');
        var count = $('learnCount');
        if (!row) return;
        var query = learnQuery.trim().toLowerCase();
        var shown = 0;
        LEARN_GROUPS.forEach(function (group) {
            var card = row.querySelector('[data-group="' + group.id + '"]');
            if (!card) return;
            var chipOk = learnFilter === 'all' || group.id === learnFilter;
            var textOk = !query || learnHaystack(group).indexOf(query) !== -1;
            var show = chipOk && textOk;
            card.hidden = !show;
            if (show) {
                shown += 1;
                fillCategoryLinks(card, group, query);
            }
        });
        row.setAttribute('data-shown', String(shown));
        if (empty) empty.hidden = shown !== 0;
        if (count) {
            var total = LEARN_GROUPS.length;
            count.textContent = (learnQuery.trim() || learnFilter !== 'all')
                ? 'Showing ' + shown + ' of ' + total + ' categories'
                : '';
        }
        row.scrollLeft = 0;
    }

    function renderLearn() {
        var row = $('learnCats');
        if (!row || row.getAttribute('data-ready') === 'true') return;
        row.innerHTML = '';
        LEARN_GROUPS.forEach(function (group) {
            var card = document.createElement('article');
            card.className = 'sb-cat-card';
            card.setAttribute('data-group', group.id);

            var photo = document.createElement('button');
            photo.type = 'button';
            photo.className = 'sb-cat-photo';
            photo.setAttribute('aria-label', 'Open ' + group.label);
            var img = document.createElement('img');
            img.src = group.image;
            img.alt = '';
            var banner = document.createElement('span');
            banner.className = 'sb-cat-banner';
            banner.textContent = group.label;
            photo.appendChild(img);
            photo.appendChild(banner);
            photo.addEventListener('click', function () { openLearnGroup(group.id); });

            var body = document.createElement('div');
            body.className = 'sb-cat-body';
            var title = document.createElement('h2');
            title.textContent = group.label;
            var list = document.createElement('ul');
            body.appendChild(title);
            body.appendChild(list);
            var more = document.createElement('button');
            more.type = 'button';
            more.className = 'sb-cat-more';
            more.textContent = 'View more';
            more.addEventListener('click', function () { openLearnGroup(group.id); });
            body.appendChild(more);

            card.appendChild(photo);
            card.appendChild(body);
            fillCategoryLinks(card, group, '');
            row.appendChild(card);
        });
        var filters = $('learnFilters');
        if (filters && !filters.childElementCount) {
            var choices = [{ id: 'all', label: 'All' }].concat(LEARN_GROUPS.map(function (group) {
                return { id: group.id, label: group.label };
            }));
            choices.forEach(function (choice) {
                var chip = document.createElement('button');
                chip.type = 'button';
                chip.className = 'sb-learn-chip' + (choice.id === 'all' ? ' is-active' : '');
                chip.textContent = choice.label;
                chip.setAttribute('aria-pressed', choice.id === 'all' ? 'true' : 'false');
                chip.addEventListener('click', function () {
                    learnFilter = choice.id;
                    filters.querySelectorAll('.sb-learn-chip').forEach(function (item) {
                        var on = item === chip;
                        item.classList.toggle('is-active', on);
                        item.setAttribute('aria-pressed', on ? 'true' : 'false');
                    });
                    applyLearnFilter();
                });
                filters.appendChild(chip);
            });
        }
        var search = $('learnSearch');
        if (search && search.getAttribute('data-ready') !== 'true') {
            search.addEventListener('input', function () {
                learnQuery = search.value;
                applyLearnFilter();
            });
            search.setAttribute('data-ready', 'true');
        }
        row.setAttribute('data-ready', 'true');
        var prev = $('learnCatPrev');
        var next = $('learnCatNext');
        if (prev) prev.addEventListener('click', function () { scrollRow(row, -1); });
        if (next) next.addEventListener('click', function () { scrollRow(row, 1); });
        var close = $('learnShelfClose');
        if (close) close.addEventListener('click', function () { closeLearnGroup(); });
    }

    function setLearnLayer(open) {
        var catalog = $('learnCatalog');
        var shelf = $('learnShelf');
        if (catalog) {
            catalog.hidden = false;
            catalog.setAttribute('aria-hidden', open ? 'true' : 'false');
            if ('inert' in catalog) catalog.inert = !!open;
        }
        if (shelf) {
            shelf.hidden = false;
            shelf.setAttribute('aria-hidden', open ? 'false' : 'true');
            if ('inert' in shelf) shelf.inert = !open;
        }
    }

    function closeLearnGroup() {
        learnGroupId = '';
        var page = $('pageLearn');
        if (page) page.classList.remove('is-group');
        setLearnLayer(false);
        document.querySelectorAll('.sb-cat-card').forEach(function (card) {
            card.classList.remove('is-open');
        });
    }

    function openLearnGroup(id, focusWordId) {
        var group = learnGroupById(id);
        learnGroupId = group.id;
        var page = $('pageLearn');
        var shelf = $('learnShelf');
        var catalog = $('learnCatalog');
        var title = $('learnShelfTitle');
        var blurb = $('learnShelfBlurb');
        var grid = $('learnGrid');
        if (title) title.textContent = group.label;
        if (blurb) blurb.textContent = group.blurb;
        if (shelf) shelf.setAttribute('aria-label', group.label + '. ' + group.blurb);
        setLearnLayer(false);
        if (page) {
            void page.offsetWidth;
            page.classList.add('is-group');
        }
        setLearnLayer(true);
        window.scrollTo(0, 0);
        if (!grid) return;
        grid.innerHTML = '';
        var focusCard = null;
        group.words.forEach(function (word) {
            var known = vocabById(word.id);
            var card = document.createElement('article');
            card.className = 'sb-word-card';
            card.id = 'learnWord-' + group.id + '-' + word.id;
            var heading = document.createElement('h3');
            heading.textContent = word.label;
            var note = document.createElement('p');
            note.textContent = known && known.how
                ? known.how
                : (word.note || 'Study word. Check a BIM resource for the handshape.');
            var speak = document.createElement('button');
            speak.type = 'button';
            speak.textContent = 'Hear it';
            speak.setAttribute('aria-label', 'Hear ' + word.label);
            speak.addEventListener('click', function () { playText(word.speak); });
            card.appendChild(heading);
            card.appendChild(note);
            card.appendChild(speak);
            grid.appendChild(card);
            if (focusWordId && word.id === focusWordId) focusCard = card;
        });
        if (focusCard) {
            focusCard.classList.add('is-focus');
            focusCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            var word = null;
            group.words.forEach(function (item) { if (item.id === focusWordId) word = item; });
            if (word) playText(word.speak);
        }
    }

    function setAppMode(mode) {
        boot.mode = mode;
        document.body.setAttribute('data-mode', mode);
        document.querySelectorAll('.sb-mode-btn').forEach(function (btn) {
            var on = btn.getAttribute('data-mode') === mode;
            btn.classList.toggle('is-active', on);
            btn.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        var pt = $('panelTranslate');
        var pp = $('panelPractice');
        if (pt) pt.hidden = mode !== 'translate';
        if (pp) pp.hidden = mode !== 'practice';
        document.querySelectorAll('.is-practice-only').forEach(function (el) {
            el.hidden = mode !== 'practice';
        });
        if ($('camLabelText')) $('camLabelText').textContent = mode === 'practice' ? 'Practice camera' : 'Live camera';
        if ($('camHelp')) {
            $('camHelp').textContent = mode === 'practice'
                ? 'Copy the demo on the right. Hold the sign to score.'
                : 'Sign a sentence. The text appears here as Sign-Speak reads it.';
        }
        if (mode === 'translate' && state.stream) startLiveSign(state.stream);
        else if (mode !== 'translate') stopLiveSign();
        if (!state.stream && !state.cameraStarting) {
            showCameraMessage(mode === 'practice'
                ? 'Turn on the camera in the corner to practice'
                : 'Turn on the camera in the corner to begin');
        }

        if (mode === 'practice') {
            updatePracticeHeader();
            startAvatarLoop();
            replayPracticeDemo();
        } else {
            clearTimeout(replayPracticeDemo._t);
            state.avatarAnim = null;
            if (!state.lastRecognition) {
                renderSentence();
                setGuess('—', 'Hold a sign in frame', 0);
            }
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', wireUi);
    } else {
        wireUi();
    }
})();
