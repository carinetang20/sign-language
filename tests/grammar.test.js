'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { compose } = require('../web/bim-grammar.js');

const WORDS = {
    en: {
        I_BIM: 'I', YOU_BIM: 'You', DIA: 'He / She', KAMI: 'We (excluding you)', THEY: 'They',
        MISS: 'Miss (long for)', MOTHER: 'Mother', FAMILY: 'Family', ATHLETE: 'Athlete',
        SCHOOL: 'School', JOHOR: 'Johor', GOVERNMENT: 'Government', MEETING: 'Meeting',
        HELLO: 'Hello', SIR: 'Sir', HELP: 'Help', FORM: 'Form', MORNING: 'Morning'
    },
    ms: {
        I_BIM: 'Saya', YOU_BIM: 'Awak', MISS: 'Rindu', MOTHER: 'Ibu', FAMILY: 'Keluarga',
        ATHLETE: 'Atlet', SCHOOL: 'Sekolah', JOHOR: 'Johor'
    }
};
const wordFor = (id, lang) => (WORDS[lang] && WORDS[lang][id]) || id;
const say = (ids, lang) => compose(ids, lang, wordFor);

test('pronoun + MISS + pronoun', () => {
    assert.equal(say(['I_BIM', 'MISS', 'YOU_BIM'], 'en'), 'I miss you.');
    assert.equal(say(['I_BIM', 'MISS', 'YOU_BIM'], 'ms'), 'Saya rindu awak.');
    assert.equal(say(['DIA', 'MISS', 'I_BIM'], 'en'), 'He/she misses me.');
});

test('pronoun + MISS + family member uses a possessive', () => {
    assert.equal(say(['I_BIM', 'MISS', 'MOTHER'], 'en'), 'I miss my mother.');
    assert.equal(say(['I_BIM', 'MISS', 'MOTHER'], 'ms'), 'Saya rindu ibu saya.');
    assert.equal(say(['THEY', 'MISS', 'FAMILY'], 'en'), 'They miss their family.');
});

test('LOOK and PHONE take an object', () => {
    assert.equal(say(['LOOK', 'I_BIM'], 'en'), 'Look at me.');
    assert.equal(say(['PHONE', 'I_BIM'], 'ms'), 'Telefon saya.');
    assert.equal(say(['PHONE', 'MOTHER'], 'en'), 'Call mother.');
});

test('thanks', () => {
    assert.equal(say(['THANK_YOU'], 'en'), 'Thank you.');
    assert.equal(say(['THANK_YOU', 'MOTHER'], 'ms'), 'Terima kasih, ibu.');
    assert.equal(say(['THANK_YOU', 'YOU_BIM'], 'en'), 'Thank you.');
    assert.equal(say(['I_BIM', 'THANK_YOU', 'YOU_BIM'], 'en'), 'I thank you.');
    assert.equal(say(['I_BIM', 'THANK_YOU', 'YOU_BIM'], 'ms'), 'Saya berterima kasih kepada awak.');
});

test('identity sentences', () => {
    assert.equal(say(['THEY', 'ATHLETE'], 'en'), 'They are athletes.');
    assert.equal(say(['I_BIM', 'ATHLETE'], 'en'), 'I am an athlete.');
    assert.equal(say(['DIA', 'ATHLETE'], 'ms'), 'Dia atlet.');
});

test('greeting and honorific prefix', () => {
    assert.equal(say(['MORNING'], 'en'), 'Good morning.');
    assert.equal(say(['MORNING'], 'ms'), 'Selamat pagi.');
    assert.equal(say(['HELLO', 'SIR', 'HELP', 'FORM'], 'en'), 'Hello, sir, please help with the form.');
    assert.equal(say(['HELLO', 'SIR', 'HELP', 'FORM'], 'ms'), 'Helo, encik, tolong bantu dengan borang.');
});

test('a single sign is shown as its word, without a sentence full stop', () => {
    assert.equal(say(['SCHOOL'], 'en'), 'School');
    assert.equal(say(['MISS'], 'en'), 'Miss (long for)');
});

test('qualifiers like "(excluding you)" are dropped inside sentences', () => {
    assert.equal(say(['KAMI', 'ATHLETE'], 'en'), 'We are athletes.');
    assert.equal(say(['I_BIM', 'MISS'], 'en'), 'I miss.');
});

test('unknown combinations stay as plain words, never an invented verb', () => {
    assert.equal(say(['GOVERNMENT', 'MEETING'], 'en'), 'Government meeting.');
    assert.equal(say(['I_BIM', 'SCHOOL'], 'en'), 'I school.');
    assert.equal(say(['I_BIM', 'JOHOR'], 'en'), 'I Johor.');
});

test('consecutive duplicates collapse and input is case/spacing tolerant', () => {
    assert.equal(say(['i_bim', 'MISS', 'MISS', 'you-bim'], 'en'), 'I miss you.');
});

test('other languages fall back to word order without breaking', () => {
    const zh = compose(['I_BIM', 'MISS'], 'zh', (id) => ({ I_BIM: '我', MISS: '想念' })[id]);
    assert.equal(zh, '我想念');
    assert.equal(compose([], 'en', wordFor), '');
});
