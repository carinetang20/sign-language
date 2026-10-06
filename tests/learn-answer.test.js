'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { check } = require('../web/learn-answer.js');

const THANKS = { label: 'Thank you', ms: 'Terima kasih' };

test('English or Malay name is correct, ignoring case, spacing and punctuation', () => {
    assert.equal(check(THANKS, 'thank you'), 'correct');
    assert.equal(check(THANKS, '  THANK   YOU! '), 'correct');
    assert.equal(check(THANKS, 'terima kasih'), 'correct');
    assert.equal(check(THANKS, 'thankyou'), 'correct');
});

test('bracketed qualifiers and either side of a slash are accepted', () => {
    assert.equal(check({ label: 'Miss (long for)', ms: 'Rindu' }, 'miss'), 'correct');
    assert.equal(check({ label: 'Miss (long for)', ms: 'Rindu' }, 'rindu'), 'correct');
    assert.equal(check({ label: 'He / She', ms: 'Dia' }, 'she'), 'correct');
    assert.equal(check({ label: 'He / She', ms: 'Dia' }, 'he'), 'correct');
    assert.equal(check({ label: 'Al-Quran', ms: 'Al-Quran' }, 'al quran'), 'correct');
});

test('accents are ignored and a letter can be typed without the word Letter', () => {
    assert.equal(check({ label: 'Café', ms: '' }, 'cafe'), 'correct');
    assert.equal(check({ label: 'Letter A', ms: '' }, 'a'), 'correct');
});

test('one typo is forgiven only in longer answers', () => {
    assert.equal(check(THANKS, 'thank yuo'), 'wrong');
    assert.equal(check(THANKS, 'thnak you'), 'wrong');
    assert.equal(check(THANKS, 'thank yo'), 'close');
    assert.equal(check(THANKS, 'thankk you'), 'close');
    assert.equal(check({ label: 'Home', ms: 'Rumah' }, 'hone'), 'wrong');
    assert.equal(check({ label: 'Hospital', ms: 'Hospital' }, 'hospitl'), 'close');
});

test('wrong and empty answers are wrong', () => {
    assert.equal(check(THANKS, 'hello'), 'wrong');
    assert.equal(check(THANKS, ''), 'wrong');
    assert.equal(check(THANKS, '   '), 'wrong');
    assert.equal(check(null, 'anything'), 'wrong');
});
