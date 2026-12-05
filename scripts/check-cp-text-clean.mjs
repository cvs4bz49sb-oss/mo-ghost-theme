#!/usr/bin/env node
/*
 * The Scripture pane's note cleanup (assets/js/flip/tfr-scripture-text.js, FXCommentaryText.clean): the printed edition's furniture
 * out of a commentary's words, for display only. Every input below is a real note as the pane drew it on Genesis 1:1, John 1:1 or
 * Psalm 23:1 (Dec 5, 2026), and the negatives are numbers and brackets that are the author's own and must come through untouched.
 *
 *   node scripts/check-cp-text-clean.mjs
 *
 * Any failure exits 1 and names the case.
 */
/* global console, process */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const win = {};
new Function('window', fs.readFileSync(path.join(ROOT, 'assets/js/flip/tfr-scripture-text.js'), 'utf8'))(win);
const { clean, isHeading, isEnglish } = win.FXCommentaryText;

// [who, input, expected heading, expected paragraphs (one string, or an array where a pilcrow starts a new one)]
const CASES = [
  ['Jerome: column number, verse line, footnote mark, space before a comma',
    '305 (Chap. I.--Ver. 1.) In the beginning God created heaven and earth. Many think, as it is written in the Altercation of Jason and Papiscus , and as Tertullian 16 argues',
    'Chap. I, Ver. 1', 'In the beginning God created heaven and earth. Many think, as it is written in the Altercation of Jason and Papiscus, and as Tertullian argues'],
  ['Jerome: the Hebrew dropped from its parentheses; the editor\'s other reading kept, tidied',
    'BRESITH (); which Aquila interprets, in the chapter: and not BABEN (), which is called [ Al. interpreted], in the Son.',
    '', 'BRESITH; which Aquila interprets, in the chapter: and not BABEN, which is called [Al. interpreted], in the Son.'],
  ['Jerome: a column number and a footnote mark together; space before a period',
    'In the chapter [Al. head] of the book it is written of me, that is, in the beginning 306 17 of Genesis. And in the Gospel: All things were made through him (John I, 3) . But this',
    '', 'In the chapter [Al. head] of the book it is written of me, that is, in the beginning of Genesis. And in the Gospel: All things were made through him (John I, 3). But this'],
  ['Jerome: a heading with its footnote mark', 'PREFACE 1 .', '', 'PREFACE.'],
  ['Jerome: a footnote and a column range before the text, marks within it',
    '2 301-302. I who ought to have proposed the arguments, enduring something of Terence, who used to present the prologues 4 of his comedies. For Luscius 5 Lanuinus was pressing him',
    '', 'I who ought to have proposed the arguments, enduring something of Terence, who used to present the prologues of his comedies. For Luscius Lanuinus was pressing him'],
  ['Jerome, Latin: the verse line; a mark after "in" is left (it may be a reference)',
    '305 (Cap. I.--Vers. 1.) In principio fecit Deus coelum et terram. Plerique existimant, sicut in 15 Altercatione quoque Jasonis et Papisci scriptum est, et Tertullianus 16 in libro',
    'Cap. I, Vers. 1', 'In principio fecit Deus coelum et terram. Plerique existimant, sicut in 15 Altercatione quoque Jasonis et Papisci scriptum est, et Tertullianus in libro'],
  ['Jerome: a spaced ellipsis', 'reader, . . . . . if anyone should read these things', '', 'reader, … if anyone should read these things'],
  ['Glossa: the verse line', 'VER. 1.-- "In the beginning God created," etc. He does not say', 'Ver. 1', '"In the beginning God created," etc. He does not say'],
  ['Glossa, Latin: the verse line; guillemets as quotation marks', 'VERS. 1.-- « In principio creavit, » etc. Non dicit', 'Vers. 1', '“In principio creavit,” etc. Non dicit'],
  ['Augustine: a chapter heading with a double hyphen', 'CHAPTER II.-- How God said, Let there be light; whether through a creature, or through the eternal Word.',
    '', 'CHAPTER II. – How God said, Let there be light; whether through a creature, or through the eternal Word.'],
  ['Augustine: a footnote mark', 'a word 5 offered, you might receive', '', 'a word offered, you might receive'],
  ['Augustine on the Psalms: a column number before a spaced comma', 'faith 214 , he set me there to be nourished.', '', 'faith, he set me there to be nourished.'],
  ['Chrysostom: a bracketed page number', 'before [8] your love? When there is luxury', '', 'before your love? When there is luxury'],
  ['Chrysostom: an em dash', 'preaching. — But now, if at any other time', '', 'preaching. – But now, if at any other time'],
  ['Chrysostom, Latin: a footnote in parentheses', 'et alio (3) quodam decore ministerioque', '', 'et alio quodam decore ministerioque'],
  ['Bede: a footnote mark before a spaced comma', 'same time 5 , although both cannot be said at the same time by man. Finally (Psal. CI, 26) . But',
    '', 'same time, although both cannot be said at the same time by man. Finally (Psal. CI, 26). But'],
  ['Bede, Latin: a footnote mark', 'Principium 6 quod et loquor vobis (Joan. VIII, 25) . Quia', '', 'Principium quod et loquor vobis (Joan. VIII, 25). Quia'],
  ['Calvin: the translation\'s bracketed page number', 'waste. [35] He moreover teaches by the word "created,"', '', 'waste. He moreover teaches by the word "created,"'],
  ['Luther: the Weimar page mark', '51b D] 1 Cor. 15:49 ‘To the image similar to us.’', '', '1 Cor. 15:49 ‘To the image similar to us.’'],
  ['Poole: a pilcrow, a space before a colon, asterisk emphasis, a doubled space',
    '¶ Created, בָּרָא] It is taken in two ways: 1. for creating out of nothing  (q F. D. E.); as is proved from those words, *In the beginning*, because (namely) nothing was made before them : 2. for producing',
    '', 'Created, בָּרָא] It is taken in two ways: 1. for creating out of nothing (q F. D. E.); as is proved from those words, In the beginning, because (namely) nothing was made before them: 2. for producing'],
  ['Poole: a pilcrow inside a paragraph starts a new one', 'Christianae  (b G.). ¶ In the beginning, בְּרֵאשִׁית] This word either looks to time',
    '', ['Christianae (b G.).', 'In the beginning, בְּרֵאשִׁית] This word either looks to time']],
  ['Lapide, Latin: the verse line, an em dash, guillemets', 'Vers. 1. 1. IN PRINCIPIO. — Primo, S. Augustinus, lib. I De Genesi ad litter., cap. 1; Ambrosius et Basilius, hom. 1 Hexam.: « In principio, » inquiunt',
    'Vers. 1', '1. IN PRINCIPIO. – Primo, S. Augustinus, lib. I De Genesi ad litter., cap. 1; Ambrosius et Basilius, hom. 1 Hexam.: “In principio,” inquiunt'],
  ['Lapide, Latin: a footnote in parentheses at the end', 'Verum hæc expositio mystica et symbolica (1).', '', 'Verum hæc expositio mystica et symbolica.'],
  ['Lapide on John: the verse line', 'Vers. 1. IN THE BEGINNING WAS THE WORD, AND THE WORD WAS GOD (1). — Thus the Syriac',
    'Vers. 1', 'IN THE BEGINNING WAS THE WORD, AND THE WORD WAS GOD. – Thus the Syriac'],
  ['English Annotations: the verse line', 'Vers. 1. IN the beginning] That is, when God began', 'Vers. 1', 'IN the beginning] That is, when God began'],
  ['Trapp: the verse line', 'Verse 1. In the beginning] A Beginning there was then', 'Verse 1', 'In the beginning] A Beginning there was then'],
  ['Benson: chapter and verse line, an em dash', 'CHAP. I. Verse 1. In the beginning—That is, of this material', 'Chap. I, Verse 1', 'In the beginning – That is, of this material'],
  ['Patrick: the EEBO placeholder for Greek it could not print', 'Longinus, 〈 in non-Latin alphabet 〉, as a truly lofty expression', '', 'Longinus, as a truly lofty expression'],
  ['Origen, Latin: a footnote in parentheses and a superscript one', 'In principio (54) creavit Deus cælum et terram ⁶⁸. Quod est', '', 'In principio creavit Deus cælum et terram. Quod est'],
  ['Origen, Latin: a space before a colon', 'Et dixit Deus : Fiat lux; et facta est lux.', '', 'Et dixit Deus: Fiat lux; et facta est lux.'],
  ['Basil: a column number before the text', '704 Eustathius sends greetings in Christ', '', 'Eustathius sends greetings in Christ'],
  ['Basil, Latin: a column number and its footnote', '704 (a) Eustathius Syncleticæ germanæ', '', 'Eustathius Syncleticæ germanæ'],
  ['Chrysostom: a lettered footnote in the English', 'by their other good order (i) and their other service', '', 'by their other good order and their other service'],
  ['Basil: an em dash at the end', 'and to the humility of his own—', '', 'and to the humility of his own –'],
];

// the author's own numbers, references and brackets: untouched
const KEEP = [
  '1. In the beginning. To expound the term "beginning," of Christ, is altogether frivolous.',
  'in book 1 of the Hexameron, chapter 3, but three of them are more famous',
  'chapters 26, 27, and 28, those three senses should be indicated',
  'Iofuë 24, and Buguinus considers it to be the opinion of the Hebrews.',
  'Heresy 59. Yet the production of the world from nothing can be proven',
  'dominion 1 Cor. 11:7 over the family.',
  'trouble me 1. Demons, 2. men, 3. sins.',
  'Psalm 21 [22])',
  'spatio 24 horarum circulum confecit',
  '(1) Patritius, opere cui titulus De Interpretatione Scripturarum Sacr., lib. II',
  'the word signifies (1) to create, (2) to form',
  'taken in two senses: (a) of the Son and (b) of the world',
  'he chose the 12 apostles and lived 80 years',
  'Isacum 100 Gen.21. Isaaco ad Jacobum 60 Gen.25. Jacob vixit annos 147 Gen.47. A morte Jacobi ad mortem Josephi 53 Gen.50. Summa annorum 2368.',
  'Rehu ad Serugum 32 Serugo ad Nachorem 30 Nachore ad Therachum 29 Theracho ad Abramum 130 Abramo ad Isaacum 100 Isaaco',
];

let failed = 0;
const ok = (cond, msg, got) => { if (cond) console.log(`ok    ${msg}`); else { failed += 1; console.error(`FAIL  ${msg}\n      got: ${JSON.stringify(got)}`); } };
for (const [who, input, head, want] of CASES) {
  const got = clean(input);
  const paras = Array.isArray(want) ? want : [want];
  ok(got.head === head && JSON.stringify(got.paras) === JSON.stringify(paras), who, got);
}
for (const s of KEEP) {
  const got = clean(s);
  ok(!got.head && got.paras.length === 1 && got.paras[0] === s, `kept: ${s.slice(0, 60)}`, got);
}
ok(isHeading('PREFACE.') && isHeading('CHAPTER III.') && isHeading('QUESTION IV.') && isHeading('GENESIS'), 'short capital lines and named chapters are headings');
ok(!isHeading('Hebrew Questions on Genesis') && !isHeading('1. Kor. 15, 49') && !isHeading('In the beginning God created heaven and earth.'), 'a title in the text, a marginal reference and a sentence are not');
ok(isEnglish('In the beginning God created heaven and earth. Many think, as it is written in the Altercation'), 'English is English');
ok(!isEnglish('In principio fecit Deus coelum et terram. Plerique existimant, sicut in Altercatione quoque Jasonis et Papisci scriptum est'), 'Latin is not');
ok(!isEnglish('Ἐν ἀρχῇ ἐποίησεν ὁ Θεὸς τὸν οὐρανὸν καὶ τὴν γῆν, and the rest'), 'Greek is not');
if (failed) { console.error(`\n${failed} failed`); process.exit(1); }
console.log('\nall passed');
