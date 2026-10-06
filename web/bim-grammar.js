/* Turns a run of recognised BIM sign ids into a sentence.
 *
 * Only structurally unambiguous patterns are rewritten (pronoun + MISS + object,
 * LOOK/PHONE + object, greetings + honorifics, ...). Everything else is shown
 * as the plain sign words in the order they were signed, so the app never
 * invents a verb or a tense the signer did not produce.
 */
(function (root) {
    'use strict';

    var PRONOUNS = {
        I_BIM: { en: 'I', obj: 'me', poss: 'my', be: 'am', ms: 'saya', third: false },
        YOU_BIM: { en: 'you', obj: 'you', poss: 'your', be: 'are', ms: 'awak', third: false },
        DIA: { en: 'he/she', obj: 'him/her', poss: 'his/her', be: 'is', ms: 'dia', third: true },
        KAMI: { en: 'we', obj: 'us', poss: 'our', be: 'are', ms: 'kami', third: false },
        KITA: { en: 'we', obj: 'us', poss: 'our', be: 'are', ms: 'kita', third: false },
        THEY: { en: 'they', obj: 'them', poss: 'their', be: 'are', ms: 'mereka', third: false }
    };

    var KIN = { MOTHER: 1, FATHER: 1, FAMILY: 1 };

    var GREETINGS = {
        HELLO: { en: 'hello', ms: 'helo' },
        MORNING: { en: 'good morning', ms: 'selamat pagi' }
    };

    var HONORIFICS = {
        SIR: { en: 'sir', ms: 'encik' },
        MADAM: { en: 'madam', ms: 'puan' }
    };

    var PROPER = {};
    ('AGONG BRUNEI DATUK HAJI HARI_RAYA JOHOR KEDAH KELANTAN KLANG KUALA_LUMPUR LABUAN MALAYSIA ' +
     'MEDINA MELAKA MERDEKA NEGERI_SEMBILAN OLYMPICS PAHANG PENANG PERAK PERLIS QURAN SABAH SARAWAK ' +
     'SELANGOR SELAMAT_HARI_RAYA SHAH_ALAM TERENGGANU UMRAH').split(' ').forEach(function (id) {
        PROPER[id] = true;
    });

    var CASED_LANGS = { en: true, ms: true };

    function lowerFirst(text) {
        return text ? text.charAt(0).toLowerCase() + text.slice(1) : text;
    }

    function upperFirst(text) {
        return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
    }

    function collapse(ids) {
        var out = [];
        (ids || []).forEach(function (id) {
            var clean = String(id || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
            if (clean && out[out.length - 1] !== clean) out.push(clean);
        });
        return out;
    }

    function isPronoun(id) { return !!PRONOUNS[id]; }
    function isKin(id) { return !!KIN[id]; }

    function verb(subject, base, lang) {
        if (lang === 'ms') return base.ms;
        if (!subject.third) return base.en;
        return /(s|sh|ch|x|z)$/.test(base.en) ? base.en + 'es' : base.en + 's';
    }

    function objectOf(id, lang, wordFor) {
        if (isPronoun(id)) return lang === 'ms' ? PRONOUNS[id].ms : PRONOUNS[id].obj;
        return lowerFirst(plain(wordFor(id, lang)));
    }

    function possessiveKin(subject, kinId, lang, wordFor) {
        var kin = lowerFirst(plain(wordFor(kinId, lang)));
        return lang === 'ms' ? kin + ' ' + subject.ms : subject.poss + ' ' + kin;
    }

    function matchBody(ids, lang, wordFor) {
        var n = ids.length;
        var a = ids[0];
        var b = ids[1];
        var c = ids[2];

        if (n === 1) {
            if (a === 'THANK_YOU') return lang === 'ms' ? 'terima kasih' : 'thank you';
            if (a === 'MERDEKA') return lang === 'ms' ? 'selamat Hari Merdeka' : 'happy Merdeka';
            if (GREETINGS[a]) return GREETINGS[a][lang];
            return null;
        }

        if (n === 3 && isPronoun(a) && b === 'MISS' && (isPronoun(c) || isKin(c))) {
            var subject = PRONOUNS[a];
            var target = isKin(c) ? possessiveKin(subject, c, lang, wordFor) : objectOf(c, lang, wordFor);
            return subject[lang === 'ms' ? 'ms' : 'en'] + ' ' + verb(subject, { en: 'miss', ms: 'rindu' }, lang) + ' ' + target;
        }

        if (n === 3 && isPronoun(a) && a !== 'YOU_BIM' && b === 'THANK_YOU' && c === 'YOU_BIM') {
            var thanker = PRONOUNS[a];
            return lang === 'ms'
                ? thanker.ms + ' berterima kasih kepada awak'
                : thanker.en + ' ' + verb(thanker, { en: 'thank' }, 'en') + ' you';
        }

        if (n === 2 && a === 'LOOK' && (isPronoun(b) || isKin(b))) {
            var seen = objectOf(b, lang, wordFor);
            return lang === 'ms' ? 'lihat ' + seen : 'look at ' + seen;
        }

        if (n === 2 && a === 'PHONE' && (b === 'I_BIM' || isKin(b))) {
            var callee = objectOf(b, lang, wordFor);
            return lang === 'ms' ? 'telefon ' + callee : 'call ' + callee;
        }

        if (n === 2 && a === 'THANK_YOU') {
            if (b === 'YOU_BIM') return lang === 'ms' ? 'terima kasih' : 'thank you';
            if (isKin(b)) {
                var addressee = lowerFirst(plain(wordFor(b, lang)));
                return (lang === 'ms' ? 'terima kasih, ' : 'thank you, ') + addressee;
            }
        }

        if (n === 2 && isPronoun(a) && b === 'ATHLETE') {
            var who = PRONOUNS[a];
            var athlete = lowerFirst(plain(wordFor('ATHLETE', lang)));
            if (lang === 'ms') return who.ms + ' ' + athlete;
            var plural = a === 'KAMI' || a === 'KITA' || a === 'THEY';
            return who.en + ' ' + who.be + ' ' + (plural ? athlete + 's' : 'an ' + athlete);
        }

        if (n === 2 && a === 'PEOPLE' && b === 'MALAYSIA') {
            return lang === 'ms' ? 'rakyat Malaysia' : 'people of Malaysia';
        }

        if (a === 'HELP') {
            if (n === 2 && b === 'I_BIM') return lang === 'ms' ? 'tolong saya' : 'help me';
            if (n === 2 && b === 'FORM') {
                return lang === 'ms' ? 'tolong bantu dengan borang' : 'please help with the form';
            }
        }
        return null;
    }

    function plain(word) {
        return String(word || '').replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
    }

    function fallbackBody(ids, lang, wordFor) {
        var words = ids.map(function (id) {
            var word = plain(wordFor(id, lang)) || id;
            if (!CASED_LANGS[lang] || PROPER[id] || word === 'I' || word === 'OK') return word;
            return word.toLowerCase();
        });
        var tight = lang === 'zh' || lang === 'ja';
        return words.join(tight ? '' : ' ');
    }

    function leadingPrefix(ids, lang) {
        var parts = [];
        var used = 0;
        if (ids.length - used > 1 && GREETINGS[ids[used]]) {
            parts.push(GREETINGS[ids[used]][lang]);
            used += 1;
        }
        if (ids.length - used > 1 && HONORIFICS[ids[used]]) {
            parts.push(HONORIFICS[ids[used]][lang]);
            used += 1;
        }
        return { parts: parts, used: used };
    }

    function finish(body, lang) {
        if (!body) return '';
        if (lang === 'zh' || lang === 'ja') return body;
        var text = upperFirst(body);
        return /[.!?]$/.test(text) ? text : text + '.';
    }

    function compose(rawIds, lang, wordFor) {
        var ids = collapse(rawIds);
        if (!ids.length) return '';
        lang = lang || 'en';
        wordFor = wordFor || function (id) { return id; };

        var body = null;
        if (lang === 'en' || lang === 'ms') {
            var prefix = leadingPrefix(ids, lang);
            var rest = ids.slice(prefix.used);
            var inner = matchBody(rest, lang, wordFor);
            if (inner) {
                body = prefix.parts.concat([inner]).join(', ');
            } else if (prefix.used) {
                body = prefix.parts.concat([fallbackBody(rest, lang, wordFor)]).join(', ');
            }
        }
        if (!body && ids.length === 1) return wordFor(ids[0], lang) || ids[0];
        if (!body) body = fallbackBody(ids, lang, wordFor);
        return finish(body, lang);
    }

    var api = { compose: compose, collapse: collapse };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.SB_GRAMMAR = api;
})(typeof window !== 'undefined' ? window : {});
