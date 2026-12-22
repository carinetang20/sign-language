/* Checks a typed answer on the Learn page against a sign's wording.
 *
 * Accepts the English or Malay name, ignores case, accents, punctuation, spaces
 * and bracketed qualifiers like "(long for)", takes either side of "He / She",
 * and forgives one typo in answers of five letters or more.
 */
(function (root) {
    'use strict';

    function normalize(text) {
        return String(text || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\([^)]*\)/g, ' ')
            .replace(/[^\p{L}\p{N}]+/gu, ' ')
            .trim()
            .replace(/\s+/g, ' ');
    }

    function squash(text) {
        return normalize(text).replace(/ /g, '');
    }

    function accepted(word) {
        var out = [];
        function add(raw) {
            var clean = squash(raw);
            if (clean && out.indexOf(clean) < 0) out.push(clean);
        }
        [word && word.label, word && word.ms].forEach(function (name) {
            if (!name) return;
            add(name);
            String(name).split('/').forEach(add);
            var letter = /^letter\s+(.+)$/i.exec(String(name).trim());
            if (letter) add(letter[1]);
        });
        (word && word.keys || []).forEach(add);
        return out;
    }

    function withinOneEdit(a, b) {
        if (a === b) return true;
        if (Math.abs(a.length - b.length) > 1) return false;
        var i = 0;
        while (i < a.length && i < b.length && a.charAt(i) === b.charAt(i)) i += 1;
        if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
        var longer = a.length > b.length ? a : b;
        var shorter = a.length > b.length ? b : a;
        return longer.slice(i + 1) === shorter.slice(i);
    }

    /* Returns 'correct', 'close' (one typo) or 'wrong'. */
    function check(word, typed) {
        var guess = squash(typed);
        if (!guess) return 'wrong';
        var answers = accepted(word);
        if (answers.indexOf(guess) >= 0) return 'correct';
        for (var i = 0; i < answers.length; i++) {
            if (answers[i].length >= 5 && withinOneEdit(guess, answers[i])) return 'close';
        }
        return 'wrong';
    }

    var api = { check: check, normalize: normalize };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.SB_LEARN_ANSWER = api;
})(typeof window !== 'undefined' ? window : {});
