
// The About panel names one author's church (MOFaithLabel.of); start the denomination table now so it is in hand by the time a reader opens it.
if(window.MODenom)window.MODenom.ready();
const $=s=>document.querySelector(s),el=(t,c)=>{const e=document.createElement(t);if(c)e.className=c;return e;};
// SECOND-VERSION LABELS (owner 2026-10-11): Migne's heading over a second version of a passage -- BILLII INTERPRETATIO, VETUS
// INTERPRETATIO, METRICA VERSIO, VERS. NOV., HIERON. INTERP. ... and their English -- as the reader recognises it everywhere.
const FR_VERS_RE=/^(?:\d+\.?\s+)?(?:†\s*)?(?:j\.?\s*)?(?:billii\s+interpretatio|metrica\s+versio|vetus\s+interpre(?:tatio|tes|s)|antiqua\s+versio|versio\s+antiqua|versio\s+(?:evagrii|nova|rufini|hieronymi|hier\.|h\.?\s*valesii|marii\s+mercatoris)|vers\.\s*nov\.|rufini\s+versio|interpretatio\s+(?:nova|rufini|huetii|s\.?\s*hieronymi|ex\s+latino)|interpret\.\s*hieronymi|(?:hieronymi|hieron\.?|hier\.)\s+(?:interpretatio|interpret\.|interpr\.|interp\.|inter\.|versio)|gerardi\s+vossii\s+interpretatio|aniani\s+interpretatio|translation\s+of\s+(?:j\.?\s*)?(?:billius|rufinus|huet|jerome|gerardus\s+vossius|anianus)|metrical\s+version|ancient\s+translation|new\s+(?:translation|version)|version\s+of\s+(?:evagrius|jerome))(?![a-z])/;
const frVersHead=t=>!!t&&FR_VERS_RE.test(String(t).replace(/^[\[\s]+/,""));
// guarded storage: Safari private mode / quota-exceeded throws on writes — never let that kill a save path
const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
// margin-note rail only when the reading area is wide enough for two columns + two gutters (2026-09-02)
(function(){const upd=()=>{const r=document.getElementById('reading');if(!r)return;document.documentElement.classList.toggle('railok',r.getBoundingClientRect().width>=1180);};
  addEventListener('resize',upd);document.addEventListener('DOMContentLoaded',()=>{upd();try{new ResizeObserver(upd).observe(document.getElementById('reading'));}catch(e){}});setTimeout(upd,800);})();
const lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
// Blob CDN mode: when the deploy build injects __FR_BLOB_BASE__, all data loads come from Blob; otherwise local server
const BLOB=(window.__FR_BLOB_BASE__&&!/TBD/.test(String(window.__FR_BLOB_BASE__)))?String(window.__FR_BLOB_BASE__).replace(/\/+$/,""):null;
// family identity: ?site= (proof) → window.__FR_SITE__ (deploy env) → default. Loads the sibling's display font on demand.
(function(){const SF={aquinas:"Cardo:ital@0;1",pld:"Spectral:ital,wght@0,400;0,600;1,400",graeca:"GFS+Didot"};
  const s=new URLSearchParams(location.search).get("site")||window.__FR_SITE__||document.documentElement.dataset.site||"faith-received";
  if(["faith-received","aquinas","pld","graeca"].indexOf(s)>=0){document.documentElement.dataset.site=s;
    if(SF[s]){const l=el("link");l.rel="stylesheet";l.href="https://fonts.googleapis.com/css2?family="+SF[s]+"&display=swap";document.head.appendChild(l);}}})();
const esc=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
// editorially-supplied section headings come bracketed (e.g. "[Testimony of Scripture]"); show them
// without the brackets in headings + contents nav (only unwrap when the WHOLE label is bracketed).
const deBracket=s=>(s||"").replace(/^\s*\[\s*(.+?)\s*\]\s*$/,"$1");
function inl(s,scripture=true){s=esc(s);
  s=s.replace(/^\s*\*([^*\n]{2,600}?)\*\s*$/,"<em>$1</em>");   // whole-block argumentum — Migne prints per-epistle summaries in italic, often >200 chars (pg-419); both ends anchored = no bleed risk
  s=s.replace(/\*\*([^*\n]{1,200}?)\*\*/g,"<strong>$1</strong>").replace(/\*([^*\n]{1,200}?)\*/g,"<em>$1</em>")   // 2026-08-23: a bold/italic pair is at most 200 chars on one line — Baxter p31 had `5.** …` pair with a stray ** 3,000 chars later and the whole page went bold
  .replace(/\*\*/g,"")   // bold spans split across paragraphs leave a stray unpaired ** — never show it literally (965 pages: Baxter list numbers, Buddeus cross-page bold)
  .replace(/\[\^([^\]]+)\](?!:)/g,(_,id)=>{const a=id.replace(/"/g,"&quot;");
    if(/^v\d+n\d+$/.test(id))return `<sup class="fnref deg fvar" data-fn="${a}" title="textual variant" role="button" tabindex="0" aria-label="Textual variant">°</sup>`;   // apparatus variant → dimmest mark
    return (id.length>4||/^(\d+n\d+|ed\d+)$/.test(id))
      ?`<sup class="fnref deg" data-fn="${a}" title="${a}" role="button" tabindex="0" aria-label="Note ${a}">°</sup>`   // named/positional note → quiet ° mark (id on hover)
      :`<sup class="fnref" data-fn="${a}" role="button" tabindex="0" aria-label="Note ${a}">${id}</sup>`;})
  .replace(/\u2045/g,'<span class="citedup">').replace(/\u2046/g,"</span>")
  // PG INLINE STRUCTURE (owner 2026-08-27 pg-419): loadPgCanon sentinels run-together
  // printed heads (CLASS FIRST / EPISTLE I) and long italic argumenta — render them
  .replace(/\u0002([^\u0002\u0003\u0007]{1,200}?)\u0007([^\u0002\u0003]{1,2400}?)\u0003/g,'<span class="inhead">$1</span><span class="inarg">$2</span>').replace(/\u0002([^\u0002\u0003]{1,160}?)\u0003/g,'<span class="inhead">$1</span>')
  .replace(/^([^\u0004\u0005]*)\u0005/,"<i>$1</i>").replace(/\u0004/g,"<i>").replace(/\u0005/g,"</i>")
  .replace(/\u0006([^\u0006]*)$/,'<span class="milat">$1</span>')
  .replace(/\u000E([^\u000E\u000F]*)\u000F/g,(m,w)=>`<i class="tmk" data-who="${w.replace(/"/g,"&quot;")}"></i>`)
  .replace(/[\u0002-\u0006\u000E\u000F]/g,"").replace(/\u0007/g," ");
  return scripture?linkScriptureHTML(s):s;}
// scripture book shapes: EN full names + the common Latin abbreviations of this corpus
const XREF_CAP={"Matthew":28,"Mark":16,"Luke":24,"John":21,"Acts":28,"Romans":16,"Corinthians":16,
  "Galatians":6,"Ephesians":6,"Philippians":4,"Colossians":4,"Thessalonians":5,"Timothy":6,"Titus":3,
  "Hebrews":13,"James":5,"Peter":5,"Jude":1,"Revelation":22,"Genesis":50,"Exodus":40,"Leviticus":27,
  "Numbers":36,"Deuteronomy":34,"Joshua":24,"Judges":21,"Kings":25,"Samuel":31,"Chronicles":36,
  "Psalms":150,"Psalm":150,"Proverbs":31,"Ecclesiastes":12,"Isaiah":66,"Jeremiah":52,"Ezekiel":48,
  "Daniel":12,"Hosea":14,"Job":42,"Song of Songs":8,"Lamentations":5,"Obadiah":1,"Habakkuk":3,
  "Zephaniah":3,"Haggai":2,"Zechariah":14,"Malachi":4,"Ezra":10,"Nehemiah":13,"Esther":10,
  "Joel":3,"Amos":9,"Jonah":4,"Micah":7,"Nahum":3,"Ruth":4,"Philemon":1,"Judith":16,
  // the other books the Scripture pages index (faith-scripture-totals.js DEUTERO), under the same names
  "Tobit":14,"Wisdom":19,"Ecclesiasticus":51,"Baruch":6,"Maccabees":16,"1 Maccabees":16,"2 Maccabees":15,
  "1 Samuel":31,"2 Samuel":24,"1 Kings":22,"2 Kings":25,"1 Chronicles":29,"2 Chronicles":36,
  "1 Corinthians":16,"2 Corinthians":13,"1 Thessalonians":5,"2 Thessalonians":3,
  "1 Timothy":6,"2 Timothy":4,"1 Peter":5,"2 Peter":3,"1 John":5,"2 John":1,"3 John":1};
const XREF_EN={"Matth":"Matthew","Matt":"Matthew","Lev":"Leviticus","Chron":"Chronicles","Ezek":"Ezekiel","Ioan":"John","Iohan":"John","Jerem":"Jeremiah","Ies":"Isaiah","Josh":"Joshua","Corinth":"Corinthians","Marc":"Mark","Luc":"Luke","Ioh":"John","Joh":"John",
  // short English abbreviations (owner 2026-09-11 "Dt. 6; Mt. 22 … not ingested as scripture links" — Valdés catechism): only the
  // unambiguous two/three-letter forms; Ex/Is/Ac/Am are left out because they are ordinary English words at sentence start
  "Dt":"Deuteronomy","Mt":"Matthew","Mk":"Mark","Lk":"Luke","Jn":"John","Gn":"Genesis","Lv":"Leviticus","Nm":"Numbers",
  "Dn":"Daniel","Rm":"Romans","Hb":"Hebrews","Jas":"James","Jdg":"Judges","Ezk":"Ezekiel","Zec":"Zechariah","Zech":"Zechariah",
  "Mic":"Micah","Zep":"Zephaniah","Hag":"Haggai","Jl":"Joel","Est":"Esther","Ecc":"Ecclesiastes","Eccles":"Ecclesiastes",
  "Lam":"Lamentations","Jdt":"Judith","Rv":"Revelation","Prv":"Proverbs",
  "Wisd":"Wisdom","Wis":"Wisdom","Sap":"Wisdom","Sapient":"Wisdom","Sir":"Ecclesiasticus","Sirach":"Ecclesiasticus","Ecclus":"Ecclesiasticus",
  "Eccli":"Ecclesiasticus","Tob":"Tobit","Bar":"Baruch","Macc":"Maccabees","Mach":"Maccabees","Machab":"Maccabees",
  // Latin abbreviations of the PL corpus (owner 2026-08-17 'does scripture hover work?'):
  // Joan. is Migne's John; Reg./Paral. are Vulgate-numbered and resolved by prefix below
  "Joan":"John","Joann":"John","Ioann":"John","Isai":"Isaiah","Isa":"Isaiah","Num":"Numbers",
  "Judic":"Judges","Cant":"Song of Songs","Thren":"Lamentations","Osee":"Hosea","Abd":"Obadiah",
  "Habac":"Habakkuk","Soph":"Zephaniah","Agg":"Haggai","Zach":"Zechariah","Malach":"Malachi",
  "Galat":"Galatians","Philipp":"Philippians","Coloss":"Colossians","Job":"Job",
  "Esdr":"Ezra","Nehem":"Nehemiah","Judith":"Judith",
  "Rom":"Romans","Cor":"Corinthians","Gal":"Galatians","Ephes":"Ephesians","Eph":"Ephesians",
  "Phil":"Philippians","Col":"Colossians","Thess":"Thessalonians","Tim":"Timothy","Tit":"Titus",
  "Hebr":"Hebrews","Heb":"Hebrews","Iac":"James","Jac":"James","Pet":"Peter","Apoc":"Revelation","Rev":"Revelation",
  "Gen":"Genesis","Genes":"Genesis","Exod":"Exodus","Levit":"Leviticus","Deut":"Deuteronomy",
  "Psal":"Psalms","Ps":"Psalms","Psalm":"Psalms","Prov":"Proverbs","Eccl":"Ecclesiastes","Esa":"Isaiah",
  "Ier":"Jeremiah","Jer":"Jeremiah","Ezech":"Ezekiel","Dan":"Daniel","Act":"Acts",
  // German abbreviations (Luther WA corpus, 2026-08-17): Mos is book-numbered 1–5 and is
  // resolved by its digit prefix in the linkifier, not here
  "Röm":"Romans","Roem":"Romans","Offb":"Revelation","Apgsch":"Acts","Apg":"Acts",
  "Jes":"Isaiah","Pred":"Ecclesiastes","Hes":"Ezekiel","Sach":"Zechariah","Richt":"Judges",
  "Klagel":"Lamentations","Spr":"Proverbs","Kön":"Kings","Koen":"Kings","Kon":"Kings",
  "Esr":"Ezra","Neh":"Nehemiah","Esth":"Esther","Hiob":"Job","Jos":"Joshua",
  "Zeph":"Zephaniah","Hagg":"Haggai","Mal":"Malachi","Micha":"Micah","Mich":"Micah",
  "Nah":"Nahum","Hab":"Habakkuk","Jon":"Jonah","Joel":"Joel","Hos":"Hosea","Sam":"Samuel",
  "Jak":"James","Petr":"Peter","Kor":"Corinthians","Phlm":"Philemon","Matth":"Matthew",
  "Marck":"Mark","Luk":"Luke",
  // early-modern and modern forms the reader missed (2026-10-15 census of the 6.0M mined citations: "Mat." 27k, "1 Kgs" 15k,
  // "Jam." 6k, "1 Thes." 5k, "Psa." 3k, "Canticles" 2k, "1 King." 3k, "Numb." 2k, "Exo.", "Esay", "Josue", "Tobias" …)
  "Mat":"Matthew","Math":"Matthew","Jam":"James","Psa":"Psalms","Judg":"Judges","Numb":"Numbers","Exo":"Exodus","Deu":"Deuteronomy",
  "Josue":"Joshua","Kgs":"Kings","Kin":"Kings","King":"Kings","Chr":"Chronicles","Chro":"Chronicles","Ezr":"Ezra","Nehe":"Nehemiah",
  "Prou":"Proverbs","Eccle":"Ecclesiastes","Canticles":"Song of Songs","Canticle":"Song of Songs","Cantic":"Song of Songs",
  "Song of Solomon":"Song of Songs","Song of Sol":"Song of Songs","Esai":"Isaiah","Esay":"Isaiah","Isay":"Isaiah",
  "Ezechiel":"Ezekiel","Ezec":"Ezekiel","Eze":"Ezekiel","Obad":"Obadiah","Habak":"Habakkuk","Zachar":"Zechariah",
  "Ephe":"Ephesians","Colos":"Colossians","Thes":"Thessalonians","Philem":"Philemon","Revel":"Revelation","Apocal":"Revelation",
  "Apocalypse":"Revelation","Tobias":"Tobit","Wisdom of Solomon":"Wisdom","Maccab":"Maccabees",
  // XREF_SOFT below: these link only capitalised and with a verse
  "Mar":"Mark","Lu":"Luke","Reu":"Revelation","Philip":"Philippians","Song":"Song of Songs",
  "Ex":"Exodus","Is":"Isaiah","Am":"Amos","Pr":"Proverbs","Pro":"Proverbs",
  // Latin forms of the divines (Binchius, Mellificium theologicum 1658-66, owner 2026-10-15): "Syr. 34. v. 8" (Sirach, 2.8k in five
  // volumes), "Actor. 2. v. 17", "Johan. 3. v. 16", "Hose. 2. v. 19", "Ierem.", "Timoth.", "Thessal.", "Iudith", "Ioel"/"Joël".
  // Jud./Iud. is Judges ("Jud. 6. v. 12"); Jude only by the context rule in scriptureReferences. The word-like ones are XREF_SOFT.
  "Syr":"Ecclesiasticus","Syrach":"Ecclesiasticus","Syrac":"Ecclesiasticus","Actor":"Acts","Johan":"John","Hose":"Hosea","Iob":"Job",
  "Ios":"Joshua","Ierem":"Jeremiah","Timoth":"Timothy","Proverb":"Proverbs","Roman":"Romans","Joël":"Joel","Ioël":"Joel","Ioel":"Joel",
  "Ion":"Jonah","Iudith":"Judith","Thessal":"Thessalonians","Mac":"Maccabees","Jud":"Judges","Iud":"Judges"};
// Word-like abbreviations: "Mar. 4" is a date, "Philip II" a king, "Ex 1. 2." and "Pro 3. 4." Latin prose, "is 3:4" a ratio.
// They link only capitalised and with a verse, the two-letter ones (and "Pro") only in the colon form "Ex 3:14", and they never
// count as the next book's name after a verse ("Rom. 5, 2 ex quo" keeps verse 2). So do the Latin words among the divines' forms
// ("actor", "Roman", "hose", "Ion", "Syr." = Syriac, "Mac", "Jud."), "Proverb" and the name "Johan".
const XREF_SOFT=/^(Mar|Lu|Reu|Philip|Song|Ex|Is|Am|Pr|Pro|Actor|Roman|Iob|Ios|Ion|Hose|Syr|Mac|Jud|Iud|Proverb|Johan)$/,XREF_COLON_ONLY=/^(ex|is|am|pr|pro)$/i;
// numbered-Mos books + prefix validity: 4/5 prefixes exist ONLY for Mos; 3 only for John
const XREF_MOS={1:"Genesis",2:"Exodus",3:"Leviticus",4:"Numbers",5:"Deuteronomy"};
// names resolved only with their prefix (Vulgate Reg./Regum = Samuel/Kings, Paral./Paralip./Paralipomenon/Par. = Chronicles;
// "2. Par. 17. v. 9" links only capitalised and with a verse, since "art. 2. par. 3" is a paragraph)
const XREF_PREFIXED=['Mos','Reg','Regum','Paral','Paralip','Paralipomenon','Par'];
const XREF_NAMES=[...new Set([...Object.keys(XREF_CAP).filter(name=>!/^\d/.test(name)),...Object.keys(XREF_EN),...XREF_PREFIXED])].sort((a,b)=>b.length-a.length);
const XREF_LOOKUP=new Map(XREF_NAMES.map(name=>[name.toLowerCase(),name]));
// "Matthew 19, 1 Corinthians 7" (Voetius pol.eccl. p14, owner 2026-09-11):
// a small digit after the comma that is FOLLOWED BY A BOOK NAME is the next
// book's ordinal, never a verse — the old verse regex only vetoed an
// immediately-adjacent letter, so it swallowed the 1 and orphaned
// "Corinthians 7" (bare ordinal books refuse to link).
// "Par." and "Regum" are words as well ("par opposition", "rex regum"): as the next book's name they count only capitalised.
const XREF_CASED=['Par','Regum'],XREF_CASED_NEXT=/^\s*\.?\s+(?:Par|Regum)\.?\s*(?=\d|[IVXLCDM]+(?![\p{L}\p{N}]))/u;
const xrefOrCased=re=>({test:value=>re.test(value)||XREF_CASED_NEXT.test(value)});
const XREF_ORDNEXT=xrefOrCased(new RegExp('^\\s+(?:'+XREF_NAMES.filter(name=>!XREF_SOFT.test(name)&&!XREF_CASED.includes(name)).map(name=>name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')\\b','iu'));
// Only the books that TAKE an ordinal can claim a small number as theirs ("Exod. xx. 5. Rom. viii. 7." keeps verse 5;
// "Kor. XIII. 4. 5. Mos. VI. 4." gives 5 to Moses). The dotted twin of XREF_ORDNEXT, and the chapter-position form,
// which also needs the book to be CITED (a chapter follows): "Hebrews 1 Sam. 17:43" hides Hebrews 1, "in Matthew 3 John said" keeps it.
const XREF_ORDBOOKS=/^(Samuel|Kings|Chronicles|Corinthians|Thessalonians|Timothy|Peter|John|Maccabees|Esdras)$/;
const XREF_ORDPAT='(?:'+XREF_NAMES.filter(name=>!XREF_CASED.includes(name)).filter(name=>XREF_PREFIXED.includes(name)||XREF_ORDBOOKS.test(XREF_EN[name]||name)).map(name=>name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')\\b';
// In the dotted form John is left out: "Isa. 6. 3. John 12. 41." is verse 3 then John (the gospel is cited far more often
// than the epistles), whereas Pet./Cor./Tim./Sam./Mos. cannot be cited without an ordinal, so "53. 1. Pet. 2." is 1 Peter.
const XREF_ORDPAT_DOT='(?:'+XREF_NAMES.filter(name=>!XREF_CASED.includes(name)).filter(name=>XREF_PREFIXED.includes(name)||(XREF_ORDBOOKS.test(XREF_EN[name]||name)&&(XREF_EN[name]||name)!=='John')).map(name=>name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')\\b';
const XREF_ORDNEXT_DOT=xrefOrCased(new RegExp('^\\s*\\.\\s+'+XREF_ORDPAT_DOT,'iu'));
const XREF_ORDNEXT_CITED=xrefOrCased(new RegExp('^\\s+'+XREF_ORDPAT+'\\.?\\s*(?=\\d|[IVXLCDM]+(?![\\p{L}\\p{N}]))','iu'));
// The boundary before a name may be the last character of the citation before it: "Roman. 1. 12. & seq.1. Ioh. 3. 8." (1 John).
const XREF_RE=new RegExp('(^|[^\\p{L}\\p{N}_]|(?<=[^\\p{L}\\p{N}_]))((?:(?:[1-5]|III|II|IV|I|V)\\.?\\s*)?(?:'+XREF_NAMES.map(name=>name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')\\.?)(\\s*)','giu');
function scriptureNumber(value){
  const roman=String(value).toUpperCase();if(/^\d+$/.test(roman))return Number(roman);
  if(!roman||!/^(?=[MDCLXVI]+$)M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(roman))return null;
  const values={I:1,V:5,X:10,L:50,C:100,D:500,M:1000};let n=0;for(let i=0;i<roman.length;i++)n+=(values[roman[i]]<(values[roman[i+1]]||0)?-1:1)*values[roman[i]];return n;
}
function scriptureBook(value){
  const match=String(value).match(/^([1-5])\.?\s*(.+)$/)||String(value).match(/^(III|II|IV|I|V)(?:\.\s*|\s+)(.+)$/i),prefix=match?scriptureNumber(match[1]):null,raw=(match?match[2]:value).replace(/\.$/,''),base=XREF_LOOKUP.get(raw.toLowerCase())||raw;
  if(base==='Mos')return prefix?XREF_MOS[prefix]||null:null;
  if(base==='Reg'||base==='Regum')return prefix&&prefix<=4?(prefix<=2?prefix+(XREF_REG_KINGS?' Kings':' Samuel'):(prefix-2)+' Kings'):null;
  if(/^Par(?:al|$)/.test(base))return prefix&&prefix<=2?prefix+' Chronicles':null;
  const name=XREF_EN[base]||base;
  // "3 Kings 8", "IV Kings 19:35": the Vulgate's third and fourth books of Kings are 1 and 2 Kings
  if(prefix>=3&&name==='Kings')return prefix<=4?(prefix-2)+' Kings':null;
  if(prefix)return XREF_CAP[prefix+' '+name]?prefix+' '+name:null;
  if(/^(Samuel|Kings|Chronicles|Corinthians|Thessalonians|Timothy|Peter|Maccabees)$/.test(name))return null;
  return XREF_CAP[name]?name:null;
}
function scriptureVerses(selection){
  if(!selection)return [];
  const verses=[];for(const part of String(selection).split(',')){
    const match=/^(\d{1,3})(?:-(\d{1,3}))?$/.exec(part);if(!match)return null;
    const first=Number(match[1]),last=Number(match[2]||match[1]);if(first<1||last<first||last>200)return null;
    for(let verse=first;verse<=last;verse++)if(!verses.includes(verse))verses.push(verse);
  }return verses;
}
// Shared with the Scripture preview: q is canonical Arabic chapter plus explicit verse list/range.
function parseScriptureQuery(query){
  const match=/^(.+?)\s+(\d{1,3})(?::([\d,-]+))?$/.exec(String(query||''));if(!match)return null;
  const book=scriptureBook(match[1]),chapter=Number(match[2]),selection=match[3]||'',verses=scriptureVerses(selection);
  if(!book||!chapter||chapter>XREF_CAP[book]||!verses)return null;
  return {book,chapter,ch:chapter,verse:verses[0]||null,verses,selection,query:book+' '+chapter+(selection?':'+selection:'')};
}
// VULGATE PSALMS (2026-09-29, owner: "citation should be Psalm 14:1 not 13:1": Anselm, Proslogion 2, "Psal. XIII, 1").
// The Fathers, the medieval doctors and Catholic writers number the Psalms as the Vulgate (and the LXX) does, one behind
// the Hebrew for most of the Psalter; the preview reads an English Bible, which numbers by the Hebrew. A psalm cited in
// such a work opens by the standard Gallican-to-Hebrew concordance, the one the Scripture index applies
// (tools/build_lf_bible.py gall_to_heb): chapter only, verses as printed. The page keeps its printed numeral and the link
// carries it (data-scripture-printed) for the preview's note. Divines (English, Reformed, Lutheran) cite the Hebrew
// numbering and are left alone.
const VULGATE_PSALM_TRADITIONS=new Set(['Latin Fathers','Greek Fathers','Medieval','Roman Catholic']);
function vulgatePsalms(){try{const d=DATA||{};return VULGATE_PSALM_TRADITIONS.has(d.tradition||({pld:'Latin Fathers',pg:'Greek Fathers'}[String(d.slug||'').split('-')[0]]||''));}catch(_){return false;}}
// KINGS AS "REG." (2026-10-15, Binchius, Mellificium theologicum): Protestant divines who cite Samuel as "1./2. Sam." write "1./2. Reg."
// for 1 and 2 Kings ("2. Reg. 19. v. 35", the angel and the Assyrians); the Vulgate's 1/2 Reg. are Samuel. A work reads Reg. so when
// its source lane cites "Sam." and never "3./4. Reg.", outside the Vulgate traditions: 252 local works qualify (Turretin, Poole, Alting,
// Gerhard, Coccejus ...), and the signature verses checked there ("1. Reg. 8. 46", "Salomo ... 1 Reg. 3. v. 9", "2. Reg. 6. v. 6") are all
// Kings. Set by loadTEI for each work.
let XREF_REG_KINGS=false;
function scriptureRegKings(source){
  if(!source||vulgatePsalms())return false;
  return /(?<![\p{L}\p{N}.])(?:[12]|II?)\.?\s*Sam(?:uel)?\.?\s*\d/u.test(source)&&!/(?<![\p{L}\p{N}.])(?:[34]|III|IV)\.?\s*Reg(?:um)?\.?\s*[\dIVXLC]/u.test(source);
}
function gallToHeb(chapter){return chapter<=9||chapter>=148?chapter:chapter<=112?chapter+1:chapter===113?114:chapter<=115?116:chapter<=145?chapter+1:147;}
// Verse numbers inside a Vulgate psalm count the title as verse 1 (or 2), as the Hebrew does; an English Bible (the preview's ESV/ASV)
// leaves the title unnumbered, so "Psal. XX, 5" (Hebrew 21:5) is English 21:4 (2026-10-19, ticket 50). Offsets are the Hebrew verse count
// minus the English one per psalm, derived from the Masoretic and KJV chapter lengths. Verses at or below the offset fall in the title and open at 1.
const PSALM_TITLE_VERSES={3:1,4:1,5:1,6:1,7:1,8:1,9:1,12:1,13:1,18:1,19:1,20:1,21:1,22:1,30:1,31:1,34:1,36:1,38:1,39:1,40:1,41:1,42:1,44:1,45:1,46:1,47:1,48:1,49:1,51:2,52:2,53:1,54:2,55:1,56:1,57:1,58:1,59:1,60:2,61:1,62:1,63:1,64:1,65:1,67:1,68:1,69:1,70:1,75:1,76:1,77:1,80:1,81:1,83:1,84:1,85:1,88:1,89:1,92:1,102:1,108:1,140:1,142:1};
function englishPsalmSelection(selection,psalm){
  const k=PSALM_TITLE_VERSES[psalm];if(!k||!selection)return selection;
  return selection.replace(/\d+/g,n=>String(Math.max(1,Number(n)-k)));
}
// One-chapter books (2026-10-15 census of the mined citations: "Jude 6" 8k, "2 John 10" 2k, "Philem 10" 1k, "Obad 21"): a number
// after Jude, Obadiah, Philemon, 2 and 3 John is a VERSE of the only chapter, as is one after "v."/"ver." ("Jude ver. 14, 15.").
// An unmarked 1 ("Jude 1", "Jude 1:6", "2 John 1. 3.") and a colon after the number keep the chapter reading.
function scriptureOneChapter(text,start,book){
  const head=/^(?:(?:[vV]v?|[vV]ers?|[vV]erses?)\.?\s*)?(\d{1,3})(?:(?=ff?(?!\p{L}))|(?![\p{L}\p{N}]))/u.exec(text.slice(start));if(!head)return null;
  const verse=Number(head[1]),marked=/^\D/.test(head[0]),rest=text.slice(start+head[0].length);
  if(!verse||verse>200||(verse===1&&!marked)||/^\s*:\s*\d/.test(rest))return null;
  if(verse<=5&&!marked&&XREF_ORDNEXT_CITED.test(rest))return null;
  let end=start+head[0].length,selection=String(verse),previous=verse,following=false;
  while(true){
    const range=/^\s*[–—-]\s*(\d{1,3})(?:(?=ff?(?!\p{L}))|(?![\p{L}\p{N}]))/u.exec(text.slice(end));
    if(range){const last=Number(range[1]);if(last<previous||last>200)break;selection+='-'+last;end+=range[0].length;previous=last;continue;}
    const list=/^\s*,\s*(\d{1,3})(?![\p{L}\p{N}])/u.exec(text.slice(end))||/^\s*\.\s*(\d{1,3})(?=\s*(?:[.;:)\]?!,]|$))/u.exec(text.slice(end));if(!list)break;
    const next=Number(list[1]),after=text.slice(end+list[0].length);
    if(next<=previous||next>200||(next<=5&&(XREF_ORDNEXT.test(after)||XREF_ORDNEXT_DOT.test(after))))break;
    selection+=','+next;end+=list[0].length;previous=next;
  }
  const tail=/^\s*\.?\s*(?:(?:&amp;|&|et)\s*)?(?:seqq?\.|ff?\.?)(?!\p{L})/u.exec(text.slice(end));
  if(tail){end+=tail[0].length;following=true;}
  return {start,end,book,chapter:1,selection,following,query:book+' 1:'+selection};
}
function scriptureLocation(text,start,book,chapterWord=false){
  if(XREF_CAP[book]===1){const one=scriptureOneChapter(text,start,book);if(one)return one;}
  // a chapter may carry "ff." itself: "Exod. 7ff.", "Exod. ch. 21ff."
  const chapterToken=/^([IVXLCDMivxlcdm]+|\d{1,3})(?:(?<=\d)(?=ff?\.?(?!\p{L}))|(?![\p{L}\p{N}]))/u.exec(text.slice(start));if(!chapterToken)return null;
  const chapter=scriptureNumber(chapterToken[1]);if(!chapter||chapter>XREF_CAP[book])return null;
  // "I.Iohan. 1 John 5:7" (a Latin siglum glossed by its English form): a small chapter number followed by a book name is that book's ordinal.
  if(chapter<=5&&/^\d/.test(chapterToken[1])&&XREF_ORDNEXT_CITED.test(text.slice(start+chapterToken[0].length)))return null;
  let end=start+chapterToken[0].length,selection='',following=false;
  // After a chapter word and an Arabic chapter ("ch. 3", "cap. 11") a verse needs a colon or a verse mark: "ch. 3:23", "ch. 5, v. 6",
  // "ch. 3 v. 23", "cap. 11. vers. 21". A Roman chapter takes a plain verse as usual: "Ps. c. XLIV, 3".
  const strict=chapterWord&&/^\d/.test(chapterToken[1]);
  const first=(strict?/^(?:\s*:\s*|\s*[.,]?\s*(?:(?:vv?|vers?|verses?)\.|verses?\s)\s*)(\d{1,3})(?:(?=ff?(?!\p{L}))|(?![\p{L}\p{N}]))/u
    :/^\s*[.:,]\s*(?:(?:[vV]v?|[vV]ers?|[vV]erses?)\.?\s*)?(\d{1,3})(?:(?=ff?(?!\p{L}))|(?![\p{L}\p{N}]))/u).exec(text.slice(end));
  // The dotted ordinal reading ("XIII. 4. 5. Mos.") only applies when the citation itself is dot-style; after a colon
  // verse ("Ps. 23:1. Ioh. I.1.") the period is the sentence's, and the verse stays.
  const ordinalNext=first&&Number(first[1])<=5&&(XREF_ORDNEXT.test(text.slice(end+first[0].length))||(/^\s*\./.test(first[0])&&XREF_ORDNEXT_DOT.test(text.slice(end+first[0].length))));
  if(!first&&!strict&&/^\s*[.:,]\s*(?:v\.\s*)?\d/.test(text.slice(end)))return null;
  if(first&&!ordinalNext){
    if(Number(first[1])<1||Number(first[1])>200)return null;
    selection=String(Number(first[1]));end+=first[0].length;let previous=Number(first[1]);const dotted=/^\s*\./.test(first[0]);
    while(true){
      const range=/^\s*\.?\s*[–—-]\s*(\d{1,3})(?:(?=ff?(?!\p{L}))|(?![\p{L}\p{N}]))/u.exec(text.slice(end));
      if(range&&!(Number(range[1])<=5&&XREF_ORDNEXT_CITED.test(text.slice(end+range[0].length)))&&Number(range[1])!==previous){const last=Number(range[1]);if(last<previous&&/\./.test(range[0]))break;if(last<previous||last>200)return null;selection+='-'+last;end+=range[0].length;previous=last;}
      let list=/^\s*,\s*(\d{1,3})(?![\p{L}\p{N}])/u.exec(text.slice(end));
      // Early-modern dotted verse lists — "Rom. 2. 14. 15." / "Psal. 19. v. 1. 8." (Voetius Disp. vol. 1 p. 55,
      // owner 2026-09-16; 983 such citations in a 200-work sample): after a dot-style verse, a period-separated
      // number that ASCENDS and is itself closed by punctuation is the next verse; a lower number is a new
      // chapter or a prose enumeral ("14. 2. either in idea"), and a bare number before a word is prose.
      // Not a verse: a number over 200 (a page number in a register), an ordinal before a book name, or a number
      // that a SMALLER dotted number follows ("Ps. 9. 10. 18. 3." — 18 is the next psalm, whose verse is 3).
      if(!list&&dotted){const dot=/^\s*\.\s*(\d{1,3})(?=\s*(?:[.;:)\]?!]|,(?!\d)|$))/u.exec(text.slice(end));
        if(dot&&Number(dot[1])>previous&&Number(dot[1])<=200){const rest=text.slice(end+dot[0].length),after=/^\s*\.\s*(\d{1,3})(?![\p{L}\p{N}])/u.exec(rest);
          if(!(Number(dot[1])<=5&&XREF_ORDNEXT_DOT.test(rest))&&!(after&&Number(after[1])<Number(dot[1])))list=dot;}}
      if(!list||/^\s*(?::\s*|\.)\d{1,3}(?![\p{L}\p{N}])/u.test(text.slice(end+list[0].length)))break;
      if(Number(list[1])<=5&&(XREF_ORDNEXT.test(text.slice(end+list[0].length))||XREF_ORDNEXT_DOT.test(text.slice(end+list[0].length))))break;
      previous=Number(list[1]);if(!previous||previous>200)return null;selection+=','+previous;end+=list[0].length;
    }
    const tail=/^\s*\.?\s*(?:(?:&amp;|&|et)\s*)?(?:seqq?\.|ff?\.?)(?!\p{L})/u.exec(text.slice(end));
    if(tail){end+=tail[0].length;following=true;}
  }
  if(!selection){const tail=/^\s*(?:ff?\.?|seqq?\.)(?!\p{L})/u.exec(text.slice(end));if(tail){end+=tail[0].length;following=true;}}
  const psalm=book==='Psalms'&&vulgatePsalms()?gallToHeb(chapter):chapter;
  const shifted=book==='Psalms'&&vulgatePsalms()?englishPsalmSelection(selection,psalm):selection;
  return {start,end,book,chapter:psalm,selection,following,query:book+' '+psalm+(shifted?':'+shifted:''),...(psalm!==chapter?{printed:book+' '+chapter+(selection?':'+selection:'')}:{})};
}
// THE LONG S (2026-10-15): where the text keeps the printed ſ ("Pſal. 51", "Eſa.", "Epheſ.", "Theſſ.", and the verse mark "Verſ."),
// the names are matched as s. ſ and s are one UTF-16 unit each, so every offset found in the folded copy is the printed text's own
// and the link keeps the print's spelling.
function scriptureReferences(text){
  text=String(text).replace(/ſ/g,'s');
  const references=[];XREF_RE.lastIndex=0;let match;
  while((match=XREF_RE.exec(text))){
    if(!match[2].endsWith('.')&&!match[3])continue;
    // A failed match must give back the whitespace it consumed: it is the boundary the next citation needs
    // ("the church at Corinth. Romans 16:" — owner 2026-09-16, Corinth is a city here and a book only with an ordinal).
    // Resume one character INTO the failed match: an ordinal the regex grabbed by mistake ("5. Levit. 5.", "1. Ps. 45")
    // is then skipped and the bare name is found on the next pass.
    let book=scriptureBook(match[2]);if(!book){XREF_RE.lastIndex=match.index+match[1].length+1;continue;}
    // A book whose chapter is really the next book's ordinal ("John. 1 John 4:18", "I.Iohan. 1 John 5:7") resumes inside too;
    // an invalid citation ("2 John 15:2") stays unlinked as a whole.
    // Every skip below gives the whitespace back (resume): "which is Luke 4:23", "ex Act. 4. 12." and "Philip Acts 21" need it as the
    // next name's boundary once a word-like abbreviation (XREF_SOFT) has been tried and refused.
    const resume=match.index+match[1].length+match[2].length-(match[2].endsWith('.')&&!match[3]?1:0);
    // Jud./Iud. is Judges, but Jude after "Epist."/"Epistle of" ("Epist. Iud. 12") or with a verse straight after it ("Jud. v. 6");
    // "Antiquit. Jud." and "Bell. Jud." are Josephus. "2. Par." must be capitalised (XREF_PREFIXED above).
    if(/^[JI]ud\.?$/i.test(match[2])){const before=text.slice(0,match.index+match[1].length);
      if(/(?:antiq\w*|bell\w*)\.?\s*$/i.test(before)){XREF_RE.lastIndex=resume;continue;}
      if(/epist(?:ola|olae|le|ol)?\.?\s*(?:of\s+|ad\s+)?$/i.test(before)||/^(?:vv?|vers?|verses?)\.\s*\d/.test(text.slice(XREF_RE.lastIndex)))book='Jude';}
    if(/^Par$/i.test(match[2].replace(/^(?:[1-5]|III|II|IV|I|V)\.?\s*/i,'').replace(/\.$/,''))&&!/Par\.?$/.test(match[2])){XREF_RE.lastIndex=resume;continue;}
    // "Rom. ch. 3", "Matt. chap. 5:23", "Rom. c. 3. v. 20", "Exod. chs. 7, 8, 9" (Binchius, owner 2026-10-15 "Rome ch, ch, ch"): the chapter
    // word is skipped, and after it a bare number is not a verse ("Matth. cap. 21. 26. 27." is chapters 21, 26 and 27).
    // "Psa. c. 4" is Psalm 100 verse 4 (c = C), "Ps. c. XLIV, 3" Psalm 44.
    let chapterWord=/^(?:ch|chap|chs|chaps|cap|capp|cc|c)\.\s*(?=\d|[IVXLCDM]+(?![\p{L}\p{N}]))/iu.exec(text.slice(XREF_RE.lastIndex));
    if(chapterWord&&book==='Psalms'&&/^c\./i.test(chapterWord[0])&&/^\d/.test(text.slice(XREF_RE.lastIndex+chapterWord[0].length)))chapterWord=null;
    let reference=scriptureLocation(text,XREF_RE.lastIndex+(chapterWord?chapterWord[0].length:0),book,!!chapterWord);
    if(!reference){const after=text.slice(XREF_RE.lastIndex);XREF_RE.lastIndex=/^[1-5](?![\p{L}\p{N}])/u.test(after)&&XREF_ORDNEXT_CITED.test(after.slice(1))?match.index+match[1].length+1:resume;continue;}
    // Lowercase ordinary words such as "mark 3 items" are not chapter citations.
    const plainBook=match[2].replace(/\.$/,'');if(plainBook===plainBook.toLowerCase()&&!reference.selection&&(!match[2].endsWith('.')||plainBook===book.toLowerCase())){XREF_RE.lastIndex=resume;continue;}
    // Bare num. denotes an internal numbered passage in scholarly prose.
    // Require a verse for this ambiguous abbreviation; spelled-out Numbers still works.
    if(/^num$/i.test(plainBook)&&!reference.selection){XREF_RE.lastIndex=resume;continue;}
    // A lowercase Latin word is no book ("eſt. 2. Cor. 3: 13": est is 'is', not Esther; with the long s read as s it began taking the
    // next citation's ordinal, 2 Corinthians lost to "Esther 2"; "num. 5. 6" is an item number): est, num, pro, ex, is, am open a
    // citation in lower case only in the colon form ("num. 21:9").
    if(/^(?:est|num|pro|ex|is|am)$/.test(plainBook)&&!/^\s*\d{1,3}\s*:\s*\d/.test(text.slice(match.index+match[0].length))){XREF_RE.lastIndex=resume;continue;}
    if(/(?:^|[\s.])Par$/.test(plainBook)&&!reference.selection){XREF_RE.lastIndex=resume;continue;}
    if(XREF_SOFT.test(XREF_LOOKUP.get(plainBook.toLowerCase())||'')&&(!/^\p{Lu}/u.test(plainBook)||!reference.selection||(XREF_COLON_ONLY.test(plainBook)&&!/^\s*\d{1,3}\s*:\s*\d/.test(text.slice(match.index+match[0].length))))){XREF_RE.lastIndex=resume;continue;}
    reference.start=match.index+match[1].length;references.push(reference);
    // the chapter word may introduce a list of chapters: "Exod. chs. 7, 8, 9", "Gal. chs. 4 & 3", "Job ch. 1 and 2", "Matt. ch. 21, 26, 27";
    // after a singular one only rising numbers are chapters ("Zechariah ch. 3, 3, 4, 5" is chapter 3, verses 3-5)
    if(chapterWord)while(!reference.selection){const and=/^\s*(?:,|&amp;|&|and|et)\s*/.exec(text.slice(reference.end));if(!and)break;
      const next=scriptureLocation(text,reference.end+and[0].length,book,true);if(!next)break;
      if(!/^(?:chs|chaps|capp|cc)\./i.test(chapterWord[0])&&next.chapter<=reference.chapter)break;references.push(next);reference=next;}
    while(reference.selection){
      // ". cap. 66. vers. 2." also continues the book: "Esa. cap. 46. vers. 8. cap. 66. vers. 2." (Binchius)
      const separator=/^\s*(?:,|;|&amp;|&|et\b)\s*/.exec(text.slice(reference.end))||/^\s*\.\s*(?=[IVXLCDM]+\s*[.:,]\s*\d)/i.exec(text.slice(reference.end))
        ||/^\s*\.\s*(?=(?:ch|chap|cap|c)\.\s*\d)/i.exec(text.slice(reference.end));if(!separator)break;
      // "Wisd. 8:1; ch. 12:13" / "Matt. 6:26; cap. 10:29": the chapter word before the continuation is skipped, the book carries over.
      let from=reference.end+separator[0].length;const chap=/^(?:ch(?:ap)?|cap|c)\.\s*(?=[IVXLCDM]+\s*[.:,]|\d)/i.exec(text.slice(from));if(chap)from+=chap[0].length;
      const next=scriptureLocation(text,from,book);if(!next?.selection)break;
      references.push(next);reference=next;
    }
    XREF_RE.lastIndex=reference.end;
  }return references;
}
function linkScriptureHTML(html){
  const tokens=String(html).split(/(<[^>]*>)/g),output=tokens.slice(),stack=[];let run=[];
  const flush=()=>{
    if(!run.length)return;let text='',offset=0;const segments=run.map(index=>{const segment={index,start:offset,end:offset+tokens[index].length};text+=tokens[index];offset=segment.end;return segment;});
    const references=scriptureReferences(text);
    for(const segment of segments){let value='',cursor=segment.start;for(const ref of references){const start=Math.max(segment.start,ref.start),end=Math.min(segment.end,ref.end);if(start>=end)continue;
        value+=text.slice(cursor,start);const part=text.slice(start,end),fallback=/[,-]/.test(ref.selection)?ref.book+' '+ref.chapter:ref.query;
        value+=part.trim()?'<a class="xref" target="_blank" rel="noopener" data-scripture-ref="'+esc(ref.query).replace(/"/g,'&quot;')+'" href="/the-faith-received/search/?m=scripture&amp;q='+encodeURIComponent(fallback)+'"'+(ref.following?' data-xref-following="true"':'')+(ref.printed?' data-scripture-printed="'+esc(ref.printed).replace(/"/g,'&quot;')+'"':'')+' title="Read Scripture">'+part+'</a>':part;cursor=end;}
      output[segment.index]=value+text.slice(cursor,segment.end);}
    run=[];
  };
  for(let i=0;i<tokens.length;i++){
    const token=tokens[i];if(!token.startsWith('<')){if(!stack.some(item=>item.blocked))run.push(i);continue;}
    const match=/^<\s*(\/)?\s*([\w:-]+)/.exec(token);if(!match){flush();continue;}
    const name=match[2].toLowerCase(),closing=!!match[1],entry=closing?stack.findLast(item=>item.name===name):null;
    const blocked=/^(a|script|style|code|button|sup|textarea)$/.test(name),boundary=blocked||!/^(i|em|b|strong|span|small|u|s|mark|abbr)$/.test(name)||/\bmnote\b/.test(token)||entry?.boundary;
    if(boundary)flush();
    if(closing){const index=stack.map(item=>item.name).lastIndexOf(name);if(index>=0)stack.splice(index);}
    else if(!/\/>$/.test(token)&&!/^(br|hr|img|input|wbr|meta|link)$/.test(name))stack.push({name,blocked,boundary});
  }
  flush();return output.join('');
}
window.FRReaderScripture={parseQuery:parseScriptureQuery};
// Link only unambiguous citation metadata across adjacent paragraphs, never move source text.
function scriptureParagraphContinuation(previous,next){
  const prior=scriptureReferences(previous).at(-1),leading=(/^\s*/.exec(next)||[''])[0].length,body=next.slice(leading);
  if(prior&&!prior.selection&&/^[\s.]*$/.test(previous.slice(prior.end))){
    const prefix=prior.chapter+':',joined=scriptureLocation(prefix+body,0,prior.book);
    if(!joined?.selection)return null;
    const end=leading+joined.end-prefix.length,rest=next.slice(end).replace(/^[\s.,;]*(?:(?:&|et)\s*)?/,'');
    const following=scriptureReferences(rest)[0];if(!following||following.start!==0||!following.selection)return null;
    return {...joined,previousStart:prior.start,previousEnd:prior.end,start:leading,end};
  }
  // A bare, explicit book abbreviation may end a paragraph: "Apoc." / "XVI.5. II. God…".
  XREF_RE.lastIndex=0;let match,last;while((match=XREF_RE.exec(previous)))if(/^[\s.]*$/.test(previous.slice(XREF_RE.lastIndex)))last=match;
  if(!last||!last[2].endsWith('.')||!/^\s*[IVXLCDM]+\s*[.:,]\s*\d/i.test(next))return null;
  const book=scriptureBook(last[2]),location=book&&scriptureLocation(next,leading,book);if(!location?.selection)return null;
  return {...location,previousStart:last.index+last[1].length,previousEnd:last.index+last[1].length+last[2].length};
}
function scriptureDOMText(root){
  const nodes=[];let text='';const walk=node=>{if(node.nodeType===3){const start=text.length;text+=node.nodeValue||'';nodes.push({node,start,end:text.length});}else for(const child of node.childNodes||[])walk(child);};walk(root);return {text,nodes};
}
function setScriptureAnchor(anchor,reference){
  const fallback=/[,-]/.test(reference.selection)?reference.book+' '+reference.chapter:reference.query;
  anchor.classList.add('xref');anchor.setAttribute('data-scripture-ref',reference.query);anchor.setAttribute('href','/the-faith-received/search/?m=scripture&q='+encodeURIComponent(fallback));
  anchor.setAttribute('target','_blank');anchor.setAttribute('rel','noopener');anchor.setAttribute('title','Read Scripture');
  if(reference.following)anchor.setAttribute('data-xref-following','true');else anchor.removeAttribute('data-xref-following');
}
function linkScriptureDOMRange(map,start,end,reference){
  for(const item of map.nodes){const from=Math.max(start,item.start)-item.start,to=Math.min(end,item.end)-item.start;if(from>=to)continue;
    let node=item.node;if(!node.nodeValue.slice(from,to).trim())continue;
    const existing=node.parentElement?.closest('a');if(existing){if(existing.classList.contains('xref'))setScriptureAnchor(existing,reference);continue;}
    if(to<node.nodeValue.length)node.splitText(to);if(from>0)node=node.splitText(from);
    const anchor=(node.ownerDocument||document).createElement('a');setScriptureAnchor(anchor,reference);node.parentNode.insertBefore(anchor,node);anchor.appendChild(node);
  }
}
function enhanceScriptureContinuations(root){
  const folios=root.matches?.('.folio')?[root]:Array.from(root.querySelectorAll('.folio'));
  for(const folio of folios)for(const lane of ['en','la']){
    const paragraphs=Array.from(folio.querySelectorAll('p')).filter(p=>{const row=p.closest('.row'),cell=p.closest('.en,.la');return p.closest('.folio')===folio&&cell?.classList.contains(lane)&&row&&!row.matches('.rhead,.rapp,.rtoc,.furn,.redit');});
    for(let i=1;i<paragraphs.length;i++){
      const before=paragraphs[i-1],after=paragraphs[i],beforeRow=before.closest('.row'),afterRow=after.closest('.row');
      if(before.parentNode===after.parentNode?before.nextElementSibling!==after:beforeRow.nextElementSibling!==afterRow)continue;
      const prior=scriptureDOMText(before),next=scriptureDOMText(after),reference=scriptureParagraphContinuation(prior.text,next.text);if(!reference)continue;
      const affected=prior.nodes.filter(item=>item.end>reference.previousStart&&item.start<reference.previousEnd),anchors=affected.map(item=>item.node.parentElement?.closest('a')).filter(Boolean);
      if(anchors.some(anchor=>!anchor.classList.contains('xref')||parseScriptureQuery(anchor.getAttribute('data-scripture-ref'))?.selection))continue;
      if(next.nodes.some(item=>item.end>reference.start&&item.start<reference.end&&item.node.parentElement?.closest('a')))continue;
      linkScriptureDOMRange(prior,reference.previousStart,reference.previousEnd,reference);linkScriptureDOMRange(next,reference.start,reference.end,reference);
    }
  }
}
                  // classic siglum (a, b, 1, †) → superscript
// ---- apparatus criticus (footnotes) ----------------------------------------------------------
// 142 works store scholarly notes as Markdown footnotes: "[^id]" anchors in the body + "[^id]: note"
// definition lines. Display-only split: definitions are pulled out before blocks() and banked at the
// folio FOOT (critical-edition style, la∥en paired by id). pg.la/pg.en stay FULL text so review-mode
// whole-page editing round-trips losslessly. Works without footnotes are untouched.
function splitApp(t){
  const lines=(t||"").split("\n"),main=[],notes=[];let cur=null;
  const D=/^\s*\[\^([^\]]+)\]:\s*(.*)$/;
  for(const ln of lines){
    const m=ln.match(D);
    if(m){cur={id:m[1],text:m[2]};notes.push(cur);continue;}
    if(cur&&ln.trim()&&!/^\s*(#{2,}|\[\[)/.test(ln)){cur.text+=" "+ln.trim();continue;}  // note continuation until blank/heading
    cur=null;main.push(ln);
  }
  // drop content-free notes whose whole text is a lone printed margin siglum (e.g. "b", "c.") — these are
  // OCR'd margin-link letters, not real notes; also strip their now-dangling in-body anchors. Real notes/refs kept.
  const drop=new Set(notes.filter(n=>/^[a-zA-Z][.,;:)]?$/.test((n.text||"").trim())).map(n=>n.id));
  const keep=notes.filter(n=>!drop.has(n.id));
  let body=main.join("\n");
  if(drop.size)drop.forEach(id=>{body=body.split("[^"+id+"]").join("");});
  // display-only: some works (Althusius-class legal texts) carry each citation BOTH inline
  // after its anchor AND as the def — the def bank keeps the text; the inline copy collapses
  // behind the anchor (hover/focus reveals). Content is never modified, only wrapped.
  const dm={};keep.forEach(n=>{const f=_cdFold(n.text);if(f.length>=10)dm[n.id]=f;});
  if(Object.keys(dm).length){
    body=body.replace(/\[\^([^\]]+)\](?!:)([ \t]*)([^\[\n]{0,90})/g,(w,id,sp,after)=>{
      const fd=dm[id];if(!fd)return w;
      if(!_cdFold(after).startsWith(fd))return w;
      let acc="",k=0;
      for(const ch of after){k++;acc+=ch;if(_cdFold(acc)===fd)break;}
      const tp=/^[ \t]*[.,;][ \t]*/.exec(after.slice(k));   // orphan punctuation after the citation collapses with it
      if(tp)k+=tp[0].length;
      return "[^"+id+"]"+sp+"\u2045"+after.slice(0,k)+"\u2046"+after.slice(k);});
  }
  return {main:body,notes:keep};
}
function _cdFold(s){return (s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9§]/g,"");}
// NOTES OFF THE SENTENCE (owner 2026-11-07, a reader of Basil's Letters: "the footnotes bar pops up every handful of paragraphs and
// obscures a line of text"). A PG page stays its own unit (THE PAGE IS THE UNIT, readingEditionPass), so where the print turns the
// page mid-sentence the page's "Show N notes" stood between the two halves (a 48px band on a phone against a 5px line gap). In Flow
// the bank of a page whose last row is a .tail now follows the end of that paragraph: right after the next page's .cont row, or
// further on when that row runs over the next turn too, banks in page order. It travels whole inside a .appcarry (data-home = its
// folio's idx; a comment keeps its place at home), its toggle names the page it belongs to, and Pages view sends it home. Every
// lookup of a page's own notes goes through frOwnBank().
function frOwnBank(sec){
  if(!sec)return {tog:null,notes:[]};
  const w=document.querySelector('#reading .appcarry[data-home="'+sec.dataset.idx+'"]'),host=w||sec;
  const mine=n=>(n.closest(".appcarry")||sec)===host;
  return {tog:[...host.querySelectorAll(".apptog")].find(mine)||null,notes:[...host.querySelectorAll(".rapp")].filter(mine)};
}
window.frOwnBank=frOwnBank;
function placeSeamNotes(homeOnly){try{
  const R=document.getElementById("reading"),app=document.getElementById("app");if(!R||!app)return;
  const carried=new Map();R.querySelectorAll(".appcarry").forEach(w=>carried.set(w.dataset.home,w));
  const relabel=(tog,where)=>{if(!tog)return;
    if(tog.dataset.noteBase==null)tog.dataset.noteBase=tog.dataset.noteLabel||tog.textContent.replace(/^(?:Show|Hide) /,"");
    tog.dataset.noteLabel=tog.dataset.noteBase+(where?" to "+where.replace(/ /g,"\u00a0").replace(/([–-])/g,"$1\u2060"):"");   // a place like cols. 245–246 never breaks across the margin label
    tog.textContent=(tog.classList.contains("open")?"Hide ":"Show ")+tog.dataset.noteLabel;};
  const home=w=>{const s=w.__slot;
    if(s&&s.isConnected){relabel(w.querySelector(":scope > .apptog"),"");while(w.firstChild)s.parentNode.insertBefore(w.firstChild,s);s.remove();}
    w.remove();};   // no slot left: its page was drawn again with a fresh bank, so this copy is stale
  if(homeOnly||!app.classList.contains("rflow")){carried.forEach(w=>home(w));R.querySelectorAll(".apptog[data-stacked]").forEach(t=>{delete t.dataset.stacked;t.style.removeProperty("--togn");relabel(t,"");});return;}
  const plan=new Map(),secBy=new Map();let pend=[],prev=null;
  const isBody=x=>(x.classList.contains("row")&&!x.classList.contains("rapp"))||x.classList.contains("stkwrap");
  for(const s of R.querySelectorAll(":scope > section.folio")){
    const i=+s.dataset.idx,k=String(i);secBy.set(k,s);
    if(prev===null||i!==prev+1)pend=[];   // the windowed reader mounts folios out of order: only the true next page continues
    prev=i;
    const kids=[...s.children],rows=kids.filter(isBody),first=rows[0],last=rows[rows.length-1];
    if(pend.length){
      if(first&&first===kids.find(x=>!x.classList.contains("ixchip"))&&first.classList.contains("cont")){
        if(!(first===last&&first.classList.contains("tail"))){pend.forEach(h=>plan.set(h,first));pend=[];}   // else the paragraph runs on through this page
      }else pend=[];
    }
    if(last&&last.classList.contains("tail")&&(carried.has(k)||kids.some(x=>x.classList.contains("apptog"))))pend.push(k);
  }
  carried.forEach((w,k)=>{if(!plan.has(k)||!(w.__slot&&w.__slot.isConnected)){home(w);carried.delete(k);}});
  const byRow=new Map();plan.forEach((row,k)=>{if(!byRow.has(row))byRow.set(row,[]);byRow.get(row).push(k);});
  byRow.forEach((keys,row)=>{
    keys.sort((a,b)=>a-b);
    let n=row.nextElementSibling,same=true;
    for(const k of keys){if(!(n&&n.classList.contains("appcarry")&&n.dataset.home===k)){same=false;break;}n=n.nextElementSibling;}
    if(same)return;
    let at=row;
    for(const k of keys){
      let w=carried.get(k);
      if(!w){
        const s=secBy.get(k),tog=s&&[...s.children].find(x=>x.classList.contains("apptog"));if(!tog)continue;
        const items=[tog];for(let x=tog.nextElementSibling;x&&!x.classList.contains("apptog")&&(x.classList.contains("rapp")||x.classList.contains("appdiv"));x=x.nextElementSibling)items.push(x);
        w=document.createElement("div");w.className="appcarry";w.dataset.home=k;
        const slot=document.createComment("this page's notes are carried to the end of its paragraph");tog.before(slot);w.__slot=slot;
        items.forEach(x=>w.appendChild(x));
        relabel(tog,typeof locOf==="function"?locOf(s.dataset.page):"p. "+s.dataset.page);
      }
      at.after(w);at=w;
    }
  });
  // NOTES TOGGLES DO NOT PILE UP (11-27). A page whose text all went up into a run keeps only its notes, and a folio with no text has
  // no height, so in Flow the closed toggles of such pages (drawn in the gutter at the foot of their folio) all stood on one spot:
  // Pusey's Occasional Sermons pp. 35 to 40 printed five labels over each other and only the top one could be pressed. (Two could
  // already meet this way; since a notes-only page no longer stops a run there can be a string of them.) They step down the gutter
  // from the foot of the run, one toggle's height each (--togn), and each names the page its notes belong to.
  // One lane only (11-28): with both lanes shown the toggle stands at the right end of the gap between rows, not in a gutter. A step
  // down laid it over the first line of the next paragraph and the longer label reached the end of the last (Voetius pp. 10, 19, 33).
  {let n=0;const oneLane=app.classList.contains("only-en")||app.classList.contains("only-la");
   const plain=t=>{if(t&&t.dataset.stacked){delete t.dataset.stacked;t.style.removeProperty("--togn");relabel(t,"");}};
   for(const s of R.querySelectorAll(":scope > section.folio")){
     const kids=[...s.children],tog=kids.find(x=>x.classList.contains("apptog"));
     if(!oneLane){plain(tog);continue;}
     if(kids.some(isBody)){n=tog?1:0;plain(tog);continue;}
     if(!tog)continue;
     tog.dataset.stacked="1";tog.style.setProperty("--togn",n++);relabel(tog,typeof locOf==="function"?locOf(s.dataset.page):"p. "+s.dataset.page);
   }}
}catch(e){console.warn("[seam notes]",e);}}
let _seamNotesT=0;
function schedSeamNotes(){clearTimeout(_seamNotesT);_seamNotesT=setTimeout(()=>placeSeamNotes(),30);}
function appBank(laN,enN){
  // junk guard (owner 2026-08-18 WA screenshots: a '¹ / |' fragment rendered as a note row):
  // a note whose text carries fewer than 3 letters/digits is an OCR shard, not apparatus
  const _sub=n=>((n.text||"").match(/[A-Za-zÀ-ÿ0-9Ͱ-Ͽ]/g)||[]).length>=3;
  laN=laN.filter(_sub);enN=enN.filter(_sub);
  if(!laN.length&&!enN.length)return null;
  // positional binding: printed cues repeat on a folio (two "(*)" notes, per-column "1"s) —
  // a Map keyed by id collapses them to the LAST def, so every LA repeat paired with the same
  // EN text (bossuet Defensio p252 rendered the Goldastus note twice). Queue per id instead:
  // k-th LA note of id X pairs with k-th EN note of id X; unconsumed EN notes render en-only.
  const emq=new Map();enN.forEach(n=>{if(!emq.has(n.id))emq.set(n.id,[]);emq.get(n.id).push(n);});
  const take=id=>{const q=emq.get(id);return q&&q.length?q.shift():null;};
  const laIds=new Set(laN.map(n=>n.id));
  const frag=document.createDocumentFragment();let first=true;
  const nN=Math.max(laN.length,enN.length);
  // Notes start on demand for every edition. The version gate also rejects a
  // stale Show all preference before the deferred footnote enhancer is ready.
  const _appx=window.FRFootnotes?.defaultExpanded?.()??(lsGet("fr_notes_default_version")==="2026-09-09-hidden"&&lsGet("fr_appx")==="1");
  const tog=el("button","apptog"+(_appx?" open":""));tog.type="button";
  // Akademie works: say what the bank holds — "3 notes · 14 textual variants" reads honestly,
  // "17 notes" oversells editorial content when most rows are collation apparatus.
  const _nv=laN.concat(enN.filter(n=>!new Set(laN.map(x=>x.id)).has(n.id))).filter(n=>/^v\d+n\d+$/.test(n.id)).length;
  const _nr=nN-_nv;
  // "Show 8 notes", not "... on this folio" (reader report 11-03): the toggle now sits in the page's margin, which says whose notes they are
  const lbl=_nv>0?`${_nr?_nr+(_nr===1?" note":" notes")+" · ":""}${_nv} textual variant${_nv===1?"":"s"}`
                 :nN+(nN===1?" note":" notes");
  tog.dataset.noteLabel=lbl;tog.textContent=(tog.classList.contains("open")?"Hide ":"Show ")+lbl;tog.setAttribute("aria-expanded",String(tog.classList.contains("open")));
  tog.onclick=()=>{const on=tog.classList.toggle("open");
    tog.textContent=(on?"Hide ":"Show ")+(tog.dataset.noteLabel||lbl);tog.setAttribute("aria-expanded",String(on));window.FRFootnotes?.refreshDisplay();};
  frag.appendChild(tog);window.FRFootnotes?.refreshDisplay();
  // REHAUL P4 (2026-08-17): "band" mode — unanchored apparatus (Trent: ~14k notes vs 800 refs,
  // ratio ~0.06, well under the 0.3 threshold computed in loadTEI) has no callout to hang a
  // numeral on, so — per DESIGN.md §1.4 — this does NOT try to invent one. One new branch, gated
  // strictly behind TEI_ON && APPARATUS_MODE==="band" so every classic-pipeline call to appBank()
  // (APPARATUS_MODE stays at its "anchored" default whenever loadTEI() never ran) takes the exact
  // same numbered/sigla-keyed path as today, unchanged below. Renders as one continuous unnumbered
  // band in source order — apparatus-criticus register, not a footnote list — reusing the same
  // .apptog collapse toggle above via the ~.row.rapp sibling-selector (541) since this row still
  // carries the .rapp class. teiNote() (registers into __TEINOTES) is untouched.
  if(TEI_ON&&APPARATUS_MODE==="band"){
    // REVIEW FIX (2026-08-17): the first version of this branch only rendered laN plus
    // EN notes with NO la-side id match at all, silently dropping every EN translation that
    // shares an id with an LA note — verified against live data this is the MAJORITY case, not
    // an edge case (Trent vol.1: 83.8% of LA foot-note ids have a matching EN note), so the bug
    // would have erased almost the entire English apparatus on exactly the works APPARATUS_MODE
    // targets, on an English-primary reading site. Fixed to reuse the same take()/emq positional
    // pairing the anchored path below already uses: pop each LA note's matching EN translation by
    // id and prefer it (English-primary), falling back to the LA text only when no EN pair
    // exists; genuinely EN-only notes (no LA id at all) are appended after, same as anchored mode.
    const parts=[];
    laN.forEach(l=>{const e=take(l.id);parts.push((e&&e.text&&e.text.trim())?e.text:l.text);});
    enN.forEach(e=>{const q=emq.get(e.id);if(q&&q.includes(e))parts.push(e.text);});
    const band=el("div","row rapp appband"+(first?" fst":""));
    band.innerHTML=`<div class="apbfull">${parts.map(t=>`<span class="apbe">${inl(t)}</span>`).join("")}</div>`;
    frag.appendChild(band);
    return frag;
  }
  // classic sigla (a, b, 1, †) carry a superscript id; NAMED notes (lapide-style marginalia,
  // e.g. "Fuga dignitatis", "Sanderus") carry an italic lemma label instead — as the printed margin reads.
  // Akademie-style POSITIONAL ids (Leibniz: "502n3" refs, "v502n1" variants, "ed61" headnotes) are
  // machine keys, not lemmata — never shown as labels; variants group dimmed behind a sigla-key divider.
  const AKAD=id=>/^(v?\d+n\d+|ed\d+)$/.test(id);
  const ret=id=>`<a class="fn-ret" href="#" data-fn="${esc(id)}" title="Return to the text">↑</a>`;
  // 2026-07-29 apparatus-id normalization: the vision campaigns bank several apparatus TYPES under
  // machine ids — c<N>/c<letter> (printed foot-note cues), mg (margin glosses), cx/ccont/dz* (uncued
  // or continuation notes). Show the printed cue, label margins as "margin", dagger the uncued —
  // never leak the machine prefix into the page.
  const NID=id=>{if(/^mg\d*$/.test(id))return{lem:"margin"};
    if(/^fn\d*-\d+-\d+$/.test(id))return{plain:true};                  // fnN-<page>-<k> positional footnotes (Vitringa): cue lives in the text, never show the id
    if(/^(a|tr)\d+-\d+$/.test(id))return{plain:true};                 // WA page-keyed apparatus ids: the note text carries its own printed cue ("6) …", "33 viri")
    if(/^(cx\d*|ccont\d*|dz\w*|x\d*)$/.test(id))return{sup:"†"};
    if(/^v\d+$/.test(id))return{lem:"variant"};                       // critical-apparatus collation notes ([^v1] lemma] reading)
    if(/^v[a-e]$/.test(id))return{sup:id[1]+")",lem:"variant"};          // lettered witness variants (Finke: a) B donans)
    const dd=/^(\d{1,3})-\d{1,4}$/.exec(id);if(dd)return{sup:dd[1]};   // md2tei2 keeps ids unique across a book: the 14th page's note 1 is n-1-14 → label 1 (10-01, Wesley OT Notes)
    const mm=/^m(\d{1,3})$/.exec(id);if(mm)return{sup:mm[1]};          // vasquez-class numbered margin notes [^m23]
    const m=/^c(\d{1,3}|[a-z])(\d*)$/.exec(id);if(m)return{sup:m[1]+(m[2]||"")};return null;};
  const cell=(side,n)=>{if(!n)return `<div class="${side}" lang="${side==="la"?"la":"en"}"></div>`;
    const nd=NID(n.id);
    const inner=(AKAD(n.id)||(nd&&nd.plain))?`${inl(n.text)}${ret(n.id)}`
      :nd&&nd.lem?`<span class="fnlem">${esc(nd.lem)}</span><span class="fnsep">—</span>${inl(n.text)}${ret(n.id)}`
      :nd&&nd.sup?`<sup class="fnid">${esc(nd.sup)}</sup><span class="fnsp"> </span>${inl(n.text)}${ret(n.id)}`
      :n.id.length>4
      ?`<span class="fnlem">${esc(n.id)}</span><span class="fnsep">—</span>${inl(n.text)}${ret(n.id)}`
      :`<sup class="fnid">${esc(n.id)}</sup><span class="fnsp"> </span>${inl(n.text)}${ret(n.id)}`;
    return `<div class="${side}" lang="${side==="la"?"la":"en"}">${inner}</div>`;};
  const mk=(l,e,cls)=>{const r=el("div","row rapp"+(first?" fst":"")+(cls?" "+cls:""));first=false;r.dataset.fnid=(l||e).id;
    const _fold=t=>String(t||"").toLowerCase().replace(/[^a-z0-9]/g,"");
    if(l&&e&&_fold(l.text)===_fold(e.text)){r.classList.add("conly");r.innerHTML=cell("la",l)+`<div class="en" lang="en"></div>`;}
    else r.innerHTML=cell("la",l)+cell("en",e);
    if(Math.max(l?l.text.length:0,e?e.text.length:0)>900){                 // wall-of-text note → clamp with expander
      r.classList.add("cl");
      const wds=((e||l).text.match(/\S+/g)||[]).length;
      const b=el("button","fnmore");b.type="button";
      b.innerHTML=`⌄ Continue the note <span>· ${wds} words</span>`;r.appendChild(b);}
    frag.appendChild(r);};
  const isVar=n=>/^v\d+n\d+$/.test(n.id), isEd=n=>/^ed\d+$/.test(n.id);
  if(laN.concat(enN).some(n=>AKAD(n.id))){
    // Akademie ordering: editorial headnotes, then reference notes, then the variant apparatus
    const laMain=laN.filter(n=>!isVar(n)), laVar=laN.filter(isVar);
    laMain.sort((a,b)=>(isEd(b)?1:0)-(isEd(a)?1:0));
    laMain.forEach(l=>mk(l,take(l.id)));
    enN.forEach(e=>{const q=emq.get(e.id);if(q&&q.includes(e)&&!isVar(e))mk(null,e);});
    const enVarCand=enN.filter(isVar);
    if(laVar.length||enVarCand.some(n=>(emq.get(n.id)||[]).includes(n))){
      const d=el("div","appdiv");
      d.innerHTML=`textual variants <span>— the author’s deletions &amp; revisions as printed: (1)(2) successive drafts · <em>erg.</em> added · <em>gestr.</em> struck · L, K = manuscript layers</span>`;
      frag.appendChild(d);
      laVar.forEach(l=>mk(l,take(l.id),"var"));
      enVarCand.forEach(e=>{const q=emq.get(e.id);if(q&&q.includes(e))mk(null,e,"var");});
    }
  }else{
    // POSITIONAL HEAL (owner 2026-08-18, WA 'footnote placing weird and disjointed'): when the
    // lanes bank the same notes under DIFFERENT id schemes (LA '23-2' vs EN corresp '#23en'),
    // id-pairing never fires and the two texts stack as separate one-sided rows. After id
    // pairing, unmatched LA notes absorb leftover EN notes in source order — the same k-th↔k-th
    // logic the id queue already uses, applied across schemes.
    const prs=laN.map(l=>[l,take(l.id)]);
    // (a note marked unpaired -- a PG English note with no numbered Latin twin, 2026-10-01 -- keeps its own row: a guess would set
    //  one note's English beside another's Latin)
    const left=enN.filter(e=>{const q=emq.get(e.id);return q&&q.includes(e)&&!e.solo;});
    let li=0;
    prs.forEach(pr=>{if(!pr[1]&&li<left.length){pr[1]=left[li];
      const q=emq.get(left[li].id);q.splice(q.indexOf(left[li]),1);li++;}});
    prs.forEach(([l,e])=>mk(l,e));
    enN.forEach(e=>{const q=emq.get(e.id);if(q&&q.includes(e))mk(null,e);});   // genuinely EN-only notes still shown
  }
  return frag;
}
// lane-confined selection guard: note the lane a selection starts in; suppress the other lane
// until the pointer lifts and the selection collapses.
// Select the initial reference now; the shared navigation owner places it after the reader boots.
// A saved place is a resume point only when the reader was actually somewhere. An entry written by merely opening a
// volume (see the fr_lastread write in setFolio, flagged top:1) is the volume's own opening, so a bare link to that work
// must open at the top again instead of at the title page past the collapsed front matter (2026-10-19, report #42).
function frResumePage(entry){
  if(!entry||entry.top)return null;
  const last=entry.page;
  return last!=null&&(!/^\d+$/.test(String(last))||Number(last)>3)?String(last):null;
}
(function(){
  if(frReaderBlockReference(location.hash)||location.hash.length>1)return;
  let page=new URLSearchParams(location.search).get("p");
  if(!page)try{const ws=(window.frIS||function(x){return x;})(new URLSearchParams(location.search).get("ws"))||(window.frIS||function(x){return x;})(new URLSearchParams(location.search).get("w")),saved=JSON.parse(localStorage.getItem("fr_lastread")||"{}");
    page=frResumePage(saved[ws])||page;
  }catch(_){}
  if(page)window.__frInitialReference=String(page);
})();
(function(){const q=new URLSearchParams(location.search).get("hl");if(!q||q.length<3)return;
  // ?hl= marks the words in the reading and steps through them. CITATION DOORS (owner 2026-09-10 "can't see the
  // thing that was flagged in the work"): the reception and citation surfaces send the flagged name with a
  // #b<page> reference; the bar then starts at the first match ON that page (after its page-turn anchor when the
  // page begins inside a merged row), waits for the landing to settle, and matches stems so "Bonav." and
  // "Bonaventura" count. Punctuation and short tokens ("St.") never become terms.
  const terms=[...new Set(q.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu," ").split(/\s+/).filter(w=>w.length>=4))].sort((a,b)=>b.length-a.length).slice(0,3).map(w=>w.length>=7?w.slice(0,w.length-2):w);
  if(!terms.length)return;
  const ref=frReaderBlockReference(location.hash),refPage=ref?String(ref.page):null;
  let marks=[],idx=0,bar=null,busy=false,mo=null,landed=false,t1=null,t2=null;
  // RE-MARK AFTER REBUILDS (owner 2026-09-10 "highlight when you open the source in a new tab"): a big work
  // paints its first shards, the door marks them, then the shard-complete / TEI-hydration rebuild wipes
  // #reading and the marks with it — the bar kept counting detached nodes and nothing was highlighted.
  // mark() is idempotent (text already inside a mark is skipped) and runs again whenever the reading is
  // rebuilt; × clears the marks AND drops hl from the URL so no later rebuild or reload brings it back.
  // MereO delta (Ian, 2026-09-14 "highlight the exact quote that's being
  // pulled when it's open"): when hl carries a whole quoted passage, mark
  // the passage, not three words from it. Ask sends the sentence it
  // quoted, and the word behaviour below scatters marks down the page
  // wherever those words recur, which is the opposite of showing someone
  // the line they just read in the answer.
  //
  // The exact pass is tried first and the word pass is the fallback, so
  // nothing regresses: a citation door still sends a name, and a quote
  // the model modernised or stitched with an ellipsis will not be found
  // verbatim and lands on the old behaviour rather than on nothing.
  //
  // Matching ignores case, punctuation and line breaks, because the
  // reading is folio text with hyphenation and the quote is not. It does
  // NOT fold the long s: these transcriptions print it as an f, and so
  // does the quote, so the two already agree. Offsets are mapped back to
  // the original text nodes, which is what lets a passage that crosses
  // rows be marked as one run.
  const phraseNorm=s=>String(s||"").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu," ").replace(/\s+/g," ").trim();
  const PHRASE=/\s/.test(q.trim())&&q.trim().length>=24?phraseNorm(q):"";
  function markPhrase(){
    const nodes=[];const walk=document.createTreeWalker(reading,NodeFilter.SHOW_TEXT,null);let n;
    while((n=walk.nextNode())){
      if(!n.parentElement||!n.parentElement.closest(".row .en,.row .la"))continue;
      if(n.parentElement.closest("mark,.pganchor,.fmark"))continue;
      nodes.push(n);}
    if(!nodes.length)return 0;
    // one entry per kept character, carrying the node and offset it came
    // from; whitespace collapses to a single space so folio line breaks
    // and the quote's spacing compare equal.
    const chars=[];let prevSpace=true;
    for(const node of nodes){const t=node.textContent;
      for(let i=0;i<t.length;i++){const c=t[i].toLowerCase();
        if(/\s/.test(c)){if(!prevSpace){chars.push({node,off:i,ch:" "});prevSpace=true;}continue;}
        if(!/[\p{L}\p{N}]/u.test(c))continue;
        chars.push({node,off:i,ch:c});prevSpace=false;}}
    const hay=chars.map(c=>c.ch).join("");
    const segs=[];let from=0,found=0,at;
    while(found<40&&(at=hay.indexOf(PHRASE,from))>=0){
      const run=chars.slice(at,at+PHRASE.length);
      for(let i=0,first=true;i<run.length;first=false){
        const node=run[i].node;let j=i;
        while(j<run.length&&run[j].node===node)j++;
        segs.push({node,start:run[i].off,end:run[j-1].off+1,cont:!first});i=j;}
      found++;from=at+PHRASE.length;}
    if(!segs.length)return 0;
    // Split each node from its last segment backwards, so the offsets of
    // the earlier ones are still the offsets of the node that holds them.
    const byNode=new Map();
    for(const s of segs){if(!byNode.has(s.node))byNode.set(s.node,[]);byNode.get(s.node).push(s);}
    for(const [node,list] of byNode){
      list.sort((a,b)=>b.start-a.start);
      for(const s of list){
        if(s.start>=node.length||s.end>node.length)continue;
        node.splitText(s.end);
        const target=node.splitText(s.start);
        const m=document.createElement("mark");
        m.className=s.cont?"hlq hlq-cont":"hlq";
        m.textContent=target.textContent;
        target.replaceWith(m);}}
    return found;}
  function mark(){
    busy=true;
    try{
      if(!(PHRASE&&markPhrase())){
      const walker=document.createTreeWalker(reading,NodeFilter.SHOW_TEXT,null);
      const todo=[];let n;
      while((n=walker.nextNode())&&todo.length<1200){
        const low=n.textContent.toLowerCase();
        if(terms.some(w=>low.includes(w))&&n.parentElement.closest(".row .en,.row .la")&&!n.parentElement.closest("mark,.pganchor,.fmark"))todo.push(n);}
      todo.forEach(node=>{let html=esc(node.textContent);
        terms.forEach(w=>{html=html.replace(new RegExp("("+w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"[a-zà-ÿ]*)","gi"),"<mark class=hlq>$1</mark>");});
        if(html.indexOf("<mark")<0)return;
        const span=document.createElement("span");span.innerHTML=html;node.replaceWith(span);});
      }
      // A run that crosses rows is several <mark>s and one hit: the
      // continuations are marked but not counted, or the bar would say
      // 1/4 for a single passage.
      marks=[...reading.querySelectorAll("mark.hlq:not(.hlq-cont)")];
    }finally{setTimeout(()=>{busy=false;},0);}
    return marks.length;}
  // start on the cited page: the first mark at or after its folio (or its page-turn anchor inside the previous row)
  function startIndex(){
    if(refPage==null)return 0;
    const at=window.FRColumns.landed(refPage),start=Array.from(reading.querySelectorAll(".pganchor")).find(a=>String(a.dataset.page)===at)||reading.querySelector('.folio[data-page="'+CSS.escape(at)+'"]');
    if(!start)return 0;
    const i=marks.findIndex(m=>start===m||(start.compareDocumentPosition(m)&(Node.DOCUMENT_POSITION_FOLLOWING|Node.DOCUMENT_POSITION_CONTAINED_BY)));
    return i>=0?i:0;}
  const inNote=m=>!!(m&&m.closest(".mnote"));
  const count=()=>{if(bar)bar.querySelector(".hln").textContent=(marks.length?idx+1:0)+"/"+marks.length+(inNote(marks[idx])?" · margin note":"");};
  const paint=()=>marks.forEach((m,i)=>m.classList.toggle("cur",i===idx));
  // A MATCH IN A MARGIN NOTE (2026-10-06, a reader on Baxter's Catholick Theologie: the search "took me to the main text instead
  // of the marginal note"): reader-margins.js keeps each note in place but hidden behind its margin marker, so scrolling to a
  // mark inside it lands nowhere. Bring the marker into view and open its panel, whose copy of the note carries the mark, as
  // Search this work already does. The markers are added after the reading renders: wait for this one a few seconds.
  function reveal(m,tries){
    const note=m&&m.closest(".mnote");
    if(note&&!note.getClientRects().length){
      const prev=note.previousElementSibling,group=note.closest(".rm-group");
      const marker=prev&&prev.matches(".rm-marker")?prev:group&&group.querySelector(".rm-marker");
      if(marker){marker.scrollIntoView({block:"center"});if(marker.getAttribute("aria-expanded")!=="true")marker.click();return;}
      if((tries||0)<20){setTimeout(()=>{if(marks[idx]===m)reveal(m,(tries||0)+1);},250);return;}}
    m.scrollIntoView({block:"center"});}
  const go=d=>{if(!marks.length)return;idx=(idx+d+marks.length)%marks.length;count();paint();reveal(marks[idx]);};
  function clear(){
    if(mo){mo.disconnect();mo=null;}
    reading.querySelectorAll("mark.hlq").forEach(m=>{const s=document.createElement("span");s.textContent=m.textContent;m.replaceWith(s);});
    marks=[];if(bar){bar.remove();bar=null;}
    try{const u=new URL(location.href);u.searchParams.delete("hl");history.replaceState(history.state,"",u.pathname+u.search+u.hash);}catch(_){}}
  function ensureBar(){
    if(bar)return;
    bar=el("div","hlbar");
    bar.innerHTML='<span class=hlq-q>“'+esc(q.slice(0,28))+'”</span><span class=hln></span><button data-d=-1 aria-label="Previous match">‹</button><button data-d=1 aria-label="Next match">›</button><button class=hlx aria-label="Clear highlights" title="Clear highlights">×</button>';
    document.body.appendChild(bar);
    bar.addEventListener("click",e2=>{const b2=e2.target.closest("button");if(!b2)return;
      if(b2.classList.contains("hlx")){clear();return;}
      go(+b2.dataset.d);});
    addEventListener("keydown",e2=>{if(!bar||!bar.isConnected)return;
      if(e2.key==="n"&&!/INPUT|TEXTAREA/.test(document.activeElement.tagName)){go(1);}
      else if(e2.key==="N"&&!/INPUT|TEXTAREA/.test(document.activeElement.tagName)){go(-1);}});}
  // a rebuild (shard-complete, TEI hydration, lane change) replaces the rows: re-mark once the DOM settles
  function watch(){
    if(mo||!("MutationObserver" in window))return;
    mo=new MutationObserver(()=>{if(busy)return;clearTimeout(t1);t1=setTimeout(()=>{
      if(!bar){if(mark())finish();return;}          // rows arrived after an empty first pass (streamed TEI hydration)
      const alive=marks.filter(m=>m.isConnected).length;
      if(alive&&alive===marks.length)return;            // nothing was rebuilt
      const wasCur=marks[idx]&&marks[idx].isConnected?marks[idx]:null;
      if(!mark()){count();return;}
      idx=wasCur?Math.max(0,marks.indexOf(wasCur)):startIndex();count();paint();
      if(!window.__frUserScrolled&&marks[idx]&&!inNote(marks[idx]))marks[idx].scrollIntoView({block:"center"});},400);});
    mo.observe(reading,{childList:true,subtree:true});}
  function apply(){
    // build() streams folios in chunks (and the MereO port hydrates the TEI later still): an empty first pass is not
    // 'no matches' — keep watching the reading and re-try for ~20 s before giving up (owner 2026-09-11 'fix it for mereo')
    if(!mark()){watch();if(!t2){let tries=0;t2=setInterval(()=>{if(bar||++tries>40){clearInterval(t2);t2=null;return;}if(mark()){clearInterval(t2);t2=null;finish();}},500);}return;}
    finish();}
  function finish(){
    idx=startIndex();ensureBar();count();paint();
    if(!landed){landed=true;if(!refPage||!window.__frUserScrolled)setTimeout(()=>go(0),80);}
    watch();}
  // with a page reference, wait for the landing to settle (it re-pins its anchor until stable) before marking
  const ready=()=>reading.querySelector(".row")&&(!refPage||(window.__readerBuilt&&!window.__readerPendingPosition&&!document.getElementById("app")?.classList.contains("prelanding")));
  const t0=setInterval(()=>{if(ready()){clearInterval(t0);apply();}},350);
  setTimeout(()=>clearInterval(t0),30000);})();
document.addEventListener("pointerdown",ev=>{
  const cell=ev.target.closest&&ev.target.closest(".row .la, .row .en");
  document.body.classList.remove("selg-en","selg-la");
  if(!cell)return;
  document.body.classList.add(cell.classList.contains("la")?"selg-la":"selg-en");
},true);
document.addEventListener("pointerup",()=>{setTimeout(()=>{
  const s=getSelection();
  if(!s||s.isCollapsed)document.body.classList.remove("selg-en","selg-la");},80);});
document.addEventListener("keydown",ev=>{                                    // keyboard parity: Enter/Space on a focused note mark = click
  if(ev.key!=="Enter"&&ev.key!==" ")return;
  const f=ev.target.closest&&ev.target.closest(".fnref, .fn-ret");
  if(!f)return; ev.preventDefault(); f.click();
});
// WEB-NATIVE TRAVERSAL (owner 2026-08-10, schola-thomistica analysis): j/k jump to the
// next/previous STRUCTURAL heading — the reader stops being a scroll of pages and becomes a
// document you traverse by its own divisions.
document.addEventListener("keydown",ev=>{
  if(ev.key!=="j"&&ev.key!=="k")return;
  const t=ev.target;
  if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.isContentEditable))return;
  const heads=[...document.querySelectorAll(".row.rhead .csub, .reading h1, .reading h2, .reading h3")]
    .filter(h=>h.offsetParent);
  if(!heads.length)return;
  const y=innerHeight*0.18;
  const cur=heads.findIndex(h=>h.getBoundingClientRect().top>y+2);
  let target=null;
  if(ev.key==="j")target=heads[cur<0?heads.length-1:cur];
  else{const before=heads.filter(h=>h.getBoundingClientRect().top<y-2);target=before[before.length-1]||heads[0];}
  if(target){ev.preventDefault();target.scrollIntoView({behavior:"smooth",block:"start"});
    target.classList.add("kbd-hit");setTimeout(()=>target.classList.remove("kbd-hit"),900);}
});
// phone footnote bottom-sheet (owner 2026-08-10 polish loop): on touch screens a tapped
// superscript opens the note IN PLACE — the old jump-to-bank yanked the reader off their line.
const fnSheet=(()=>{let sh=null,sc=null;
  const ensure=()=>{if(sh)return;
    sc=el("div","fnsheet-scrim");sh=el("div","fnsheet");
    sh.innerHTML='<div class="fns-grab"></div><div class="fns-id"></div><div class="fns-en"></div><div class="fns-la" lang="la"></div><button type="button" class="fns-go">Show in page ↓</button>';
    document.body.append(sc,sh);
    sc.onclick=close;};
  const close=()=>{if(sh){sh.classList.remove("on");sc.classList.remove("on");}};
  const open=(f,sec)=>{ensure();
    const r=frOwnBank(sec).notes.find(x=>x.dataset.fnid===f.dataset.fn);
    if(!r)return false;
    const en=r.querySelector(".en"),la=r.querySelector(".la");
    sh.querySelector(".fns-id").textContent="Note "+(f.dataset.fn||"");
    const enBox=sh.querySelector(".fns-en");
    enBox.innerHTML=en&&en.innerHTML.trim()?en.innerHTML:"";
    enBox.setAttribute("lang","en");   // reset: openNote() (P3, margin notes) can leave lang="la" on this shared node
    const lc=sh.querySelector(".fns-la");
    lc.innerHTML=la&&la.innerHTML.trim()?la.innerHTML:"";lc.style.display=lc.innerHTML?"":"none";
    const go=sh.querySelector(".fns-go");go.style.display="";
    go.textContent="Show in page ↓";
    go.onclick=()=>{close();
      const tg=frOwnBank(sec).tog;if(tg&&!tg.classList.contains("open"))tg.click();
      r.classList.remove("cl");(window.__frPlaceReaderAnchor?window.__frPlaceReaderAnchor(r):r.scrollIntoView({block:"center"}));r.classList.add("flash");setTimeout(()=>r.classList.remove("flash"),1400);};
    sh.classList.add("on");sc.classList.add("on");return true;};
  // REHAUL P3 (2026-08-17): margin-note tap-aside. Reuses the exact same sheet DOM/CSS/scrim as
  // footnote open() above (ensure()/sh/sc) rather than building a second sheet component — the
  // only difference from open() is the source of the content (a live .mnote node already on the
  // page, not a .rapp bank row looked up by id) and that there is nowhere else to "show in page":
  // a margin note is already at its in-flow reading position on a phone (the wide-screen rail in
  // the CSS above is desktop-only), so the jump button is hidden rather than repurposed.
  const openNote=(mn)=>{ensure();
    sh.querySelector(".fns-id").textContent="Margin note";
    const box=sh.querySelector(".fns-en");
    box.innerHTML=mn.innerHTML||"";
    box.setAttribute("lang",mn.closest(".la")?"la":"en");
    sh.querySelector(".fns-la").style.display="none";
    sh.querySelector(".fns-go").style.display="none";
    sh.classList.add("on");sc.classList.add("on");return true;};
  document.addEventListener("keydown",e=>{if(e.key==="Escape")close();});
  return {open,openNote,close};})();
document.addEventListener("click",ev=>{                                     // anchor ⇄ note: click a superscript to jump/flash its note
  const m=ev.target.closest(".fnmore");
  if(m){m.closest(".rapp").classList.remove("cl");return;}                   // release a clamped long note
  const f=ev.target.closest(".fnref");if(!f)return;
  const sec=f.closest("section.folio");if(!sec)return;
  if(matchMedia("(hover:none),(max-width:880px)").matches&&fnSheet.open(f,sec))return;
  const tg=frOwnBank(sec).tog;if(tg&&!tg.classList.contains("open"))tg.click();
  const t=frOwnBank(sec).notes.find(r=>r.dataset.fnid===f.dataset.fn);
  if(t){t.classList.remove("cl");(window.__frPlaceReaderAnchor?window.__frPlaceReaderAnchor(t):t.scrollIntoView({block:"center"}));t.classList.add("flash");setTimeout(()=>t.classList.remove("flash"),1400);}
});
// REHAUL P3 (2026-08-17): a tapped margin note opens the same bottom sheet a tapped footnote
// superscript already does — one new dispatch branch, existing sheet component, same gate
// (matchMedia hover:none/max-width:880px) the .fnref handler above already uses. On a wide
// screen this never fires (the .mnote click is a no-op there; the P2 rail is the wide-screen
// treatment for the same DOM node).
document.addEventListener("click",ev=>{
  const mn=ev.target.closest(".mnote");
  if(!mn)return;
  if(mn.classList.contains("mnlong")){mn.classList.toggle("open");return;}
  if(!matchMedia("(hover:none),(max-width:880px)").matches)return;
  ev.preventDefault();
  fnSheet.openNote(mn);
});
// Footnote hover, focus, and tap behavior is shared by reader-footnotes.js.
function segLong(s){
  // Split a page-sized run-on paragraph into readable ones at sentence boundaries (display-only,
  // no content change). The dense scholastic pages otherwise arrive as one giant block.
  if(!s||s.length<=720)return [s];
  // partition at sentence-end boundaries (loss-less: slices re-concatenate to s; a findall/match
  // splitter silently drops chars it can't match, e.g. "etc." or "word.Word").
  // Early-modern Latin is dense with abbreviation dots — "Spiritus S.", "p. 181", "vid. seqq.",
  // "Matth. 5" — so a dot only counts as a boundary when the next char is an uppercase letter AND
  // the token before it isn't a short siglum or a known abbreviation.
  const ABBR=/(?:cap|art|lib|tom|vol|vid|seq|seqq|ibid|etc|viz|fol|pag|num|col|cent|quaest|disp|sect|conf|resp|obs|not|cit|loc|hor|ebr|matth|marc|luc|ioh|joh|act|rom|cor|gal|eph|phil|coloss|thess|tim|tit|philem|hebr|heb|iac|jac|petr|iud|jud|apoc|gen|exod|lev|deut|ios|jos|iud|reg|sam|par|esdr|neh|esth|iob|job|psal|prov|eccl|cant|esa|ies|jes|ier|jer|thren|ezech|dan|hos|ioel|joel|am|abd|ion|jon|mich|nah|hab|soph|agg|zach|mal)$/i;
  const re=/[.?!]["'”’)\]]*\s+/g,bounds=[];let m;
  while(m=re.exec(s)){
    const nxt=s[m.index+m[0].length];
    if(!nxt||!/[A-ZÀ-Þ§]/.test(nxt))continue;                      // continuation ("p. 181", lowercase resume); § opens a section
    if(/§\.?\s?\d{0,3}\.?$/.test(s.slice(Math.max(0,m.index-8),m.index+1)))continue; // "§. 5." glues forward — never strand it at a cut
    if(s[m.index]==="."){const pm=/([A-Za-zÀ-ÖØ-öø-ÿ]+)$/.exec(s.slice(Math.max(0,m.index-14),m.index));
      if(pm&&(pm[1].length<=2||ABBR.test(pm[1])))continue;}        // siglum ("S.","c.") or abbreviation
    bounds.push(m.index+m[0].length);}
  if(!bounds.length)return [s];
  const k=Math.max(2,Math.round(s.length/480)),target=s.length/k,out=[];let start=0;
  for(const b of bounds){if(out.length<k-1&&(b-start)>=target){out.push(s.slice(start,b).trim());start=b;}}
  out.push(s.slice(start).trim());
  return out.filter(Boolean);
}
// Paired segmentation for long la∥en blocks: segLong on each side independently tears the
// lanes apart (different chunk counts, unrelated break points — SCTA born-digital pages are
// one giant block, so parallel mode drifted badly). Cut as PAIRS instead: ¶ marks when both
// sides carry the same count (semantic objection/response units), else LA drives the chunking
// and EN is cut at the sentence boundary nearest each LA cumulative-length fraction.
function segPair(laRaw,enRaw){
  const pcL=(laRaw.match(/¶/g)||[]).length,pcE=(enRaw.match(/¶/g)||[]).length;
  if(pcL>=2&&pcL===pcE){
    const cut=s=>s.split(/(?=¶)/).map(x=>x.trim()).filter(Boolean);
    const A=cut(laRaw),B=cut(enRaw);
    if(A.length===B.length&&A.length>=2)return {A,B};
  }
  // the merged-lane fast path joins REAL paragraphs with \n\n — those are the print's own
  // units; pair by them instead of re-grouping sentences (Báñez QA 2026-07-21: sentence
  // grouping let one EN cut swallow five paragraphs' worth against one LA cell)
  let _paras=laRaw.split(/\n\s*\n/).map(s=>s.trim()).filter(s=>s.length>0);
  // glue tiny transition paragraphs ("His positis ad argumenta facta respondetur.") onto the
  // NEXT paragraph — a one-line cell stretched against a ten-line English cell reads as broken
  // design (owner 2026-07-21); the translation merges them into its paragraph anyway.
  if(_paras.length>=2){const gl=[];
    for(let i=0;i<_paras.length;i++){
      if(_paras[i].length<140&&i<_paras.length-1){_paras[i+1]=_paras[i]+"\n"+_paras[i+1];continue;}
      if(_paras[i].length<140&&gl.length){gl[gl.length-1]+="\n"+_paras[i];continue;}
      gl.push(_paras[i]);}
    _paras=gl;}
  const A=_paras.length>=2?_paras:segLong(laRaw);if(A.length<2)return null;
  const re=/[.?!]["'”’)\]]*\s+/g,bounds=[];let m;
  while(m=re.exec(enRaw)){
    if(/§\.?\s?\d{0,3}\.?$/.test(enRaw.slice(Math.max(0,m.index-8),m.index+1)))continue; // never cut right after "§. 5."
    bounds.push(m.index+m[0].length);}
  const sre=/\s+(?=§)/g;let sm;                                    // and always offer a cut BEFORE a § section cue
  while(sm=sre.exec(enRaw))bounds.push(sm.index+sm[0].length);
  bounds.sort((a,b)=>a-b);
  if(!bounds.length)return null;
  // ── anchor calibration (2026-07-20, rev 2): control points come ONLY from tokens that occur
  // EXACTLY ONCE in each lane — footnote ids [^fnN] (kept verbatim by the translation contract),
  // unique numbers, roman numerals, and 6-char capitalized-word cognates. The earlier greedy
  // forward walk over repeating tokens cascaded: one bad cognate match (Conciliorum↔Concerning)
  // pushed the window ahead, every later Paul/Barnabas matched a LATER occurrence — monotone but
  // skewed (LA 40%→EN 98%) — and the tail cells emptied. Unique tokens cannot cascade.
  const _anch=s=>{const m={},rx=/\[\^[^\]]+\]|\b\d{1,4}\b|\b[IVXLCDM]{2,7}\b|\b[A-ZÀ-Ö][A-Za-zà-öø-ÿ]{5,}/g;let mm;
    while(mm=rx.exec(s)){const t=mm[0];
      // i/j and u/v fold so classical vs anglicized cognates anchor (Caietano↔Cajetan, Vives↔Uiues)
      const k=t[0]==="["?"f:"+t:(/^\d/.test(t)?"n:"+t:(/^[IVXLCDM]+$/.test(t)?"r:"+t:"w:"+t.normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/j/g,"i").replace(/v/g,"u").slice(0,6)));
      m[k]=(k in m)?-1:mm.index;}
    return m;};
  const MA=_anch(laRaw),MB=_anch(enRaw);
  const pts=[];for(const k in MA)if(MA[k]>=0&&MB[k]>=0)pts.push([MA[k],MB[k]]);
  pts.sort((a,b)=>a[0]-b[0]);
  const ctrl=[[0,0]];
  for(const p of pts){const last=ctrl[ctrl.length-1];
    if(p[0]>last[0]+8&&p[1]>last[1]+8)ctrl.push(p);}
  ctrl.push([laRaw.length,enRaw.length]);
  const mapPos=lp=>{if(ctrl.length<4)return enRaw.length*lp/laRaw.length;   // <2 real anchors → old behavior
    for(let i=1;i<ctrl.length;i++){if(lp<=ctrl[i][0]){
      const [l0,e0]=ctrl[i-1],[l1,e1]=ctrl[i];
      return l1===l0?e0:e0+(e1-e0)*(lp-l0)/(l1-l0);}}
    return enRaw.length;};
  const tot=A.reduce((s,x)=>s+x.length,0);
  const B=[];let acc=0,prev=0;
  for(let j=0;j<A.length-1;j++){acc+=A[j].length;
    let tgt=mapPos(acc);
    if(tgt<=prev)tgt=enRaw.length*acc/tot;                       // poisoned target → plain proportion for this cut
    if(tgt<=prev)tgt=prev+(enRaw.length-prev)/(A.length-j);      // still behind (overshot cut) → split the REMAINING EN evenly over the remaining cells so the tail never starves (Beza index-page class)
    let best=null;
    for(const b of bounds){if(b<=prev)continue;if(best===null||Math.abs(b-tgt)<Math.abs(best-tgt))best=b;}
    // sentence bounds exhausted (or nearest is wildly far): cut at a word boundary near the target
    // so the remaining LA cells still get their EN share instead of emptying (Salmerón p309 class)
    if(best===null||Math.abs(best-tgt)>Math.max(400,enRaw.length*0.18)){
      const w=enRaw.lastIndexOf(" ",Math.min(Math.round(tgt),enRaw.length-1));
      if(w>prev+20)best=w+1;}
    if(best===null)break;
    B.push(enRaw.slice(prev,best).trim());prev=best;}
  B.push(enRaw.slice(prev).trim());
  // smooth-lane stub guard (owner 2026-07-29): a tiny trailing cell on EITHER lane reads as a
  // broken sliver row against a full paragraph — merge it back into the previous sub-row. Also
  // absorb any mid-run cell that landed empty on one side while the other carries prose.
  while(A.length>1){const j=A.length-1;
    const aS=(A[j]||"").length,bS=(B[j]||"").length;
    if((aS&&aS<90&&bS<160)||(bS&&bS<90&&aS<160)||(!aS&&bS<160)||(!bS&&aS<160)){
      A[j-1]=(A[j-1]||"")+(A[j]?" "+A[j]:"");B[j-1]=(B[j-1]||"")+(B[j]?" "+B[j]:"");
      A.pop();B.length=Math.min(B.length,A.length+0);B.splice(j,1);
    }else break;}
  for(let j=1;j<A.length;j++){
    if((!B[j]||!B[j].trim())&&A[j]&&A[j].length<220){A[j-1]+=" "+A[j];A.splice(j,1);B.splice(j,1);j--;}
  }
  return {A,B:B.filter((x,i)=>i<A.length)};
}
// born-digital pages arrive as ONE block with the section heading — an ALL-CAPS
// salutation ("TO THE MOST REVEREND FATHER…IN THE LORD.") or a division label ("CHAPTER V.", "CAP.
// III.") — smashed inline before the prose. Peel leading heading-like clauses onto their own line so
// they render as <h3> headings instead of running into the body. Gated to born-digital works (the only
// ones with this collapse), which buildRows re-pairs via alignBlocks (h↔h / p↔p), absorbing any la∥en
// asymmetry; facsimile works keep their proven index pairing untouched. High precision: keyword+numeral
// OR a ≥85%-uppercase clause, ≥2 words, ending at the first . or : with more text after it.
const _HEADKW=/^(CHAPTER|CAP|CAPVT|CAPUT|SECT|SECTIO|ARGUMENT|ARGUMENTUM|ARGUMENTVM|QUAEST|QVAEST|QUAESTIO|QVAESTIO|ARTIC|ARTICULUS|ARTICVLVS|DISPUT|DISPVT|DISPUTATIO|PARS|LIBER|PROOEM|PRAEFAT|EPISTOLA|THESIS|MEMBRUM|MEMBRVM|CANON|REGULA|REGVLA|PROBLEMA|COROLLAR|OBSERVAT)\b/i;
function _capsRatio(s){const L=s.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g,"");if(L.length<4)return 0;let up=0;for(const c of L){const u=c.toUpperCase();if(c===u&&u!==c.toLowerCase())up++;}return up/L.length;}
function _leadHead(s){
  // (1) ALL-CAPS leading run (salutation / section title): take the LARGEST span (across internal
  //     abbreviation periods D., COLENDISS., …) that stays ≥85% uppercase, then cut where normal-case
  //     prose begins. We do NOT require the very next word to be lowercase — an English body that opens
  //     with a capital ("I now present…", a proper noun) must still peel so la∥en stay symmetric (else
  //     one lane peels a head the other doesn't → block-count mismatch → unpaired rows with no English).
  const re=/[.:]\s+(?=\S)/g;let m,best=null;
  while((m=re.exec(s))){
    const end=m.index+1,span=s.slice(0,end);
    if(span.length>760)break;                                    // Salmerón-class scriptural lemma titles run long (2026-07-20)
    if(_capsRatio(span)<0.85)break;                                       // adding this clause dropped below caps → stop
    if(span.split(/\s+/).filter(Boolean).length>=2)best=end;             // a valid multi-word caps-heading boundary
  }
  if(best!=null){
    const rest=s.slice(best).trim();
    if(/[a-zà-ÿ]/.test(rest.slice(0,80)))return {head:s.slice(0,best).trim(),rest};   // prose follows → peel here
  }
  // (2) title-case division label: "Chapter V.", "Cap. III." (a scholastic keyword + a numeral).
  // COHERENCE GATE (Turretin garble, 2026-07-20): OCR'd marginal-summary fusions also open with
  // QUAEST/CAP + numerals ("QUAEST opus Legis sibi ipsi essè … συνειδήσει VI.") — never promote those.
  // A real division label is SHORT (≤72ch), mostly title-case, has no Greek, and doesn't repeat words.
  const t=s.match(/^([\s\S]{2,130}?[.:])\s+(?=\S)/);
  if(t&&_HEADKW.test(t[1])&&/\b([IVXLCDM]{1,7}|\d{1,4})\b/.test(t[1])&&t[1].split(/\s+/).filter(Boolean).length>=2){
    const h=t[1].trim(),ws2=h.toLowerCase().split(/\s+/).filter(w=>w.length>3);
    const coherent=h.length<=72&&!/[Ͱ-Ͽἀ-῿]/.test(h)
      &&(new Set(ws2).size>=ws2.length-1)                                  // no heavy word repetition
      &&(_capsRatio(h)>=0.5||h.split(/\s+/).length<=8);                    // label-like, not prose run
    if(coherent)return {head:h,rest:s.slice(t[0].length).trim()};
  }
  return null;
}
function peelHeads(body){
  let rest=(body||"").trim();const out=[];
  const KWD="(?:Chapter|Caput|CAPVT|CAPUT|Book|Liber|LIBER|Part|Pars|PARS|Question|Quaestio|QUAESTIO|QVAESTIO|Section|Sectio|Article|Articulus|Disputatio)";
  rest=rest.replace(new RegExp("^\\s*"+KWD+"\\s+(?:[IVXLCDM]{1,7}|\\d{1,4})\\.?\\s*\\n\\s*(?="+KWD+"\\b)","i"),"");   // AS label doubled with the printed heading — keep the printed one
  for(let g=0;g<8&&rest;g++){const seg=_leadHead(rest);if(!seg)break;out.push({t:"h",h:inl(seg.head)});rest=seg.rest;}
  if(rest)out.push({t:"p",h:inl(rest),raw:rest});
  return out.length?out:[{t:"p",h:inl(body),raw:body}];
}
function blocks(t){
  // Split on blank lines, THEN pull every `### Heading` line out as its own block — so a
  // heading that wasn't blank-line-separated (e.g. "### On the Life of Cajetan.") still lands
  // on its own line instead of being swallowed into the surrounding paragraph.
  const HEAD=/^#{2,4}\s+(.+\S)\s*$/, out=[];
  (t||"").split(/\n\s*\n/).map(s=>s.trim()).filter(Boolean).forEach(para=>{
    let buf=[];
    const flush=()=>{const s=buf.join("\n").trim();buf=[];if(!s)return;
      {const _cm=/^\*\*\[col\.\s*([^\]]+)\]\*\*$/.exec(s);                     // printed column-citation stamp → quiet marker row
       if(_cm){out.push({t:"col",raw:s,label:_cm[1]});return;}}
      {const _ls=s.split("\n");                                             // verse block: '| ' line convention (Gerson 2026-07-30)
       const _nv=_ls.filter(x=>/^\|\s/.test(x.trim()||x)).length;
       if(_ls.length>=2&&_nv>=Math.ceil(_ls.length*0.7)){out.push({t:"v",raw:s});return;}}
      if(ramIsList(s)){out.push({t:"ram",raw:s});return;}                          // genuine "- " bullet list → Ramist brace-diagram (checked BEFORE toc: a bullet list is never a run-on index)
      const toc=tocEntries(s); if(toc){out.push({t:"toc",entries:toc,raw:s});return;}   // run-on Roman index → TOC (keep raw so an asymmetric pair can fall back to prose)
      const body=s.replace(/^#{1,6}\s*/gm,"").replace(/\s*#{2,}\s*/g," ").replace(/\[\[[^\]]*\]\]/g,"").trim();  // drop stray ## marks + leftover [[markers]]
      if(body&&!/^#+$/.test(body)){                                          // one block per source paragraph (keeps la∥en paired); segmentation happens per-cell in buildRows
        if(typeof DATA!=="undefined"&&DATA&&DATA.has_pages===false)peelHeads(body).forEach(b=>out.push(b));  // born-digital: break out smashed-in headings
        else out.push({t:"p",h:inl(body),raw:body});}};
    para.split(/\n/).forEach(ln=>{const m=ln.match(HEAD);
      if(m){let ht=m[1].replace(/#{2,}/g," ").replace(/\s{2,}/g," ").trim();           // strip stray inline ##/### from heading text
        const _lvl=((ln.match(/^\s*(#{1,6})/)||[])[1]||"###").length;                   // heading LEVEL (2026-09-10): ## = main, ### = sub — the contents tree keeps it
        if(!ht)return;                                                                   // markers-only → drop
        // DOUBLED-HEAD guard (owner 2026-08-28 aq-detrin-86 A.4): the ingest ran the heading
        // twice on ONE line with no separator — folded text = X+X exactly. Keep the first half.
        {const _f=ht.toLowerCase().replace(/[^a-z0-9]/g,"");
         if(_f.length>=24&&_f.length%2===0&&_f.slice(0,_f.length/2)===_f.slice(_f.length/2)){
           let acc="",cut=0;const need=_f.length/2;
           for(let k=0;k<ht.length&&acc.length<need;k++){const c=ht[k].toLowerCase();if(/[a-z0-9]/.test(c))acc+=c;cut=k+1;}
           ht=ht.slice(0,cut).trim();
         }}
        // a "heading" carrying prose (a scripture lemma "Verse N. <text>" or a long sentence) is
        // NOT a real heading — render it as its own paragraph (verse marker bolded), never a big header.
        const vm=ht.match(/^((?:Verse|Vers\.?|VERSE|v\.)\s*[\dIVXLCivxlc]+\.?)\s+(\S.*)$/);
        if(vm||(ht.length>100&&/[.!?][)"'”\]]?$/.test(ht))){
          flush();out.push({t:"p",h:inl(vm?("**"+vm[1].trim()+"** "+vm[2].trim()):ht)});
        }else{flush();out.push({t:"h",h:inl(ht),lvl:_lvl});}
      }else buf.push(ln);});
    flush();
  });
  // HEAD-ECHO STRIP (owner 2026-08-28, aq-detrin-86 class): the ingest smashed the heading
  // into the body line AND left it duplicated at the body's start — a head immediately
  // followed by a paragraph that OPENS with the same folded text loses the echoed prefix.
  for(let _i=0;_i<out.length-1;_i++){
    if(out[_i].t!=="h")continue;
    const nx=out[_i+1];if(!nx||nx.t!=="p"||!nx.raw)continue;
    const _fold=s=>String(s).toLowerCase().replace(/<[^>]+>/g,"").replace(/[^a-z0-9]/g,"");
    const hf=_fold(out[_i].h);if(hf.length<12)continue;
    const rf=_fold(nx.raw);
    if(rf.startsWith(hf)&&rf.length>hf.length){
      let cut=0,acc="";
      const raw=nx.raw;
      for(let k=0;k<raw.length&&acc.length<hf.length;k++){const c=raw[k].toLowerCase();if(/[a-z0-9]/.test(c))acc+=c;cut=k+1;}
      const rest=raw.slice(cut).replace(/^[\s.:—–-]+/,"");
      if(rest.length>20){nx.raw=rest;nx.h=inl(rest);}
      else out[_i+1]=null;   // the paragraph WAS only the echo (stub pages) — drop it whole
    }
  }
  return out.filter(Boolean);
}
// born-digital lane reconciliation: blocks() runs per-lane and can DISAGREE — one lane's prose gets
// misread as a run-on TOC (e.g. "D. Martin"/"B. Luther" abbreviations) or an asymmetric Ramist list —
// so the lanes can't pair and the EN goes blank. If exactly one lane carries a special toc/ram block,
// demote it back to prose (peelHeads on its kept raw) so both lanes are prose-comparable and align.
// Real index/diagram pages are symmetric (both lanes detect them), so they're left untouched.
function _demoteSpecial(b){ return (b&&(b.t==="toc"||b.t==="ram")&&b.raw!=null)?peelHeads(b.raw):[b]; }
function symLanes(lb,eb){
  const sp=a=>a.some(b=>b&&(b.t==="toc"||b.t==="ram"));
  if(sp(lb)!==sp(eb)){const fix=a=>a.reduce((o,b)=>o.concat(_demoteSpecial(b)),[]);
    return [sp(lb)?fix(lb):lb, sp(eb)?fix(eb):eb];}
  return [lb,eb];
}
// ---- Ramist diagrams ------------------------------------------------------------------------------
// Baxter's Methodus (and other Ramist works) are built on dichotomous / trichotomous DIVISIONS: a
// concept splits — under a curly brace — into its members, each of which may split again. The source
// encodes these as indented markdown bullet lists; we rebuild the tree from the indentation and render
// it as a real brace-diagram (a scalable { embracing each group), restoring the branching logic the
// printed leaf carries. Detection is precise (genuine "- " markdown bullets) so prose never triggers it.
function ramIsList(s){const ls=s.split(/\n/).filter(x=>x.trim());
  const b=ls.filter(x=>/^[ \t]*-\s+\S/.test(x)).length;
  return ls.length>=2 && b>=2 && b>=ls.length*0.6;}
function ramParse(raw){
  const items=raw.split(/\n/).filter(l=>l.trim()).map(l=>({
    ind:(l.match(/^[ \t]*/)[0]||"").replace(/\t/g,"    ").length,
    text:l.replace(/^[ \t]*[-*]\s*/,"").replace(/\s+-\s*$/,"").trim()}))   // \s* so a bare "-" → "" (then dropped); a next line's dash left on this one's end goes
    .filter(it=>it.text && !/^[-–—.,;:·•\s]+$/.test(it.text));  // drop empty / dash-only / punctuation-only artifacts
  const root={children:[]},stack=[{ind:-1,node:root}];
  // A DIAGRAM CARRIED OVER FROM THE PAGE BEFORE (Baxter, 2026-09-29) opens below its root: the edition sets p. 258's '3. Will:'
  // at the depth of p. 257's '2. Intellect:', its ancestors' braces running on. Empty ancestors (rendered as plain rules, .rcont)
  // for the levels above the first line keep every line at its own depth.
  if(items.length&&items[0].ind>0){const step=Math.min(4,...items.filter(it=>it.ind>0).map(it=>it.ind));
    for(let d=0;d<items[0].ind;d+=step){const ph={text:"",children:[]};stack[stack.length-1].node.children.push(ph);stack.push({ind:d,node:ph});}}
  for(const it of items){const node={text:it.text,children:[]};
    while(stack.length>1 && it.ind<=stack[stack.length-1].ind)stack.pop();
    stack[stack.length-1].node.children.push(node);stack.push({ind:it.ind,node});}
  return root.children;}
function ramLabel(t){return inl(String(t)
  .replace(/\s*\{\s*/g," ")                  // open brace → space
  .replace(/\s*\}\s*([,.;:)])/g,"$1")        // close brace before punctuation → just drop it (inline {a / b} enumeration)
  .replace(/\s*:?\s*\}\s*/g," — ")           // any remaining close brace → em-dash (the "X } Y" pairing form)
  .replace(/\s{2,}/g," ").trim());}
function ramRender(nodes){return nodes.map(n=>!n.text
  ? `<div class="rnode rcont"><div class="rkids">${ramRender(n.children)}</div></div>`
  : n.children.length
  ? `<div class="rnode"><div class="rlabel rparent">${ramLabel(n.text)}</div><div class="rkids">${ramRender(n.children)}</div></div>`
  : `<div class="rnode"><div class="rlabel">${ramLabel(n.text)}</div></div>`).join("");}
function ramHTML(raw){try{const t=ramParse(raw);return t.length?`<div class="rdiagram">${ramRender(t)}</div>`:`<p>${inl(raw)}</p>`;}catch(e){return `<p>${inl(raw)}</p>`;}}
// A TEI <p> holding a diagram → {lead, list}: the words before it (a paragraph above) and the indented "- " tree, or null.
// Glue heal: md2tei joins a root bullet onto the previous line's end — re-break at sentence-terminal + " - " + list numeral.
// THE LINE A LIST HANGS FROM (Baxter, 2026-09-29, checked against the edition's pages): the last line before the first dash
// belongs to the diagram: its root when the dashes sit deeper (p. 257 'I. Principles in himself'), its first member when
// numbered at their depth (p. 7 '1. The slothful'), the carried-over end of a member when it opens in lower case (p. 215
// 'we are ignorant:) and both …'). Any other line stays in the paragraph above.
function ramTeiParts(rawT){
  const lines=rawT.replace(/([.:;!?])[ \t]+-[ \t]+(?=(?:[IVXLC]{1,6}|\d{1,3})\.\s)/g,"$1\n- ").split(/\n/);
  const lead=[];while(lines.length&&!/^[ \t]*-\s+\S/.test(lines[0]))lead.push(lines.shift());
  if(lead.length&&lines.length){const L=lead[lead.length-1],s=L.trim(),dep=x=>x.match(/^[ \t]*/)[0].replace(/\t/g,"    ").length,li=dep(L),bi=dep(lines[0]);
    if(/^[a-z)\];:,]/.test(s)){lead.pop();lines.unshift(" ".repeat(bi)+"- "+s);}
    else if(bi>li){lead.pop();lines.unshift(L);}
    else if(bi===li&&/^(?:\(?(?:[IVXLC]{1,6}|\d{1,3})[.)]\s|§)/.test(s)){lead.pop();lines.unshift(" ".repeat(bi)+"- "+s);}}
  const list=lines.join("\n");
  return ramIsList(list)?{lead:lead.join(" ").replace(/\s+/g," ").replace(/\s+-$/,"").trim(),list}:null;}
// Detect a run-on table-of-contents / index paragraph and split it into entries.
// A real prose paragraph almost never has 4+ "Roman-numeral. Capital…" tokens plus page numbers.
function tocEntries(s){
  if(!s||s.length<150)return null;
  const items=(s.match(/\b[IVXLCDM]{1,7}\.\s+[A-ZÀ-Ý"'(]/g)||[]).length;
  const locs=(s.match(/\b\d{1,4}\b|\bibid\b/gi)||[]).length;
  // density guard: a real run-on index has an entry every ~40 chars; prose with stray "D. Martin"/
  // "B. Luther" abbreviations (D/B read as Roman numerals) + a citation number ("pag. 299. Edit. 1648")
  // is sparse and must NOT be misread as a TOC — that flipped the EN lane to a one-sided toc block and
  // blanked the English on born-digital pages. Require the items to be dense relative to the text.
  if(items<4||locs<3||items*110<s.length)return null;
  const re=/\b(?:LIBER|BOOK|QUAESTIO|QUESTION|TRACTATUS|LIBRO)\s+[IVXLCDM]+\b|\b(?:Cap|CAP|Caput|CAPVT)\.?\s*[IVXLCDM]+\b|\b[IVXLCDM]{1,7}\.(?=\s+[A-ZÀ-Ý"'(])/g;
  const idx=[];let m;while((m=re.exec(s)))idx.push(m.index);
  if(idx.length<4)return null;
  const out=[];
  if(idx[0]>0){const intro=s.slice(0,idx[0]).trim();if(intro)out.push({kind:"sub",label:"",title:intro,page:""});}
  for(let i=0;i<idx.length;i++){
    let seg=s.slice(idx[i],i+1<idx.length?idx[i+1]:s.length).trim(),kind="item",label="",mm;
    if(mm=seg.match(/^((?:LIBER|BOOK|QUAESTIO|QUESTION|TRACTATUS|LIBRO)\s+[IVXLCDM]+)\b\.?\s*/i)){kind="major";label=mm[1].toUpperCase();seg=seg.slice(mm[0].length);}
    else if(mm=seg.match(/^((?:Cap|CAP|Caput|CAPVT)\.?\s*[IVXLCDM]+)\b\.?\s*/i)){kind="cap";label=mm[1].replace(/\s+/g," ");seg=seg.slice(mm[0].length);}
    else if(mm=seg.match(/^([IVXLCDM]{1,7})\.\s*/)){label=mm[1]+".";seg=seg.slice(mm[0].length);}
    let title=seg,page="",trailer="";
    const pm=seg.match(/^([\s\S]*?)\s*(\d{1,4}|ibid\.?)\b\s*([\s\S]*)$/i);
    if(pm){title=pm[1].trim();page=pm[2];trailer=(pm[3]||"").trim();}
    out.push({kind,label,title,page});
    if(trailer&&trailer.length<60&&/^[A-ZÀ-Ý][^.]*\.?$/.test(trailer))out.push({kind:"sub",label:"",title:trailer,page:""}); // e.g. "Argumenta Catholica."
  }
  return out.length>=4?out:null;
}
function tocCell(e,side){
  if(!e)return `<div class="tc ${side}"></div>`;
  if(e.kind==="sub")return `<div class="tc ${side} sub"><span class="tn"></span><span class="tt">${inl(e.title)}</span></div>`;
  return `<div class="tc ${side} ${e.kind}"><span class="tn">${esc(e.label||"")}</span><span class="tt">${inl(e.title)}</span>`+
    (e.page?`<span class="dots"></span><span class="tp">${esc(e.page)}</span>`:``)+`</div>`;
}
function renderToc(la,en){const A=la||[],B=en||[],N=Math.max(A.length,B.length);let h="";
  for(let j=0;j<N;j++){const k=(A[j]||B[j]||{}).kind||"item";h+=`<div class="te ${k}">${tocCell(A[j],"la")}${tocCell(B[j],"en")}</div>`;}
  return h;}
// Shared row builder — used by initial build AND review re-render so they never diverge.
// ---- paragraph-correspondence alignment (anchors → length-DP → orphan absorb) -------------------
// Latin and English carry the same content but were segmented into paragraphs differently (and a
// block can sit out of order), so pairing la[i]∥en[i] by index mis-aligns them. We re-pair at render
// time: anchor on translation-invariant markers (leading numbers, ### heading numbers, scholastic
// incipits), length-proportional DP (Gale–Church-style 1:1/1:2/2:1) between anchors, then absorb a
// one-sided orphan paragraph into its neighbour. Deterministic, non-destructive, idempotent on
// already-aligned pages, applies to every work. Falls back to index pairing on any anomaly.
const _ORD={primum:1,secundum:2,tertium:3,quartum:4,quintum:5,sextum:6,first:1,second:2,third:3,fourth:4,fifth:5,sixth:6};
const _INC=[[/respondeo|i answer that|i reply that/i,'resp'],[/sed contra|on the contrary/i,'sc'],[/sic proceditur|proceeded to the|proceeding to the/i,'proc'],[/videtur quod|it seems that/i,'vid']];
function _romi(s){s=String(s).toUpperCase();if(/^\d+$/.test(s))return s;const v={I:1,V:5,X:10,L:50,C:100,D:500,M:1000};if(!/^[IVXLCDM]+$/.test(s))return s;let t=0;for(let i=0;i<s.length;i++){const c=v[s[i]],n=v[s[i+1]]||0;t+=c<n?-c:c;}return String(t);}
function _btxt(b){return(!b?"":(b.t==="h"?(b.h||""):(b.raw!=null?b.raw:(b.h||"")))).replace(/<[^>]+>/g,"");}
function _bstruct(b){return b&&(b.t==="h"||b.t==="toc");}
function _sig(b){if(!b)return null;if(b.t==="toc")return"toc";
  const t=_btxt(b).trim();
  if(b.t==="h"){const n=(t.match(/\b([IVXLCDM]{1,6}|\d{1,3})\b/)||[])[1];return"h:"+(n?_romi(n):t.toLowerCase().replace(/[^a-z]+/g,"").slice(0,7));}
  const m=t.match(/^[\s\-—:.]*(\d{1,3})\s*[.)]/);if(m)return"n:"+m[1];
  const head=t.slice(0,75),om=head.match(/\b(primum|secundum|tertium|quartum|quintum|sextum|first|second|third|fourth|fifth|sixth)\b/i);
  for(const[re,id]of _INC)if(re.test(head))return"i:"+id+(om?_ORD[om[1].toLowerCase()]:"");
  return null;}
function _mergeB(arr,idx){if(!idx.length)return null;if(idx.length===1)return arr[idx[0]];
  const raws=idx.map(i=>arr[i]).map(b=>b.raw!=null?b.raw:_btxt(b));const j=raws.join("\n\n");return{t:"p",raw:j,h:inl(j)};}
function alignBlocks(lb,eb){
  if(lb.length<2&&eb.length<2)return null;
  const ls=lb.map(_sig),es=eb.map(_sig),anc=[];let j=0;
  for(let i=0;i<lb.length;i++){if(!ls[i]||ls[i]==="toc")continue;
    for(let k=j;k<eb.length;k++){if(es[k]&&es[k]===ls[i]){anc.push([i,k]);j=k+1;break;}}}
  const len=b=>_btxt(b).replace(/\s+/g," ").length;
  function span(a1,b1,a2,b2){
    const A=[],B=[];for(let i=a1;i<b1;i++)A.push(i);for(let i=a2;i<b2;i++)B.push(i);
    const n=A.length,m=B.length;if(!n)return B.length?[[[],B]]:[];if(!m)return [[A,[]]];
    const lc=A.map(i=>len(lb[i])),ec=B.map(i=>len(eb[i])),sum=(a,x,y)=>a.slice(x,y).reduce((p,q)=>p+q,0);
    const R=(sum(lc,0,n)+1)/(sum(ec,0,m)+1);
    const cost=(i,di,jj,dj)=>{const lst=A.slice(i,i+di).some(x=>_bstruct(lb[x])),est=B.slice(jj,jj+dj).some(x=>_bstruct(eb[x]));
      if((di+dj>2)&&(lst||est))return 9;if(lst!==est)return 9;
      const ll=sum(lc,i,i+di),ee=sum(ec,jj,jj+dj)*R;return Math.abs(ll-ee)/Math.max(ll,ee,1);};
    const dp=Array.from({length:n+1},()=>Array(m+1).fill(1e9)),bk=Array.from({length:n+1},()=>Array(m+1).fill(null));dp[0][0]=0;
    for(let i=0;i<=n;i++)for(let jj=0;jj<=m;jj++){if(dp[i][jj]>=1e9)continue;const c=dp[i][jj];
      const rel=(ni,nj,cc)=>{if(ni<=n&&nj<=m&&cc<dp[ni][nj]){dp[ni][nj]=cc;bk[ni][nj]=[i,jj];}};
      if(i<n&&jj<m)rel(i+1,jj+1,c+cost(i,1,jj,1));
      if(i<n&&jj+1<m)rel(i+1,jj+2,c+cost(i,1,jj,2)+0.08);
      if(i+1<n&&jj<m)rel(i+2,jj+1,c+cost(i,2,jj,1)+0.08);
      if(i<n)rel(i+1,jj,c+0.5);if(jj<m)rel(i,jj+1,c+0.5);}
    const out=[];let i=n,jj=m;while((i>0||jj>0)&&bk[i][jj]){const[pi,pj]=bk[i][jj];out.push([A.slice(pi,i),B.slice(pj,jj)]);i=pi;jj=pj;}
    return out.reverse();}
  let groups=[],pi=0,pj=0;
  for(const[ai,aj]of anc){span(pi,ai,pj,aj).forEach(g=>groups.push(g));groups.push([[ai],[aj]]);pi=ai+1;pj=aj+1;}
  span(pi,lb.length,pj,eb.length).forEach(g=>groups.push(g));
  let rows=groups.map(([L,E])=>({l:_mergeB(lb,L),e:_mergeB(eb,E)}));
  const isP=b=>b&&b.t!=="h"&&b.t!=="toc",outr=[];
  for(const r of rows){const one=(r.l&&!r.e)||(!r.l&&r.e);
    if(one&&outr.length){const p=outr[outr.length-1];
      if(isP(r.l||r.e)&&isP(p.l)&&isP(p.e)){
        if(r.l&&!r.e){const j2=p.l.raw+"\n\n"+r.l.raw;p.l={t:"p",raw:j2,h:inl(j2)};}
        else{const j2=p.e.raw+"\n\n"+r.e.raw;p.e={t:"p",raw:j2,h:inl(j2)};}
        continue;}}
    outr.push(r);}
  return outr;
}
const _rom=n=>['','I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV'][n]||n;   // Fathers-card century badge (PL era, Round-7 item 3)
let _EDSEC=null;   // Wadding–Vivès apparatus state: inside a SCHOLIUM/COMMENTARIUS/ANNOTATIONES section
                   // (the EDITORS' text, not Scotus's) — persists across page breaks until the next real heading
let _HSEQ=0;   // heading-anchor sequence — reset per full build; deterministic render order makes ids stable deep links
function buildRows(lb,eb,first){
  const nodes=[];
  const VIVES_APP=!!(DATA&&/^duns-scotus-opera-/.test(DATA.slug||""));   // apparatus layers only exist in the Vivès Opera set
  // Re-align ONLY born-digital works (DATA.has_pages===false), whose la∥en were built from chunk
  // alignment and can mis-correspond. Scanned works already have proven, page-image-grounded pairing —
  // leave them untouched on the original index pairing.
  let rows=null;
  // Only re-align when BOTH lanes have content. For en_only / English-only pages the Latin lane is
  // empty (lb=[]) — alignBlocks' span() would lump every English block into one paragraph and destroy
  // all heading structure, so skip it and pair by index (each block its own row; headings survive).
  // born-digital (has_pages===false): always length-proportionally re-align. Facsimile (has_pages===true):
  // index-pair when la∥en block counts MATCH (proven page-grounded pairing), but fall back to the same
  // tolerant alignBlocks when the counts DIFFER (e.g. a seam edit joined a one-lane spurious OCR paragraph
  // break) — the Gale–Church DP maps the merged block 1:2 so the page stays aligned instead of desyncing.
  // COLLAPSED-LANE FAST PATH (Báñez QA 2026-07-21): when one lane arrives as ONE prose block and
  // the other as several (AS works: source-restored multi-paragraph LA ∥ birth-collapsed EN), the
  // Gale–Church DP pins the single block to one row and blanks the rest. Merge each lane's prose
  // to one paired row instead — segPair's anchor calibration then sub-pairs it cleanly.
  if(DATA&&!rows){
    const _isP=b=>b&&b.t!=="h"&&b.t!=="toc"&&b.t!=="ram"&&b.t!=="v"&&b.t!=="col"&&b.raw!=null;
    const _sp2=a=>a.some(b=>b&&(b.t==="toc"||b.t==="ram"));
    const _seqEnum=t=>{const L=(t.match(/\(\s*([a-z])\s*\)/g)||[]).map(x=>x.replace(/[^a-z]/g,""));
      if(L.length<3)return false;let seq=0;for(let i=1;i<L.length;i++)if(L[i].charCodeAt(0)===L[i-1].charCodeAt(0)+1)seq++;
      return seq>=L.length-1;};   // (a)(b)(c)(d)… in order = an enumerated ANSWER, not a citation chain (Hollaz QA 2026-07-24)
    const _citB=b=>{if(!b||b.raw==null)return false;const t=b.raw.replace(/\s+/g," ").trim();
      if(!t||t.length>700)return false;const c=(t.match(/\(\s*[a-z]\s*\)/g)||[]).length;
      return c>=3&&(t.match(/\./g)||[]).length>=c&&!_seqEnum(t);};
    const lp=lb.filter(b=>_isP(b)&&!_citB(b)),ep=eb.filter(b=>_isP(b)&&!_citB(b));
    // SECTION-WISE TRANSPARENCY (owner 2026-07-21): for AS/born-digital works the two lanes'
    // block counts routinely disagree (extraction vs translation paragraphing) and length-based
    // block alignment mispairs (Báñez p132: the argument row got no English). Whenever counts
    // differ, pair by the page's own SECTIONS instead: headings pair in order; ALL prose between
    // one heading and the next merges to ONE paired row per lane; segPair's anchors distribute
    // within. Equal counts keep faithful per-paragraph index pairing.
    // born-digital: ANY count mismatch takes the section path. Facsimile: only SEVERE mismatch
    // (diff ≥3 — Leibniz audit 2026-07-21: 96.4% of facsimile pages match exactly and keep their
    // page-image-grounded pairing; the length-aligner only mispairs at the severe tail).
    const _mm=DATA.has_pages===false?(lp.length!==ep.length):(Math.abs(lp.length-ep.length)>=3);
    if(!_sp2(lb)&&!_sp2(eb)&&lp.length>=1&&ep.length>=1&&_mm){
      const segs=a=>{   // [{h:headBlock|null pairs-in-order}, prose segments between]
        const out=[{h:null,p:[],c:[],v:[]}];
        for(const b of a){
          if(!b)continue;
          if(b.t==="h"){out.push({h:b,p:[],c:[],v:[]});}
          else if(b.t==="v"){out[out.length-1].v.push(b);}
          else if(_citB(b)){out[out.length-1].c.push(b);}
          else if(_isP(b)){out[out.length-1].p.push(b);}
        }
        return out;};
      const LS=segs(lb),ES=segs(eb);
      const mg=a=>{if(!a.length)return null;const j=a.map(b=>b.raw).join("\n\n");return {t:"p",raw:j,h:inl(j)};};
      if(LS.length===ES.length){
        rows=[];
        for(let i=0;i<LS.length;i++){
          if(LS[i].h||ES[i].h)rows.push({l:LS[i].h||null,e:ES[i].h||null});
          LS[i].c.forEach(cb=>rows.push({l:cb,e:null}));
          const _nv=Math.max(LS[i].v.length,ES[i].v.length);
          for(let k=0;k<_nv;k++)rows.push({l:LS[i].v[k]||null,e:ES[i].v[k]||null});
          if(LS[i].p.length||ES[i].p.length)rows.push({l:mg(LS[i].p),e:mg(ES[i].p)});
        }
      }else{
        // heading counts disagree — the old single whole-page merge pooled EVERY prose block at
        // the FIRST prose position, so a later section's body rendered ABOVE its own heading and
        // the section read as EMPTY (owner report 2026-08-10, Albertus Sentences a.1; same family
        // as the Calov p17 lane offset). Keep the LATIN segment skeleton in READING ORDER: heads
        // in place, each segment's prose merged in place; English prose pairs segment-by-segment
        // in order (extra EN segments merge into the last LA prose slot — order over precision).
        const eh=eb.filter(b=>b&&b.t==="h");
        const epSeg=segs(eb).map(s=>s.p).filter(a=>a.length);
        rows=[];let ehi=0,epi=0;
        const laSegs=LS;
        const proseSegs=laSegs.filter(s=>s.p.length).length;
        for(let si=0;si<laSegs.length;si++){
          const S=laSegs[si];
          if(S.h)rows.push({l:S.h,e:eh[ehi++]||null});
          S.c.forEach(cb=>rows.push({l:cb,e:null}));
          S.v.forEach(vb=>rows.push({l:vb,e:null}));
          if(S.p.length){
            let ep2=[];
            if(epi<epSeg.length){
              // last LA prose slot absorbs all remaining EN prose segments
              const isLastProse=laSegs.slice(si+1).every(x=>!x.p.length);
              if(isLastProse){while(epi<epSeg.length)ep2=ep2.concat(epSeg[epi++]);}
              else ep2=epSeg[epi++];
            }
            rows.push({l:mg(S.p),e:mg(ep2)});
          }
        }
        while(ehi<eh.length)rows.push({l:null,e:eh[ehi++]});
        while(epi<epSeg.length)rows.push({l:null,e:mg(epSeg[epi++])});
      }
    }
  }
  if(!rows&&DATA&&lb.length>=1&&eb.length>=1&&(lb.length>=2||eb.length>=2)&&(DATA.has_pages===false||lb.length!==eb.length)){try{rows=alignBlocks(lb,eb);}catch(e){rows=null;}}
  if(!rows||!rows.length){rows=[];const N=Math.max(lb.length,eb.length);for(let i=0;i<N;i++)rows.push({l:lb[i]||null,e:eb[i]||null});}  // scanned works + fallback: index pairing (unchanged)
  for(const rr of rows){const l=rr.l,e=rr.e;
    if(l&&l.t==="toc"&&e&&e.t==="toc"){const w=el("div","row rtoc");   // bilingual TOC only; a one-sided "toc" (a dense index misread on one lane) falls through to a normal la∥en paragraph so the English never drops
      w.innerHTML=`<div class="toc">${renderToc(l.entries,e.entries)}</div>`;nodes.push(w);continue;}
    if((l&&l.t==="h")||(e&&e.t==="h")){const laH=deBracket((l&&l.t==="h")?l.h:""),enH=deBracket((e&&e.t==="h")?e.h:"");
      // Wadding–Vivès apparatus: SCHOLIUM / COMMENTARIUS / ANNOTATIONES sections are the EDITORS'
      // (Lychetus, Hiquaeus …) text printed with Scotus — mark the whole section so it reads, and
      // above all CITES, as apparatus rather than as Scotus's own words. Any other heading ends it.
      if(VIVES_APP){const _ht=(enH||laH).replace(/<[^>]+>/g,"").trim();
        const _m=/^(SCHOLIUM|SCHOLIA|COMMENTAR(?:IUS|II|Y)|ANNOTATION(?:ES|S)?)\b/i.exec(_ht);   // EN lane may translate: COMMENTARY / ANNOTATIONS
        _EDSEC=_m?(/^schol/i.test(_m[1])?"Scholium":(/^comment/i.test(_m[1])?"Commentarius":"Annotationes")):null;}
      let _hen=enH||laH,_hla=laH;
      {const _pt=(_hen||"").replace(/<[^>]+>/g,"");
       const _bm=/^\s*([^()]{6,240}?)\s*\(([^()]{8,300})\)\s*\.?\s*$/.exec(_pt.replace(/\s+/g," "));
       if(_bm&&_bm[1]===_bm[1].toUpperCase()&&/[A-Z]{2}/.test(_bm[1])){_hen=esc(_bm[2]);_hla=_hla||esc(_bm[1]);}}
      // identical-echo guard: an untranslated head arrives with the same text in both lanes
      // ("CAP. IV." over a small-caps "cap. iv." subline reads as a stutter, UX review 2026-07-13)
      {const _norm=s=>(s||"").replace(/<[^>]+>/g,"").replace(/\s+/g," ").trim().toLowerCase();
       if(_hla&&_norm(_hla)===_norm(_hen))_hla="";}
      // SIDE-BY-SIDE HEAD PAIRS (owner 2026-09-04 'headings side by side instead of
      // stacked'): when the heading exists in BOTH languages, each lane's head sits over
      // its own column like every body row — the Latin head was a stacked .56em subline.
      // A one-sided head keeps the full-width banner.
      const _pair=!!(_hla&&_hen);
      const _lvl=Math.min((e&&e.t==="h"&&e.lvl)||(l&&l.t==="h"&&l.lvl)||3,6);
      const h=el("div","row rhead"+(_pair?" hpair":"")+(VIVES_APP&&_EDSEC?" hedit":"")+(_lvl<=2?" hmain":"")+" hl"+_lvl);
      // hover § anchor: every heading is a copyable deep link (schola-thomistica pattern)
      const _hid="h"+(++_HSEQ)+"-"+(_hen||_hla).replace(/<[^>]+>/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,40);h.id=_hid;
      const _chip=(VIVES_APP&&_EDSEC)?'<span class="edchip" title="This section is the Wadding–Vivès editors’ apparatus (Lychetus, Hiquaeus …), not Scotus’s own text — citations from it are attributed to the editors">editors’ apparatus · Wadding–Vivès</span>':"";
      if(_pair){
        h.innerHTML=`<div class="la" lang="la"><h3 class="csub"><span class="hla" lang="la">${_hla}</span></h3></div>`+
                    `<div class="en" lang="en"><h3 class="csub"><a class="hanchor" href="#${_hid}" title="Link to this section">§</a><span class="hen">${_hen}</span></h3>${_chip}</div>`;
      }else{
        h.innerHTML=`<h3 class="csub"><a class="hanchor" href="#${_hid}" title="Link to this section">§</a><span class="hla" lang="la">${_hla}</span><span class="hen">${_hen}</span></h3>`+_chip;
      }
      nodes.push(h);continue;}
    if((l&&l.t==="col")||(e&&e.t==="col")){
      const cl=(l&&l.t==="col")?l:(e&&e.t==="col"?e:null);
      const cr=el("div","row rcolm");cr.innerHTML=`<span class="colm">col. ${esc(cl.label)}</span>`;
      nodes.push(cr);first=first&&false||first;continue;}
    if((l&&l.t==="v")||(e&&e.t==="v")){                                     // verse pair: hard line breaks, couplet indents, no sentence re-pairing
      const vr=el("div","row rverse"+(first?" first":""));first=false;
      const vcell=(side,b)=>{if(!b||b.raw==null)return `<div class="${side}" lang="${side==="la"?"la":"en"}"></div>`;
        const lines=b.raw.split("\n").map(x=>{
          const m=/^\|\s?(\s*)(.*)$/.exec(x);
          if(!m)return `<div class="vl">${inl(x)}</div>`;
          return `<div class="vl${m[1].length>=2?" ind":""}">${inl(m[2])}</div>`;});
        return `<div class="${side}" lang="${side==="la"?"la":"en"}"><div class="verse">${lines.join("")}</div></div>`;};
      vr.innerHTML=vcell("la",l&&l.t==="v"?l:null)+vcell("en",e&&e.t==="v"?e:null);
      nodes.push(vr);continue;}
    const capOk=first&&e&&e.raw&&e.raw.replace(/\s+/g," ").length>180&&!/^\s*(?:chapter|caput|liber|book|pars|part|quaestio|question|sectio|section)\b/i.test(e.raw);
    const row=el("div","row"+(first?(capOk?" first cap":" first"):""));first=false;
    // CITATION-APPARATUS ROWS (Bossuet QA 2026-07-21): AS prints bank margin citations as dense
    // "(a) Ibid. n. 12. (b) Anonym. Cap. 4. …" chains; paired as reading prose they collide with a
    // stub in the other lane. Detect (≥3 "(x)" cues, short, citation-shaped) → render as a quiet
    // apparatus row instead of body text.
    {const _cit=b=>{if(!b||b.raw==null)return false;const t=b.raw.replace(/\s+/g," ").trim();
       if(!t||t.length>700)return false;
       const cues=(t.match(/\(\s*[a-z]\s*\)/g)||[]).length;
       const seq=(()=>{const L=(t.match(/\(\s*([a-z])\s*\)/g)||[]).map(x=>x.replace(/[^a-z]/g,""));
         if(L.length<3)return false;let n=0;for(let i=1;i<L.length;i++)if(L[i].charCodeAt(0)===L[i-1].charCodeAt(0)+1)n++;
         return n>=L.length-1;})();
       return cues>=3&&!seq&&(t.match(/\./g)||[]).length>=cues&&!/[.?!]\s+[A-ZÀ-Þ][a-zà-ÿ]+\s+[a-zà-ÿ]+\s+[a-zà-ÿ]+\s+[a-zà-ÿ]/.test(t);};
     if((_cit(l)||_cit(e))&&!(l&&e&&l.raw&&e.raw&&Math.min(l.raw.replace(/\s+/g," ").length,e.raw.replace(/\s+/g," ").length)>400)){
       row.classList.add("rcit");
       // citation-only: the paired cell is absent, itself a citation chain, or a stub tail —
       // collapse to a single full-width source row (no gulf, no stub pairing)
       const _short=b=>!b||b.raw==null||b.raw.replace(/\s+/g," ").trim().length<100;
       if(_cit(l)&&(_short(e)||_cit(e)))row.classList.add("conly");
     }}
    // the SCHOLIUM often ends WITHOUT a heading — Scotus resumes with a structural opener
    // ("Respondeo (b)…", "Ad argumenta…"). Those openers are Scotus's moves, never the editors'
    // (who write ABOUT him: "Resolvit…"), so they close the apparatus section.
    if(VIVES_APP&&_EDSEC){
      const _bt=(((l&&l.raw)||(e&&e.raw)||"")+"").replace(/<[^>]+>/g,"").trim();
      if(/^(Respondeo|Dico\s+(?:ergo|quod|igitur)|Ad\s+(?:primum|secundum|tertium|quartum|quintum|sextum|argumenta|rationes|primam|secundam)\b|I\s+answer|I\s+reply|I\s+say\s+(?:then|therefore)|To\s+the\s+(?:first|second|third|fourth|fifth|arguments?)\b)/i.test(_bt))_EDSEC=null;
    }
    if(VIVES_APP&&_EDSEC){row.classList.add("redit");row.dataset.edit=_EDSEC;}   // body of an editors'-apparatus section
    // one row per source paragraph-pair (la∥en stay aligned). BORN-DIGITAL ONLY: their pages arrive
    // as one giant block, so long pairs segment as PAIRED sub-rows (.sp) to keep lanes synced.
    // Facsimile paragraphs are page-image-grounded units — segPair's length-proportional EN cuts land
    // mid-citation ("p. 181", "Spiritus S.") at points that don't correspond, so never sub-split them.
    // 2026-07-20: anchor-calibrated segPair extends to FACSIMILE works too, but only for LONG pairs
    // (>1200ch) where sub-pairing clearly helps — short facsimile paragraphs stay page-image-grounded units.
    const _spEligible=l&&e&&l.t!=="ram"&&e.t!=="ram"&&l.raw!=null&&e.raw!=null&&
      ((DATA&&DATA.has_pages===false&&(l.raw.length>720||e.raw.length>720))||
       (DATA&&DATA.has_pages!==false&&l.raw.length>1200&&e.raw.length>1200));
    const pair=_spEligible?segPair(l.raw,e.raw):null;
    if(pair){
      row.classList.add("seg");
      const K=Math.max(pair.A.length,pair.B.length);let h="";
      for(let j=0;j<K;j++)h+=`<div class="sp"><div class="la" lang="la">${pair.A[j]?segLong(pair.A[j]).map(x=>`<p>${inl(x)}</p>`).join(""):""}</div><div class="en" lang="en">${pair.B[j]?segLong(pair.B[j]).map(x=>`<p>${inl(x)}</p>`).join(""):""}</div></div>`;
      row.innerHTML=h;nodes.push(row);continue;}
    // one row per source paragraph-pair (la∥en stay aligned); long paragraphs segment INSIDE the cell
    // md HEADINGS (owner 2026-08-20, Denzinger/Carthage: "### Original Sin and Grace" was
    // running inline with the prose and colliding with the § section marker). A block whose
    // first line is a markdown heading renders as a real heading, exactly as the TEI path does.
    const _mdHead=b=>{
      const raw=(b&&b.raw!=null)?String(b.raw):"";
      const m=raw.match(/^\s*#{1,6}\s+(.{2,140}?)\s*$/m);
      if(!m||raw.trim().indexOf(m[0].trim())!==0)return null;
      const rest=raw.slice(raw.indexOf(m[0])+m[0].length).trim();
      return {h:m[1].trim(),rest:rest};
    };
    const cell=b=>{
      if(!b)return "";
      if(b.t==="ram")return ramHTML(b.raw);
      const mh=_mdHead(b);
      if(mh)return `<h3 class="csub inflow">${inl(mh.h)}</h3>`+
        (mh.rest?segLong(mh.rest).map(s=>`<p>${inl(s)}</p>`).join(""):"");
      return b.raw!=null?segLong(b.raw).map(s=>`<p>${inl(s)}</p>`).join(""):`<p>${b.h}</p>`;};
    row.innerHTML=`<div class="la" lang="la">${cell(l)}</div><div class="en" lang="en">${cell(e)}</div>`;nodes.push(row);}
  return {nodes,first};
}
// Zotero/Mendeley COinS (ContextObjects in Spans, OpenURL Z39.88): a reference manager scans the page
// for span.Z3988 and reads this title attribute → one-click "save citation" for the work being read.
function coinsOf(D){
  D=D||{};
  const kv=[["ctx_ver","Z39.88-2004"],["rft_val_fmt","info:ofi/fmt:kev:mtx:book"],
    ["rfr_id","info:sid/mereorthodoxy.com"],["rft.genre","book"],
    ["rft.btitle",D.title||""],["rft.title",D.title||""],["rft.au",D.author||""],
    ["rft.pub","The Faith Received"],["rft.language","lat"]];
  if(D.volume)kv.push(["rft.volume",D.volume]);
  if(D.slug)kv.push(["rft_id",location.origin+"/the-faith-received/read/?w="+encodeURIComponent(D.slug)]);
  return "url_ver=Z39.88-2004&"+kv.filter(([k,v])=>v).map(([k,v])=>k+"="+encodeURIComponent(v)).join("&");
}
const app=$("#app");let DATA=null,STRUCT=false,cur=null,pickFolio=()=>{},_tick=false,_navClickT=0,SECMAP=null,_EN_TITLES=null,_navView="outline";
function enHalf(t){t=String(t||"");const i=t.indexOf(" — ");if(i<0)return t;const la=t.slice(i+3).replace(/[^A-Za-z]/g,"");return la&&la===la.toUpperCase()?t.slice(0,i):t;}
function rememberReaderChoice(page,title='',id=null){
  const serial=(window.__readerNavSerial||0)+1;window.__readerNavSerial=serial;
  window.__readerRestoreSerial=(window.__readerRestoreSerial||0)+1;window.__readerPendingPosition=null;window.__readerSuspendedPosition=null;window.__readerNavigationSuspended=false;
  window.__readerChoice={page,title,id,serial};window.__frTgt=page;window.__frUserScrolled=false;document.getElementById('app')?.classList.remove('prelanding');
  if(_arrivalPage!=null&&String(page)!==_arrivalPage)_arrivalPage=null;   // the reader has chosen another place since
  if(!id)followAddress();
  return serial;
}
// A PAGE ADDRESS WRITTEN WITH LEADING ZEROS: an Ask citation opened Vermigli's Defensio at its first page, not at p. 166, because the
// link said #b0166-0 and no block has that id (the page is #b166-0; no work numbers its pages with leading zeros). The address is read
// as the page it means. A Migne "vol:col" id (52:0183A) is not a plain number and stays as it is.
function frPlainBlockId(id){return String(id||'').replace(/^b0+(\d+-\d+)$/,'b$1');}
function frReaderBlockReference(hash){
  let id;try{id=frPlainBlockId(decodeURIComponent(String(hash||'').replace(/^#/,'')));}catch(_){return null;}
  const match=/^b(.+)-(\d+)$/.exec(id);return match?{id,page:match[1],index:match[2]}:null;
}
/* THE COUNCILS ARE CITED BY THE COLUMN (2026-12-26). Mansi's pages are filed by the number of the scan, two printed columns to a page, and
   its contents, its pictures and the text's own ids go by it; every claim, citation, note and index of the library names the printed
   column. #b601-0 in volume 10 opened scan 601 (columns 1169 and 1170); column 601 stands on scan 317. meta.cols says which numbers
   stand on which page: runs of [first number, first page, pages, numbers to a page, 1 where the library names the page of the scan
   itself], in the order to be tried. With it a plain address (#b601-0, ?p=601) is a printed column. A number with a leading zero
   (#b0317-0) or a row of a page (#b317-4) is a page of the scan: so the reader writes its own places, and a reader that knows no
   columns opens them rightly too (frPlainBlockId). The same table stands in page-window.js (mansi-columns.test.cjs holds them together). */
function frColumnTable(T){
  const seen=new Map();
  // every page that bears the number, the one meant first
  const places=n=>{const out=[];for(const [c,p,k,s,own] of T)if(n>=c&&n<c+k*s){const page=p+Math.floor((n-c)/s);if(!out.some(x=>x.page===page))out.push({page,own:!!own});}return out;};
  // a column whose mark is wanting stands on the page of the nearest one below it
  const below=n=>{let end=0,page=null;for(const [c,p,k,s,own] of T){const last=c+k*s-1;if(!own&&last<n&&last>end){end=last;page=p+k-1;}}return page;};
  const columns=pg=>{const n=Number(pg);if(!seen.has(n)){const set=new Set();for(const [c,p,k,s,own] of T)if(!own&&n>=p&&n<p+k)for(let i=0;i<s;i++)set.add(c+(n-p)*s+i);seen.set(n,[...set].sort((a,b)=>a-b));}return seen.get(n);};
  // "601", "col. 601", "cols. 601-602": the page of that column; "0317", "p. 317": that page of the scan
  const page=v=>{const s=String(v??'').trim(),scan=/^(?:0+|p(?:age|p?\.)?\s*)0*(\d+)$/i.exec(s);if(scan)return Number(scan[1]);
    const m=/^(?:cols?\.?\s*)?(\d+)(?:\s*[-\u2013]\s*\d+)?$/i.exec(s);if(!m)return null;
    const at=places(Number(m[1]));return at.length?at[0].page:below(Number(m[1]));};
  // the numbers the library's data can file a page under
  const keys=pg=>{const n=Number(pg),c=columns(n).map(String);return !c.length||T.some(([,p,k,,own])=>own&&n>=p&&n<p+k)?[...c,String(n)]:c;};
  const label=pg=>{const c=columns(pg);return !c.length?'p. '+Number(pg):c.length===1?'col. '+c[0]:'cols. '+(c[c.length-1]-c[0]===c.length-1?c[0]+'\u2013'+c[c.length-1]:c.join(', '));};
  const last=()=>{let end=null,at=-1;for(const [c,p,k,s,own] of T)if(!own&&p+k-1>at){at=p+k-1;end=c+k*s-1;}return end;};
  return {places,columns,page,keys,label,last};
}
window.FRColumns=(()=>{
  let T=null,slug='',arrived=null,asked=null;
  const IS=window.frIS||(x=>x);
  const plain=v=>/^[1-9]\d*$/.test(String(v??''));
  const own=pg=>T&&plain(pg)?'0'+pg:String(pg);
  const row=id=>T?String(id).replace(/^b([1-9]\d*-\d+)$/,'b0$1'):String(id);
  const work=url=>IS(url.searchParams.get('w'))||IS(url.searchParams.get('ws'))||'';
  const mine=url=>url.origin===location.origin&&work(url)===slug;
  // an address of this work as the reader writes it: its own page numbers with a leading zero
  function written(u){
    if(!T||u==null)return u;
    try{const url=new URL(u,location.href);if(!mine(url))return u;
      if(url.hash.length>1)url.hash=row(url.hash.slice(1));if(plain(url.searchParams.get('p')))url.searchParams.set('p',own(url.searchParams.get('p')));return url.href;
    }catch(_){return u;}}
  // an address that comes from the library: a plain number is the printed column
  function address(u){
    if(!T)return u;
    try{const url=new URL(u,location.href);if(!mine(url))return u;
      const n=url.hash.length>1?(/^#b([1-9]\d*)-0$/.exec(url.hash)||[])[1]:url.searchParams.get('p'),page=n?T.page(n):null;
      if(page!=null){asked={n:String(n),page:String(page)};url.searchParams.delete('p');url.hash='b0'+page+'-0';}
      return written(url);
    }catch(_){return u;}}
  // the work's columns are known as soon as its meta.json is read (loadWork), before a page is chosen or drawn
  function land(cols,of){
    if(T||!Array.isArray(cols)||!cols.length)return;
    T=frColumnTable(cols);slug=of;
    for(const f of ['replaceState','pushState']){const write=history[f].bind(history);history[f]=(state,title,url)=>url==null?write(state,title):write(state,title,written(url));}
    const to=address(location.href);arrived=asked;if(to!==location.href)history.replaceState(history.state,'',to);
    const ref=frReaderBlockReference(location.hash);if(ref&&window.__frInitialReference)window.__frInitialReference=ref.page;}
  return {on:()=>!!T,own,row,written,address,land,
    landed:v=>T&&arrived&&arrived.n===String(v)?arrived.page:String(v),
    page:v=>T?T.page(v):v,columns:pg=>T?T.columns(pg):[],keys:pg=>T?T.keys(pg):[String(pg)],label:pg=>T?T.label(pg):'p. '+pg,last:()=>T?T.last():null,
    short:pg=>T?String(T.columns(pg)[0]??'p. '+pg):String(pg)};
})();
function captureReaderPosition(rebuild){
  if(window.__readerNavigationSuspended&&window.__readerSuspendedPosition)return {...window.__readerSuspendedPosition};
  if(window.__readerPendingPosition?.serial===(window.__readerNavSerial||0))return {...window.__readerPendingPosition};
  const sc=document.getElementById('scroll'),reading=document.getElementById('reading');if(!sc||!reading)return null;
  const base=sc.getBoundingClientRect().top,choice=window.__readerChoice;
  // A reader still at the very top of a volume nobody pointed anywhere in stays at the top through a rebuild (rebuild=true: TEI
  // hydration, the late shards). Anchoring to the first body row instead re-pins that row at its old offset whenever the
  // content above it changes height, which carried a bare link down past the title and front matter (report #42).
  if(rebuild&&!choice&&!window.__frUserScrolled&&window.__frTgt==null&&!window.__frInitialReference&&!location.hash&&sc.scrollTop<=2)return {top:true,page:cur,title:'',choice:false,id:null,offset:null,serial:window.__readerNavSerial||0};
  if(choice?.id)return {page:choice.page,title:choice.title||'',choice:true,id:choice.id,...(choice.focusId?{focusId:choice.focusId}:{}),...(choice.sourcePath?{sourcePath:choice.sourcePath,sourceText:choice.sourceText,sourceKey:choice.sourceKey||''}:{}),...(choice.at?{at:choice.at}:{}),anchor:true,offset:null,serial:choice.serial};
  const anchor=Array.from(reading.querySelectorAll('.row[id]:not(.rapp),.pganchor')).find(node=>{const r=node.getBoundingClientRect();return node.getClientRects().length&&r.bottom>base+16;});
  let page=anchor?.closest('.folio')?.dataset.page||anchor?.dataset.page||cur;
  const requested=choice?.page??(!window.__frUserScrolled?window.__frTgt:null);
  if(requested!=null)page=requested;
  if(page==null)return null;
  const samePage=String(anchor?.closest('.folio')?.dataset.page||anchor?.dataset.page)===String(page);
  return {page,title:choice?.title||'',choice:!!choice,id:!choice&&samePage?anchor?.id:null,offset:!choice&&samePage?anchor.getBoundingClientRect().top-base:null,serial:window.__readerNavSerial||0};
}
const frSourceHeadingCache={tei:null,paths:new Map()};
function frSourceHeadingFold(value){return String(value||'').normalize('NFKC').replace(/<[^>]*>/g,'').replace(/[^\p{L}\p{N}]/gu,'').toLowerCase();}
function frSourceHeadingRecord(path,title='',sourceKey=''){
  if(!/^\d+(?:\.\d+)*$/.test(String(path))||DATA?.nav_source_version!=='eebo-path-v1')return null;
  const tei=typeof TEI_PAGES==='undefined'?null:TEI_PAGES;if(!tei)return null;
  if(frSourceHeadingCache.tei!==tei){
    const paths=new Map(),references=new Map((DATA?.pages||[]).map(p=>[String(p.n).replace(/^0+(?=\d+$)/,''),String(p.n)]));
    if(window.FRSourceOutline?.targetRecords){
      for(const record of window.FRSourceOutline.targetRecords(DATA,tei)){if(!paths.has(record.path))paths.set(record.path,[]);paths.get(record.path).push(record);}
    }else{
    for(const [page,nodes]of Object.entries(tei.en||{})){
      const walk=node=>{if(node.nodeType!==1)return;const source=node.getAttribute?.('data-source-path');
        if(node.localName==='head'&&source){const item={page:references.get(String(page).replace(/^0+(?=\d+$)/,''))||String(page),text:node.textContent||''};item.key=window.FRSourceOutline?.targetKey(item.page,item.text)||'';if(!paths.has(source))paths.set(source,[]);paths.get(source).push(item);}
        for(const child of node.childNodes||[])walk(child);};for(const node of nodes||[])walk(node);
    }
    }
    frSourceHeadingCache.tei=tei;frSourceHeadingCache.paths=paths;
  }
  const rows=frSourceHeadingCache.paths.get(String(path))||[],wanted=frSourceHeadingFold(title);
  if(sourceKey){const exact=rows.filter(row=>row.key===sourceKey&&!row.ambiguous);return exact.length===1?exact[0]:null;}
  // The canonical path identifies the division even when the display outline expands
  // a short heading ("Part") or gives a shared Question 26/27 heading two entries.
  const primary=rows.filter(row=>row.primary&&!row.ambiguous);
  return primary.find(row=>frSourceHeadingFold(row.text)===wanted)||rows.find(row=>!row.ambiguous&&frSourceHeadingFold(row.text)===wanted)||(primary.length===1?primary[0]:rows.length===1&&!rows[0].ambiguous?rows[0]:null)||null;
}
function frResolveSourceHeading(position){
  const record=frSourceHeadingRecord(position.sourcePath,position.sourceText,position.sourceKey);if(!record)return null;
  position.page=record.page;window.__ensurePage?.(record.page);
  const wantedKey=position.sourceKey||record.key;
  const wanted=frSourceHeadingFold(record.text),rows=Array.from(document.querySelectorAll('#reading .rhead[data-source-path],#reading [data-source-heading]')).filter(row=>(row.dataset.sourcePath===position.sourcePath||String(row.dataset.sourcePaths||'').split(' ').includes(position.sourcePath))&&(!wantedKey||String(row.dataset.sourceKeys||row.dataset.sourceKey||'').split(' ').includes(wantedKey))&&row.isConnected&&row.getClientRects().length);
  const text=row=>frSourceHeadingFold(row.querySelector('.hen')?.textContent||row.querySelector('.hla')?.textContent||row.textContent);
  return rows.find(row=>text(row)===wanted)||rows.find(row=>text(row).includes(wanted)&&wanted.length>=1)||(rows.length===1?rows[0]:null)||null;
}
// A PAGE THAT OPENS WITH A HEADING LANDS ON THE HEADING (10-28, reader report on Polanus, Syntagma I ch. XIX "not set in a heading
// box"): b<page>-0 is the page's first TEXT row and heading rows carry no id, so a contents click or ?p= arrival put the row under
// the heading at the masthead line and the chapter's heading box sat just out of view. Walk back over the heading rows directly
// above it in the same folio and land on the first of them.
function frPageOpeningHead(row,id){
  if(frReaderBlockReference(id)?.index!=='0')return null;
  let first=null;
  for(let node=row.previousElementSibling;node;node=node.previousElementSibling){
    if(!node.classList?.contains('row'))continue;
    if(!node.classList.contains('rhead'))break;
    if(node.getClientRects().length)first=node;
  }
  return first;
}
function frResolveReaderAnchor(position){
  if(position.sourcePath)return frResolveSourceHeading(position);
  if(position.at&&position.page!=null&&window.__readerBuilt){const h=frHeadingIn(frFolioOf(position.page),position.at);if(h&&h.isConnected&&h.getClientRects().length)return h;}
  const opening=position.page==null?null:(window.FRMigneNavigation?.openingKey(DATA,position.page)??position.page);
  if(opening!=null)window.__ensurePage?.(opening);
  const visible=node=>{if(node?.closest?.('.frontmatter'))document.getElementById('app')?.classList.add('show-fm');return node?.isConnected&&node.getClientRects().length?node:null;};
  // A search occurrence is temporary UI; keep its canonical body ID as the saved location.
  if(position.focusId)return visible(document.getElementById(position.focusId));
  const exact=visible(document.getElementById(position.id));if(exact)return frPageOpeningHead(exact,position.id)||exact;
  const block=frReaderBlockReference(position.id);
  if(!block||block.index!=='0'||!window.__readerBuilt)return null;
  return Array.from(document.querySelectorAll('#reading .pganchor')).filter(node=>String(node.dataset.page)===block.page).map(visible).find(Boolean)
    ||visible(document.getElementById('b'+block.page+'-1'))
    ||Array.from(document.querySelectorAll('#reading .folio:not(.rolled)')).filter(node=>String(node.dataset.page)===block.page).map(visible).find(Boolean)
    ||(String(opening)!==block.page?Array.from(document.querySelectorAll('#reading .folio:not(.rolled)')).filter(node=>String(node.dataset.page)===String(opening)).map(visible).find(Boolean):null)||null;
}
function frReaderNavigationLanded(position){
  if(window.__readerLandedSerial===position.serial)return;window.__readerLandedSerial=position.serial;
  if(typeof CustomEvent==='function'&&window.dispatchEvent)window.dispatchEvent(new CustomEvent('fr-reader-navigation',{detail:{state:'landed',url:location.href,id:position.id||null,page:position.page==null?null:String(position.page),serial:position.serial}}));
}
function restoreReaderPosition(position){
  if(!position||window.__readerNavigationSuspended)return;
  if(position.top){
    // Hold the top until the rebuilt column has settled, and let go the moment the reader reaches for the page.
    const sc=document.getElementById('scroll');if(!sc)return;
    let n=0,moved=false;const stop=()=>{moved=true;};
    const evs=['wheel','touchstart','keydown','mousedown'];evs.forEach(t=>addEventListener(t,stop,{capture:true,passive:true}));
    const hold=()=>{
      if(moved||window.__frUserScrolled||window.__readerChoice||(window.__readerNavSerial||0)!==position.serial||++n>12){evs.forEach(t=>removeEventListener(t,stop,true));return;}
      if(sc.scrollTop>2)sc.scrollTop=0;
      setTimeout(hold,150);
    };
    requestAnimationFrame(hold);return;
  }
  const pending={...position};window.__readerPendingPosition=pending;
  const restore=(window.__readerRestoreSerial||0)+1;window.__readerRestoreSerial=restore;
  let attempts=0,stable=0,offset=position.offset,placed=false;
  const finish=()=>{if(window.__readerPendingPosition===pending)window.__readerPendingPosition=null;};
  const settle=()=>{
    if(restore!==window.__readerRestoreSerial||(window.__readerNavSerial||0)!==position.serial||window.__readerNavigationSuspended||++attempts>(position.anchor?250:40)){finish();return;}
    const sc=document.getElementById('scroll');if(!sc){setTimeout(settle,120);return;}
    // Hidden source frames have no usable geometry. Their parent explicitly resumes the snapshot.
    if(sc.getClientRects&&!sc.getClientRects().length){setTimeout(settle,120);return;}
    let target=position.anchor?frResolveReaderAnchor(position):position.id&&document.getElementById(position.id);
    if(!position.anchor&&!target?.isConnected)target=jump(position.page,position.title);
    if(!target&&position.page!=null&&DATA?.__loadRest)DATA.__loadRest().catch(()=>{});
    if(target){
      if(position.anchor&&!placed){window.__frPlaceReaderAnchor(target,(position.sourcePath||position.at)?{block:'start'}:{});placed=true;target.classList.add('anchor-flash');setTimeout(()=>target.classList.remove('anchor-flash'),2300);document.getElementById('app')?.classList.remove('prelanding');}
      const delta=target.getBoundingClientRect().top-sc.getBoundingClientRect().top;
      // The mobile masthead can grow after fonts load. Keep source-heading arrivals
      // below its current bottom instead of freezing the initial desktop-sized gap.
      const header=(position.sourcePath||target.classList?.contains('pganchor')||frReaderBlockReference(position.id)?.index==='0')&&document.querySelector?.('.ph');
      if(header)offset=Math.max(14,header.getBoundingClientRect().bottom-sc.getBoundingClientRect().top+14);
      if(offset==null)offset=delta;
      const drift=delta-offset;if(Math.abs(drift)>2){sc.scrollTop+=drift;stable=0;}else stable++;
      const pg=DATA?.pages.find(p=>String(p.n)===String(position.page));
      if(pg){window.__folioLock=Date.now()+400;setFolio(pg);}
      if(position.anchor)frReaderNavigationLanded(position);
      if(window.__readerBuilt&&stable>=3){finish();return;}
    }
    setTimeout(settle,120);
  };
  requestAnimationFrame(settle);
}
function cancelReaderNavigation(suspend=false){
  const saved=suspend?captureReaderPosition():null;
  window.__readerNavSerial=(window.__readerNavSerial||0)+1;window.__readerRestoreSerial=(window.__readerRestoreSerial||0)+1;
  window.__readerChoice=null;window.__readerPendingPosition=null;window.__frUserScrolled=true;
  window.__readerNavigationSuspended=suspend;window.__readerSuspendedPosition=saved;
  document.getElementById('app')?.classList.remove('prelanding');
}
window.__frCaptureReaderPosition=()=>{
  const position=captureReaderPosition();if(!position?.focusId)return position;
  const saved={...position};delete saved.focusId;
  const row=document.getElementById(saved.id),sc=document.getElementById('scroll');
  if(row?.isConnected&&row.getClientRects().length&&sc){saved.anchor=false;saved.choice=false;saved.offset=row.getBoundingClientRect().top-sc.getBoundingClientRect().top;}
  return saved;
};
window.__frCancelReaderNavigation=()=>cancelReaderNavigation(true);
window.__frRestoreReaderPosition=position=>{
  if(!position)return false;
  const serial=rememberReaderChoice(position.page,position.title||'',position.anchor?position.id:null);
  if(position.focusId&&window.__readerChoice)window.__readerChoice.focusId=position.focusId;
  if(position.sourcePath&&window.__readerChoice){window.__readerChoice.sourcePath=position.sourcePath;window.__readerChoice.sourceText=position.sourceText;window.__readerChoice.sourceKey=position.sourceKey||'';}
  if(!position.choice&&!position.anchor){window.__readerChoice=null;window.__frUserScrolled=true;}
  restoreReaderPosition({...position,serial});return true;
};
window.__frNavigateReaderAnchor=href=>{
  try{
    const target=new URL(window.FRColumns?.address(href)??href,location.href),here=new URL(location.href);
    if(target.origin!==here.origin)return false;
    const work=url=>(window.frIS||function(x){return x;})(url.searchParams.get('w'))||(window.frIS||function(x){return x;})(url.searchParams.get('ws'))||(/^\/read\/([^/]+?)(?:\.html)?$/.exec(url.pathname)||[])[1]||'';
    const currentWork=work(here)||window.__FR_SLUG__||DATA?.slug||'',targetWork=work(target);
    if(/^pld-\d+$/.test(currentWork)&&(target.searchParams.get('pldpart')||'all')!==(here.searchParams.get('pldpart')||'all'))return false;
    // the reader may be mounted under a route prefix (MereO: /the-faith-received/read/) — a citation to the SAME page is
    // always ours; the bare /read shapes stay for cross-page doors (owner 2026-09-11 'fix it for mereo': ?p=&hl= never landed)
    const samePage=target.pathname.replace(/\/+$/,'')===here.pathname.replace(/\/+$/,'');
    if(!(samePage||/^\/read(?:\.html|\/[^/]+)?$/.test(target.pathname))||!targetWork||![currentWork,DATA?.slug].filter(Boolean).includes(targetWork))return false;
    // A citation can omit the current lane/view settings; an explicit change still needs navigation.
    for(const [key,value]of target.searchParams)if(!['w','ws','p','section','heading','at'].includes(key)&&here.searchParams.get(key)!==value)return false;
    let id;try{id=frPlainBlockId(decodeURIComponent(target.hash.slice(1)));}catch(_){return false;}
    const sourcePath=target.searchParams.get('section'),sourceKey=target.searchParams.get('heading')||'',at=String(target.searchParams.get('at')||'').slice(0,240);
    if(sourceKey&&!sourcePath)return false;
    const sourceRow=sourcePath?readerDisplayOutline().find(row=>row.navSourcePath===sourcePath&&(!sourceKey||row.navSourceKey===sourceKey)):null;
    const sourceText=sourceRow?.navSourceText||'',source=sourcePath?frSourceHeadingRecord(sourcePath,sourceText,sourceKey):null;
    // Baxter's verified Front Matter label precedes the first page marker, so it has
    // no rendered heading. Its contents entry opens the preserved first page.
    const explicitStart=sourceRow&&DATA?.nav_source_version==='eebo-path-v1'&&DATA?.eebo_source_outline?.some(row=>row.path===sourcePath&&row.beforeFirstPage)&&(sourceRow.navPageStart==null||String(sourceRow.navPageStart)===String(DATA.pages?.[0]?.n));
    const baxterStart=DATA?.slug==='eebo-34087'&&DATA.nav_source_version==='eebo-path-v1'&&sourcePath==='0'&&sourceRow?.title==='Front Matter';
    const sourceStart=!source&&!sourceKey&&(explicitStart||baxterStart)?DATA.pages?.[0]?.n:null;
    if(sourcePath&&!source&&sourceStart==null)return false;
    const reference=frReaderBlockReference(target.hash),page=source?.page||(sourceStart==null?null:String(sourceStart))||reference?.page||(!id?target.searchParams.get('p'):null);
    if(source||sourceStart!=null||!id&&page)id='b'+page+'-0';if(!id)return false;
    const serial=rememberReaderChoice(page,sourceRow?.title||at,id);if(at&&!source)window.__readerChoice.at=at;
    if(source){here.searchParams.set('section',sourcePath);here.searchParams.set('p',page);if(sourceKey)here.searchParams.set('heading',sourceKey);else here.searchParams.delete('heading');window.__readerChoice.sourcePath=sourcePath;window.__readerChoice.sourceText=sourceText;window.__readerChoice.sourceKey=sourceKey;}
    else{here.searchParams.delete('p');here.searchParams.delete('section');here.searchParams.delete('heading');}
    if(at&&!source)here.searchParams.set('at',at);else here.searchParams.delete('at');here.hash=id;history.replaceState(history.state,'',here);
    restoreReaderPosition({page,title:sourceRow?.title||at,choice:true,id,...(source?{sourcePath,sourceText,sourceKey}:{}),...(at&&!source?{at}:{}),anchor:true,offset:null,serial});return true;
  }catch(_){return false;}
};
// Real reading movement wins over arrival targets and late hydration corrections.
(function(){const cancel=e=>{const sc=document.getElementById('scroll');if(!sc?.contains(e.target))return;cancelReaderNavigation();};
  document.addEventListener('wheel',cancel,{capture:true,passive:true});document.addEventListener('touchmove',cancel,{capture:true,passive:true});
  // dragging the scroll bar is reading movement too: the press lands on the scroller itself, right of its content
  document.addEventListener('mousedown',e=>{const sc=document.getElementById('scroll');if(sc&&e.target===sc&&e.offsetX>=sc.clientWidth)cancel(e);},true);
  document.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key)&&!e.target.closest('input,textarea,select,[contenteditable]'))cancel(e);},true);
})();
// Citation and research anchors may resolve to a merged Flow row spanning several pages. Start
// a row that is taller than the available reading viewport so its cited opening is visible;
// center short passages for a comfortable reading position. The row scroll margin above clears
// the fixed masthead, and the helper is shared with deferred read-tools.js navigation.
function frAnchorBlock(target){
  if(target?.classList?.contains('pganchor'))return 'start';
  const sc=document.getElementById('scroll'),view=(sc&&sc.clientHeight)||window.innerHeight||0;
  const height=target?.getBoundingClientRect?.().height||0;
  return height>Math.max(240,view-24)?'start':'center';
}
window.__frPlaceReaderAnchor=(target,opts={})=>{
  if(!target)return null;
  const block=opts.block||frAnchorBlock(target);
  target.scrollIntoView({block,behavior:opts.behavior||'instant'});
  if(block==='start'){
    const sc=document.getElementById('scroll'),header=document.querySelector?.('.ph');
    if(sc?.contains(target)&&header){const top=Math.max(sc.getBoundingClientRect().top,header.getBoundingClientRect().bottom)+12;sc.scrollTop+=target.getBoundingClientRect().top-top;}
  }
  return block;
};
window.__frAnchorBlock=frAnchorBlock;
function jump(p,ttl){
  const requested=p;p=window.FRMigneNavigation?.openingKey(DATA,p)??p;
  // WINDOWED RENDERING (owner 2026-08-20, Baxter "A Safe Religion" on mobile: inline TOC
  // links did nothing): the target folio may still be a placeholder — hydrate it, and its
  // neighbours, BEFORE looking for it. No-op on small works.
  try{if(window.__ensurePage)window.__ensurePage(p);}catch(e){}
  let t=$("#reading").querySelector(`.folio[data-page="${p}"]`);
  if(String(requested)!==String(p)){const inline=$("#reading").querySelector(`.pganchor.an-en[data-page="${requested}"],.pganchor[data-page="${requested}"]`);if(inline?.getClientRects().length)t=inline;}
  // reading-edition merge can leave a folio empty (its body ran on from the previous page) —
  // the inline page anchor is then the true position of the page start
  if(t&&!t.getBoundingClientRect().height){const a=$("#reading").querySelector(`.pganchor.an-en[data-page="${p}"],.pganchor[data-page="${p}"]`);if(a)t=a;}
  if(!t)return null;
  if(t.classList.contains("frontmatter"))app.classList.add("show-fm");const m=t.previousElementSibling;
  // prefer the page's fmark header — but only when VISIBLE: confession works (.app.flow) hide all
  // fmarks, and scrollIntoView on a display:none node is a silent no-op (TOC clicks dead on all
  // 127 confessions — owner 2026-07-22, Tetrapolitan)
  let tgt=(m&&m.classList.contains("fmark")&&m.getClientRects().length)?m:t;
  // in-page section targeting (owner 2026-07-28, Zanchi: "click Book 2 → header not visible"):
  // when the clicked TOC title matches a heading row INSIDE the page, land on the heading itself —
  // the section often starts mid-page and the page top shows the previous section's tail.
  const hit=frHeadingIn(t,ttl);if(hit)tgt=hit;
  // a contents entry with no heading or line of its own, on a page that opens inside a paragraph carried over from the page before
  // (owner 2026-11-24, Voetius's oration: Jurisprudence opened on p. 16's last lines, Politics on p. 20): the page's own mark in that
  // paragraph is its start, the place the entry's link already lands. Contents clicks only (a title is given); the rule and its
  // guards are reader-navigation.js pageStart.
  else if(ttl&&t.classList.contains("folio")){const own=window.FRReaderNavigation?.pageStart?.(t,$("#reading").querySelectorAll(`.pganchor[data-page="${p}"]`));if(own)tgt=own;}
  window.__frPlaceReaderAnchor(tgt,{block:"start"});window.__frJumpEl=tgt;return tgt;}  // page starts at "pg. N", clear of the masthead (scroll-margin-top)
// THE HEADING A TITLE NAMES INSIDE ONE DRAWN PAGE (contents clicks, and since 2026-10-20 the ?at= arrival: the commentary decks,
// the set indexes and the citations open the reader on the heading itself, not on its page's top). The outline's own match first,
// then the heading rows, then the rows' opening words, scored by the title's words.
function frHeadingIn(t,ttl){
  if(!t||!ttl)return null;
  // A CHAPTER BY ITS NUMBER (2026-10-31, owner on Hebrews 12: "i click hebrews 12, and cocejius goes to the middle"): ?at=ch:12 from
  // the Scripture pages' chapter links lands on the heading row that prints chapter 12 ("CHAP. XII.", "CAPUT XII.", "Chapter 12", the
  // old IIII for four), its number matched whole, so chapter XI never takes XII's link; none on the page, the page's top as before
  {const cm=/^ch:(\d{1,3})$/.exec(String(ttl).trim());
    if(cm){const n=+cm[1];let r="",x=n;for(const [v,s] of [[100,"C"],[90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]])while(x>=v){r+=s;x-=v;}
      const nums=[...new Set([String(n),r,r.replace(/IV/g,"IIII").replace(/IX/g,"VIIII")])];
      const rx=new RegExp("^\\W*(?:chap(?:ter|itre)?|cap(?:ut|itulum)?|kap(?:itel)?)\\.?\\s+(?:"+nums.join("|")+")(?![A-Za-z0-9])","i");
      // an in-flow head (inside a row of running text, as on an English-only TEI page drawn as one row) is the place itself, not its row
      for(const h of t.querySelectorAll(".csub")){if(!h.getClientRects().length)continue;if(rx.test((h.textContent||"").trim()))return h.classList.contains("inflow")?h:(h.closest(".row")||h);}
      return null;}}
  const exact=window.FRReaderNavigation?.exactHeading(DATA,t,ttl)||(/^pld-/.test(DATA?.slug||'')?window.FRPldReading?.renderedHeading(t,ttl):null);
  if(exact)return exact.classList?.contains('reader-inline-target')?exact:(exact.closest(".row")||exact);
  {const _n=s=>String(s||"").toLowerCase().replace(/<[^>]+>/g,"").replace(/[^a-z0-9]+/g," ").trim();
    // strip the "Q. 1 — " / "Article 2 — " label so the subject words drive the match
    const nt=_n(String(ttl).replace(/^[^—]{0,16}—\s*/,""));
    if(nt.length>=6){let best=null,bs=0;
      const a=nt.split(" ").filter(w=>w.length>2);
      const score=(txt,stem)=>{const ht=_n(txt);if(!ht)return 0;
        // a long word may end otherwise in the page's own language ("Distinction III" over a "Distinctio III" head): in a heading
        // only, and at a word's start, so "against" never takes a body row's "again" (MereO, 2026-10-22)
        const has=w=>stem&&w.length>7?(" "+ht).includes(" "+w.slice(0,-2)):ht.includes(w);
        const hit=a.length?a.filter(has).length/a.length:0;
        const pref=(ht.startsWith(nt.slice(0,18))||nt.startsWith(ht.slice(0,18)))?1:0;
        return Math.max(hit,pref);};
      t.querySelectorAll(".row.rhead .csub").forEach(h=>{if(!h.getClientRects().length)return;
        const sc=score(h.textContent,true);if(sc>bs){bs=sc;best=h;}});
      // headings often don't carry the subject (born-digital: "Q. 1 — Whether uti…" starts as BODY
      // text under a bare "Quaestio I." head, Bonaventure 2026-07-28) — also match each row's
      // opening text and land on the best row.
      if(bs<0.6)t.querySelectorAll(".row:not(.rhead)").forEach(r=>{if(!r.getClientRects().length)return;
        const sc=score((r.textContent||"").slice(0,260));if(sc>bs){bs=sc;best=r;}});
      if(best&&bs>=0.6)return best.closest(".row")||best;}}
  return null;}
// the drawn page a reference names (a Migne column resolves to its opening), for a heading search inside it
function frFolioOf(page){
  const p=window.FRMigneNavigation?.openingKey(DATA,page)??page;
  return document.querySelector('#reading .folio[data-page="'+CSS.escape(String(p))+'"]');}
// ---- canonical locators ----
// Scanned works cite by PRINTED PAGE ("p. N"). Born-digital (SCTA) works have no page image,
// so they're cited by their place in the spine — the scholastic locator (lib./dist./q./art./
// ch.) parsed from the nearest structure heading, e.g. "d. 1, q. 2, a. 2".
function spineLoc(title){
  if(!title)return null;const t=String(title).split("·")[0];
  const pats=[[/\b(?:Liber|Lib|Book)\.?\s+([IVXLCDM\d]+)/i,"lib. "],[/\b(?:Distinctio|Dist)\.?\s+([IVXLCDM\d]+)/i,"d. "],
    [/\b(?:Pars)\s+([IVXLCDM\d]+)/i,"pars "],[/\b(?:Disputatio|Disp)\.?\s+([IVXLCDM\d]+)/i,"disp. "],
    [/\b(?:Quaestio|Quaest|Question|Q)\.?\s+([IVXLCDM\d]+)/i,"q. "],[/\b(?:Articulus|Art|Article)\.?\s+([IVXLCDM\d]+)/i,"a. "],
    [/\b(?:Caput|Cap|Chapter|Ch)\.?\s+([IVXLCDM\d]+)/i,"ch. "],[/\b(?:Sectio|Sect|Section)\.?\s+([IVXLCDM\d]+)/i,"sect. "],
    [/\b(?:Thesis)\s+([IVXLCDM\d]+)/i,"th. "]];
  const out=[];for(const[re,lab]of pats){const m=t.match(re);if(m)out.push(lab+m[1]);}
  return out.length?out.join(", "):null;
}
let _structSorted=null,_pageByN=null;
// Navigation/display consumers share the reader-navigation repair registry. DATA.structure remains
// the canonical source for SECMAP and body assembly; this helper is only for derived display views.
function readerDisplayPageAttr(node,pages){
  const raw=String(node?.page??"").trim(),first=String(pages?.[0]?.n??1).trim()||"1";
  if(!raw)return first;
  const value=Number(raw),floor=Number(first);
  // Numeric page numbers retain the existing front-page lower bound. Compound identifiers
  // (for example "52:0183A") are source IDs and must remain strings throughout navigation.
  return Number.isFinite(value)?String(Math.max(value,Number.isFinite(floor)?floor:1)):raw;
}
function readerDisplayAttribute(value){
  return String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
function readerDisplayOutline(){
  const source=DATA?.structure||[],reviewed=window.FRReaderNavigation?.outline(DATA)||source;
  if(reviewed!==source)return reviewed;
  return window.FRSourceOutline?.outline(DATA,typeof TEI_PAGES==='undefined'?null:TEI_PAGES)||source;
}
function readerOutlineHref(row){
  const url=new URL(location.href);url.searchParams.delete('section');url.searchParams.delete('heading');
  {const page=window.FRColumns?.own(row.page)??String(row.page);url.searchParams.set('p',page);url.hash='b'+page+'-0';}
  if(row.navSourcePath){url.searchParams.set('section',row.navSourcePath);if(row.navSourceKey)url.searchParams.set('heading',row.navSourceKey);}
  return url.href;
}
// THE SERIES, SAID IN FULL (owner 2026-09-25, a Mere Orthodoxy reader: "which tutorial should I read to understand how the 'PL'
// system works? … it seems to be located inside another Volume called PL 158"): Migne's volumes are named, explained on hover,
// and cited by column.
const SERIES={PL:{name:'Patrologia Latina',note:"Migne's Patrologia Latina (Paris, 1844–55): 221 volumes of the Latin Fathers. A volume gathers the writings of one or several authors, and the numbers in the margin are its columns"},
  PG:{name:'Patrologia Graeca',note:"Migne's Patrologia Graeca (Paris, 1857–66): 161 volumes of the Greek Fathers, printed with a facing Latin translation; the numbers in the margin are its columns"},
  PO:{name:'Patrologia Orientalis',note:'Patrologia Orientalis (Paris, 1904–): the Eastern Fathers in Syriac, Coptic, Arabic, Armenian, Ethiopic and Georgian, each with a translation; it is cited by page'}};
// A Migne volume's page on its shelf: the room's volume view on mereorthodoxy.com, the library's volume browser on the corpus site.
function frShelfVolumeHref(se){
  if(!se||!se.vol)return '';
  if(location.pathname.indexOf('/the-faith-received/')===0){
    const room={PL:'patrologia-latina',PG:'patrologia-graeca',PO:'patrologia-orientalis'}[se.key];if(!room)return '';
    return '/the-faith-received/'+room+'/'+(se.key==='PO'?'?view=tome&tome=':'?view=volume&vol=')+encodeURIComponent(se.vol);}
  const shelf={PL:'Latin Fathers',PG:'Greek Fathers',PO:'Eastern Fathers'}[se.key];if(!shelf||!DATA||!DATA.volume)return '';
  return '/?shelf='+encodeURIComponent(shelf)+'&by=volume&vol='+encodeURIComponent(String(DATA.volume).trim())+'#shelfworks';
}
function seriesOf(v){const m=/^\s*(PL|PG|PO)(?:\s+Tome)?\s*(\d+)/i.exec(String(v||''));if(!m)return null;const k=m[1].toUpperCase();return {key:k,vol:m[2],...SERIES[k],label:SERIES[k].name+' ('+k+') '+m[2]};}
// A PAGE'S PRINTED NUMBER (2026-10-25): a book whose paginations restart gives the k-th repeat of a number the id 100000*k+n
// (loadEeboCanon); page_labels keeps the printed number, said here with its pagination. Other pages: "p. n" as before.
function pageSay(n){if(window.FRColumns?.on())return window.FRColumns.label(n);const L=DATA&&DATA.page_labels&&DATA.page_labels[n];if(!L)return "p. "+n;
  const k=Number(L.k)||2,o=(k%10===1&&k%100!==11)?"st":(k%10===2&&k%100!==12)?"nd":(k%10===3&&k%100!==13)?"rd":"th";
  return "p. "+L.n+" ("+k+o+" pagination)";}
function locOf(n){
  if(typeof INDEX_PAGES!=='undefined'&&(INDEX_PAGES?.has(n)||INDEX_PAGES?.has(String(n))))return 'Index · '+(window.FRColumns?.on()?window.FRColumns.label(n):(DATA?.has_pages?'p. ':'§ ')+n);
  if(window.FRColumns?.on()&&/^\d+$/.test(String(n)))return window.FRColumns.label(n);
  if(n==='editorial')return 'Editorial notes';
  if(DATA?.pld_source_view?.combined&&DATA.pld_source_view.hasColumns===false)return 'Section '+n;
  if(DATA?.pld_source_view?.notes)return DATA.pld_source_view.columnNotes?'Editorial notes, col. '+n:'Notes, section '+n;
  const corrected=window.FRReaderNavigation?.locator(DATA,n);if(corrected)return corrected;
  const pgPlace=window.FRPgParallel?.location(DATA,n);if(pgPlace)return pgPlace;
  // UNVERIFIED COLUMNS SAY SO (PG reading audit 2026-10-02): a PG opening with no verified printed column was labelled 'col. n' --
  // one column, stated as fact. Its citation is the opening's range, the two columns the page prints.
  if(/^PG\s*\d/i.test(DATA?.volume||"")&&/^\d+$/.test(String(n))&&+n%2===1)return "cols. "+n+"–"+(+n+1);
  if(/^P[LG]\s*\d/i.test(DATA?.volume||""))return "col. "+n;
  if(DATA&&DATA.has_pages)return "p. "+n;
  // born-digital: prefer the export-time deep locator (page.loc, body-mined + carried forward),
  // then the nearest TOC heading parse, then the bare section ordinal.
  if(!_pageByN){_pageByN={};(DATA&&DATA.pages||[]).forEach(p=>_pageByN[p.n]=p);}
  const pg=_pageByN[n];if(pg&&pg.loc)return pg.loc;
  if(!_structSorted){_structSorted=readerDisplayOutline().slice().sort((a,b)=>a.page-b.page);_structSorted=_structSorted.filter((e,i,a)=>!i||e.title!==a[i-1].title||e.page!==a[i-1].page||e.depth!==a[i-1].depth);
    // banner furniture ("VOLUME XIII.", "OPERA", "TOMUS VII") is a title-page echo, not a
    // place — the running locator must never wear it (owner 2026-09-02 Melanchthon v13)
    _structSorted=_structSorted.filter(e=>!/^(volume|volumen|tomus|tome|band|opera|liber)[\s.]*[ivxlcd\d]*[\s.]*$/i.test(String(e.title||"").trim()));}
  let node=null;for(const s of _structSorted){if(s.page<=n)node=s;else break;}
  if(!node&&!isFinite(+n))node=_structSorted[0]||null;   // roman-paged front matter: never "§ NaN"
  return (node&&spineLoc(node.title))||(isFinite(+n)?("§ "+(DATA&&DATA.page_labels&&DATA.page_labels[n]?DATA.page_labels[n].n:n)):"");
}
// ---- About: orient ANY reader — WHAT this work is (blurb) + WHO wrote it (author bio). Two small
// Blob artifacts (v1/blurbs.json keyed by slug, v1/authors.json keyed by author) fetched once. ----
let _aboutP=null;
function loadAbout(){ if(_aboutP)return _aboutP; if(!BLOB){_aboutP=Promise.resolve({});return _aboutP;}
  const V=window.__FR_VER?("?v="+window.__FR_VER):"";
  // SHARDED NOTES (2026-08-23): the core files carry the confessional shelves; the four big
  // families (Latin/Greek/Eastern Fathers, English Divines) keep theirs in v1/blurbs/<family>
  // and v1/authors/<family>, so this work fetches its own family's shard and nothing else's.
  // Family comes from the work's meta (DATA.tradition), falling back to the slug prefix.
  const fam=((DATA&&DATA.tradition)||"")||({pld:"Latin Fathers",pg:"Greek Fathers",po:"Eastern Fathers",eebo:"English Divines"}[String((DATA&&DATA.slug)||"").split("-")[0]]||"");
  const sh={"Latin Fathers":"latin-fathers","Greek Fathers":"greek-fathers","Eastern Fathers":"eastern-fathers","English Divines":"english-divines"}[fam];
  const j=u=>fetch(u).then(r=>r.ok?r.json():{}).catch(()=>({}));
  _aboutP=Promise.all([
    j(BLOB+"/v1/blurbs.json"+V), j(BLOB+"/v1/authors.json"+V),
    sh?j(BLOB+"/v1/blurbs/"+sh+".json"+V):Promise.resolve({}), sh?j(BLOB+"/v1/authors/"+sh+".json"+V):Promise.resolve({})
  ]).then(([bl,au,bl2,au2])=>({blurbs:Object.assign({},bl2||{},bl||{}),authors:Object.assign({},au2||{},au||{})}));
  return _aboutP; }
function aboutFor(){ return loadAbout().then(d=>({blurb:d.blurbs[DATA.slug]||null, author:d.authors[DATA.author]||d.authors[DATA.author_la]||null})); }
function enrichSub(){ aboutFor().then(d=>{ if(!d.author&&!d.blurb)return;
  const au='<a class=subau href="/the-faith-received/author/?a='+encodeURIComponent(DATA.author)+'" title="All works by '+esc(DATA.author)+'">'+esc(DATA.author)+'</a>'
    +((d.author&&d.author.dates&&!/unknown/i.test(d.author.dates))?(" ("+esc(d.author.dates)+")"):"");
  const bits=[au];
  if(DATA.volume)bits.push(esc(DATA.volume));
  if(d.blurb&&d.blurb.genre)bits.push(esc(d.blurb.genre));
  const s=$("#sub"); if(!s)return; s.innerHTML=bits.join(" · ");
}).catch(()=>{}); }
// The opening sentence of a biography, taken whole. A character truncation would cut mid-word
// and an ellipsis would promise a "more" that this panel does not have, so the split is by
// sentence and the guards are the ones the catalogue actually trips: "c. 878–c. 899", "St
// Anthony's College", "J.G. Fatati", "(Magister 1605)". A full stop only ends a sentence when
// the token before it is not a known abbreviation or a bare initial AND what follows opens
// like a new sentence. A very short opening ("Jesuit dogmatic theologian.") takes the sentence
// after it as well, capped at two, so no author is introduced by three words.
const ABOUT_ABBR=/(?:^|[\s([.–—-])(?:st|ss|mr|mrs|ms|dr|fr|prof|rev|bp|abp|ca|cca|cf|fl|e\.g|i\.e|vol|vols|ch|chap|pt|no|nos|vs|etc|jr|sr|al|ep|epp|lib|cap|col|cols|op|trans|ed|eds|q|qq|art|[A-Za-z])\.$/;
function aboutOpening(text){
  const s=String(text||"").trim(); if(!s)return "";
  const re=/[.!?](?=["')\]]?(?:\s|$))/g; let m,taken=0;
  while((m=re.exec(s))){
    const head=s.slice(0,m.index+1);
    if(ABOUT_ABBR.test(head))continue;                              // an abbreviation, not an ending
    const rest=s.slice(m.index+1).replace(/^["')\]]?\s+/,"");
    if(rest&&!/^[A-Z“"'(\d]/.test(rest))continue;              // mid-sentence full stop
    taken++;
    if(head.split(/\s+/).length>=12||taken>=2)return head;
  }
  return s;
}
/* MereO delta (Ian, 2026-09-21: "buttons that open but don't close").
   ⓘ About is a toggle, and it never behaved like one. A second press re-entered
   this function, removed the overlay and built an identical one in its place, so
   the only control on screen that names the panel could not put it away; Escape
   and a click on the backdrop were the only exits. Worse, the old
   remove()-and-rebuild dropped the node without calling its close(), so the
   Escape listener that node had registered on window stayed bound — one leaked
   listener per press, each holding a detached overlay.
   Closing runs the overlay's own close() so the listener goes with it. */
function openAbout(){
  const shown=document.getElementById("aboutOv");
  if(shown){ (shown.__frClose||(()=>shown.remove()))(); const b=$("#rdAbout"); if(b)b.focus({preventScroll:true}); return; }
  aboutFor().then(d=>{
  let ov=document.getElementById("aboutOv"); if(ov)ov.__frClose?ov.__frClose():ov.remove();
  ov=document.createElement("div"); ov.id="aboutOv"; ov.className="about-ov";
  const a=d.author,b=(typeof d.blurb==="string")?{blurb:d.blurb}:d.blurb;   // blurbs.json carries plain strings for newer works
  // THE WORK COMES FIRST AND NOTHING PRINTS AN EMPTY LABEL (Ian, 2026-09-18: "These About
  // blocks on works are an absolute mess. They need to be incredibly simplified"). The panel
  // used to stack two encyclopedia entries: author name, a three-fact metadata run, the full
  // biography, an italic significance line, a "Key works:" list, a lowercase genre line, and
  // only then the blurb for the work the reader had actually opened. On charnock-attributes —
  // no blurb, no author entry — it rendered 242px of two empty .about-sec shells, the second
  // of them nothing but a top rule.
  //
  // WHAT IS CUT AND WHY. `affiliation` is a second career summary in a panel that is not about
  // a career. `key_works` is a shelf, and the author page IS that shelf. `significance` is
  // measurably not what its name says: 821 of 1,876 entries in the Latin Fathers author shard
  // describe the WORK rather than the person ("The letters and decrees held here assert…"),
  // so it cannot be trusted as author context. `genre` is lowercase, sometimes parenthetical
  // ("collected theological works (exegetical / didactic / polemical)"), and always redundant
  // with the blurb's own first clause; every entry in v1/blurbs.json carries a blurb (1,664 of
  // 1,664 when this was measured, 1,733 of 1,733 an hour later as the catalogue was filled),
  // so genre never appears on a work that would otherwise have nothing said about it.
  //
  // The biography stays as ONE SENTENCE. aboutOpening() is an abbreviation-aware split, not a
  // character truncation: measured over all 2,585 bios in the core and Latin shards it never
  // returns under 8 words and runs past 70 in 15 of them. The full life, the affiliation, the
  // significance and the key works are all on the author page, which the footer links to.
  const house=s=>String(s||"").replace(/\s+—\s+/g,", ").replace(/(\d)\s*—\s*(\d)/g,"$1–$2").replace(/—/g,", ");
  const headMeta=[(DATA.title_en&&DATA.title_en!==DATA.title)?DATA.title:null,DATA.volume].filter(Boolean).join(" · ");
  let h='<div class="about-box" role="dialog" aria-modal="true" aria-label="About this work"><div class="about-h"><div><h2>'+esc(DATA.title_en||DATA.title)+'</h2>';
  if(headMeta)h+='<div class="ah-meta">'+esc(headMeta)+'</div>';
  h+='</div><button class="about-x" title="Close (esc)" aria-label="Close">✕</button></div><div class="about-body">';
  if(b&&b.blurb)h+='<div class="about-work"><p>'+esc(house(b.blurb))+'</p></div>';
  if(DATA.author){
    // One author: his church where the denomination table knows it, never the "English Divines" shelf (MOFaithLabel, lib/faith-catalogue.js).
    const trad=a&&a.tradition?(window.MOFaithLabel?window.MOFaithLabel.of(a.tradition,DATA.author):a.tradition):null;
    const life=[(a&&a.dates&&!/unknown/i.test(a.dates))?a.dates:null,trad].filter(Boolean).join(" · ");
    const opening=(a&&a.bio)?aboutOpening(house(a.bio)):"";
    h+='<div class="about-who"><h3>'+esc(DATA.author)+'</h3>';
    if(life)h+='<p class="about-life">'+esc(life)+'</p>';
    // .about-bio, NOT .about-note: read.in01.css:133 already owns .about-note and would set
    // this at .72rem, muted, under a dashed rule. Nothing emits that class any more, but a
    // dead rule in a vendored sheet still paints.
    if(opening)h+='<p class="about-bio">'+esc(opening)+'</p>';
    h+='<a class="about-more" href="/the-faith-received/author/?a='+encodeURIComponent(DATA.author)+'">More by '+esc(DATA.author)+'</a></div>';
  }
  h+='</div></div>';    // no machine fallback sentence, no generated-orientation eyebrow (user 2026-07-20): the work, then the author, period.
  ov.innerHTML=h; document.body.appendChild(ov);
  const close=()=>{ov.remove();removeEventListener("keydown",esk);};
  function esk(e){if(e.key==="Escape")close();}
  ov.addEventListener("click",e=>{if(e.target===ov)close();});
  ov.querySelector(".about-x").onclick=close; addEventListener("keydown",esk);
  ov.__frClose=close;   // the toggle above closes through this, so `esk` is unbound with it
}).catch(()=>{}); }
function wireAbout(){ const b=$("#rdAbout"); if(b)b.onclick=openAbout; enrichSub(); }
// TEI PATH (2026-08-10): fetches the per-lane TEI sidecars, pre-segments them by <pb>, and hands
// renderFolioTEI() (defined inside build(), alongside renderFolio) a page→[elements] map for each
// lane. Never touches the md pipeline. CORRECTED 2026-08-17 (reader-rehaul P0): has_tei is no
// longer dormant — it is set and live in production (verified: luther-wa-schriften-1/meta.json
// carries has_tei:true, tei_v set) and TEI IS THE STANDARD rendering path wherever it exists, on
// by default (see the activation check ~5137 below, updated by the owner 2026-08-13). Everything
// downstream in this file that reads TEI_ON is live-traffic code today, not a dormant branch.
let TEI_ON=false,TEI_PAGES=null;
// REHAUL P4 (2026-08-17): "anchored" (default — genuine in-text callouts, classic superscript
// footnotes via the existing appBank/teiNote path, unchanged) vs "band" (apparatus-criticus style:
// notes vastly outnumber refs, there is no callout to hang a numeral on, so appBank's new branch
// below renders them as an unnumbered continuous band instead of inventing markers — DESIGN.md
// §1.4 is explicit that inventing callouts is the wrong move here). Computed once per work in
// loadTEI() from the parsed sidecars, read by appBank() at render time.
let APPARATUS_MODE="anchored";
// REHAUL P5 (2026-08-17): Map<normalized-page-key, kind> of pages carrying a genuine
// tail-of-volume finding aid (Index Quaestionum / errata / topical / citations / alphabetic —
// DESIGN.md §2), as opposed to the mid-work tabula-of-disputations the existing .ixl branch in
// teiCell already renders correctly and is left untouched. Populated in loadTEI() from
// DATA.index_pages when the corpus pipeline provides it (not yet shipped on any live work as of
// this patch — verified meta.json.index_pages absent even on the flagship Luther-WA publish),
// else via the looksLikeTailIndex() stopgap below, per §2.2's explicit stopgap authorization.
let INDEX_PAGES=null;
const teiNorm=v=>{const s=String(v==null?"":v).trim();return /^\d+$/.test(s)?s.replace(/^0+(?=\d)/,""):s;};  // strips zero-padding so pb@n="0017" keys the same as pg.n===17
function teiSegment(doc){
  const map={};if(!doc)return map;
  const pbEl=doc.querySelector("pb");
  if(!pbEl){
    // 2026-08-23 (Poncius English, born-digital, NO page breaks by design): a TEI whose
    // pagination is its STRUCTURE. Each leaf <div> becomes a page, and a non-leaf div's own
    // paragraphs (a question's introduction before its conclusions) become a page of their
    // own before its children. Numbered in document order; the TEI itself carries no marks.
    const root=doc.querySelector("text")||doc.documentElement;let i=0;
    const own=d=>Array.from(d.childNodes).filter(k=>k.nodeType===1&&!/^(div|body|front|back|group)$/.test(k.localName));
    (function walk(d){
      const kids=Array.from(d.childNodes).filter(k=>k.nodeType===1);
      const subs=kids.filter(k=>/^(div|body|front|back|group)$/.test(k.localName));
      const mine=own(d);
      if(mine.length&&(d.localName==="div"||!subs.length)){
        // a long leaf (a question with no conclusion sub-divisions can run to 70k chars) is
        // chunked at ~15 paragraphs so no single page is twenty printed pages long
        const chunk=[];let acc=[];
        mine.forEach(e=>{acc.push(e);if(acc.filter(x=>x.localName==="p"||x.localName==="ab").length>=15){chunk.push(acc);acc=[];}});
        if(acc.length)chunk.push(acc);
        chunk.forEach(c=>{i++;map[teiNorm(String(i))]=c;});}
      subs.forEach(walk);
    })(root);
    return map;}
  // walk childNODES: a partially-tagged sidecar page (model left prose/### lines untagged)
  // carries content in stray text nodes — wrap each blank-line block as a synthetic element
  // so NOTHING is invisible and document order is preserved (owner 2026-08-10 Capreolus p28:
  // '### Articulus II.' sat untagged mid-page → heads seemed to teleport, prose vanished).
  const wrapTxt=(s,out)=>{s.split(/\n\s*\n+/).forEach(b=>{
    b=b.trim();if(!b)return;
    if(/^#{1,6}\s/.test(b)){
      b.split(/\n/).forEach(ln=>{ln=ln.trim();if(!ln)return;
        const hm=ln.match(/^(#{1,6})\s+(.*)$/);
        const e=doc.createElement(hm?"head":"p");
        if(hm){e.setAttribute("type",hm[1].length<=2?"main":"sub");e.textContent=hm[2];}
        else e.textContent=ln;
        out.push(e);});
    }else{const e=doc.createElement("p");e.textContent=b;out.push(e);}});};
  let n=null;
  const root=doc.querySelector("text")||pbEl.parentElement;
  const flat=[];
  (function walk(node){node.childNodes.forEach(k=>{
    // v2.1 div nesting: flatten for paging. 2026-08-18 (scholarios/calvin class): sidecars
    // uploaded with the full <TEI><text><body> wrapper intact keep their pbs under <body> —
    // descend through structural containers too, not just <div>.
    if(k.nodeType===1&&/^(div|body|front|back|group)$/.test(k.localName)){walk(k);return;}
    flat.push(k);});})(root);
  flat.forEach(k=>{
    if(k.nodeType===3){if(n!=null&&map[n]&&k.nodeValue.trim())wrapTxt(k.nodeValue,map[n]);return;}
    if(k.nodeType!==1)return;
    if(k.localName==="pb"){n=teiNorm(k.getAttribute("n"));if(n&&!map[n])map[n]=[];return;}
    if(n!=null&&map[n])map[n].push(k);
  });
  return map;}
async function loadTEI(){
  XREF_REG_KINGS=false;
  try{
    // PL canon mode: the docs were already parsed straight from the family canon
    if(window.__pldCanonDocs){
      const {la,en}=window.__pldCanonDocs;window.__pldCanonDocs=null;
      TEI_PAGES={la:teiSegment(la),en:teiSegment(en)};TEI_ON=true;
      // canon works ship placeholder pages — backfill plain text from the segments so
      // this-work search and notebook export see real content (Reader Map queue #3)
      try{(DATA.pages||[]).forEach(pg2=>{const k=String(pg2.n).replace(/^0+/,"")||String(pg2.n);
        for(const [lane,seg] of [["la",TEI_PAGES.la],["en",TEI_PAGES.en]]){
          if(pg2[lane])continue;
          const els=seg[pg2.n]||seg[k]||seg[String(pg2.n).padStart(4,"0")];
          if(els&&els.length)pg2[lane]=els.map(e=>e.textContent||"").join("\n\n").trim();
        }});}catch(e){}
      try{document.getElementById("app").classList.add("teiflow");}catch(e){}
      return;
    }
    const base=window.__TEI_BASE||DATA.base||"";   // __TEI_BASE is a deliberate override and wins
    const [laXml,enXml]=await Promise.all([
      fetch(base+"tei.la.xml?v="+(DATA.tei_v||0)).then(r=>r.ok?r.text():"").catch(()=>""),
      fetch(base+"tei.en.xml?v="+(DATA.tei_v||0)).then(r=>r.ok?r.text():"").catch(()=>"")]);
    XREF_REG_KINGS=scriptureRegKings(laXml);
    const P=new DOMParser();
    const parse=x=>{if(!x)return null;const d=P.parseFromString(x,"application/xml");return d.querySelector("parsererror")?null:d;};
    let laDoc=parse(laXml),enDoc=parse(enXml);
    // Aquinas lecture heads (ticket #10): the English ingest writes the lecture title twice ("L. 6 (6:47-52) T T 6:47 ..."); keep one.
    try{if(enDoc&&/^aq-/.test(String(DATA.slug||"")))enDoc.querySelectorAll("p").forEach(p=>{
      const n=p.firstChild;if(!n||n.nodeType!==3||p.childNodes.length!==1)return;
      const t=n.nodeValue,m=/^((?:L|Lect)\.\s*\d+\s*\([^)]*\)\s+)(\S.{2,200}?)\s+\2(?=\s)/.exec(t);
      if(m)n.nodeValue=m[1]+m[2]+t.slice(m[0].length);});}catch(e){}
    if(!laDoc){
      // French-source works (Guettée, Hefele) carry tei.fr.xml, not tei.la.xml — the
      // source lane is French (owner 2026-08-26 "wheres the latin lane")
      try{const frXml=await fetch(base+"tei.fr.xml?v="+(DATA.tei_v||0)).then(r=>r.ok?r.text():"").catch(()=>"");
        const frDoc=parse(frXml);
        if(frDoc){laDoc=frDoc;
          setTimeout(()=>{const mp=document.getElementById("m-par");if(mp)mp.textContent="French";},400);}}catch(e){}
    }
    if(!laDoc&&!enDoc){
      console.warn("[TEI] sidecar fetch/parse FAILED — falling back to classic rendering",{la:!!laXml,en:!!enXml});
      try{const b=document.createElement("div");b.className="teiwarn";b.textContent="TEI view unavailable for this work — showing classic view";
        b.style.cssText="position:fixed;bottom:14px;left:14px;z-index:99;background:#8a2f2f;color:#fff;font:12px/1.4 sans-serif;padding:6px 10px;border-radius:6px;opacity:.92";
        document.body.appendChild(b);setTimeout(()=>b.remove(),9000);}catch(e){}
      return;}
    TEI_PAGES={la:teiSegment(laDoc),en:teiSegment(enDoc)};TEI_ON=true;
    // SEAM FLOW (owner 2026-08-19, Baxter Confession 'this should flow'): the .cont/.tail
    // page-seam join CSS is gated on .teiflow, which only the PL-canon branch set — so every
    // generic TEI work (the EEBO divines class: en_only, no facsimile) kept a fake paragraph
    // break at each page turn. Born-digital single-lane TEI reads as a flowing edition.
    try{if(DATA.en_only&&!DATA.has_pages)document.getElementById("app").classList.add("teiflow");}catch(e){}
    // TEI-ONLY EXPORTS (owner 2026-08-18, scholarios vol 2 empty): a meta with neither
    // shards nor single never builds DATA.pages, so the folio loop rendered NOTHING even
    // though the TEI sidecar is complete. Synthesize the folio skeleton from the TEI's own
    // page breaks — the same move the canon loaders make.
    try{
      if(DATA&&(!DATA.pages||!DATA.pages.length)){
        const seg=(TEI_PAGES.en&&Object.keys(TEI_PAGES.en).length)?TEI_PAGES.en:TEI_PAGES.la;
        const ks=Object.keys(seg||{});
        if(ks.length){
          // pb facs → the scan pane (Colquhoun class 2026-08-18: archive.org leaf
          // images carried on the sidecar's own pbs)
          const fmap={};
          [laDoc,enDoc].forEach(d2=>{if(!d2)return;
            d2.querySelectorAll("pb[facs]").forEach(pb=>{
              const n=teiNorm(pb.getAttribute("n")||""),f=pb.getAttribute("facs")||"";
              if(n&&/\.(jpe?g|png|webp)(\?|$)/i.test(f)&&!fmap[n])fmap[n]=f;});});
          DATA.pages=ks.map(k=>({n:/^\d+$/.test(k)?parseInt(k,10):k,la:"",en:"",
              img:fmap[teiNorm(k)]||null,thumb:fmap[teiNorm(k)]||null}))
            .sort((a,b)=>(parseInt(String(a.n).replace(/^0+/,""),10)||0)-(parseInt(String(b.n).replace(/^0+/,""),10)||0));
          DATA.n_pages=DATA.pages.length;
          if(Object.keys(fmap).length>3)DATA.has_pages=true;
          // img_base works on the TEI-only path (espen/cic class, 2026-09-09): their pbs
          // carry no facs= — the leaves live at img_base+n+".webp" like every staged
          // facsimile — but the meta-prep img pass runs before this synthesis exists,
          // so without this the scan pane stayed dark on all eight works.
          if(DATA.img_base){DATA.pages.forEach(p=>{if(!p.img&&/^\d+$/.test(String(p.n))){p.img=DATA.img_base+p.n+".webp";p.thumb=p.img;}});DATA.has_pages=true;}
        }
      }
    }catch(e){}
    // REHAUL P4: ref:note ratio across the whole work decides APPARATUS_MODE once (per-page
    // variance exists but a per-work default is the corpus norm — Trent/chandieu/pisani are
    // unanchored cover to cover, not on alternating pages; a per-page recompute is the natural
    // upgrade if a mixed-mode work turns up, not added speculatively here). Excludes margin
    // notes — those are P2's rail, a different apparatus category entirely, not part of this
    // anchored/unanchored footnote question.
    try{
      const refCount=d=>d?d.querySelectorAll("ref").length:0;
      const footCount=d=>d?[...d.querySelectorAll("note")].filter(n=>(n.getAttribute("place")||"foot")!=="margin").length:0;
      const refs=refCount(laDoc)+refCount(enDoc), foot=footCount(laDoc)+footCount(enDoc);
      APPARATUS_MODE=foot>0&&(refs/foot)<=0.3?"band":"anchored";
    }catch(e){APPARATUS_MODE="anchored";}
    // REHAUL P5: resolve INDEX_PAGES — corpus flag first, client stopgap only when it's absent.
    try{
      if(DATA.index_pages&&DATA.index_pages.length){
        INDEX_PAGES=new Map(DATA.index_pages.map(x=>[teiNorm(x.page),x.kind]));
      }else{
        const hit=looksLikeTailIndex();
        INDEX_PAGES=hit?new Map([[hit.page,hit.kind]]):new Map();
      }
    }catch(e){INDEX_PAGES=new Map();}
    // POPOVER ROBUSTNESS (owner 2026-08-12 'hover on 14, nothing is there'): register EVERY
    // note into __TEINOTES straight from the parsed docs — never dependent on folio render
    // order, lane, or a mid-render error starving later registrations.
    try{
      window.__TEINOTES=window.__TEINOTES||{};
      [laDoc,enDoc].forEach(doc=>{if(!doc)return;
        doc.querySelectorAll("note").forEach(e=>{
          const id=(e.getAttribute("xml:id")||"").replace(/^n-/,"").replace(/^(fn\d*)-(?:la|en)-/,"$1-");
          if(id&&!window.__TEINOTES[id])window.__TEINOTES[id]=(e.textContent||"").trim();});});
    }catch(e){}
    try{document.getElementById("app").classList.add("teiflow");}catch(e){}
  }catch(e){}
}
// REHAUL P5 stopgap (2026-08-17, DESIGN.md §2.2 parenthetical): single small function, called
// ONLY when DATA.index_pages is absent from meta.json (verified absent corpus-wide as of this
// patch). Finds the LAST list[type="index"] in the work (scanning TEI_PAGES — no re-parse of the
// raw XML, the segmented map already has everything in page order since object keys with
// integer-like string values iterate ascending in JS regardless of insertion order) and checks
// whether ITS items are dominated by page/pag. locators — the one shape DESIGN.md's TEI audit
// says actually marks a genuine back-of-book finding aid apart from the mid-work tabula the
// existing .ixl branch already handles. Retire this the moment meta.json.index_pages ships —
// do not let the flag and this heuristic both stay live indefinitely (the audit's own warning
// against a third head on the index-detection hydra).
// CORRECTNESS NOTE: the locator regex requires a WORD BOUNDARY before "p"/"pag" (`\bp(?:ag)?\.`).
// Verified against a 36-work live sample (pulling real tei.la/en.xml from the CDN): without the
// boundary, "cap. 78" false-positives as a page locator (the "p. 78" substring inside "cap."), which
// mis-flagged a patristic-citation paragraph list in an Estius volume as a genuine index. With the
// boundary, zero false positives remained in that sample, and — consistent with DESIGN.md §2.4's
// own finding that no work in its 12-work sample is genuinely alphabetic/locator-dominated — zero
// works in the live sample crossed the 0.5 threshold either, so this ships correctly dormant
// against today's corpus rather than falsely activating.
function looksLikeTailIndex(){
  if(DATA.index_pages&&DATA.index_pages.length)return null;
  const src=(TEI_PAGES&&TEI_PAGES.en&&Object.keys(TEI_PAGES.en).length)?TEI_PAGES.en:(TEI_PAGES&&TEI_PAGES.la);
  if(!src)return null;
  let last=null,lastKey=null;
  Object.keys(src).forEach(k=>{
    (src[k]||[]).forEach(e=>{
      if(e.localName==="list"&&e.getAttribute("type")==="index"){last=e;lastKey=k;}
    });
  });
  if(!last)return null;
  const its=[...last.children].filter(c=>c.localName==="item");
  if(its.length<4)return null;   // too small to be a genuine finding aid, not worth the treatment
  const loc=/\bp(?:ag)?\.\s*\d+/i;
  const hits=its.filter(it=>loc.test(it.textContent||"")).length;
  if(hits/its.length<0.5)return null;
  let ph=last.previousElementSibling;
  while(ph&&ph.localName==="pb")ph=ph.previousElementSibling;
  const ht=(ph&&ph.localName==="head"?(ph.textContent||""):"").toLowerCase();
  const kind=/errat|corrig/.test(ht)?"errata":/quaestion|question/.test(ht)?"quaestionum":/citat|auctor|scriptur/.test(ht)?"citations":"topical";
  return {page:teiNorm(lastKey),kind};
}
// REHAUL P5 (2026-08-17): renders a genuine back-of-book finding aid per DESIGN.md §2.3 — sibling
// to teiCell, called from teiCell's list[type=index] branch only when INDEX_PAGES flags the
// current page (client stopgap above, or a future meta.json.index_pages). Returns an HTML string,
// same contract as every other teiCell branch. Operates on plain text (`.textContent`, `esc()`)
// rather than teiInline()'s tag-preserving walk — these are locator lines, not prose; the classic
// .ixl tabula branch keeps its inline-markup fidelity untouched since this is a NEW codepath, not
// a rewrite of it.
function ixReseg(items){
  const bare=/^\s*[\dIVXLCM]+\.?\s*$/i;
  const raw=items.map(it=>{
    const lab=it.querySelector(':scope > label[rend="run-in"]');
    const full=(it.textContent||"").trim();
    const labTxt=lab?(lab.textContent||"").trim():"";
    const tail=lab?full.slice(labTxt.length).replace(/^[.,;:\s]+/,"").trim():full;
    return {label:labTxt,text:tail,full};
  });
  const out=[];let carry="";
  raw.forEach(r=>{
    const isOrphan=bare.test(r.full)||(r.label&&!r.text);
    if(isOrphan){carry+=(carry?" ":"")+r.full;return;}
    // text WITHOUT the label: renderTrueIndex prints the label as its own .ixhw span (Capreolus vol-7
    // p312 showed "INDEX QUÆSTIONUM … ABSTRACTUM" twice, 2026-08-29)
    out.push({label:r.label,text:(carry?carry+" ":"")+r.text});
    carry="";
  });
  if(carry&&out.length)out[out.length-1].text+=" "+carry;   // trailing orphan with no following item — attach rather than drop
  return out;
}
function ixOrdering(merged){
  const labs=merged.map(m=>m.label).filter(Boolean);
  if(labs.length<Math.max(3,merged.length*0.6))return "unmarked";
  const numRe=/^[\dIVXLCMivxlcm]+\.?$|^Q(?:uaestio)?\.?\s*\d+/i;
  if(labs.every(l=>numRe.test(l)))return "numbered";
  const letters=labs.map(l=>l.trim()[0]).filter(Boolean).map(c=>c.toUpperCase());
  if(letters.length<3)return "unmarked";
  let nonDecreasing=true;
  for(let i=1;i<letters.length;i++)if(letters[i]<letters[i-1]){nonDecreasing=false;break;}
  return (nonDecreasing&&new Set(letters).size>=3)?"alphabetic":"unmarked";
}
function renderTrueIndex(items,kind){
  const merged=ixReseg(items);
  if(!merged.length)return "";
  const order=ixOrdering(merged);
  const KIND_LABEL={quaestionum:"Index Quaestionum",errata:"Errata",citations:"Index of Citations",topical:"Index",alphabetic:"Index",contents:"Contents"};
  // Akademie contents (Leibniz, 2026-08-28): meta.piece_pages maps each entry's trailing folio
  // code ('110000') to our page, so the code becomes the jump link and the block is labelled as
  // what it is -- the volume's table of contents, not a quaestio index.
  const PP=(typeof DATA!=="undefined"&&DATA&&DATA.piece_pages)||null;
  const isContents=!!PP&&merged.some(m=>/\d{6}\s*$/.test(m.text||""));
  const heading=isContents?"Contents":(KIND_LABEL[kind]||"Index");
  const pgo=t=>{t=t.replace(/\((?:p|pag)\.\s*(\d+)\s*\.?\s*\)/g,(m,n)=>`<a class="pgo" data-p="${parseInt(n,10)}" href="#">${esc(m)}</a>`);
    if(PP)t=t.replace(/(\d{6})(?!\d)\s*$/,(m,c)=>PP[c]?`<a class="pgo" data-p="${PP[c]}" href="#" title="go to this piece">${c}</a>`:m);
    return t;};
  let lastLetter="";
  const rows=merged.map(m=>{
    let letterHdr="";
    if(order==="alphabetic"&&m.label){
      const L=m.label.trim()[0].toUpperCase();
      if(L&&L!==lastLetter){letterHdr=`<h4 class="ixletter">${esc(L)}</h4>`;lastLetter=L;}
    }
    const markerCls=order==="numbered"?"ixnum":order==="alphabetic"?"ixaz":"ixplain";
    const label=m.label?`<span class="ixhw">${esc(m.label)}</span> `:"";
    return letterHdr+`<p class="${markerCls}">${label}${pgo(esc(m.text||""))}</p>`;
  }).join("");
  const dense=merged.length>=6&&merged.filter(m=>((m.label||"")+" "+(m.text||"")).trim().length<=28&&/\d/.test(m.text||"")).length>=0.6*merged.length;
  return `<div class="ixtrue${dense?" ixdense":""}"><h3 class="csub inflow ixtrueh">${esc(heading)}</h3><div class="ixtruel">${rows}</div></div>`;
}
function build(){
  // ONE BUILD AT A TIME (2026-09-23, pg-362: 612 folios for 376 pages, 236 printed twice): build() re-runs when the TEI lanes or the
  // rest of the shards land, while the previous build is still streaming folios in chunks. Its pending chunks then appended their
  // pages into the new build's column. Each build takes a generation number; a chunk of a superseded build stops.
  const _buildGen=(window.__frBuildGen=(window.__frBuildGen||0)+1);
  _structSorted=null;   // recompute spine index for this work
  const _entitle=DATA.title_en||DATA.title;   // English primary; the original Latin goes to the subtitle line
  document.title="The Faith Received — "+_entitle;
  $("#wt").textContent=_entitle;$("#wt").title=_entitle;$("#h1").textContent=_entitle;
  try{window.FRNotes&&window.FRNotes.apply(DATA,BLOB);}catch(e){}   // editors' notices: new title + "Introduces …" / "Introduced by …" (owner 2026-10-09)
  app.classList.toggle('source-en',DATA.src_lang==='en');
  app.classList.toggle('source-only',DATA.source_only===true);
  renderSourceView();
  if(DATA.src_lang==='en')applyLanes();
  {const c=$("#coins");if(c)c.title=coinsOf(DATA);}   // Zotero/Mendeley COinS — reference managers auto-detect this citation
  // English-only works (e.g. Baxter's Methodus — no Latin parallel; the Ramist diagrams live in the
  // facsimile): hide the empty Latin lane, render a single English column, drop the Parallel control.
  // canon-mode works (PL) carry PLACEHOLDER pages (la:"") — the empty-lane heuristic
  // misread every one as English-only and hid the Latin button (owner 2026-08-17
  // 'no latin'). Canon works trust their explicit en_only flag alone.
  const _isCanon=!!window.__pldCanonDocs||/^(pld|pg|po)-\d+$/.test(String(DATA.slug||""));
  const _teiLa=!!(typeof TEI_PAGES!=="undefined"&&TEI_PAGES&&TEI_PAGES.la&&Object.keys(TEI_PAGES.la).length);   // a loaded TEI Latin lane is authority — synthesized DATA.pages carry empty la strings (the CIC/Brochmand class; owner 2026-08-26 'no latin')
  const enOnly=DATA.en_only===true || (!_isCanon && !_teiLa && (DATA.pages||[]).length>0 && (DATA.pages||[]).every(p=>!((p.la||"").trim())));
  app.classList.toggle("en-only",enOnly);
  // SEAM FLOW for ALL born-digital single-lane works (owner 2026-08-20 'fix this in
  // confessions too'): md-based confessions/Denzinger have the same meaningless page
  // breaks as the TEI divines — the .cont/.tail join CSS applies via the same class.
  if(enOnly&&!DATA.has_pages){try{app.classList.add("teiflow");}catch(e){}
    // SPLIT-HEAD HEAL (owner 2026-08-20, confessions/Denzinger: 'Chap. 5. On the Necessity
    // of' ¶ 'Adults, and Whence it Proceeds'): a heading broken across a page boundary
    // renders as two head rows — merge when the first ends mid-phrase. Head rows carry no
    // #b ids, so DOM-merging them is anchor-safe. Retried as folios stream in.
    if(!window.__healHeads){window.__healHeads=()=>{try{
      const FN=/\b(of|and|the|for|in|to|on|or|an|by|with|from|unto|whence|what|which|is|are|its|their)$/i;
      let guard=0;
      for(let again=true;again&&guard<40;){again=false;guard++;
        const all=[...document.querySelectorAll("#reading .row")];
        for(let i=0;i<all.length-1;i++){
          const a2=all[i];
          if(!a2.classList.contains("rhead"))continue;
          // next ROW in document order must also be a head — body text between = two real heads
          const b2=all[i+1];
          if(!b2||!b2.classList.contains("rhead"))continue;
          const ta=(a2.textContent||"").trim(),tb=(b2.textContent||"").trim();
          if(!ta||!tb||/[.!?:;]$/.test(ta))continue;
          if(FN.test(ta)||/^[a-z]/.test(tb)){
            const ha=a2.querySelector("h2,h3,h4")||a2;
            ha.textContent=(ta+" "+tb).replace(/\s+/g," ");
            b2.remove();again=true;break;
          }
        }
      }
    }catch(e){}};}
    // SEAM-CONT HEAL (live-DOM finding 2026-08-20: 130 .tail rows, 0 .cont — the pair
    // lives in DIFFERENT folio sections, so the render-time partner never landed).
    // Document-order pass: every .tail row's next body row becomes .cont.
    if(!window.__healSeams){window.__healSeams=()=>{try{
      const rows=[...document.querySelectorAll("#reading .row")].filter(r=>!r.classList.contains("rhead"));
      for(let i=0;i<rows.length-1;i++){
        if(rows[i].classList.contains("tail")&&!rows[i+1].classList.contains("cont"))
          rows[i+1].classList.add("cont");
      }
      // COMBINE THE PARAGRAPH, don't merely un-indent it (owner 2026-08-20: "fix this
      // corpus wide … I have flagged this issue like 10 times"). A sentence the printer
      // broke at a folio turn is ONE paragraph, and every work in the corpus has them.
      // The continuation's prose moves into the paragraph it continues, with an inline
      // folio marker at the junction that CARRIES THE PAGE ANCHOR — so page jumps still
      // land exactly where the page turns. Both lanes must continue, or neither is
      // touched: a one-sided merge desyncs the parallel text (the _alignPair law).
      // EEBO ONLY (owner 2026-08-20: "NO PO is broken by design … because we align with
      // the ocr" / "PG too — just fix EEBO"). Patrologia Graeca and Orientalis break their
      // paragraphs at the SCAN's own segment boundaries: joining them would desync text
      // from image and is not a defect to fix. EEBO's TCP transcription answers to no
      // facsimile lane here, so a sentence the folio split there is simply broken.
      const _eebo=(typeof DATA!=="undefined"&&DATA&&/^eebo-/.test(String(DATA.slug||"")));
      for(let i=1;i<rows.length&&_eebo;i++){
        const r=rows[i], prev=rows[i-1];
        if(r.dataset.seamed||!prev)continue;
        // A BROKEN PARAGRAPH IS A BROKEN PARAGRAPH wherever it occurs — not only at a
        // folio section boundary (owner 2026-08-20: "fix this corpus wide"). Measured on
        // the canon: 13.8% of Patrologia Graeca paragraphs and 20.4% of Patrologia
        // Orientalis paragraphs end mid-sentence with the next beginning in lower case.
        // Either the section pass already marked the pair, or the prose itself says so.
        if(!(prev.classList.contains("tail")&&r.classList.contains("cont"))){
          const A0=prev.querySelector(".la")||prev.querySelector(".en");
          const B0=r.querySelector(".la")||r.querySelector(".en");
          if(!A0||!B0)continue;
          const a0=(A0.textContent||"").trim(), b0=(B0.textContent||"").trim();
          if(!a0||!b0)continue;
          if(/[.!?…:;)\]"'’”»]\s*$/.test(a0))continue;                 // the sentence closed
          if(!/^[a-zà-öø-ÿ0-9(\["'«‘“]/.test(b0))continue;              // …and this one resumes
          if(/\b(?:lib|cap|vers|ver|fol|tom|art|dist|sect|tit|num|col|pag|loc|seq|etc|viz|ibid)\.$/i.test(a0))continue;
          if(a0.length<12||b0.length<12)continue;                       // not a stub or a label
        }
        if(r.classList.contains("rtoc")||r.classList.contains("rapp")
           ||prev.classList.contains("rtoc")||prev.classList.contains("rapp"))continue;
        const lanes=["la","en"].filter(L=>prev.querySelector("."+L)&&r.querySelector("."+L));
        if(!lanes.length)continue;
        const plan=[];
        let ok=true;
        for(const L of lanes){
          const A=prev.querySelector("."+L), B=r.querySelector("."+L);
          const ap=[...A.querySelectorAll("p")].pop(), bp=B.querySelector("p");
          const aTxt=ap?ap.textContent.trim():"", bTxt=bp?bp.textContent.trim():"";
          if(!ap||!bp||!aTxt||!bTxt){                 // a lane with nothing to continue is
            if(lanes.length>1&&(aTxt||bTxt)){ok=false;break;}   // fine only if BOTH are empty
            continue;}
          if(/[.!?…]["'’”»)\]]?\s*$/.test(aTxt))
            {ok=false;break;}                          // the page finished its sentence
          plan.push({A:A,B:B,ap:ap,bp:bp,aTxt:aTxt});
        }
        if(!ok||!plan.length)continue;
        const pg=(r.id.match(/^b(\d+)/)||[])[1]||"";
        let moved=false;
        plan.forEach(x=>{
          const mark=document.createElement("span");
          mark.className="folin";mark.setAttribute("data-n",pg);
          if(/[-\u2011]$/.test(x.aTxt)){               // a word the folio broke in two
            const last=x.ap.lastChild;
            if(last&&last.nodeType===3)last.nodeValue=last.nodeValue.replace(/[-\u2011]\s*$/,"");
          }else{x.ap.appendChild(document.createTextNode(" "));}
          x.ap.appendChild(mark);
          while(x.bp.firstChild)x.ap.appendChild(x.bp.firstChild);
          x.bp.remove();moved=true;
        });
        if(!moved)continue;
        r.dataset.seamed="1";prev.dataset.seamedInto="1";
        // the row is spent when no lane has prose left — retire it and let the inline
        // marker inherit its id, so #b{n}-0 still resolves (and now points AT the turn)
        const empty=["la","en"].every(L=>{const B=r.querySelector("."+L);
          return !B||!B.textContent.trim();});
        if(empty&&r.id){
          const holder=prev.querySelector(".folin[data-n='"+pg+"']");
          const rid=r.id;r.removeAttribute("id");
          if(holder)holder.id=rid;
          r.classList.add("seamgone");
        }
      }
    }catch(e){}};}
    [700,2200,5200].forEach(ms=>setTimeout(()=>{window.__healHeads();window.__healSeams();},ms));
  }
  // seam pairing runs for EVERY single-lane work — md-built (rflow) works showed the same
  // phantom paragraph break at page turns as the TEI ones (owner 2026-08-20 screenshot)
  if(enOnly&&window.__healSeams)[900,2600,5600].forEach(ms=>setTimeout(()=>{try{window.__healSeams();}catch(e){}},ms));
  // "flow" works (e.g. the Reformed Confessions) are born-digital texts with NO folios/page-scans —
  // read them as one continuous document structured by their own headings, with the §-folio running
  // header suppressed entirely.
  app.classList.toggle("flow",DATA.flow===true||DATA.collection==="reformed-confessions");
  // a prayer book (meta.liturgy, the 1928 BCP on Mere Orthodoxy) sets its italics as rubrics and the people's part in bold (the
  // theme's skin CSS, #app.liturgy) — Ian's main 2026-09-24, carried here so the port never loses it (research-shell drift rule)
  app.classList.toggle("liturgy",DATA.liturgy===true);
  {const mp=$("#m-par");if(mp){mp.style.display=enOnly?"none":"";mp.hidden=!!enOnly;}}   // hidden too: the port's transparency panel reads this button's label as the source language (owner 2026-09-24: an English original is not a translation)
  document.documentElement.setAttribute("data-fr-lanes",(enOnly?"":"source")+(DATA.source_only?"":(enOnly?"en":" en")));   // what the work has: "source en" | "en" | "source" (the port's disclosure shows only for "source en")
  // witness (owner 2026-09-09): a facsimile work reads text AND scan — two witnesses; a digital work is the text alone
  $("#wmeta").textContent=[DATA.author,`${DATA.n_pages} ${DATA.has_pages?"folia":"sections"}`,DATA.source_only?(window.__SRCNAME||'Original'):enOnly||DATA.src_lang==='en'?"English":((window.__SRCNAME||"Latin")+" + English"),DATA.pld_source_view?.label,DATA.has_pages?"facsimile · text + page scans":"digital text"].filter(Boolean).join(" · ");
  {const bits=[(DATA.title_en&&DATA.title_en!==DATA.title)?esc(DATA.title):null,
     DATA.author?('<a class=subau href="/the-faith-received/author/?a='+encodeURIComponent(DATA.author)+'" title="All works by '+esc(DATA.author)+'">'+esc(DATA.author)+'</a>'):null,
     DATA.volume?esc(DATA.volume):null].filter(Boolean);
   $("#sub").innerHTML=bits.join(" · ");}   // the author byline is an action: → the library, filtered to them
  wireAbout();   // fetch blurb+bio → enrich the subtitle (dates·genre) + wire the About button/link
  STRUCT=!!(DATA.structure&&DATA.structure.length)&&(!DATA.has_pages||DATA.spine_nav===true);  // spine_nav: a facsimile work with an authoritative outline (Baxter) shows the contents tree, not a 1477-folio list
  // per-page running section title (the lowest-depth TOC node active on each page) → shown in the page
  // marker so AS works carry their own contents headings into the reading instead of a bare "section N".
  SECMAP=STRUCT?(()=>{const byPage={};DATA.structure.forEach(n=>{
    // banner furniture ("VOLUME XIII.", "TOMUS VII") is a title-page echo, not a place —
    // the running locator must never wear it (owner 2026-09-02, Melanchthon Opera v13)
    if(/^(volume|volumen|tomus|tome|band|opera|liber|pars)[\s.]*[ivxlcd\d]*[\s.]*$/i.test(String(n.title||"").trim()))return;
    const p=+n.page,d=(n.depth==null?9:n.depth);if(byPage[p]==null||d<byPage[p].d)byPage[p]={t:n.title,d:d};});
    // variant phrasings of the SAME division (Chapter Two / Chapter Second / Caput II) must not
    // flicker the running label between folios — normalize (stem + numeral incl. English
    // cardinal/ordinal words) and keep the carried phrasing when the division is unchanged.
    const _ow={one:1,first:1,two:2,second:2,three:3,third:3,four:4,fourth:4,five:5,fifth:5,six:6,sixth:6,seven:7,seventh:7,eight:8,eighth:8,nine:9,ninth:9,ten:10,tenth:10,eleven:11,eleventh:11,twelve:12,twelfth:12,thirteen:13,thirteenth:13,fourteen:14,fourteenth:14,fifteen:15,fifteenth:15,sixteen:16,sixteenth:16,seventeen:17,seventeenth:17,eighteen:18,eighteenth:18,nineteen:19,nineteenth:19,twenty:20,twentieth:20};
    const _sk=t0=>{const mm=String(t0||"").trim().match(/^([A-Za-z]{3,14})[ .:]+([A-Za-z0-9]+)/);if(!mm)return null;
      const stem=mm[1].toLowerCase().replace(/v/g,"u").slice(0,4);let n=mm[2].toLowerCase();
      if(/^\d+$/.test(n))n=+n;else if(_ow[n]!=null)n=_ow[n];
      else{let s=n.replace(/j/g,"i").replace(/u/g,"v");if(!/^[ivxlcdm]+$/.test(s))return null;
        const v={i:1,v:5,x:10,l:50,c:100,d:500,m:1000};let tot=0,pv=0;
        for(let i=s.length-1;i>=0;i--){const q=v[s[i]]||0;tot+=q<pv?-q:q;pv=Math.max(pv,q);}n=tot;}
      return n?stem+":"+n:null;};
    // carry over the REAL page numbers — canon works page by printed column (533…), and
    // a 1..n_pages walk never met them, leaving the running head blank (2026-08-17)
    const seq=(DATA.pages&&DATA.pages.length)?DATA.pages.map(x=>+x.n):Array.from({length:DATA.n_pages||0},(_,i)=>i+1);
    const m={};let t="";for(const p of seq){if(byPage[p]){const k=_sk(byPage[p].t),pk=_sk(t);if(!(k&&pk&&k===pk))t=byPage[p].t;}m[p]=t;}return m;})():null;
  // facsimile works: the scan pane opens by default on DESKTOP only — on phones .facs is a 100vw
  // fixed overlay, so removing no-facs here would cover the text on arrival ("facsimile first
  // loads"); the reader opens it from the thumb bar (LN.fx) when wanted.
  if(!DATA.has_pages)app.classList.add("nopdf","no-facs");
  // the desktop scan-pane default lives in the lane init (mode/fr_lanes restore) — build() must
  // not fight applyLanes(): a classList.remove here only re-opened the pane when a SECOND build
  // ran (sharded stage-2 rebuild), so single-file works — and small sharded works whose target
  // shard loads in the first batch — arrived with the scan hidden while big sharded works showed
  // it (tour43-58 "EN-only" reader bug, root-caused 2026-07-16).
  {const ms=$("#m-study");if(ms)ms.style.display=DATA.has_pages?"":"none";}   // Study needs a scan; hide for born-digital
  /* en-only facsimile works no longer force Study on first visit — default is Read for every work */   // open en-only facsimile works in Study (English + scan)
  // reading: paragraph-level rows (aquinas-style), headings span
  const R=$("#reading");R.innerHTML="";_HSEQ=0;let first=true,_prevTail=null,_prevSec=null,_rhSeen=[],_tocAt=null;   // _prevTail: last body row of the previous folio (flow continuation); _prevSec: previous folio element, so a continued page can carry its apparatus down out of the sentence; _rhSeen: rolling page-top heads (runhead-repeat); _tocAt: curated-nav page→titles (runhead protection authority)
  // CONFESSIONS CARRY NO EDITORIAL MATTER (owner 2026-08-18 'take out all editorial'):
  // the Editor's Introduction pages and outline entries are removed outright BEFORE any
  // contents/nav render. /review still shows everything.
  if(!REVIEW&&/^rc-/.test(String(DATA.slug||DATA.workspace||""))&&(DATA.structure||[]).length>=2
     &&/^\[?\s*editor/i.test(String(DATA.structure[0].title||"").replace(/^\s*\[\s*/,""))){
    const cut=DATA.structure[1].page||0;
    if(cut>0){
      DATA.pages=(DATA.pages||[]).filter(p=>p.n>=cut);
      DATA.structure=DATA.structure.filter(e=>!/^\[?\s*editor/i.test(String(e.title||"")));
      DATA.n_pages=DATA.pages.length;
      if(DATA.title_page&&DATA.title_page<cut)DATA.title_page=0;
    }
  }
  // IN-COLUMN CONTENTS (owner 2026-08-10, schola-thomistica analysis): structure belongs
  // inside the reading column, not only in the sidebar — the work opens with its own outline,
  // collapsible, entries jumping by page. Depth-capped so folio-list works stay clean.
  try{
    const _isLA=s=>{s=String(s).trim();
      if(/^(CAPUT|LIBER|PARS|SECTIO|PROLOGUS|TABULA|INDEX|DISPUTATIO|QUAESTIO|ARTICULUS|DE)\b/i.test(s)&&!/\b(the|of|on|and|chapter|book|part|whether)\b/i.test(s))return true;
      return false;};
    // DEPTH FALLBACK (owner 2026-08-20 "toc inline doesn't work" on EEBO canon works):
    // those outlines put "Front Matter"/"Div1" at depth 2 and the real divisions (THESIS I…)
    // at depth 3+, so a strict depth<=2 filter left fewer than 4 entries and the inline
    // Contents never rendered. Widen only when the shallow cut is too thin to be a TOC.
    const _stAll=readerDisplayOutline().filter(n=>n.title&&!/^[§\s.·—-]+$/.test(String(n.title))&&String(n.title).trim()!=="NA");
    let _stRaw=_stAll.filter(n=>(n.depth==null||n.depth<=2));
    if(_stRaw.length<4)_stRaw=_stAll.filter(n=>(n.depth==null||n.depth<=4));
    // English-when-inline (owner 2026-08-11): a Latin entry sitting beside a same-page sibling
    // is the untranslated twin of that heading — show the English one only.
    const st=_stRaw.filter((n,i)=>{
      if(n.navSourcePath)return true;   // A canonical source division is not an inferred translation echo.
      if(!_isLA(n.title))return true;
      const nb=_stRaw[i-1],na=_stRaw[i+1];
      const same=x=>x&&Math.abs((+x.page||0)-(+n.page||0))<=1&&!_isLA(x.title);
      return !(same(nb)||same(na));});
    // NO CAP (owner 2026-08-18 'stop the cap'): the Contents never suppresses. Very deep
    // trees (Summa-class) default to the top level for scannability WITH the full tree a
    // click away; if there is no usable top level, render everything (list starts collapsed).
    // Logos-style entry labels: "TRACTATE XXIV. From that which is written, After
    // these things..." reads as a wall at x124. Bold the unit+numeral, mute the gloss,
    // truncate hard — one scannable line per entry.
    const _tocLabel=t=>{t=t.replace(/</g,"&lt;");
      const m=t.match(/^((?:TRACTATE|TRACT|SERMO(?:N)?|HOMIL(?:Y|IA)|EPISTLE|EPISTOLA|LETTER|CAPUT|CHAPTER|LIBER|BOOK|PSALM(?:US)?|QUAESTIO|QUESTION|SECTIO|SECTION|PARS|PART|ARTICULUS|ARTICLE|DISTINCTIO|DISTINCTION|ORATIO|ORATION|CANON|CONCIO|LECTIO|LECTURE|DISPUTATIO|DISPUTATION)\s+[IVXLCDM0-9]+[a-z]?)[.,:]?\s+(\S.*)$/i);
      if(!m)return t.slice(0,96);
      let g=m[2].replace(/^(On|Of|From|Concerning|Again on|Also on|Upon)\s+(that|what|the same|these|which|the)\s+(which\s+)?(is\s+)?(written|read|says?|said|follows)[,.:]?\s*/i,"");
      g=g.replace(/^[,.:\s]+/,"");
      if(g.length>64)g=g.slice(0,64).replace(/\s+\S*$/,"")+"\u2026";
      return `<b class="tcu">${m[1]}</b>${g?`<span class="tcg"> ${g}</span>`:""}`;};
    let stv=st;let _tocFull=null;
    if(stv.length>320){const d1=stv.filter(n=>(n.depth||1)<=1);
      if(d1.length>=4&&d1.length<stv.length){_tocFull=st;stv=d1;}}
    if(stv.length>=4){
      const box=el("div","inctoc");
      const _tocLink=n=>`<li class="d${n.depth||1}"><a href="${readerDisplayAttribute(readerOutlineHref(n))}" data-pg="${readerDisplayPageAttr(n,DATA.pages)}" data-title="${readerDisplayAttribute(n.title)}"${n.navSourcePath?` data-source-path="${readerDisplayAttribute(n.navSourcePath)}"`:''}${n.navSourceKey?` data-source-key="${readerDisplayAttribute(n.navSourceKey)}"`:''}>${_tocLabel(String(n.title))}</a></li>`;
      box.innerHTML=`<div class="inctoc-h"><span>Contents</span>${_tocFull?`<button type="button" class="inctoc-d" title="Show every level of the outline">All levels</button>`:""}<button type="button" class="inctoc-t">${stv.length>14?"Expand":"Collapse"}</button></div>`+
        `<ol class="inctoc-l${stv.length>14?" clp":""}${stv.filter(n=>_tocLabel(String(n.title)).includes("tcu")).length>stv.length/2?" selfnum":""}">`+stv.map(_tocLink).join("")+`</ol>`;
      box.querySelector(".inctoc-t").onclick=e=>{const l=box.querySelector(".inctoc-l");l.classList.toggle("clp");
        e.target.textContent=l.classList.contains("clp")?"Expand":"Collapse";};
      const db=box.querySelector(".inctoc-d");
      if(db)db.onclick=()=>{const l=box.querySelector(".inctoc-l");
        l.innerHTML=_tocFull.map(_tocLink).join("");
        l.classList.remove("clp");db.remove();
        const t=box.querySelector(".inctoc-t");if(t)t.textContent="Collapse";};
      box.addEventListener("click",e=>{const a=e.target.closest("a[data-pg]");if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();
        const _pg=a.dataset.pg,_title=a.dataset.title||"";
        goNav(_pg,a,_title);});
      R.appendChild(box);
    }
  }catch(e){}
  // title-page marker: leading leaves (n < title_page) are front matter — collapsed behind one toggle so the
  // reader opens on the actual title page. Owner /review shows everything (every page must stay editable).
  let TP=(!REVIEW&&DATA.title_page)?DATA.title_page:0;
  // editorial-as-preface: a confession whose first section is an "Editor's Introduction" should open
  // on the confession itself — the intro collapses behind the front-matter toggle (kept, one click to read).
  let EDIT_PREFACE=false;
  if(!REVIEW&&DATA.structure&&DATA.structure.length>=2){
    const h0=(DATA.structure[0].title||"").replace(/^\s*\[\s*|\s*\]\s*$/g,"");
    if(/^editor[’'`]?s?\s+introduction\b|^editorial\s+introduction\b/i.test(h0)){
      const firstBody=DATA.structure[1].page||0;
      if(firstBody>TP){TP=firstBody;EDIT_PREFACE=true;}
    }
  }

  const FM_N=TP?DATA.pages.filter(p=>p.n<TP).length:0;
  app.classList.remove("show-fm");let fmBar=false;
  // facsimile scroll-spy + folio observer set up BEFORE render so progressive batches register as built
  const vis=new Set(),sc=$("#scroll"),phEl=$(".ph");
  // an inline page anchor is only a valid position while it sits INSIDE its host folio's box:
  // a content-visibility-skipped host keeps its 2400px placeholder box while a forced layout of
  // its subtree parks the anchors thousands of px below it — phantom positions that landed on
  // top of other pages (Leibniz Pol. VI 2026-09-01: reading p.23, scan stuck on the TOC p.13)
  // the page starts at its "pg. N" marker (jump() scrolls the fmark under the masthead), so the
  // pickers measure the marker's top, not the folio box below it — otherwise every deep link
  // named the PREVIOUS page (folio top 5px under the probe line: Leibniz Pol. VI p.23 → "19")
  const folioTop=f=>{const m=f.previousElementSibling;return ((m&&m.classList&&m.classList.contains("fmark")&&m.getClientRects().length)?m:f).getBoundingClientRect().top;};
  const anchorInHost=el=>{const f=el.closest(".folio");if(!f)return true;const fb=f.getBoundingClientRect(),y=el.getBoundingClientRect().top;return y>=fb.top-1&&y<=fb.bottom+1;};
  pickFolio=()=>{
    if(window.__folioLock&&Date.now()<window.__folioLock)return;   // explicit scan turn in flight — the spy yields
    const r0=sc.getBoundingClientRect().top,probe=(phEl?phEl.offsetHeight:90)+12+14;let pick=null,best=-1e9;
    // +14: jump() lands a folio at its scroll-margin (--phh+12, measured 60–68 after late masthead
    // re-measures) while the probe is ph+12 (61) — a page parked 5px under the line IS the page
    // being read, not its predecessor (Leibniz Pol. VI ?p=23 named 19, 2026-09-01)
    vis.forEach(el=>{const y=folioTop(el)-r0;if(y<=probe&&y>best){best=y;pick=el;}});  // last folio whose top (its pg. marker) crossed the header line
    // reading-edition runs: pages merged into a host folio are located by their inline anchors —
    // without this the scan snapped back to the RUN HOST page when scrolling settled (owner
    // report 2026-08-10, Calov Biblia "stuck at p.3 while reading p.10")
    document.querySelectorAll("#reading .pganchor").forEach(el=>{
      if(!el.offsetParent||!anchorInHost(el))return;   // hidden lane's anchors / phantom anchors must not win
      const y=el.getBoundingClientRect().top-r0;if(y<=probe&&y>best){best=y;pick=el;}});
    if(!pick){let mn=1e9;vis.forEach(el=>{const y=folioTop(el)-r0;if(y<mn){mn=y;pick=el;}});}
    if(pick&&pick.dataset.idx!=null)setFolio(DATA.pages[+pick.dataset.idx]);
  };
  const io=new IntersectionObserver(es=>{es.forEach(e=>{e.isIntersecting?vis.add(e.target):vis.delete(e.target);});pickFolio();},{root:sc,rootMargin:"0px 0px -45% 0px"});
  window.__vis=vis;   // debug handle (harmless)
  // scroll-spy heartbeat: Chrome's scroll anchoring silently shifts positions while late shards
  // re-measure ABOVE the reading point — no scroll event, no IO change — so the pager/scan panel
  // could stay stuck on a mid-churn pick (Lapide QA 2026-07-21: reading fol.464, pager frozen at
  // 126). Re-pick from the live intersection set ~1.2s; setFolio no-ops when unchanged.
  if(window.__frSpyIv)clearInterval(window.__frSpyIv);
  // the heartbeat does its own GEOMETRIC pick over the DOM (not the IO `vis` set): after a
  // full-volume rebuild most folios are unmaterialized 0-height shells and the observer set can
  // hold a stale mid-churn pick (Lapide QA 2026-07-21: reading fol.464, pager frozen at 8) —
  // measuring real heights once per beat always names the folio actually under the masthead.
  window.__frSpyIv=setInterval(()=>{try{
    const r0=sc.getBoundingClientRect().top,probe=(phEl?phEl.offsetHeight:90)+12;
    let pick=null,best=-1e9;
    $("#reading").querySelectorAll(".folio,.pganchor").forEach(el=>{const r=el.getBoundingClientRect();
      if(el.classList.contains("pganchor")&&(!el.offsetParent||!anchorInHost(el)))return;   // hidden lane's / phantom anchor must not win
      if(!r.height&&!el.classList.contains("pganchor"))return;const y=(el.classList.contains("pganchor")?r.top:folioTop(el))-r0;if(y<=probe+14&&y>best){best=y;pick=el;}});
    if(pick&&pick.dataset.idx!=null)setFolio(DATA.pages[+pick.dataset.idx]);
  }catch(e){}},1200);
  const goNav=(p,node,title)=>{
    if(node?.dataset.sourcePath){
      const url=new URL(location.href);url.searchParams.set('section',node.dataset.sourcePath);url.searchParams.set('p',String(p));url.hash='b'+String(p)+'-0';
      if(node.dataset.sourceKey)url.searchParams.set('heading',node.dataset.sourceKey);else url.searchParams.delete('heading');
      if(window.__frNavigateReaderAnchor(url.href)){
        _navClickT=performance.now();$('#nav').querySelectorAll('.nav-node.on,.fol.on').forEach(row=>row.classList.remove('on'));node.classList.add('on');
        if(window.FRReaderContents){const items=readerDisplayOutline();window.FRReaderContents.highlight($('#nav'),window.FRReaderContents.currentIndex(items,DATA.pages,p,window.__readerChoice));}
        if(innerWidth<1500)app.classList.add('nosb');
      }
      return;
    }
    const ttl=title??(node&&node.querySelector&&node.querySelector(".nn-t")?node.querySelector(".nn-t").textContent:null);
    const request=rememberReaderChoice(p,ttl||'');
    const renderedPage=window.FRMigneNavigation?.openingKey(DATA,p)??p;
    // shard-streaming guard (2026-07-20, same fix as the pager): if the target folio hasn't rendered
    // yet on a large work, queue it as the settle target and pull the remaining shards — a bare jump()
    // was a silent no-op that left the reader at page 1.
    if(!$("#reading").querySelector(`.folio[data-page="${renderedPage}"]`)&&DATA&&(DATA.__loadRest||DATA.pages.some(page=>String(page.n)===String(renderedPage)))){
      window.__frTgt=p;window.__frUserScrolled=false;
      if(DATA.__loadRest)DATA.__loadRest().catch(()=>{});
      // retry until the folio renders (progressive build may still be streaming DOM), then jump
      let k=0;const iv=setInterval(()=>{
        if(request!==window.__readerNavSerial){clearInterval(iv);return;}
        if($("#reading").querySelector(`.folio[data-page="${renderedPage}"]`)){clearInterval(iv);jump(p,ttl);}
        else if(++k>120)clearInterval(iv);},250);
    }
    jump(p,ttl);   // jump + light up the clicked node directly (scroll-spy is suppressed briefly so the jump's scroll can't re-pick a neighbouring entry)
    // settle chain (2026-07-20): content-visibility re-measures above the target keep dragging the
    // scroll off — correct for ~3s unless the reader scrolls deliberately (same as deep-links).
    // anti-flicker (owner 2026-07-21): after the first correction only re-jump on BIG drift
    // (>120px), stop once stable twice, cap total corrections — repeated small re-jumps read
    // as flicking while content-visibility re-measures settle.
    // measure the element jump actually scrolled (owner 2026-07-28: measuring the folio while jump
    // scrolled the fmark/heading made corrections ping-pong — "navs are snapping").
    {let k=0,st=0,cj=0;window.__frUserScrolled=false;const iv=setInterval(()=>{
      if(request!==window.__readerNavSerial||window.__frUserScrolled||++k>12||st>=2||cj>=4){clearInterval(iv);return;}
      const t=(window.__frJumpEl&&window.__frJumpEl.isConnected)?window.__frJumpEl:$("#reading").querySelector(`.folio[data-page="${renderedPage}"]`);
      if(t){const off=Math.abs(t.getBoundingClientRect().top-((document.querySelector('.ph')?.offsetHeight||64)+14));
        if(off>(cj?120:40)){jump(p,ttl);cj++;st=0;}else st++;}
    },260);}
    if(node){_navClickT=performance.now();$("#nav").querySelectorAll(".nav-node.on,.fol.on").forEach(f=>f.classList.remove("on"));node.classList.add("on");}
    if(window.FRReaderContents){const items=readerDisplayOutline();window.FRReaderContents.highlight($('#nav'),window.FRReaderContents.currentIndex(items,DATA.pages,p,window.__readerChoice));}
    if(innerWidth<1500)app.classList.add("nosb");};   // close the drawer (keep open on very wide screens)
  // one folio (fmark + section), appended to the reading column and observed
  function renderFolio(pg,pi){
    const isFront=TP&&pg.n<TP,isTitle=TP&&pg.n===TP;
    // skip blank born-digital pages: AS digitizes each leaf as a text-page + an image-only page (data-page='NA',
    // no OCR text), and footnote-banking empties the marginalia leaves — both render as blank folios. Hide them
    // (facsimile works keep blanks: they still show the scan image). Title/front-matter kept.
    if(DATA.has_pages===false&&!isFront&&!isTitle&&!((pg.la||"").replace(/#/g,"").trim())&&!((pg.en||"").replace(/#/g,"").trim()))return;
    if(TP&&FM_N&&!fmBar&&pg.n>=TP){fmBar=true;   // the one reveal toggle, just above the title page
      const t=el("div","fmtoggle");t.title=EDIT_PREFACE?"Show / hide the Editor’s Introduction":"Show / hide the preliminary leaves before the title page";
      t.innerHTML=EDIT_PREFACE
        ?`<span class="lab"><b>Editor’s Introduction</b> <span style="opacity:.7">· editorial preface · tap to read</span></span><span class="do"></span>`
        :`<span class="lab"><b>Front matter</b> — ${FM_N} preliminary ${FM_N>1?"leaves":"leaf"} before the title page <span style="opacity:.7">· scan notice · library marks · blank leaves</span></span><span class="do"></span>`;
      t.onclick=()=>app.classList.toggle("show-fm");R.appendChild(t);}
    const fm=el("div","fmark"+(isFront?" frontmatter":"")+(isTitle?" titlepage":""));
    const _fmlab=isTitle?"title page":(pg.title?esc(enHalf(pg.title)):((SECMAP&&SECMAP[pg.n])?esc(enHalf(SECMAP[pg.n]).slice(0,80)):(DATA.has_pages?`scan ${pg.n} of ${DATA.n_pages}`:(DATA.page_labels&&DATA.page_labels[pg.n]?esc(pageSay(pg.n)):`section ${pg.n}`))));
    fm.innerHTML=`<span class="ff" role="button" tabindex="0">${esc(locOf(pg.n))}</span><span class="fr"></span><span class="fm">${_fmlab}</span>`;
    // researcher affordance: clicking the folio pill copies a full citation + deep link
    {const ff=fm.querySelector(".ff");ff.title="Click to copy the citation for this page";
     ff.onclick=()=>{const a=(Array.isArray(DATA.author)?DATA.author.join(", "):(DATA.author||"")),
       url=location.origin+"/the-faith-received/read/?w="+encodeURIComponent(DATA.slug||"")+(DATA.pld_source_view?'&pldpart='+DATA.pld_source_view.id:'')+"#b"+(window.FRColumns?.own(pg.n)??pg.n)+"-0",
       // the academic note (read-tools.js __frCite, cite-core.js) once it has loaded; the older line until then
       cite=(window.__frCite&&window.__frCite(pg.n,url,"en"))||([a,[DATA.title,seriesOf(DATA.volume)?.label||DATA.volume].filter(Boolean).join(", "),locOf(pg.n)].filter(Boolean).join(", ")+" — "+url);
       if(DATA.page_labels&&DATA.page_labels[pg.n])cite=cite.split("p. "+pg.n).join(pageSay(pg.n));
       navigator.clipboard.writeText(cite).then(()=>{const old=ff.textContent;ff.textContent="✓ copied";
         setTimeout(()=>{ff.textContent=old;},1200);}).catch(()=>{});};}
    R.appendChild(fm);
    const sec=el("section","folio"+(isFront?" frontmatter":"")+(isTitle?" titlepage":""));sec.dataset.idx=pi;sec.dataset.page=pg.n;
    // RUNHEAD STRIP (Reding QA 2026-07-21): the print repeats a short caps running head at each
    // page top ("EPISTOLA", "PRÆFATIO.", "AD B. VIRGINEM") — page furniture that lands mid-sentence
    // in Flow ("…the new and the ancient TO THE BLESSED VIRGIN Testament Mysteries"). It arrives
    // either as a ### line or fused as the body's FIRST LINE, so strip at TEXT level, both lanes.
    // Signals (either suffices): A. SEAM — the previous page ends mid-clause in either lane (a real
    // division after a truncated sentence is typographically impossible); B. REPEAT — the same short
    // caps text opened one of the recent folios (running heads recur; numbered divisions differ).
    // First occurrences (the real section heads) survive and seed the repeat detector. Scan keeps
    // the original page furniture.
    let _laTxt=pg.la,_enTxt=pg.en;
    if(!isFront&&!isTitle&&!REVIEW){   // owner /review shows the RAW lanes — display filters off (every line must stay visible/editable)
      // INDEX GUARD (owner 2026-07-21): a printed-index page's entries are REAL content — never
      // strip lines there; the ixfolio compact layout handles the clutter instead.
      const _exl=(((pg.en||pg.la||"").match(/[^\n]+/g))||[]).map(l=>l.trim()).filter(l=>l&&!/^\[\^/.test(l));
      const _exnt=_exl.filter(l=>/(\b\d{1,4}|\bibid)\s*\.?\s*$/i.test(l)).length;
      const _isix=(_exl.length>=10&&_exnt>=8&&_exnt>=_exl.length*0.55)||(_exnt>=12&&_exnt>=_exl.length*0.4);
      const _pv=pi>0?DATA.pages[pi-1]:null;
      const _tl=t=>{const ls=String(t||"").trim().split("\n").filter(l=>l.trim()&&!/^\[\^/.test(l.trim())&&!/^#+\s*$/.test(l.trim()));
        return ls.length?ls[ls.length-1].trim().slice(-1):"";};
      const _seam=_pv?(/[a-zà-öø-ÿ0-9,;:—–-]/.test(_tl(_pv.la))||/[a-zà-öø-ÿ0-9,;:—–-]/.test(_tl(_pv.en))):false;
      const _rhFold=s=>String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-zA-Z]/g,"").toLowerCase();
      // CURATED-TOC AUTHORITY (owner 2026-07-21: "we did the toc run so we know where things
      // actually are") — a page-top head that matches a curated nav entry at this page (±1) IS the
      // real division: never strip it, in EITHER lane (asymmetric strips would desync the rows).
      // Match by fold-containment or by shared roman numeral with the entry sitting at this page.
      if(!_tocAt){_tocAt={};(DATA.structure||[]).forEach(e=>{if(Number.isInteger(e.page))(_tocAt[e.page]=_tocAt[e.page]||[]).push(String(e.title||""));});}
      const _prot=bare=>{
        const k=_rhFold(bare);
        const rs=(bare.toUpperCase().match(/\b[IVXLCDM]{1,7}\b/g)||[]);
        for(const pp of [pg.n-1,pg.n,pg.n+1]){
          for(const t of (_tocAt[pp]||[])){
            const tf=_rhFold(t);
            if(k.length>=6&&(tf.indexOf(k)>=0||(tf.length>=6&&k.indexOf(tf)>=0)))return true;
            if(rs.length&&rs.some(r=>new RegExp("\\b"+r+"\\b").test(" "+t.toUpperCase()+" ")))return true;
          }
        }
        return false;};
      const _cand=t=>{
        if(!t)return null;
        const body=String(t).replace(/^\s+/,""),lines=body.split("\n");
        const bare=((lines[0]||"").trim()).replace(/^#{1,6}\s*/,"").trim();
        if(!bare||bare.length>48||_capsRatio(bare)<0.8)return null;
        const k=_rhFold(bare);return k?{bare,k,lines}:null;};
      const cl=_cand(pg.la),ce=_cand(pg.en);
      if(!_isix&&(cl||ce)&&!((cl&&_prot(cl.bare))||(ce&&_prot(ce.bare)))){
        for(const c of [cl,ce]){
          if(!c)continue;
          if(_seam||_rhSeen.indexOf(c.k)>=0){c.lines.shift();if(c===cl)_laTxt=c.lines.join("\n");else _enTxt=c.lines.join("\n");}
          else{_rhSeen.push(c.k);if(_rhSeen.length>12)_rhSeen.shift();}   // survivor = a real page-top head; seed the repeat detector
        }
      }
    }
    const SL=splitApp(_laTxt),SE=splitApp(_enTxt);                      // apparatus out of the body, banked at folio foot
    let _lb=blocks(SL.main),_eb=blocks(SE.main);if(DATA&&DATA.has_pages===false){const _s=symLanes(_lb,_eb);_lb=_s[0];_eb=_s[1];}
    const r=buildRows(_lb,_eb,first);first=r.first;
    r.nodes.forEach(n=>sec.appendChild(n));
    // printed-index folio: mostly headings (the book's own Tabula/Index transcribed as ###) → demote
    // the whole folio to a compact list so it can't clog reading. Body prose keeps normal styling.
    {const _nh=sec.querySelectorAll(".row.rhead").length,_nr=sec.querySelectorAll(".row").length;
     // pure-text signals, usable for THIS page and its neighbours:
     // (a) number-tailed lines (Reding QA 2026-07-21): most lines end with a locator;
     // (b) ordinal-run (Sabunde SERIES 2026-07-22): ≥5 SHORT lines led by "CCXIII."/"12." —
     //     a printed TOC whose entries were transcribed as ### heads WITHOUT locators renders
     //     as giant heads mixed with prose otherwise. avg≤160ch excludes numbered quaestio/thesis
     //     BODIES (Voetius p99 class: same ordinals, long paragraphs — must stay normal prose).
     const _ixTxt=t=>{
       const L=((String(t||"").match(/[^\n]+/g))||[]).map(l=>l.trim()).filter(l=>l&&!/^\[\^/.test(l));
       if(L.length<6)return{ix:false,no:0};
       const nt=L.filter(l=>/(\b\d{1,4}|\bibid)\s*\.?\s*$/i.test(l)).length;
       const o=L.filter(l=>/^#{0,6}\s*(?:[IVXLCDM]{1,10}|\d{1,4})[.:]\s+\S/.test(l));
       const nn=L.filter(l=>/^\d{1,4}\.?$/.test(l)).length;
       const avg=o.length?o.reduce((a,l)=>a+l.length,0)/o.length:1e9;
       // index ENTRIES are short lines; citation-dense PROSE (AS Loci works: lines ending in
       // verse numbers) is long lines — median length separates them (owner FP 2026-08-10,
       // 'LOCUS III De Christi Deitate' body stamped "printed index")
       const med=L.slice().sort((a,b)=>a.length-b.length)[Math.floor(L.length/2)].length;
       return{ix:((L.length>=10&&nt>=8&&nt>=L.length*0.55)||(nt>=12&&nt>=L.length*0.4)
              ||(o.length>=5&&(o.length+nn)>=L.length*0.6&&avg<=160))&&med<=90,no:o.length};};
     const _cur=_ixTxt(pg.en||pg.la);
     // INDEX SCOPE (owner 2026-08-10): printed-index treatment is for FACSIMILE works only —
     // CL/SCTA born-digital have no printed indexes, and AS indexes get a bespoke renderer later.
     let _ixOn=(DATA.has_pages===true)&&((_nh>=8&&_nh>=_nr*0.6)||_cur.ix||(INDEX_PAGES&&INDEX_PAGES.has(teiNorm(pg.n))));   // meta.index_pages is the corpus's own word on which leaves are printed indexes/contents (Urraburu contents leaves rendered as display heads, owner 2026-09-04)
     // sandwich smoothing: a page with a few (possibly long) ordinal entries BETWEEN two index
     // pages is the same printed list — heal the seam so one list never renders three ways
     if(!_ixOn&&_cur.no>=3&&pi>0&&pi<DATA.pages.length-1){
       const _pv=DATA.pages[pi-1],_nx=DATA.pages[pi+1];
       if(_ixTxt(_pv.en||_pv.la).ix&&_ixTxt(_nx.en||_nx.la).ix)_ixOn=true;}
     if(!isTitle&&_ixOn){sec.classList.add("ixfolio");
       const chip=el("div","ixchip");chip.textContent="printed index";sec.prepend(chip);}}
    let bi=0;sec.querySelectorAll(".row").forEach(rw=>{if(!rw.classList.contains("rhead")&&!rw.classList.contains("rtoc")&&!rw.classList.contains("rapp"))rw.id="b"+pg.n+"-"+(bi++);});  // stable per-¶ ids for highlights/notes/translations (apparatus rows excluded)
    const ab=appBank(SL.notes,SE.notes);if(ab)sec.appendChild(ab);
    // ── flow continuation: when the printer split a sentence across the page break, mark the
    // two half-paragraphs (.tail on the previous page's last row, .cont on this page's first)
    // so Flow mode closes the false gap and drops the false indent. Heuristic: previous text ends
    // mid-clause (letter/comma/colon/dash — no terminal punctuation) AND this page opens lowercase.
    let _thisCont=false;
    if(isFront||isTitle){_prevTail=null;_EDSEC=null;}
    else{
      // the SOURCE lane carries the print's continuation signal — translations often round a
      // fragment into a capitalized sentence, hiding the seam (Leibniz EN, 2026-07-18)
      // A .row.seg holds SEVERAL .sp sub-pairs, so querySelector(".la") returns the row's FIRST
      // Latin cell. Using that for the page TAIL compared the wrong end of the leaf: Rivet p8
      // reported '…fraudes eius detegendi.' (a full stop, test fails) when the page truly ends
      // '…mutuis se vulneribus conficerent;' — so the continuation onto p9 was never detected and
      // the sentence reopened as a new paragraph. Take the LAST cell for a tail, the FIRST for a head.
      const laneTxtAt=(r,wantLast)=>{
        const pick=sel=>{const n=r.querySelectorAll(sel);return n.length?n[wantLast?n.length-1:0]:null;};
        const la=pick(".la");
        if(la&&la.textContent.trim())return la.textContent;
        const en=pick(".en");
        return en?(en.textContent||""):"";
      };
      const laneTxt=r=>laneTxtAt(r,false);
      const brows=[...sec.querySelectorAll(".row")].filter(x=>!x.classList.contains("rhead")&&!x.classList.contains("rtoc")&&!x.classList.contains("rapp"));
      const firstRow=sec.querySelector(".row");   // if the page OPENS with a heading/TOC, it's a real division — never a continuation
      const head=brows[0];
      // SCRIPTS AT THE PAGE TURN (12-18, Corpus iuris civilis): a page that ends in Latin never runs on into a page that opens in
      // Greek, nor Greek into Latin. The Code and the Novels print a Greek law and its Latin version side by side, and the turn joined
      // the Latin of one page to the Greek of the next (598 of 610 joined turns in the Novels). Judged on the source lane.
      window.__frSameScript=window.__frSameScript||function(a,b){
        const sc=s=>{let g=0,l=0;for(const c of s){if(/[\u0370-\u03ff\u1f00-\u1fff]/.test(c))g++;else if(/[A-Za-z\u00c0-\u024f]/.test(c))l++;}return g+l<12?"":(g>l?"gr":"la");};
        const A=sc(String(a||"").slice(-300)),B=sc(String(b||"").slice(0,300));
        return !A||!B||A===B;};
      if(_prevTail&&head&&firstRow===head&&window.__frSameScript(_prevTail.txt,laneTxt(head))){
        const ht=laneTxt(head).trim();
        if(ht&&/\b(?:lib|cap|vers|ver|fol|tom|art|dist|sect|tit|num|col|pag|loc|seq)\.$/i.test(_prevTail.txt)&&/^[IVXLCDM0-9]/.test(ht)){head.classList.add("cont");_prevTail.row.classList.add("tail");}
        else if(ht&&/[a-zà-öø-ÿ0-9,;:—–-]$/.test(_prevTail.txt)&&(/^[a-zà-öø-ÿ(\["'«‘“]/.test(ht)||(/[a-zà-öø-ÿ0-9]$/.test(_prevTail.txt)&&/^[A-ZÀ-Þ][a-zà-öø-ÿ]/.test(ht)&&!/^(?:Cap|Lib|Quaest|Art|Sect|Disp|Tit|Pars|Prop)/.test(ht)))){
          head.classList.add("cont");_prevTail.row.classList.add("tail");_thisCont=true;}
      }
      const last=brows[brows.length-1];
      if(last){const lt=laneTxtAt(last,true).trim();if(lt)_prevTail={row:last,txt:lt};}   // TAIL = last sub-pair
    }
    // GAPPY-PAGE RESCUE: if most rows pair a short cell against a very long one, the shared
    // row heights create dead space — re-flow this section as two independent columns.
    try{
      const rws=[...sec.querySelectorAll(".row")].filter(r=>!r.classList.contains("rhead")&&!r.classList.contains("rtoc")&&!r.classList.contains("rapp"));
      // NEVER restructure sub-paired rows: a .row.seg holds .sp pairs, and lifting only its first
      // .la/.en shreds the pairing (owner screenshot 2026-08-09: boxed Latin cells, dead space).
      // A .row.seg holds .sp sub-pairs; lifting only its first .la/.en shreds the pairing. But
      // skipping the WHOLE section whenever ONE such row exists left 29-row sections row-locked
      // off a single seg row — and a grid row stretches both cells to the taller one, so every
      // Latin paragraph was padded out to the length of its (~20% longer) translation.
      // Owner screenshot 2026-08-09: an 8-line void in the Latin column of Polanus IX.
      // FIX: stack each RUN of consecutive ordinary rows; leave seg rows untouched in place.
      const isSeg=r=>!!(r.querySelector(".sp")||r.classList.contains("seg"));
      let run=[],stacked=false;
      const flushRun=()=>{
        if(!run.length)return;
        const w=el("div","stkwrap"),c1=el("div","stk stk-la"),c2=el("div","stk stk-en");
        const first=run[0];
        run.forEach(r=>{
          const la=r.querySelector(".la"),en=r.querySelector(".en");
          if(en&&r.id){en.id=r.id;r.removeAttribute("id");}   // deep links point at the EN cell
          // CARRY THE SEAM CLASSES. .tail/.cont are set on the ROW just above, and every rule for
          // them is scoped '.row.cont' — lifting the cells out of the row silently dropped the
          // page-break re-join, so a sentence the printer split across leaves reopened as a new
          // indented paragraph (owner 2026-08-09: "why would a paragraph start mid sentence").
          ["cont","tail"].forEach(cl=>{ if(r.classList.contains(cl)){ if(la)la.classList.add(cl); if(en)en.classList.add(cl); } });
          if(la)c1.appendChild(la);
          if(en)c2.appendChild(en);
        });
        w.appendChild(c1);w.appendChild(c2);
        first.parentNode.insertBefore(w,first);
        run.forEach(r=>{if(!r.childElementCount)r.remove();});
        stacked=true;run=[];
      };
      // A RUN IS DOM-CONSECUTIVE (owner 2026-09-23, the Tetrapolitan Confession p. 11): rws has the head rows filtered out,
      // so two prose rows with a chapter head between them looked consecutive and one run pulled every later paragraph
      // above its own heading — the heads stacked, empty, at the foot of the page. A run is cut wherever the next row is
      // not the DOM neighbour of the last one, and every run is taken before any row moves.
      const runs=[];
      rws.forEach(r=>{ if(isSeg(r)){if(run.length)runs.push(run);run=[];return;}
        if(run.length&&r.previousElementSibling!==run[run.length-1]){runs.push(run);run=[];}
        run.push(r); });
      if(run.length)runs.push(run);
      runs.forEach(x=>{run=x;flushRun();});
      if(stacked)sec.classList.add("sec-stacked");
    }catch(e){}
    // SMOOTH READING (owner 2026-08-09: "the reading experience must be perfect").
    // In Flow, a sentence the printer split across the leaf has to close up — but page N's
    // footnote bank sat physically between N's prose and N+1's prose, so no seam rule could ever
    // join them (measured: a 120px gap where a paragraph gap is 9px). When this page CONTINUES
    // the previous one, carry the previous page's apparatus down to sit after THIS page's text.
    // Applied per page it cascades, so a run of continued leaves reads as one unbroken column
    // with its notes gathered at the end of the run, each still labelled with its own folio.
    try{
      if(_thisCont&&_prevSec&&document.getElementById("app").classList.contains("rflow")){
        const carry=[..._prevSec.querySelectorAll(":scope > .apptog, :scope > .row.rapp")];
        carry.forEach(n=>sec.appendChild(n));
      }
    }catch(e){}
    _prevSec=sec;
    R.appendChild(sec);io.observe(sec);
  }
  // TEI PATH (2026-08-10): folio content built straight from the parsed TEI sidecars — bypasses
  // splitApp/blocks/buildRows entirely. Same section.folio[data-idx][data-page] + fmark contract
  // as renderFolio() above, so scroll-spy/jump()/scan-pane are unaffected by which path rendered
  // a given folio. Structural pairing: k-th LA element of a tag pairs with k-th EN element of the
  // SAME tag (head↔head, p↔p, list↔list, quote↔quote); leftovers render single-lane. Notes reuse
  // the existing appBank() so footnote click/sheet wiring (.row.rapp, data-fnid) is untouched.
  // heads pair head↔head; ALL body tags (p/list/quote) share ONE positional queue — a LA
  // <quote> facing an EN <p> still pairs side-by-side (owner 2026-08-10 Capreolus screenshots:
  // per-tag queues left tag-mismatched lanes unpaired → staggered solo rows + blank columns).
  function teiKids(els){const q={head:[],body:[]};
    (els||[]).forEach(e=>{if(e.localName==="head"&&(e.getAttribute("rend")||"")!=="lemma")q.head.push(e);
      else if(e.localName==="p"||e.localName==="ab"||e.localName==="list"||e.localName==="quote"||e.localName==="table"||e.localName==="figure")q.body.push(e);});return q;}
  function apxBy(e,ty){const by=(typeof DATA!=="undefined"&&DATA&&DATA.apparatus&&DATA.apparatus.by)||{};
    return (e.getAttribute("resp")||by[ty]||by["*"]||"editors’ apparatus").replace(/^#/,"");}
  function teiInline(node){let out="";
    node.childNodes.forEach(c=>{
      if(c.nodeType===3)out+=inl(c.nodeValue,false);
      else if(c.nodeType===1)out+=c.localName==="foreign"?`<span lang="${esc(c.getAttribute("xml:lang")||"")}">${esc(c.textContent)}</span>`
        :c.localName==="label"?`<span class="rl">${esc(c.textContent.trim())}</span> `
        :c.localName==="ref"?(t=>{const id=t.replace(/^#n-?/,"");
          // Leibniz screenshots 2026-08-25: v599n1/ed599 machine keys rendered as raw digits
          // ("599 599") in the reading flow — Akademie ids are ° marks, variants dimmed (md-path parity)
          return /^v\d+n\d+$/.test(id)?`<sup class="fnref deg fvar"><a href="${esc(t)}" title="textual variant">°</a></sup>`
               :/^(ed\d+|\d+n\d+)$/.test(id)?`<sup class="fnref deg"><a href="${esc(t)}" title="editors’ note">°</a></sup>`
               :`<sup class="fnref"><a href="${esc(t)}">${esc(c.getAttribute("n")||(t.match(/\d+/)||["*"])[0])}</a></sup>`;})(c.getAttribute("target")||"#")   // WA 2026-09-01: printed cue travels on ref@n (ids are page-keyed)
        :c.localName==="hi"&&/gapfill/.test(c.getAttribute("rend")||"")?`<span class="${esc(c.getAttribute("rend"))}" title="${/inferred/.test(c.getAttribute("rend"))?"restored from the surviving letters":"restored from the scan"}">${esc(c.textContent)}</span>`
        :c.localName==="hi"?(r=>r.includes("bold")?`<b>${esc(c.textContent)}</b>`:r.includes("sup")?`<sup>${esc(c.textContent)}</sup>`:r.includes("caps")||r==="sc"?`<span style="font-variant:small-caps">${esc(c.textContent)}</span>`:`<i>${esc(c.textContent)}</i>`)(String(c.getAttribute("rend")||"italic").toLowerCase())   // 2026-08-23: was always <b>; @rend now honoured, italic default (the TEI convention for a bare <hi>)
        :c.localName==="milestone"&&c.getAttribute("unit")==="turn"?`<i class="tmk" data-who="${esc(c.getAttribute("type")==="narration"?"":String(c.getAttribute("who")||"").replace(/^#/,"")).replace(/"/g,"&quot;")}"></i>`
        :c.localName==="fw"?""                                   // furniture (running-head/title echo) inside a paragraph: not text to read (Akademie, 2026-08-29)
        :c.localName==="note"?`<span class="mnote${(c.getAttribute("type")||"")==="headnote"?" headnote":""}">${esc(c.textContent.trim())}</span>`
        :c.localName==="list"&&c.getAttribute("type")==="eebo-list"?teiCell(c)
        :c.localName==="p"&&node.localName==="item"&&node.parentNode?.getAttribute("type")==="eebo-list"?`<p>${teiInline(c)}</p>`
        :inl(c.textContent,false);
    });
    return linkScriptureHTML(out);}
  function teiSourceHeadingAttrs(e,page){
    if(e.localName!=="head"&&e.getAttribute("data-source-heading")!=="true")return "";
    if(!e.getAttribute("data-source-path")&&!e.getAttribute("data-source-paths"))return "";
    const key=!e.getAttribute('data-source-keys')&&page!=null&&typeof window!=='undefined'&&window.FRSourceOutline?.targetKey(page,e.textContent,e.__frSourcePrimaryPath===e.getAttribute('data-source-path')?'primary':'');
    return ' data-source-heading="true"'+(key?` data-source-keys="${esc(key)}"`:'')+["data-source-path","data-source-paths","data-source-region","data-source-regions","data-source-keys"].map(name=>{
      const value=e.getAttribute(name);return value!=null?` ${name}="${esc(value)}"`:"";}).join("");
  }
  function teiCell(e,pgN){
    if(!e)return "";
    const sourceAttrs=teiSourceHeadingAttrs(e,pgN);
    if(e.localName==="head"){
      let ht=teiInline(e);
      // VERSE LEMMA heads (Lapide, owner 2026-08-31): 'Vers. 10. 10. ET VOCAVIT…' is a compact commentary
      // lemma in the print, not a display heading — set it as a lemma paragraph; also collapse the doubled
      // numeral our margin-glue produced ('Vers. 10. 10.' → 'Vers. 10.')
      ht=ht.replace(/^((?:Vers|Verse|V)\.?\s*)(\d+)\.\s*\2\./,'$1$2.');
      if(/^(?:Vers\.|Verse\b|V\.\s*\d)/.test(ht))return `<p class="vlem"${sourceAttrs}>${ht}</p>`;
      if((e.getAttribute("rend")||"")==="editorial")return `<h3 class="csub inflow editorial"${sourceAttrs}>${ht}</h3>`;
      // COMMENTARY LEMMATA (Scholarios on Aristotle/Aquinas, owner 2026-09-10 "clean up the scholarios"): a
      // <head rend="lemma"> is the printed incipit lead-in ("Εἰ δὲ ἡ τέχνη." / "But if art."), set as a lemma
      // paragraph like the verse lemmata — never a display heading, never a TOC row.
      if((e.getAttribute("rend")||"")==="lemma")return `<p class="vlem"${sourceAttrs}>${ht}</p>`;
      return `<h3 class="csub inflow"${sourceAttrs}>${ht}</h3>`;
    }
    // margin note kept IN-FLOW at its text position (owner 2026-08-12 'get margins right'):
    // renders as the .mnote aside, not a bank footnote
    // EDITORS' APPARATUS IN THE TEXT (owner 2026-09-30, Scotus De Anima on MereO: "we want to be able to read the commentary
    // and scholia but clearly label not hide"): <note rend="apparatus" type="commentary|summary|sources"> is read where it
    // stands, full size, set off by a rule and labelled — never folded into the folio's notes, never mistaken for the author
    if(e.localName==="note"&&(e.getAttribute("rend")||"")==="apparatus"){
      const ty=e.getAttribute("type")||"",lab=({summary:"Scholium",commentary:"Commentary",sources:"Sources",source:"Sources"})[ty]||"Editors’ note",by=apxBy(e,ty);
      return `<p class="apx apx-${esc(ty)}" data-apx="${lab}" data-by="${esc(by)}" title="${lab} (${esc(by)}, not the author’s own text)">${teiInline(e)}</p>`;}
    if(e.localName==="note")return `<p class="mnp"><span class="mnote${(e.getAttribute("type")||"")==="headnote"?" headnote":""}">${teiInline(e)}</span></p>`;
    if(e.localName==="list"){
      if(e.getAttribute("type")==="eebo-list"){
        const tag=e.getAttribute("rend")==="ordered"?"ol":"ul";
        const items=Array.from(e.childNodes).map(child=>child.nodeType===3?inl(child.nodeValue,false)
          :child.localName==="item"?`<li${child.getAttribute("part")==="M"?' style="list-style:none"':""}>${teiInline(child)}</li>`
          :child.localName==="head"?`<li style="list-style:none"${teiSourceHeadingAttrs(child,pgN)}><b>${teiInline(child)}</b></li>`
          :child.localName==="list"?`<li style="list-style:none">${teiCell(child,pgN)}</li>`:teiCell(child,pgN)).join("");
        return `<${tag} class="eebo-source-list">${items}</${tag}>`;
      }
      const its=[...e.children].filter(c=>c.localName==="item");
      if(e.getAttribute("type")!=="index")return its.map(it=>`<p>${teiInline(it)}</p>`).join("");
      // REHAUL P5 (2026-08-17): a genuine tail-of-volume finding aid (DESIGN.md §2) gets its own
      // renderer instead of the mid-work tabula typography below. Gated per-PAGE (pgN, passed in
      // by renderFolioTEI's teiCell() call sites) against INDEX_PAGES (§2.2) — a work with no flag
      // for this page falls straight through to the unmodified tabula branch beneath, byte-
      // identical to before this patch.
      if(pgN!=null&&INDEX_PAGES&&INDEX_PAGES.has(teiNorm(pgN))){
        return renderTrueIndex(its,INDEX_PAGES.get(teiNorm(pgN)));
      }
      // printed-index typography (owner 2026-08-10 TABULA scan): hierarchy like the print —
      // DISTINCTIO small-caps entry heads, Quaestio, italic Utrum lines, (p. N.) as jump links
      const denseL=its.length>=6&&its.filter(it=>{const r=it.textContent.trim();return r.length<=28&&/\d/.test(r);}).length>=0.6*its.length;
      return `<div class="ixl${denseL?" ixdense":""}">`+its.map(it=>{
        const raw=it.textContent.trim();
        const lv=/^(distinctio|distinction|liber|tabula|table|index)\b/i.test(raw)?"ix1"
                :/^(quaestio|question|q\.)\b/i.test(raw)?"ix2"
                :/^(utrum|whether)\b/i.test(raw)?"ix3":"ix4";
        let t=teiInline(it).replace(/\((?:p|pag)\.\s*(\d+)\s*\.?\s*\)/g,(m,n)=>`<a class="pgo" data-p="${parseInt(n,10)}" href="#">(${"p. "+n}.)</a>`);
        // Akademie contents (Leibniz Vorausedition, 2026-08-28): the entry's trailing six-digit
        // code is the piece's folio label, not a page number; meta.piece_pages (built by
        // leibniz_toc_rebuild.py from the volume's own running heads) maps it to our page.
        const PP=DATA&&DATA.piece_pages;
        if(PP)t=t.replace(/(?:\.\s*){2,}\s*(\d{6})(?!\d)\s*$/,(m,c)=>PP[c]?` <span class="dots"></span><a class="pgo tp" data-p="${PP[c]}" href="#">${c}</a>`:m)
                .replace(/(?:^|\s)(\d{6})(?!\d)\s*$/,(m,c)=>PP[c]?` <span class="dots"></span><a class="pgo tp" data-p="${PP[c]}" href="#">${c}</a>`:m);
        return `<p class="${lv}">${t}</p>`;}).join("")+`</div>`;
    }
    if(e.localName==="ab"){
      // TEI anonymous block: the disputation turn (Piscator–Lucius–Gataker). Render as a
      // paragraph; @who initials become a quiet leading tag.
      const who=(e.getAttribute("who")||"").replace(/^#/,"");
      return `<p>${who?`<b class="abwho">${esc(who)}.</b> `:""}${teiInline(e)}</p>`;}
    if(e.localName==="figure"){
      // PLATES (owner 2026-09-02, Westminster Minutes): <figure><graphic url> renders the
      // image the work hosts beside its TEI; caption from <head>/<figDesc>
      const g=[...e.querySelectorAll("*")].find(x=>x.localName==="graphic");
      const cap=[...e.children].find(c=>/^(head|figDesc)$/.test(c.localName));
      const u=g&&g.getAttribute("url");
      if(!u)return "";
      const src=/^https?:/.test(u)?u:`${BLOB}/v1/works/${esc(String((DATA&&DATA.slug)||""))}/${esc(u)}`;
      return `<figure class="teifig"><img loading="lazy" src="${src}" alt="${esc(cap?cap.textContent.trim():"Plate")}">${cap?`<figcaption>${esc(cap.textContent.trim())}</figcaption>`:""}</figure>`;}
    if(e.localName==="table"){
      // BD back-matter (errata etc.): real table typography
      const rows=[...e.children].filter(c=>c.localName==="row").map(r=>{
        const cs=[...r.children].filter(c=>c.localName==="cell").map(c=>`<td>${esc(c.textContent.trim())}</td>`).join("");
        return `<tr${(r.getAttribute("role")||"")==="label"?' class="tlab"':""}>${cs}</tr>`;}).join("");
      return `<div class="teitblwrap" style="overflow-x:auto"><table class="teitbl">${rows}</table></div>`;}
    const pv=e.previousElementSibling;
    const pre=(e.localName==="p"&&pv&&pv.localName==="label"&&(pv.getAttribute("rend")||"")==="run-in")
      ?`<span class="rl">${esc(pv.textContent.trim())}</span> `:"";
    // RAMIST DIAGRAMS ON THE TEI PATH (owner 2026-08-18, Baxter Methodus p.24 'the reader
    // should mimic how the pdf does it'): the TEI <p> preserves the indented "- " bullet
    // tree, but the HTML whitespace collapse was flattening it to run-on prose. Detect the
    // tree on the RAW text (newlines intact) and hand it to the same brace renderer the md
    // path uses. Glue heal: md2tei joins a root bullet onto the previous line's end —
    // re-break at sentence-terminal + " - " + list numeral (safe inside a bullet block).
    if(e.localName==="p"&&!e.getAttribute("rend")){
      const rawT=e.textContent;
      if(/\n[ \t]*-\s+\S/.test(rawT)){
        const rp=ramTeiParts(rawT);
        if(rp)return (rp.lead?`<p>${inl(rp.lead)}</p>`:"")+ramHTML(rp.list);
      }
    }
    const _rnd=e.localName==="p"?(e.getAttribute("rend")||""):"";
    if(_rnd==="pagemark")return `<p class="pgmark" hidden></p>`;   // a printed page number kept as a placeholder so block ids do not shift (cleanPrintMarks)
    if(_rnd==="monogram")return `<p class="monogram"${sourceAttrs}>${esc(e.textContent.trim())}</p>`;
    // the editors' apparatus as PARAGRAPHS (owner 2026-09-30 "they shouldnt be hidden in the notes"): <p rend="apparatus"
    // type="commentary|summary|sources"> reads in the text, set off, its run's leading <label> drawn as the label chip
    // WHO wrote it (owner 2026-10-01 "the commentary label is just wrong"): p@resp, else the work's meta.apparatus.by[type]
    // (De Anima: Hugh Cavellus, whose own preface claims the scholia, the citations and the commentary), else the edition's editors
    const _apxT=_rnd==="apparatus"?(e.getAttribute("type")||""):"",_apxL=({summary:"Scholium",commentary:"Commentary",sources:"Sources",source:"Sources"})[_apxT]||"Editors’ note",_apxB=_rnd==="apparatus"?apxBy(e,_apxT):"";
    const cls=(_rnd==="caps")?' class="caps"':(_rnd==="annot")?' class="eannot"':(_rnd==="editorial")?' class="editorial"':(_rnd==="apparatus")?` class="apx apx-${esc(_apxT)}" data-apx="${_apxL}" data-by="${esc(_apxB)}" title="${_apxL} (${esc(_apxB)}, not the author’s own text)"`:"";   // WA Einleitung / editor lines (2026-09-01): set petit like the edition
    let inner=pre+teiInline(e);
    // SPEAKER TURNS (owner 11-04): each turn token opens a block inside this paragraph, the speaker's name first in small capitals
    // (a narration line has none); a turn that opens the paragraph, or follows its printed head, takes no extra space above. One
    // <p> with blocks inside, as the pilcrow breaks below: separate <p>s broke the row pairing when only one lane carries marks.
    if(inner.indexOf('<i class="tmk"')>=0){
      const _tp=inner.split(/<i class="tmk" data-who="([^"]*)"><\/i>/);
      const _lead=!_tp[0].replace(/<span class="in(?:head|arg)">[\s\S]*?<\/span>/g,"").replace(/<[^>]+>/g,"").trim();
      let _h=_tp[0];
      for(let i=1;i<_tp.length;i+=2){const w=_tp[i],t=_tp[i+1]||"";
        _h+=`<span class="turn${w?"":" narr"}${i===1&&_lead?" t0":""}">${w?`<b class="spk">${w}</b> `:""}${t}</span>`;}
      return `<p${cls}${sourceAttrs}>${_h}</p>`;}
    // PRINTED SPEAKERS (owner 11-04): in a listed dialogue each printed label opens a turn the same way, the label itself in small
    // capitals (all-small-caps: the print sets it in capitals already); other works never reach this
    if(!_rnd){const _sre=frSpeakerFor(),_sc=_sre&&frSpeakerCuts(inner,_sre);
      if(_sc){let _h=inner.slice(0,_sc[0].at);const _lead=!_h.replace(/<span class="in(?:head|arg)">[\s\S]*?<\/span>/g,"").replace(/<[^>]+>/g,"").trim();
        _sc.forEach((x,i)=>{const nx=i+1<_sc.length?_sc[i+1].at:inner.length;
          _h+=`<span class="turn${i===0&&_lead?" t0":""}">${inner.slice(x.at,x.lab)}<b class="spk spk-pr">${inner.slice(x.lab,x.end)}</b>${inner.slice(x.end,nx)}</span>`;});
        return `<p${cls}${sourceAttrs}>${_h}</p>`;}}
    // PILCROW BREAKS (owner 2026-08-30, Ockham/Biel/Lefèvre incunable-style prints): a ¶ inside running
    // text marks the start of a new paragraph in the print -- break there, keep the mark as a muted lead
    if(!_rnd&&/\S\s*[¶⸿⁋]\s+\S/.test(inner)){                      // ¶ U+00B6, capitulum ⸿ U+2E3F, reversed pilcrow ⁋ U+204B (Ockham 1495: 6,952 of them)
      // ONE <p> with internal block breaks -- separate <p>s broke the bilingual row pairing when only
      // one lane carries the pilcrows (owner screenshot 2026-08-31: EN column gapped for a whole page)
      const parts=inner.split(/\s*[¶⸿⁋]\s+/);
      return `<p${cls}${sourceAttrs}>`+parts.map((t,i)=>i?`<span class="pilpar"><span class="pil">¶</span> ${t}</span>`:t).join("")+`</p>`;
    }
    // literal '### ' surviving inside a <p> (minted bare marker) → inline head styling
    const hm=inner.match(/^#{1,6}\s+(.{3,140})$/);
    if(hm)return `<h3 class="csub inflow"${sourceAttrs}>${hm[1]}</h3>`;
    inner=inner.replace(/^#{1,6}\s+/,'');
    // caps-lead display break: 'EPISTOLA D. PAULI AD EPHESIOS (…) In which…' → banner line + prose
    inner=inner.replace(/^((?:[A-ZÆŒ0-9 .,:;()'&-]|&amp;){18,}?[.)])\s+(?=[A-Z][a-z])/,'<span class="capslead">$1</span>');
    // stray footnote-def runs → margin notes
    inner=inner.replace(/\[\^[\w-]+\]:\s*([^[<]{3,140}?)(?=\s*\[\^|\s*$)/g,'<span class="mnote">$1</span>');
    // ENGINEERED SEAMS (2026-08-13): carry the corpus part= attribute into the DOM so the
    // flow join is authoritative, not heuristic
    const prt=e.getAttribute?(e.getAttribute("part")||""):"";
    return `<p${cls}${prt?` data-part="${prt}"`:""}${sourceAttrs}>${inner}</p>`;}
  // SECOND VERSIONS (owner 2026-10-11, Irenaeus PG 7: "im oke with the duplication ... we just need to format it"): where Migne prints a
  // second translation of the same passage under its own heading (BILLII INTERPRETATIO, METRICA VERSIO, VETUS INTERPRETATIO, VERSIO
  // EVAGRII ...), that section reads as a parallel version, not as the text running on. Not the Hexapla's columns (each a witness of its
  // own) and not Athanasius' INTERPRETATIO in PG 27 (his commentary). Heads arrive in one English form (runs/pg_shelf/tools/vheads.py).
  const _VERS_RE=FR_VERS_RE,_versHead=frVersHead;   // one definition, script level (the Greek · Latin aligner uses it too)
  function teiHeadRow(sec,laEl,enEl){
    // LANE-INTEGRITY heads (owner 2026-08-10 'slipping from latin to english on subheadings'):
    // the Latin column NEVER shows English — each lane renders its OWN heading in its own
    // cell, both styled as true headings (Loeb parallel-edition rule). .h2col scopes the CSS
    // so the md path's banner heads are untouched.
    let hla=laEl?teiInline(laEl):"";const hen=enEl?teiInline(enEl):"";
    if(!(hla||hen).replace(/<[^>]+>/g,"").trim())return;   // empty-head marker ('##') — render nothing
    const _n=s=>(s||"").replace(/<[^>]+>/g,"").replace(/\s+/g," ").trim().toLowerCase();
    // identical-echo guard retired for the facing layout (owner 2026-09-04 "no more middle display at milestone"): an untranslated
    // head used to be shown ONCE as a centred full-width block; with heads paired side by side it belongs in BOTH lanes, Latin left,
    // (untranslated) Latin right — the Loeb facing law, and no lone centred block at a tome's title milestone
    const typ=((enEl||laEl)?(enEl||laEl).getAttribute("type"):null)||"sub";
    const _ed=[laEl,enEl].some(x=>x&&(x.getAttribute("rend")||"")==="editorial");   // WA Einleitung label (2026-09-01)
    // hpair → the .row grid applies and the two heads sit side by side, each over its
    // own column (owner 2026-09-04); a one-sided head keeps the full-width block
    const h=el("div","row rhead h2col"+(hla&&hen?" hpair":"")+(typ==="main"?" hmain":"")+(_ed?" hedit":""));
    const sourcePath=(enEl||laEl)?.getAttribute("data-source-path");if(sourcePath!=null)h.dataset.sourcePath=sourcePath;
    for(const [attr,key]of [['data-source-paths','sourcePaths'],['data-source-keys','sourceKeys']]){const value=(enEl||laEl)?.getAttribute(attr);if(value)h.dataset[key]=value;}
    const hid="h"+(++_HSEQ)+"-"+(hen||hla).replace(/<[^>]+>/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,40);
    h.id=hid;
    h.innerHTML=`<div class="la" lang="la">${hla?`<h3 class="csub"><span class="hla">${hla}</span></h3>`:""}</div>`+
                `<div class="en" lang="en">${hen?`<h3 class="csub"><a class="hanchor" href="#${hid}" title="Link to this section">§</a><span class="hen">${hen}</span></h3>`:""}</div>`;
    sec.appendChild(h);}
  window.__TEINOTES=window.__TEINOTES||{};
  function teiNote(e){
    const id=(e.getAttribute("xml:id")||"").replace(/^n-/,"").replace(/^(fn\d*)-(?:la|en)-/,"$1-");
    const txt=(e.textContent||"").trim();
    if(id)window.__TEINOTES[id]=txt;
    return {id,text:txt,place:e.getAttribute("place")||"foot",solo:e.getAttribute("subtype")==="unpaired"};}
  // HEAD REPAIR (owner 2026-08-18 screenshots — Holtzfus 'Cap.'+'III.' as two stacked heads,
  // 'I.'+'N.'+'D.' monogram as three, 'H O M I N U M' letterspacing kept): printed titles
  // arrive fragmented; merge each RUN of consecutive short heads into one, demote pious
  // monograms (I.N.D., V.D.M.) to a quiet ornament row, and close up letterspaced caps.
  const _joinCaps=s=>String(s).replace(/(^|[\s(])([A-ZÆŒ](?:\s[A-ZÆŒ]){2,})(?=[\s.,)]|$)/g,(m,pre,run)=>pre+run.replace(/\s+/g,""));
  function teiHeadFix(els,page,facing){
    if(!els||!els.length)return els;
    const sourceFrom=(target,sources)=>{
      const paths=[],regions=[],keys=[];
      for(const source of sources){
        for(const path of (source.getAttribute("data-source-paths")||source.getAttribute("data-source-path")||"").split(/\s+/))if(path&&!paths.includes(path))paths.push(path);
        for(const region of (source.getAttribute("data-source-regions")||source.getAttribute("data-source-region")||"").split(/\s+/))if(region&&!regions.includes(region))regions.push(region);
        const targetKey=(source.getAttribute('data-source-path')||source.getAttribute('data-source-paths'))&&page!=null&&typeof window!=='undefined'&&window.FRSourceOutline?.targetKey(page,source.textContent,source.__frSourcePrimaryPath===source.getAttribute('data-source-path')?'primary':'');
        for(const key of (source.getAttribute('data-source-keys')||targetKey||'').split(/\s+/))if(key&&!keys.includes(key))keys.push(key);
      }
      if(paths.length){target.setAttribute("data-source-heading","true");target.setAttribute("data-source-path",paths[0]);target.setAttribute("data-source-paths",paths.join(" "));}
      if(paths.length&&keys.length)target.setAttribute('data-source-keys',keys.join(' '));
      if(regions.length){target.setAttribute("data-source-region",regions[0]);target.setAttribute("data-source-regions",regions.join(" "));}
      return target;
    };
    // BD HEAD HYGIENE (owner 2026-08-18, Calov Systema: '### CAPUT I.' literal markers,
    // prose sentences promoted to heads, 'S.'/'Dn.' fragments): strip minted ### from head
    // text; demote prose-length heads and isolated non-numeral fragments back to paragraphs.
    // A HEAD BOTH LANES MARK STAYS A HEAD IN BOTH (owner 2026-10-07, Voetius Selectae disputationes I p. 82): the prose
    // test is each lane's own and a translation runs longer than its source, so a 128-character Latin head stayed a
    // heading while its 147-character English fell to a paragraph beside it (a count that day: 24,672 head pairs in
    // 1,212 works, 21,759 of them losing the English; this rule restores 19,280). When both lanes hold the same number
    // of heads on the page, a head the test would demote stays a heading if the head at the same place in the facing
    // lane passes and this one is at most 1.6 times as long (its translation, not a heading run on into the text).
    const _hText=e=>e.textContent.replace(/\s+/g," ").replace(/^#{1,6}\s*/,"").trim();
    const _prose=t=>t.length>140||(t.length>100&&/[.!?][)"'”\]]?$/.test(t)&&(t.match(/[a-zà-ÿ]/g)||[]).length>t.length*0.45);
    const _secHeads=list=>(list||[]).filter(x=>x.localName==="head"&&(x.getAttribute("rend")||"")!=="lemma");
    const ownH=_secHeads(els),faceH=_secHeads(facing),samePlan=ownH.length===faceH.length;
    els=els.map(e=>{
      if(e.localName!=="head")return e;
      const t=_hText(e);
      const D2=e.ownerDocument;
      const k=samePlan?ownH.indexOf(e):-1,ft=k>=0?_hText(faceH[k]):"";
      const isProse=_prose(t)&&!(ft&&!_prose(ft)&&t.length<=ft.length*1.6);
      const isFrag=t.length<=3&&!/^[IVXLC]+\.?$/.test(t);
      if(isProse||isFrag){const p=sourceFrom(D2.createElement("p"),[e]);p.textContent=t;return p;}
      if(t!==e.textContent.replace(/\s+/g," ").trim()){
        const h=sourceFrom(D2.createElement("head"),[e]);h.setAttribute("type",e.getAttribute("type")||"sub");if(e.getAttribute("rend"))h.setAttribute("rend",e.getAttribute("rend"));h.textContent=t;return h;}
      return e;});
    const out=[];let i=0;
    while(i<els.length){
      const e=els[i];
      if(e.localName!=="head"){out.push(e);i++;continue;}
      const short=x=>x.localName==="head"&&x.textContent.replace(/\s+/g," ").trim().length<=6;
      if(short(e)){
        // gather the run of consecutive short heads (+ one trailing long head absorbs a "Cap."-style label)
        const run=[e];let j=i+1;
        while(j<els.length&&short(els[j])){run.push(els[j]);j++;}
        const txt=run.map(x=>x.textContent.replace(/\s+/g," ").trim()).join(" ");
        const D2=e.ownerDocument;
        if(/^(?:[A-Z]\.\s*){2,4}$/.test(txt)&&!(j<els.length&&els[j].localName==="head")){
          const p=sourceFrom(D2.createElement("p"),run);p.setAttribute("rend","monogram");p.textContent=txt;out.push(p);
        }else if(j<els.length&&els[j].localName==="head"&&run.length<=2){
          // "Cap." + "III." glue onto the next head when it is short too — else prefix the long head
          const h=sourceFrom(D2.createElement("head"),[...run,els[j]]);h.setAttribute("type",e.getAttribute("type")||"main");if(e.getAttribute("rend"))h.setAttribute("rend",e.getAttribute("rend"));
          const nxt=els[j].textContent.replace(/\s+/g," ").trim();
          h.textContent=_joinCaps(txt+" "+nxt);out.push(h);j++;
        }else{
          const h=sourceFrom(D2.createElement("head"),run);h.setAttribute("type",e.getAttribute("type")||"main");if(e.getAttribute("rend"))h.setAttribute("rend",e.getAttribute("rend"));
          h.textContent=_joinCaps(txt);out.push(h);
        }
        i=j;continue;
      }
      const h=sourceFrom(e.ownerDocument.createElement("head"),[e]);
      h.setAttribute("type",e.getAttribute("type")||"sub");if(e.getAttribute("rend"))h.setAttribute("rend",e.getAttribute("rend"));h.textContent=_joinCaps(e.textContent.replace(/\s+/g," ").trim());
      out.push(h);i++;
    }
    return out;
  }
  function renderFolioTEI(pg,pi){
    const isFront=TP&&pg.n<TP,isTitle=TP&&pg.n===TP,key=teiNorm(pg.n);
    const laEls=teiHeadFix(TEI_PAGES.la[key]||[],String(pg.n),TEI_PAGES.en[key]),enEls=teiHeadFix(TEI_PAGES.en[key]||[],String(pg.n),TEI_PAGES.la[key]);
    // mirror renderFolio's ONLY skip rule: born-digital blank leaves. Facsimile blanks still
    // get a section (the scan stays visible) — every DATA.pages entry must produce a folio.
    if(DATA.has_pages===false&&!isFront&&!isTitle&&!laEls.length&&!enEls.length&&!DATA.pld_editorial?.[key]?.length)return;
    const fm=el("div","fmark"+(isFront?" frontmatter":"")+(isTitle?" titlepage":""));
    fm.innerHTML=`<span class="ff" role="button" tabindex="0">${esc(locOf(pg.n))}</span><span class="fr"></span><span class="fm">${isTitle?"title page":esc(pageSay(pg.n))}</span>`;
    R.appendChild(fm);
    const sec=el("section","folio"+(isFront?" frontmatter":"")+(isTitle?" titlepage":""));sec.dataset.idx=pi;sec.dataset.page=pg.n;
    if(DATA.pg_source==="grc"&&window.__pgFillLa&&window.__pgFillLa.has(+pg.n)){const cap=el("p","pld-note-label");cap.textContent="The library’s text has no Greek for this page. The source column shows Migne’s Latin.";sec.appendChild(cap);}if(DATA.pld_source_view?.notes){const label=el("p","pld-note-label");label.textContent=DATA.pld_source_view.hasEnglish?"Editorial notes from the source edition, with their English translation.":"Editorial notes from the source edition, shown in their original language.";sec.appendChild(label);}
    const enQ=teiKids(enEls),notesLA=[],notesEN=[];
    // SECTION-SYNC pairing (owner 2026-08-11 'all deadspace at the bottom'): heads are the
    // only hard sync points — everything between renders as TWO CONTINUOUS FACING COLUMNS,
    // so imperfect block correspondence can never open mid-flow gaps; length differences
    // settle once at the end of each synced section (Loeb facing-page law).
    const segments=els=>{const out=[{head:null,body:[],notes:[]}];
      (els||[]).forEach(e=>{
        // margin notes are READING content at their position; only foot notes go to the bank
        if(e.localName==="note"){if((e.getAttribute("place")||"foot")==="margin"||(e.getAttribute("rend")||"")==="apparatus")out[out.length-1].body.push(e);else out[out.length-1].notes.push(e);return;}
        // a commentary lemma (<head rend="lemma">) is READING content, not a section boundary (Scholarios 09-10)
        if(e.localName==="head"&&(e.getAttribute("rend")||"")==="lemma"){out[out.length-1].body.push(e);return;}
        if(e.localName==="head"){out.push({head:e,body:[],notes:[]});return;}
        if(e.localName==="p"||e.localName==="quote"||e.localName==="list"||e.localName==="table"||e.localName==="ab"||e.localName==="figure")out[out.length-1].body.push(e);});
      return out;};
    let SL=segments(laEls),SE=segments(enEls);
    // HEAD-COUNT MISMATCH GUARD (owner 2026-08-11 braun Part II: one lane's chapter head is a
    // plain <p> → section counts differ → whole sections shear across the page). When counts
    // differ, collapse to PAGE-level sync: one facing pair carrying each lane's full flow,
    // heads rendered inline in their own column. Content always faces content.
    if(SL.length!==SE.length&&(SL.length>1||SE.length>1)){
      const flat=S=>{const seg={head:null,body:[],notes:[]};
        S.forEach(x=>{if(x.head)seg.body.push(x.head);seg.body.push(...x.body);seg.notes.push(...x.notes);});
        return [seg];};
      SL=flat(SL);SE=flat(SE);
    }
    for(let k=0;k<Math.max(SL.length,SE.length);k++){
      const a=SL[k],b=SE[k];
      // EDITORIAL MATTER (owner 2026-08-16 'Notes label but what comes is not a complete
      // sentence'): sections headed Anmerkungen/Notes are the WA editors' apparatus prose,
      // not Luther — set them in quieter, indented editorial typography so the register
      // shift is visible instead of reading as broken body text.
      const _ht=(x)=>x?x.textContent.replace(/\s+/g," ").trim().toLowerCase():"";
      const isEdit=/^(anmerkungen|anmerkung|notes?)\b\.?$/.test(_ht((b&&b.head)||(a&&a.head)));
      const isVers=_versHead(_ht(a&&a.head))||_versHead(_ht(b&&b.head));
      if((a&&a.head)||(b&&b.head)){const _hb=sec.children.length;teiHeadRow(sec,a&&a.head,b&&b.head);
        if(isEdit&&sec.lastElementChild)sec.lastElementChild.classList.add("hedit");
        if(isVers&&sec.children.length>_hb)sec.lastElementChild.classList.add("hvers");}
      const _rowsBefore=sec.children.length;
      const laB=a?a.body:[],enB=b?b.body:[];
      if(laB.length||enB.length){
        // PARAGRAPH-LEVEL SYNC (owner 2026-08-16 'enhance syncing'): when both lanes agree
        // on block count inside a section — guaranteed for parity-built corpora (Luther
        // para-sync, en_mirror) — pair block-for-block so the columns stay level through
        // long sections instead of drifting until the next head. Mismatched sections keep
        // the section-sync fallback: content always faces content, never a mid-flow gap.
        // MARGIN NOTES RIDE WITH THEIR PARAGRAPH (owner 2026-09-02, Scheibler p52 / Billuart p14: 7 Latin vs 5
        // English glosses on a page made the block counts differ, so the whole page fell back to facing columns and
        // the English ran out halfway; when counts happened to match, glosses paired with paragraphs). The
        // alignment now counts PARAGRAPHS only; each lane's glosses render inside the row of the paragraph they precede.
        const _split=arr=>{const out=[];let pend=[];arr.forEach(e=>{if(e.localName==="note")pend.push(e);else{out.push({e,notes:pend});pend=[];}});
          if(pend.length){if(out.length)out[out.length-1].after=pend;else out.push({e:null,notes:pend});}return out;};
        const LAp=_split(laB),ENp=_split(enB);

        // ANCHOR ALIGNMENT (owner 2026-09-02, readqa baseline: proportional-zip rows judged ~50% MATCH, 189 sampled pages
        // still facing columns). Tokens UNIQUE to one Latin and one English paragraph on the page — a paragraph-initial
        // cue numeral, a number of 2+ digits, a Greek word, a capitalised name stem — pin an English paragraph to its
        // Latin row; a monotone DP keeps English order following Latin order; unanchored English paragraphs are placed
        // by length share between their anchored neighbours. Needs >=2 anchored English paragraphs or a cue anchor,
        // otherwise null and the proportional zip / facing columns decide as before. Rows carry .palign.
        const _alignByAnchors=(LAp,ENp)=>{
          const fold=s=>s.normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();
          const rom=s=>{const M={i:1,v:5,x:10,l:50,c:100,d:500,m:1000};let t=0,p=0;s.toLowerCase().split("").reverse().forEach(ch=>{const v=M[ch]||0;t+=v<p?-v:v;p=v;});return t;};
          // tiers: paragraph-initial cue numeral, numbers of 2+ digits, Greek words. (Name stems measured too noisy on one-line paragraphs, 09-02.)
          const anchors=x=>{const t=(x.e.textContent||"").replace(/\s+/g," ").trim();const A=new Map();
            const cue=t.match(/^(?:§\s*)?([IVXLC]{1,7}|\d{1,4})[.)]\s/);if(cue){const c=cue[1];A.set("c:"+(/^\d/.test(c)?+c:rom(c)),3);}
            (t.match(/\d{2,}/g)||[]).forEach(n=>A.set("n:"+n,2));
            (t.match(/[Ͱ-Ͽἀ-῿]{3,}/g)||[]).forEach(g=>A.set("g:"+fold(g),2));
            return A;};
          const LA=LAp.map(anchors),EN=ENp.map(anchors);
          const count=arrs=>{const c=new Map();arrs.forEach(A=>A.forEach((w,k)=>c.set(k,(c.get(k)||0)+1)));return c;};
          const cl=count(LA),ce=count(EN);const n=LAp.length,m=ENp.length;
          // per English paragraph: the Latin rows its unique anchors point at
          const hits=EN.map(A=>{const rows=[];A.forEach((w,k)=>{if(cl.get(k)!==1||ce.get(k)!==1)return;const i=LA.findIndex(B=>B.has(k));if(i>=0)rows.push(i);});return rows.sort((a,b)=>a-b);});
          const anchored=hits.filter(h=>h.length).length;const cueHit=EN.some((A,j)=>hits[j].length&&[...A.keys()].some(k=>k.startsWith("c:")&&cl.get(k)===1&&ce.get(k)===1));
          if(anchored<2&&!cueHit)return null;
          // monotone greedy: an anchored English paragraph sits beside the FIRST Latin row it covers (a merged
          // translation starts where its Latin starts); its last anchored row is where the merge ends.
          const asg=new Array(m).fill(-1),cover=new Array(m).fill(-1);let prev=0;
          for(let j=0;j<m;j++){const h=hits[j].filter(i=>i>=prev);if(h.length){asg[j]=h[0];cover[j]=h[h.length-1];prev=h[0];}}
          const len=x=>(x.e.textContent||"").replace(/\s+/g," ").length+1;const laLen=LAp.map(len),enLen=ENp.map(len);
          for(let j=0;j<m;){if(asg[j]>=0){j++;continue;}
            let j1=j;while(j1<m&&asg[j1]<0)j1++;
            let lo=j>0?cover[j-1]+1:0;let hi=j1<m?asg[j1]-1:n-1;
            if(hi<lo){lo=hi=Math.min(Math.max(lo-1,0),n-1);if(j1<m)lo=hi=Math.max(asg[j1]-1,j>0?asg[j-1]:0);}
            let laTot=0;for(let i=lo;i<=hi;i++)laTot+=laLen[i];
            let enTot=0;for(let q=j;q<j1;q++)enTot+=enLen[q];let acc=0;
            for(let q=j;q<j1;q++){const mid=(acc+enLen[q]/2)/enTot*laTot;acc+=enLen[q];let c=0,k=hi;for(let i=lo;i<=hi;i++){c+=laLen[i];if(mid<=c){k=i;break;}}asg[q]=k;}
            j=j1;}
          for(let q=1;q<m;q++)if(asg[q]<asg[q-1])asg[q]=asg[q-1];
          const buckets=LAp.map(()=>[]);ENp.forEach((x,q)=>buckets[asg[q]].push(x));return buckets;};
        const _cellHtml=x=>x.notes.map(n=>teiCell(n,pg.n)).join("")+(x.e?teiCell(x.e,pg.n):"")+(x.after||[]).map(n=>teiCell(n,pg.n)).join("");
        if(LAp.length===ENp.length&&LAp.length>1&&LAp.every(x=>x.e)&&ENp.every(x=>x.e)){
          for(let j=0;j<LAp.length;j++){
            const row=el("div","row prow");
            if(LAp[j].e.getAttribute("rend")==="flow")row.classList.add("pflow");   // unpaired printed paragraphs (stacked below)
            row.innerHTML=`<div class="la" lang="la">${_cellHtml(LAp[j])}</div><div class="en" lang="en">${_cellHtml(ENp[j])}</div>`;
            sec.appendChild(row);}
        }else{
          // REHAUL §1.1 (2026-08-17): asymmetric block counts collapse to one unsplit row —
          // correct behavior per the head-count mismatch guard above, left as-is — but the
          // concatenated <p>s inside each lane had no visible paragraph-break cue. .pfallback is
          // a pure CSS signal (see the ::before rule on .row.pfallback>.la p+p / >.en p+p) —
          // no change to what teiCell emits per paragraph, just a class on the row so CSS can
          // draw a hairline rhythm between the concatenated paragraphs.
          const row=el("div","row pfallback");
          // LA-ONLY APPARATUS (owner 2026-08-20 pld-3481: Migne's editorial note — 'Divisionis
          // istius formulam primus edidit Petrus Pithoeus…' — has no EN facing text and left a
          // column-length hole). Trailing LA blocks beyond the EN count that read as editorial
          // apparatus (edition citations, tome/col refs) set QUIET — apparatus, not a bug.
          const APPRX=/\b(edidit|editionem|edition|tom\.|col\.|Patrologi\w*|seqq|videsis|Mabillon|Baluz\w*|Sirmond\w*|Labbe\w*|Monum\w*|apud|codice|SS\.\s|annotat\w*)\b/;
          const laHtml=laB.map((x,j)=>{
            const h=teiCell(x,pg.n);
            return (enB.length&&j>=enB.length&&APPRX.test(x.textContent||""))?`<div class="laonly">${h}</div>`:h;
          }).join("");
          // SOLO SECTION (owner 2026-08-27 screenshots: a column-length void where one
          // lane has no facing text): an empty side renders the other lane full-width
          // instead of leaving a blank facing column.
          if(!enB.length&&laB.length){
            row.classList.add("solo");
            row.innerHTML=`<div class="la" lang="la">${laHtml}</div>`;
          }else if(!laB.length&&enB.length){
            row.classList.add("solo");
            row.innerHTML=`<div class="en" lang="en">${enB.map(x=>teiCell(x,pg.n)).join("")}</div>`;
          }else if(LAp.length>=2&&ENp.length>=2&&LAp.every(x=>x.e)&&ENp.every(x=>x.e)&&(window.__frAlignBuckets=_alignByAnchors(LAp,ENp))){
            const buckets=window.__frAlignBuckets;row.remove();
            for(let j=0;j<LAp.length;j++){
              const r=el("div","row prow palign");
              r.innerHTML=`<div class="la" lang="la">${_cellHtml(LAp[j])}</div><div class="en" lang="en">${buckets[j].map(_cellHtml).join("")}</div>`;
              sec.appendChild(r);}
          }else if(LAp.length>=2&&ENp.length>=2&&LAp.every(x=>x.e)&&ENp.every(x=>x.e)&&Math.min(LAp.length,ENp.length)>=0.5*Math.max(LAp.length,ENp.length)){
            // PROPORTIONAL ZIP (owner 2026-09-02, Scheibler p52: 5 Latin vs 7 English paragraphs left the English
            // column blank beside the last Latin paragraphs): one row per Latin paragraph; each English paragraph
            // joins the Latin row whose cumulative share of the text contains its own midpoint. Never a void column.
            const len=x=>(x.e.textContent||"").replace(/\s+/g," ").length+1;
            const laLen=LAp.map(len),enLen=ENp.map(len);const laTot=laLen.reduce((s,v)=>s+v,0),enTot=enLen.reduce((s,v)=>s+v,0);
            const laCum=[];laLen.reduce((s,v,i)=>(laCum[i]=s+v,s+v),0);
            const buckets=LAp.map(()=>[]);let acc=0;
            ENp.forEach((x,i)=>{const mid=(acc+enLen[i]/2)/enTot*laTot;acc+=enLen[i];let k=laCum.findIndex(c=>mid<=c);if(k<0)k=LAp.length-1;buckets[k].push(x);});
            row.remove();
            for(let j=0;j<LAp.length;j++){
              const r=el("div","row prow pzip");
              r.innerHTML=`<div class="la" lang="la">${_cellHtml(LAp[j])}</div><div class="en" lang="en">${buckets[j].map(_cellHtml).join("")}</div>`;
              sec.appendChild(r);}
          }else{
            row.innerHTML=`<div class="la" lang="la">${laHtml}</div><div class="en" lang="en">${enB.map(x=>teiCell(x,pg.n)).join("")}</div>`;
          }
          // a row with nothing to read (empty lanes: pg-604 col. 1123 opened on a blank band above its title, 09-23) is not drawn
          if(row.innerHTML&&(row.textContent.trim()||row.querySelector("img,figure,svg,table,.pganchor")))sec.appendChild(row);}}
      if(isEdit)for(let ri=_rowsBefore;ri<sec.children.length;ri++)sec.children[ri].classList.add("redit");
      if(isVers)for(let ri=_rowsBefore;ri<sec.children.length;ri++)sec.children[ri].classList.add("rvers");
      (a?a.notes:[]).forEach(e=>notesLA.push(teiNote(e)));
      (b?b.notes:[]).forEach(e=>notesEN.push(teiNote(e)));
    }
    let bi=0;sec.querySelectorAll(".row").forEach(rw=>{if(!rw.classList.contains("rhead"))rw.id="b"+pg.n+"-"+(bi++);});
    // THE PRINTED COLUMN IS AN ADDRESS (2026-11-09, owner: "iterate until scripture can be used as a daily driver"; Hesychius on
    // Leviticus, PG 93, at Leviticus 18:11): a Migne opening is drawn as one page under its first column (b1007-0) and named by the
    // column its text is printed in ("col. 1008", the Latin), while the Scripture pane and the library's own citations address that
    // text by the printed column (the library's link for its words: read?w=pg-3773&hl=consumamini#b1008-0). The reader turned #b1008-0
    // into the opening (FRMigneNavigation.openingKey) and stood on its top, but nothing was drawn under that name, so the address found
    // no element. The opening's section now answers to the other column it prints, where the reader already turns that column into
    // this opening: the place the arrival chose before, nothing drawn, and the first row keeps b1007-0.
    if(DATA.pg_columns&&window.FRMigneNavigation&&!sec.id){const pc=DATA.pg_columns[String(pg.n)]||{},lab=pc.lab||{};
      const alias=[...new Set([...(lab.la||[]),...(pc.la||[]),...(lab.grc||[]),...(pc.grc||[])].map(String))].find(c=>c!==String(pg.n)&&window.FRMigneNavigation.openingKey(DATA,c)===String(pg.n));
      if(alias)sec.id=`b${alias}-0`;}
    // SECOND VERSIONS on the column-built pages (PG): their heads arrive as inline .inhead spans, not <head> rows -- a paragraph whose head
    // names a second version opens the block; every paragraph after it on the page, in that lane, stays in it until the next head.
    // A head after the label in the SAME paragraph is the version's own (PG 7: TRANSLATION OF BILLIUS. + CHAPTER XI.) and keeps the block
    ["en","la"].forEach(ln=>{let inV=false,seenV=false;const nums=new Set();sec.querySelectorAll("."+ln+" p").forEach(p=>{
      const hs=p.querySelectorAll("span.inhead");
      // a paragraph whose words (after its heads) are mostly Greek is the page's own text, never the version (owner 2026-10-11) --
      // a version paragraph may open on a quoted Greek word (PG 7 col. 615: 'Ἄῤῥητος septem litteras ...')
      {let body="";for(const n of p.childNodes){if(!(n.classList&&n.classList.contains("inhead")||n.classList&&n.classList.contains("milat")))body+=n.textContent||"";}
       const b0=body.slice(0,400),ng=(b0.match(/[\u0370-\u03FF\u1F00-\u1FFF]/g)||[]).length,nl=(b0.match(/[A-Za-z\u00c0-\u024f]/g)||[]).length;
       if(ng>nl){
         hs.forEach(h=>{if(_versHead((h.textContent||"").replace(/\s+/g," ").trim().toLowerCase()))h.classList.add("invers");});inV=false;return;}}
      if(hs.length){const _t=x=>(x.textContent||"").replace(/\s+/g," ").trim().toLowerCase();const _lab=[...hs].some(h=>_versHead(_t(h)));
        // the version's OWN heads keep the block (owner 2026-10-11): its CAPUT XXI., a bare number, a poem's title printed with its
        // translator or numbered as a poem the page titled before the version ('LXXVII. ALIUD.') -- the rule the Greek · Latin split keeps
        const _n=x=>{const m=/^([ivxlc]+|\d+)\.\s/.exec(x);return m?m[1]:null;},h0=_t(hs[0]);
        const _own=/^(?:caput|cap\.|chapter)\s+[ivxlc\d]+\.?$/.test(h0)||/^\d+\.?$/.test(h0)||/\binterprete\b|\btranslat(?:ed|or)\b/.test(h0)||(!!_n(h0)&&nums.has(_n(h0)));
        if(!seenV&&!_lab)hs.forEach(h=>{const n=_n(_t(h));if(n)nums.add(n);});
        if(!(inV&&!_lab&&_own))inV=_lab;
        if(_lab)seenV=true;
        if(inV&&_lab){hs.forEach(h=>{if(_versHead(_t(h)))h.classList.add("invers");});
          // a paragraph that opens with another head (PG 13: the main text's '10. But as to what Simon Peter said' + ANCIENT TRANSLATION)
          // keeps that head out of the block: only its version label carries the rule, and the block runs on from the next paragraph
          if(!_versHead(_t(hs[0]))){return;}
          // a label with text BEFORE it closes that paragraph (PG 13: the Greek column prints the old version's label at its foot,
          // after its last Greek paragraph): the block opens after it, the paragraph itself is not the version
          {const v0=[...hs].find(h=>_versHead(_t(h)));let lead="";for(const n of p.childNodes){if(n===v0||(n.contains&&n.contains(v0)))break;if(!(n.classList&&n.classList.contains("inhead")))lead+=n.textContent||"";}
           if(lead.replace(/\s+/g,"").length>2)return;}}}
      if(inV)p.classList.add("pvers");});});
    // the first paragraph of each run of the editors' apparatus carries the label (Commentary / Scholium / Sources), per lane
    ["la","en"].forEach(ln=>{let prev=null;sec.querySelectorAll("."+ln+" p").forEach(p=>{
      if(p.classList.contains("apx")&&!(prev&&prev.classList.contains("apx")&&prev.dataset.apx===p.dataset.apx))p.classList.add("apx-first");prev=p;
      if(p.classList.contains("apx")){const rl=p.querySelector(":scope>.rl:first-child");if(rl)rl.dataset.by=p.dataset.by||"";
        // the commentator's own division lines ('CONCLUSIO IV', 'DUBIUM', 'Commentarius CONCLUSIO I') read as small heads inside his run
        const bare=(rl?p.textContent.replace(rl.textContent,""):p.textContent).trim();
        if(/^(\d+\.\s*)?(conclusio|conclusion|dubium|iubium|doubt)\b[\s\divxlc.:]{0,12}(aliud|alterum|another|other)?\.?$/i.test(bare))p.classList.add("apx-sub");}});});
    // UNPAIRED FLOWS (owner 2026-09-15, PG 78 col. 63): rows the PG aligner could not pair (printed-paragraphs basis) stack as two
    // independent columns — each lane keeps its printed paragraphs in order and no row asserts a pairing (the gappy-page rescue's
    // structure; deep-link ids move to the cell that carries text).
    try{const flows=[...sec.querySelectorAll(".row.pflow")];let run=[];
      const flush=()=>{if(!run.length)return;const w=el("div","stkwrap flow"),c1=el("div","stk stk-la"),c2=el("div","stk stk-en");
        run[0].parentNode.insertBefore(w,run[0]);
        run.forEach(r=>{const la=r.querySelector(".la"),en=r.querySelector(".en"),hasEn=!!(en&&en.textContent.replace(/\u00a0/g,"").trim()),hasLa=!!(la&&la.textContent.replace(/\u00a0/g,"").trim());
          const tgt=hasEn?en:(hasLa?la:null);if(tgt&&r.id){tgt.id=r.id;r.removeAttribute("id");}
          if(hasLa)c1.appendChild(la);if(hasEn)c2.appendChild(en);r.remove();});
        w.appendChild(c1);w.appendChild(c2);run=[];};
      flows.forEach(r=>{if(run.length&&r.previousElementSibling!==run[run.length-1])flush();run.push(r);});flush();
      if(flows.length)sec.classList.add("sec-stacked");}catch(e){}
    // REF MIRROR (owner 2026-08-18 hover parity): when the source cell of a paired row
    // carries footnote anchors and the English cell carries none, mirror the anchors at
    // the English paragraph's end — hover pops the English note via the band pairing.
    [...sec.querySelectorAll(".row:not(.rhead):not(.rapp)")].forEach(rw=>{
      const laRefs=[...rw.querySelectorAll(".la sup.fnref a")];
      if(!laRefs.length||rw.querySelector(".en sup.fnref"))return;
      const enP=[...rw.querySelectorAll(".en p")].pop();
      if(!enP||enP.textContent.trim().length<20)return;
      laRefs.forEach(a=>{const s2=document.createElement("sup");s2.className="fnref mirror";
        const a2=document.createElement("a");a2.href=a.getAttribute("href");a2.textContent=a.textContent;
        s2.appendChild(a2);enP.appendChild(document.createTextNode(" "));enP.appendChild(s2);});});
    // KNAAKE-INTRO FOLD (owner 2026-08-18 'think about editorial, intro' — WA class only):
    // the editors' German introduction runs from a work head to the editor-signature
    // paragraph ("D. Knaake"). Fold those rows like the Anmerkungen apparatus.
    if(/^luther-wa-/.test(String(DATA.slug||""))){
      const rows=[...sec.children];
      const isSig=r=>/^(D|Dr)\.\s+[A-ZÄÖÜ][a-zä-üßA-Z]+\.?$/.test((r.textContent||"").replace(/\s+/g," ").trim());
      rows.forEach((r,i)=>{
        if(!r.classList||!r.classList.contains("rhead")||r.querySelector(".editchip"))return;
        const grp=[];let j=i+1;
        while(j<rows.length&&rows[j].classList&&rows[j].classList.contains("row")&&!rows[j].classList.contains("rhead")){
          grp.push(rows[j]);if(isSig(rows[j])){
            if(grp.length&&grp.length<=14){
              grp.forEach(x=>{x.classList.add("redit","redit-hid");});
              const chip=document.createElement("button");chip.className="editchip";chip.type="button";
              chip.textContent="show the editors’ introduction";
              chip.onclick=()=>{const open=chip.classList.toggle("open");
                grp.forEach(x=>x.classList.toggle("redit-hid",!open));
                chip.textContent=(open?"hide":"show")+" the editors’ introduction";};
              r.appendChild(chip);}
            return;}
          j++;}
      });
    }
    // EDITORIAL SECTIONS FOLD (owner 2026-08-18 'esp for luther — easier to navigate,
    // editorial, intro'): Anmerkungen/Notes sections collapse behind their head with a
    // count — Luther's own text reads through; the WA editors' apparatus opens on demand.
    [...sec.querySelectorAll(".rhead.hedit")].forEach(hr=>{
      const grp=[];let sib=hr.nextElementSibling;
      while(sib&&sib.classList.contains("redit")){grp.push(sib);sib=sib.nextElementSibling;}
      if(!grp.length)return;
      grp.forEach(r=>r.classList.add("redit-hid"));
      const chip=document.createElement("button");chip.className="editchip";chip.type="button";
      chip.textContent=`show the editors’ ${grp.length===1?"note":grp.length+" paragraphs"}`;
      chip.onclick=()=>{const open=chip.classList.toggle("open");
        grp.forEach(r=>r.classList.toggle("redit-hid",!open));
        chip.textContent=(open?"hide":"show")+` the editors’ ${grp.length===1?"note":grp.length+" paragraphs"}`;};
      hr.appendChild(chip);});
    // INDEX-RUN guard (owner 2026-08-10 'terrible to read': a TABULA leaf tagged as heads
    // rendered as a tower of giant display headings). ≥4 consecutive head rows = index
    // typography, not chapter openings — render the run compact.
    {const rows=[...sec.children];let run=[];
     // …but never on the TITLE leaf (owner 2026-09-06 "no stacking of source and english": Poinsot Cursus t.7-2 p3 —
     // eight paired title heads compacted into Latin-over-English; the title page keeps its side-by-side pairs)
     // …nor on a CHAPTER OPENING (owner 2026-09-30 "fix the fact that the headers of en and source stack": Quenstedt Systema p. 11 —
     // CAPUT I / SECTIO PRIMA / Θέσις I are three nested section heads, not an index; the run rule took ≥3 heads as a TABULA and
     // compacted them lane over lane). A run holds its side-by-side pairs when any head in it is a main head or carries a section label.
     const _secLab=/^\s*(?:caput|cap\.|chapter|chap\.|sectio|section|sect\.|thesis|θέσις|quaestio|question|liber|book|pars|part|articulus|article|locus|disputatio|disputation|membrum|punctum|distinctio|titulus|homilia|sermo|psalmus|observatio|observation|digressio|digression)\b/i;
     const _opener=r=>r.classList.contains("hmain")||_secLab.test((r.textContent||"").trim());
     const flush=()=>{if(run.length>=4&&!isTitle&&!run.some(_opener))run.forEach(r=>r.classList.add("ixh"));run=[];};
     rows.forEach(r=>{if(r.classList.contains("rhead"))run.push(r);else flush();});flush();
     const nh=sec.querySelectorAll(".rhead").length,nb=[...sec.querySelectorAll(".row")].filter(x=>!x.classList.contains("rhead")&&!x.classList.contains("rapp")).length;
     if(nh>=6&&nb<=2&&!isTitle)sec.querySelectorAll(".rhead").forEach(r=>r.classList.add("ixh"));
     // meta.index_pages (the corpus's own flag): a printed index / contents leaf — every head row is a catalogue
     // line and the folio takes the compact index typography whatever the run lengths (Urraburu Psychologia II
     // p.5 rendered its contents table as centred display heads stacked lane over lane, owner 2026-09-04)
     if(!isTitle&&INDEX_PAGES&&INDEX_PAGES.has(key)){sec.querySelectorAll(".rhead").forEach(r=>r.classList.add("ixh"));sec.classList.add("ixfolio");}}
    // TEI PATH (2026-08-10): mirror renderFolio's flow-continuation seam mark on the same
    // outer _prevTail carrier, so readingEditionPass's tail/cont merge also closes sentences
    // split across a TEI leaf. Lane preference is reversed from the md path — EN is the TEI
    // reading surface, so prefer it over a thinner/absent LA transcription.
    if(isFront||isTitle){_prevTail=null;}
    else{
      const teiLaneTxt=(r,wantLast)=>{
        const pick=sel=>{const n=r.querySelectorAll(sel);return n.length?n[wantLast?n.length-1:0]:null;};
        const en=pick(".en");if(en&&en.textContent.trim())return en.textContent;
        const la=pick(".la");return la?(la.textContent||""):"";
      };
      const brows=[...sec.querySelectorAll(".row")].filter(x=>!x.classList.contains("rhead")&&!x.classList.contains("rtoc")&&!x.classList.contains("rapp"));
      const firstRow=sec.querySelector(".row"),head=brows[0];
      const srcAt=(r,wantLast)=>{const n=r.querySelectorAll(".la");const x=n.length?n[wantLast?n.length-1:0]:null;return x?(x.textContent||""):"";};
      // SCRIPTS AT THE PAGE TURN (12-18), as on the md path: a page that ends in Latin never runs on into a page that opens in
      // Greek, nor Greek into Latin. The Code and the Novels print a Greek law and its Latin version side by side, and the turn joined
      // the Latin of one page to the Greek of the next (598 of 610 joined turns in the Novels). Judged on the source lane.
      window.__frSameScript=window.__frSameScript||function(a,b){
        const sc=s=>{let g=0,l=0;for(const c of s){if(/[\u0370-\u03ff\u1f00-\u1fff]/.test(c))g++;else if(/[A-Za-z\u00c0-\u024f]/.test(c))l++;}return g+l<12?"":(g>l?"gr":"la");};
        const A=sc(String(a||"").slice(-300)),B=sc(String(b||"").slice(0,300));
        return !A||!B||A===B;};
      const sameScript=!_prevTail||!head||window.__frSameScript(_prevTail.la||_prevTail.txt,srcAt(head,false)||teiLaneTxt(head,false));
      if(_prevTail&&head&&firstRow===head&&sameScript){
        // ENGINEERED SEAMS FIRST (owner 2026-08-13): the corpus marks continuations with
        // part="F|M" — authoritative; the textual heuristic remains only as fallback for
        // works minted before the marks existed
        if(head.querySelector('[data-part="F"],[data-part="M"]')){
          head.classList.add("cont");_prevTail.row.classList.add("tail");
          // seamHyphen (2026-08-13): cross-page 'xx- yy' joins as one word at render, per lane
          try{for(const ln of [".la",".en"]){
            const lastP=_prevTail.row.querySelector(ln+" p:last-of-type");
            const firstP=head.querySelector(ln+' [data-part="F"],'+ln+' [data-part="M"]');
            if(lastP&&firstP&&/\w-\s*$/.test(lastP.textContent)&&/^[a-zà-ÿ]/.test(firstP.textContent.trim())){
              lastP.innerHTML=lastP.innerHTML.replace(/-(\s*)$/,"");firstP.classList.add("hyphjoin");}
          }}catch(e){}
        }else{
        const ht=teiLaneTxt(head,false).trim();
        if(ht&&/\b(?:lib|cap|vers|ver|fol|tom|art|dist|sect|tit|num|col|pag|loc|seq)\.$/i.test(_prevTail.txt)&&/^[IVXLCDM0-9]/.test(ht)){head.classList.add("cont");_prevTail.row.classList.add("tail");}
        else if(ht&&(
              /[,;:—–-]$/.test(_prevTail.txt)                       // mid-clause: ALWAYS a continuation
              || (/[a-zà-öø-ÿ0-9]$/.test(_prevTail.txt)&&(/^[a-zà-öø-ÿ(\["'«‘“]/.test(ht)
                  || (/^[A-ZÀ-Þ][a-zà-öø-ÿ]/.test(ht)&&!/^(?:Cap|Lib|Quaest|Art|Sect|Disp|Tit|Pars|Prop|Chap|The\s)/.test(ht))
                  || /^I\s/.test(ht))))){
          head.classList.add("cont");_prevTail.row.classList.add("tail");}
        }
      }
      const last=brows[brows.length-1];
      if(last){const lt=teiLaneTxt(last,true).trim();if(lt)_prevTail={row:last,txt:lt,la:srcAt(last,true)};}
    }
    enhanceScriptureContinuations(sec);
    const ab=appBank(notesLA,notesEN);if(ab)sec.appendChild(ab);
    if(DATA.pld_editorial?.[key]?.length)sec.insertAdjacentHTML('beforeend',window.FRPldReading.editorialHTML(DATA.pld_editorial[key],String(pg.n)));
    R.appendChild(sec);io.observe(sec);
  }
  // READING EDITION post-pass (owner 2026-08-10): (1) body runs continue across page
  // boundaries — when a page ends in a stacked run and the next begins with one, the columns
  // are joined with an inline page anchor at the true boundary (scan-sync + ?p= track the
  // anchors); (2) surviving print furniture rows (signature marks, lone catch-syllables)
  // are tagged .furn — hidden in Flow, dimmed in page views. DOM-level; text untouched.
  const readingEditionPass=()=>{try{
    document.getElementById("app").classList.toggle("pgunit",!!DATA.pg_source);   // THE PAGE IS THE UNIT: these works keep the page-first flush paragraph in Flow (11-27)
    placeSeamNotes(true);   // every notes bank on its own page while this pass reads and joins pages (NOTES OFF THE SENTENCE)
    // SMALL-CAPS DISPLAY (owner 2026-08-17, Baronius: 'look at all caps'): shouted
    // address blocks and title-page runs in the ENGLISH lane set as true small caps —
    // the display transform printers use. Text content untouched (display-only spans);
    // the source lane keeps its authentic capitals.
    if(!R.__capsWired){R.__capsWired=1;
      const CAPS=/((?:[A-Z0-9ÆŒ&(),.:;'’\-\[\]]{2,}(?![a-z])\s+){2,}[A-Z0-9ÆŒ&(),.:;'’\-\[\]]{2,}(?![a-z]))/g;
      const fix=()=>{document.querySelectorAll('#reading .row .en p:not([data-caps]), #reading .row .la p:not([data-caps]), #reading .row .en:not(:has(p)):not([data-caps]), #reading .row .la:not(:has(p)):not([data-caps])').forEach(el2=>{
        el2.setAttribute('data-caps','1');
        if(!/[A-Z]{3}/.test(el2.textContent))return;
        [...el2.childNodes].forEach(nd=>{
          if(nd.nodeType!==3)return;
          const t=nd.textContent;if(!/[A-Z]{3,}\s+[A-Z]{3,}/.test(t))return;
          const frag=document.createDocumentFragment();let last=0;
          t.replace(CAPS,(m,run,off)=>{
            const letters=(run.match(/[A-Z]/g)||[]).length,lower=(run.match(/[a-z]/g)||[]).length;
            if(letters<8||lower>letters/4)return m;
            frag.appendChild(document.createTextNode(t.slice(last,off)));
            // STRUCTURAL SPLIT (owner 2026-08-17 'no page would have a block of caps
            // smushed into a sentence'): a display block ends at its LAST sentence
            // terminal — trailing caps that OPEN the next sentence (the printer's
            // opening-words convention) stay inline with the prose.
            let blkPart=run,tailPart='';
            if(run.length>=40&&!/[.!?:]\s*$/.test(run)){
              const mm2=run.match(/^([\s\S]*[.!?:])\s+([\s\S]*)$/);
              if(mm2){blkPart=mm2[1];tailPart=mm2[2];}
              else{blkPart='';tailPart=run;}
            }
            if(blkPart){const sp=document.createElement('span');
              // PARAGRAPH-OPENING caps run = a displayed title line (owner 2026-08-20
              // 'new line after the ALL CAPS'): when the run OPENS the paragraph and the
              // prose resumes with a fresh capitalized sentence, break after it even
              // under the 40-char structural threshold.
              const opensPara=(off===0&&blkPart===run&&blkPart.split(/\s+/).length>=3&&/^\s*[A-Z"“]/.test(t.slice(off+run.length)));
              sp.className='capsrun'+((blkPart.length>=40||opensPara)?' blk':'');
              sp.textContent=blkPart;frag.appendChild(sp);}
            if(tailPart){const sp2=document.createElement('span');
              sp2.className='capsrun';sp2.textContent=(blkPart?' ':'')+tailPart;frag.appendChild(sp2);}
            const sp={remove(){}};sp.textContent=run;
            last=off+run.length;return m;});
          if(last){frag.appendChild(document.createTextNode(t.slice(last)));nd.replaceWith(frag);}
        });});};
      fix();setTimeout(fix,2500);setTimeout(fix,6000);
      // ENGLISH HEADINGS (owner 2026-09-23): an English paragraph that OPENS with a head the canon marks rend="heading" sets the head
      // on its own line (span.enhead). All-caps heads stay with the caps pass above; head rows (.rhead) are already heads. The pairing
      // is not touched: the head was paired as part of its paragraph and stays in it.
      if(Array.isArray(window.__enHeadings)&&window.__enHeadings.length){
        const _nz=x=>String(x||"").replace(/\*/g,"").replace(/\s+/g," ").trim(),HB=new Map();
        window.__enHeadings.forEach(h=>{const k=h.slice(0,12);(HB.get(k)||HB.set(k,[]).get(k)).push(h);});
        HB.forEach(v=>v.sort((a,b)=>b.length-a.length));
        const hfix=()=>{document.querySelectorAll('#reading .en p:not([data-enh]), #reading .en:not(:has(p)):not([data-enh])').forEach(el2=>{
          el2.setAttribute('data-enh','1');if(el2.closest('.rhead'))return;
          const txt=_nz(el2.textContent);const h=(HB.get(txt.slice(0,12))||[]).find(x=>txt===x||txt.startsWith(x+" "));if(!h||txt===h&&el2.querySelector('.enhead'))return;
          const tw=document.createTreeWalker(el2,NodeFilter.SHOW_TEXT,null);let acc="",nd,endNode=null,endOff=0;
          outer:while((nd=tw.nextNode())){const t=nd.textContent;
            for(let i=0;i<t.length;i++){const c=t[i];if(c==="*")continue;
              if(/\s/.test(c)){if(acc&&!acc.endsWith(" "))acc+=" ";continue;}
              acc+=c;if(acc===h){endNode=nd;endOff=i+1;break outer;}
              if(!h.startsWith(acc))return;}}
          if(!endNode)return;
          const rg=document.createRange();rg.setStart(el2,0);rg.setEnd(endNode,endOff);
          const sp=document.createElement("span");sp.className="enhead";sp.appendChild(rg.extractContents());el2.insertBefore(sp,el2.firstChild);
          const nx=sp.nextSibling;if(nx&&nx.nodeType===3)nx.textContent=nx.textContent.replace(/^\s+/,"");});};
        hfix();setTimeout(hfix,2500);setTimeout(hfix,6000);}
      // TITLE-CASE HEAD LINES (owner 2026-10-01 'chapter headings sitting inside paragraphs'): a head word and its number in title
      // case ('Homily V', 'Chapter XI.', 'Sermon XXII', 'Book Three') standing at a paragraph's start, after a sentence end or after a
      // caps title, and followed by a capitalised word, a quotation or a section number, is the printed heading the display joined
      // into the prose ('CONCERNING PROVIDENCE Sermon XXII 1. So great …', '… economy. § 1. Homily XVI “Dare …') -- set on its own
      // line (span.enhead). Display only, the pairing is untouched; ALL-CAPS heads stay with the caps pass above; never a sentence
      // about a chapter ('Chapter 7, just as …', 'Canon 20 says …', 'in Homily XVI he …').
      {const _WH=/(^|[.!?:\u00bb\u201d\u2026]\s+|[A-Z\u00C0-\u00DE]{2,}[.,]?\s+)((?:Chapter|Homily|Letter|Epistle|Book|Sermon|Oration|Discourse|Canon|Section|Article|Question|Psalm|Caput|Cap\.|Homilia|Epistola|Liber|Oratio|Sermo)\s+(?:[IVXLCDM]{1,8}|\d{1,3}|One|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|First|Second|Third|Fourth|Fifth|Sixth|Seventh|Eighth|Ninth|Tenth)\b\.?(?:\s*\[[^\]]{1,12}\])?)(?=$|\s+(?:[A-Z\u00C0-\u00DE"\u201c\u2018'(\[]|\d{1,3}\.\s|[IVXLC]{1,6}\.\s))/;
       const wfix=()=>{document.querySelectorAll('#reading .en p:not([data-wh])').forEach(p=>{p.setAttribute('data-wh','1');
         if(p.closest('.rhead'))return;
         for(let guard=0;guard<6;guard++){
           const tw=document.createTreeWalker(p,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement&&n.parentElement.closest('.enhead,.capsrun,sup,a')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
           let n,hit=null;while((n=tw.nextNode())){const m=n.textContent.match(_WH);if(m){hit=[n,m];break;}}
           if(!hit)break;const [nd,m]=hit;const st=m.index+m[1].length,en=st+m[2].length;
           // a citation, not a heading: a source line closing a quotation ('… no other chuse? Book V.') or a chain of divisions
           // ('Causa 11. Question 3. Canon 41.', 'Canon 10. Distinctio 18.')
           const _bef=(nd.textContent.slice(0,st)+'').trim(),_aft=nd.textContent.slice(en);
           const _DIV=/^\s*(?:Causa|Distinctio|Dist\.|Question|Quaestio|Canon|Can\.|Cap\.|Chapter|Book|Lib\.|Liber|Section|Title|Tit\.|Art\.|Article)\s+[\dIVXLC]/;
           const _skip=(!_aft.trim()&&(_bef||p.textContent.trim()!==m[2].trim()))||_DIV.test(_aft)
             ||/(?:Causa|Distinctio|Dist\.|Question|Quaestio|Canon|Can\.|Cap\.|Lib\.|Tit\.)\s+[\dIVXLC]+\.?\s*$/.test(_bef)
             // 'Novell. 123. Cap. 11.', 'Hist. Eccles. lib. 11. Cap. XVI.', 'caus. 23. quæst. 5. Cap. 23.', 'in Prax. rer. Civil. Cap. 41.'
             ||/\d+\.?\s*$/.test(_bef)||/\b(?:caus|qu(?:æ|ae)?st|q|dist|can|cap|lib|tit|c|art|n|num|p|pag|col|fol|vol|tom|sect|prax|civil|rer|hist|eccles)\.\s*$/i.test(_bef)
             // 'Cap. 1. De Sent. Excommun. in 6.': abbreviations after the number are a reference
             ||/^\s+(?:De\s+)?[A-Z][a-z]{1,8}\.\s+[A-Z][a-z]{1,10}\./.test(_aft);
           if(_skip)break;          // conservative: the rest of this paragraph stays as it is
           const rg=document.createRange();rg.setStart(nd,st);rg.setEnd(nd,en);const sp=document.createElement('span');sp.className='enhead';
           sp.appendChild(rg.extractContents());rg.insertNode(sp);
           const nx=sp.nextSibling;if(nx&&nx.nodeType===3)nx.textContent=nx.textContent.replace(/^\s+/,'');
           const pv=sp.previousSibling;if(pv&&pv.nodeType===3)pv.textContent=pv.textContent.replace(/\s+$/,'');}});};
       wfix();setTimeout(wfix,2500);setTimeout(wfix,6000);}
      // GREEK RUBRIC ENTRANCES (owner 2026-08-18 'inline chapter divisions'): Migne prints
      // section rubrics (ΛΟΓΟΣ Β΄. / ΚΕΦΑΛΑΙΟΝ Αʹ.) INSIDE the flowing paragraph in 25
      // PG works with no head elements. Closed rubric vocabulary + sentence-boundary
      // precondition (citation guard: mid-sentence chapter references stay inline).
      const GRUB=/(^|[.·;:!?»\]]\s+)((?:ΚΕΦΑΛΑΙΟΝ|Κεφάλαιον|ΛΟΓΟΣ|ΟΜΙΛΙΑ|ΒΙΒΛΙΟΝ|ΠΡΟΛΟΓΟΣ|ΕΠΙΛΟΓΟΣ|ΕΡΩΤΗΣΙΣ|ΑΠΟΚΡΙΣΙΣ)(?:\s+[Α-Ω]{1,4}[΄ʹ’'.]{0,2})?)(?=\s|$)/g;
      const gfix=()=>{document.querySelectorAll('#reading .row .la p:not([data-grub]), #reading .row .la:not(:has(p)):not([data-grub])').forEach(el2=>{
        el2.setAttribute('data-grub','1');
        if(!/ΚΕΦΑΛΑΙΟΝ|ΛΟΓΟΣ|ΟΜΙΛΙΑ|ΒΙΒΛΙΟΝ|ΠΡΟΛΟΓΟΣ|ΕΠΙΛΟΓΟΣ|ΕΡΩΤΗΣΙΣ|ΑΠΟΚΡΙΣΙΣ/.test(el2.textContent))return;
        [...el2.childNodes].forEach(nd=>{
          if(nd.nodeType!==3||!GRUB.test(nd.textContent))return;
          GRUB.lastIndex=0;
          const t=nd.textContent,frag=document.createDocumentFragment();let last=0,hit=false;
          t.replace(GRUB,(m,pre,rub,off)=>{
            hit=true;
            frag.appendChild(document.createTextNode(t.slice(last,off)+pre));
            const sp=document.createElement('span');sp.className='capsrun blk grub';sp.textContent=rub;
            frag.appendChild(sp);
            last=off+m.length;return m;});
          if(hit){frag.appendChild(document.createTextNode(t.slice(last)));nd.replaceWith(frag);}
        });});};
      gfix();setTimeout(gfix,2600);setTimeout(gfix,6100);
      document.addEventListener('scroll',()=>{clearTimeout(window.__capsT);window.__capsT=setTimeout(()=>{fix();gfix();},700);},{passive:true});
    }
    if(!R.__fnpopWired){R.__fnpopWired=1;
      const pop=document.createElement("div");pop.id="fnpop";document.body.appendChild(pop);
      const show=(a)=>{if(window.FRFootnotes)return false;const id=(a.getAttribute("href")||"").replace(/^#n-/,"").replace(/^(fn\d*)-(?:la|en)-/,"$1-").replace(/^#/,"");
        let txt=(window.__TEINOTES||{})[id];
        // ENGLISH-FIRST HOVER (owner 2026-08-18 'german lane had footnote hoverable but en
        // did not'): when the note band positionally paired an English translation for this
        // note, the hover shows it (with the source note beneath) instead of German alone
        try{const band=frOwnBank(a.closest("section.folio")).notes.find(r=>r.dataset.fnid===id)?.querySelector(".en");
          const enT=band&&band.textContent.replace(/\s*↑\s*$/,"").trim();
          if(enT&&enT.length>8)txt=enT+(txt?"\n\n— "+txt:"");}catch(e){}
        if(!txt)return false;
        pop.textContent=txt;pop.style.display="block";
        const r=a.getBoundingClientRect();
        pop.style.left=Math.min(window.innerWidth-pop.offsetWidth-12,Math.max(8,r.left-40))+"px";
        pop.style.top=(r.bottom+8+window.scrollY)+"px";return true;};
      const hide=()=>{pop.style.display="none";};
      R.addEventListener("mouseover",e=>{const a=e.target.closest("sup.fnref a, a.fn");if(a)show(a);});
      R.addEventListener("mouseout",e=>{if(e.target.closest("sup.fnref a, a.fn"))hide();});
      // Scripture hover, focus, and single-tap behavior is installed by reader-scripture-preview.js.
      // Retain the existing touch guard for patristic work links.
      if(matchMedia("(pointer:coarse)").matches){let armed=null,armT=0;
        R.addEventListener("click",e=>{const a=e.target.closest("a.plref");if(!a)return;const now=Date.now();if(armed===a&&now-armT<2500)return;e.preventDefault();armed=a;armT=now;a.classList.add("tapped");setTimeout(()=>a.classList.remove("tapped"),2500);},true);}
      R.addEventListener("click",e=>{if(window.FRFootnotes)return;const a=e.target.closest("sup.fnref a, a.fn");
        if(a){e.preventDefault();if(pop.style.display==="block")hide();else show(a);}});
      window.addEventListener("scroll",hide,{passive:true});
    }
    if(!R.__pgoWired){R.__pgoWired=1;R.addEventListener("click",ev=>{
      const a=ev.target.closest(".pgo");if(!a)return;ev.preventDefault();
      const n=a.dataset.p;
      const s=R.querySelector(`.folio[data-page="${n}"]`)||R.querySelector(`.folio[data-page="${String(n).padStart(4,"0")}"]`);
      if(s)s.scrollIntoView({behavior:"smooth",block:"start"});});}
    const secs=[...R.querySelectorAll(".folio")];
    // SOLO-LANE rule (owner 2026-08-10, Aretius §530 'this is empty'): a row whose text
    // survives in only one lane must never render as a void in a single-lane view — the
    // surviving lane stays visible whatever the lane mode. (.rcit.conly hides EN by design.)
    R.querySelectorAll(".row").forEach(r=>{
      if(r.classList.contains("rcit"))return;
      const la=r.querySelector(".la"),en=r.querySelector(".en");if(!la||!en)return;
      // rows born from count-mismatch pairing (.pzip/.palign) keep their two columns: a Latin paragraph whose translation
      // was merged into the previous row must stay in the Latin column, not become a centred full-width block that
      // reads as a heading (readqa vision judge 09-02: GIANT_GAP / EMPTY_PANE on Urraburu p926, Albertus p311)
      if(r.classList.contains("pzip")||r.classList.contains("palign"))return;
      const lt=la.textContent.trim(),et=en.textContent.trim();
      if(lt&&!et)r.classList.add("solola");else if(et&&!lt)r.classList.add("soloen");});
    // RAMIST SCHEMATA (owner 2026-09-01, Baxter Methodus p635): the ingest preserves the
    // bracket-diagrams as indented "- N." lines inside <p> text — 6,367 of them in the
    // Methodus alone — and whitespace-collapse flattened every schema into a wall. Rebuild
    // any such paragraph as a hanging outline, indent from the source's own leading spaces.
    R.querySelectorAll(".row .en p,.row .la p,.row .en,.row .la").forEach(el=>{
      if(el.__rml||el.children.length>1)return;
      const t=el.textContent;
      if(!t||t.length<80)return;
      const lines=t.split("\n");
      const items=lines.filter(l=>/^\s{2,}- /.test(l)).length;
      if(items<2)return;
      el.__rml=1;
      const esc2=x=>x.replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
      let html="";
      lines.forEach(l=>{
        const m=l.match(/^(\s*)- (.*)$/);
        if(m){const lv=Math.min(7,Math.round(m[1].length/4));
          const txt=m[2];
          const nm=txt.match(/^([IVXivx\d]{1,4}[.)]|[a-z][.)])\s*(.*)$/);
          html+=`<span class="rml" style="--lv:${lv}">${nm?`<b class="rmn">${esc2(nm[1])}</b> ${esc2(nm[2])}`:esc2(txt)}</span>`;
        }else if(l.trim()){html+=`<span class="rml rml0">${esc2(l.trim())}</span>`;}
      });
      if(html)el.innerHTML=html;
    });
    // HEAD-ECHO row (owner 2026-08-28 aq-detrin-86): a single-paragraph row immediately
    // after a heading whose text IS that heading (the ingest echoed it) — remove it.
    {let lastH=null;const _f=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]/g,"");
     R.querySelectorAll(".row").forEach(r=>{
       if(r.classList.contains("rhead")){lastH=r;return;}
       if(!lastH)return;
       const hs=lastH;lastH=null;
       const ps=r.querySelectorAll("p");
       if(ps.length!==1)return;
       const pf=_f(ps[0].textContent);if(pf.length<12)return;
       const hen=hs.querySelector(".hen");
       const hf=_f(hen?hen.textContent:"")||_f(hs.textContent);
       // the echo often drops the head's 'A. 4'-style prefix — ends-with covers both shapes
       if(hf&&(hf===pf||hf.endsWith(pf))&&pf.length>=hf.length*0.6)r.remove();
     });}
    // furniture tagger — BOTH lanes short junk shapes, never headings/apparatus
    const JUNK=/^(?:[A-Za-z]{1,2}\s?\d{0,2}|[¶*†‡§)(\[\]|]+\s*\d*|[ivxlc]{1,4}\s?\d?)$/;
    // RUN-IN LABEL GUARD (owner 2026-08-10, Capreolus/Decas II/Meisner class): a display
    // heading that sits MID-SENTENCE in the flow (prev row ends unterminated, or next row
    // begins lowercase) is the print's run-in label mis-promoted — render it quiet & inline.
    secs.forEach(sec=>{
      const rows=[...sec.querySelectorAll(".row")].filter(r=>!r.classList.contains("rapp"));
      rows.forEach((r,ix)=>{
        if(!r.classList.contains("rhead"))return;
        const txt=n=>{if(!n)return"";const c=n.querySelector(".en")||n.querySelector(".la");return c?c.textContent.trim():"";};
        const pv=txt(rows[ix-1]),nx=txt(rows[ix+1]);
        const midPrev=pv&&/[a-zà-öø-ÿ0-9,;:—–-]$/.test(pv);
        const midNext=nx&&/^[a-zà-öø-ÿ]/.test(nx);
        if(midPrev&&midNext)r.classList.add("runin");
        // BARE ENUMERATOR (owner 2026-08-28, Le Blanc p25 'XVIII.'/'XIX.'): a head whose ENTIRE
        // text is a numeral is not a heading at all — it is the print's section number, set run-in
        // at the head of its paragraph. 252,401 of these across 932 works were rendering as
        // full display headings, breaking the flow every few paragraphs. The mid-sentence test
        // above can't catch them: they sit between a finished sentence and a capital letter.
        const ht=(txt(r)||r.textContent||"").trim();
        if(/^(?:[IVXLCDM]{1,8}|\d{1,4})\.?$/i.test(ht)&&ht.length<=9)r.classList.add("runin","numlab");
      });
    });
    // APPARATUS IN THE MARGIN (owner 2026-08-28, Leibniz p83 'disastrous'): the Akademie ingest
    // put the collation apparatus into place="margin" notes -- 'mot (1) pour faire (a) tant les
    // (b) voir (2)' -- which the reader floats into the right margin as a narrow column of
    // fragments, while the English lane banks the same lines as foot notes ('20 mot (1) pour
    // faire ...'). Two rules, display only, TEI untouched: (1) a margin note the bank already
    // holds (the bank line contains it) is an echo -- drop it; (2) a margin note written in the
    // collation grammar ((1)(2) drafts, (a)(b) readings, erg./gestr., a trailing L/K siglum) is
    // apparatus, not a marginal gloss -- move it into the folio's variant bank as a row.
    const COLL=/\(\d\)|\([a-z]\)\s|\berg\.|\bgestr\.|\bstreicht\b|〈|〉|\s[LKl]\s*$/;
    secs.forEach(sec=>{
      const bankCells=[...sec.querySelectorAll(".row.rapp .la,.row.rapp .en")]
        .map(x=>x.textContent.toLowerCase().replace(/[^a-z0-9]/g,"")).filter(t=>t.length>8);
      const bankTok=[...sec.querySelectorAll(".row.rapp .la,.row.rapp .en")].map(x=>new Set((x.textContent.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/(\w)-\s+(\w)/g,"$1$2").match(/[a-z0-9]{4,}/g)||[]))).filter(s=>s.size>=8);
      const legend=[...sec.querySelectorAll(".appdiv")].find(d=>/textual variants/.test(d.textContent));
      const lastVar=[...sec.querySelectorAll(".row.rapp.var")].pop();
      sec.querySelectorAll(".mnp>.mnote").forEach(m=>{
        const raw=m.textContent.trim(),t=raw.toLowerCase().replace(/[^a-z0-9]/g,"");
        const _tk=raw.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/(\w)-\s+(\w)/g,"$1$2").match(/[a-z0-9]{4,}/g)||[];
        const _echo=(t.length>8&&bankCells.some(b=>b.includes(t)))||(_tk.length>=8&&bankTok.some(bt=>_tk.filter(w=>bt.has(w)).length>=0.8*_tk.length));
        if(_echo){const host=m.parentElement;m.remove();if(!host.querySelector(".mnote"))host.remove();return;}
        if(COLL.test(raw)&&(legend||lastVar)){
          const r=document.createElement("div");r.className="row rapp var conly solola moved";
          r.innerHTML=`<div class="la" lang="la">${m.innerHTML}</div><div class="en" lang="en"></div>`;
          const after=[...sec.querySelectorAll(".row.rapp.var")].pop()||legend;
          after.insertAdjacentElement("afterend",r);m.parentElement.remove();
        }
      });
      sec.querySelectorAll(".row").forEach(r=>{                 // a row emptied of everything but its apparatus
        const la=r.querySelector(".la"),en=r.querySelector(".en");
        if(!r.classList.contains("rhead")&&!r.classList.contains("rapp")&&la&&en&&!la.textContent.trim()&&!en.textContent.trim())r.remove();
      });
    });
    // EDITORIAL HEADNOTE (owner 2026-08-28, Leibniz p83): the Akademie's transmission / dating /
    // bibliography block ('Konzept: LH IV 8, Bl. 68 ...', '[Points for dating:] ...', 'BODEMANN,
    // Die Leibniz-Handschriften ...') was ingested as place="margin" notes, so the reader floats
    // a paragraph of prose into a 9.5rem margin column. A printed marginal gloss is a few words
    // ('Obj. 1', a Scripture reference); anything this long is a headnote and belongs in the flow,
    // set small and full-width under the title as the edition prints it. Display only.
    // (owner 2026-09-02, Scheibler/Billuart: a translator-merged margin note became a full-width block that split
    // the page) — only Akademie works / typed headnotes get the in-flow block; everywhere else a long gloss stays
    // in the rail, clamped to a few lines with a click to open
    const _akadWork=/gottfried-wilhelm-leibniz/.test(String((window.DATA&&DATA.slug)||(window.frIS||function(x){return x;})(new URLSearchParams(location.search).get("w"))||""));
    secs.forEach(sec=>sec.querySelectorAll(".mnp>.mnote").forEach(m=>{
      const L=m.textContent.trim().length;
      if(L>80&&(_akadWork||m.classList.contains("headnote")))m.parentElement.classList.add("edblock");
      else if(L>220)m.classList.add("mnlong");
    }));
    // consecutive margin notes (a printed gloss column, or OCR line-edge shreds) collapse into ONE compact group
    secs.forEach(sec=>sec.querySelectorAll(".row>.la,.row>.en").forEach(cell=>{
      const kids=[...cell.children];let run=[];
      const flush=()=>{if(run.length>=2){const host=run[0];run.slice(1).forEach(p=>{[...p.querySelectorAll(":scope>.mnote")].forEach(n=>host.appendChild(n));p.remove();});host.classList.add("mngroup");if(run.length>=6)host.classList.add("mndense");}run=[];};
      kids.forEach(k=>{if(k.classList.contains("mnp")&&!k.classList.contains("edblock"))run.push(k);else flush();});flush();
    }));
    // same rule for a note that sits INLINE at the head of its paragraph (Akademie headnote,
    // <note type="headnote"> inside <p>): a paragraph-long note is a block, not a marginal gloss
    secs.forEach(sec=>sec.querySelectorAll(".row p>span.mnote").forEach(m=>{
      const L=m.textContent.trim().length;
      if(m.classList.contains("headnote")||(L>80&&_akadWork))m.classList.add("edinl");
      else if(L>220)m.classList.add("mnlong");            // ordinary long gloss: stays a floated aside, clamped, click opens
    }));
    // HEAD ECHO IN THE BODY (owner 2026-08-28, Leibniz p83): the paragraph under a piece title
    // opens by repeating the running head, the folio code and the title itself -- 'on the number
    // of possible truths or falsehoods 110000 1100. PROVISIONAL WORKING TITLE: ON THE NUMBER ...'
    // -- before the real text begins. The existing echo rule above drops a whole ROW that repeats
    // its head; this hides the echo when it is only the PREFIX of the paragraph. The text stays in
    // the DOM (search, copy and the source lane are untouched); only its display is suppressed.
    const _f=t=>String(t||"").toLowerCase().replace(/[^a-z0-9]/g,"");
    secs.forEach(sec=>{
      const rows=[...sec.querySelectorAll(".row")];
      rows.forEach((r,ix)=>{
        if(!r.classList.contains("rhead"))return;
        const nx=rows[ix+1];if(!nx||nx.classList.contains("rhead")||nx.classList.contains("rapp"))return;
        [["en",".hen"],["la",".hla"]].forEach(([lane,hsel])=>{
          const h=r.querySelector(hsel),cell=nx.querySelector("."+lane),para=cell&&cell.querySelector("p");
          if(!h||!para)return;
          const hf=_f(h.textContent);if(hf.length<12)return;
          const pf=_f(para.textContent);const at=pf.indexOf(hf);
          // MereO delta (2026-09-24, 1928 BCP): a prayer book's rubric routinely names the section it opens ("Then the Minister shall
          // kneel, and say the Lord's Prayer;" under "The Lord's Prayer"), so the echo rule hid the rubric's first clause. Never in a liturgy.
          if(at<0||at>240||(typeof DATA!=="undefined"&&DATA&&DATA.liturgy===true))return;   // echo must sit at the very opening
          const endF=at+hf.length;
          // walk text nodes to the DOM position where the folded prefix reaches endF
          const tw=document.createTreeWalker(para,NodeFilter.SHOW_TEXT);let acc=0,node,off=null;
          while((node=tw.nextNode())){const t=node.nodeValue;
            for(let i=0;i<t.length;i++){if(/[a-z0-9]/i.test(t[i]))acc++;if(acc===endF){off=[node,i+1];break;}}
            if(off)break;}
          if(!off)return;
          const rg=document.createRange();rg.setStart(para,0);rg.setEnd(off[0],off[1]);
          const frag=rg.extractContents();const sp=document.createElement("span");sp.className="rhecho";sp.appendChild(frag);
          para.insertBefore(sp,para.firstChild);
          // swallow the punctuation/space left dangling after the echo
          const nt=sp.nextSibling;if(nt&&nt.nodeType===3)nt.nodeValue=nt.nodeValue.replace(/^[\s:.\-–—]+/,"");
        });
      });
    });
    // DENSE REGISTER (owner 2026-08-28, Leibniz 'unreadable' pp15-21): an abbreviation table or
    // sigla list ingested as one <p> per line gets full paragraph rhythm -- a screen of two-word
    // rows separated by blank space. When a folio is mostly such rows, set it like a table:
    // no paragraph gap, tighter leading. Display only; nothing in the text changes.
    secs.forEach(sec=>{
      const rows=[...sec.querySelectorAll(".row:not(.rhead):not(.rtoc):not(.rapp):not(.furn)")];
      if(rows.length<8)return;
      const short=rows.filter(r=>{const a=(r.querySelector(".la")||{}).textContent||"",b=(r.querySelector(".en")||{}).textContent||"";
        return a.trim().length<=90&&b.trim().length<=90;}).length;
      if(short>=rows.length*0.75)sec.classList.add("dense");
    });
    secs.forEach(sec=>sec.querySelectorAll(".row:not(.rhead):not(.rtoc):not(.rapp)").forEach(r=>{
      const la=(r.querySelector(".la")||{}).textContent||"",en=(r.querySelector(".en")||{}).textContent||"";
      const t1=la.trim(),t2=en.trim();
      if((t1||t2)&&(t1.length<=6&&t2.length<=6)&&(!t1||JUNK.test(t1))&&(!t2||JUNK.test(t2)))r.classList.add("furn");
    }));
    // MARGIN NOTES STAY IN THE SENTENCE (owner 2026-10-11: "fix the reader so that margin notes dont cause new lines and are
    // tastefully integrated"). The ingest closed the paragraph where a printed margin note stood, so the sentence broke at the
    // note ("... But" | B C | "I easily ...", Twisse) and the note took a line of its own ("Margin notes 4"). Display only, the
    // TEI is untouched: (1) two rows the note split are one row again when either lane's first paragraph stops mid-sentence;
    // (2) inside a lane the two paragraphs are one paragraph, the notes inline where they stood (span.mnin); (3) every other
    // note group moves into the paragraph it precedes (or, last on the page, the one it follows), so no note is a line of its
    // own. reader-margins turns each .mnin into one mark, or a gloss in the outer margin where the page is wide enough.
    // Measured 10-11: 447,206 note groups sit between paragraphs; ~54,535 of them split a sentence, in ~800 works.
    {
      const _MNX="sup,.mnote,.mnin,.rm-marker,.pganchor,.rhecho";
      const _mnTxt=p=>{let t="";const w=document.createTreeWalker(p,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode:n=>n.nodeType===1?(n.matches(_MNX)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_SKIP):NodeFilter.FILTER_ACCEPT});let n;while((n=w.nextNode()))t+=n.nodeValue;return t.replace(/\s+/g," ").trim();};
      const _mnBlock=e=>e&&e.classList&&e.classList.contains("mnp")&&!e.classList.contains("edblock")&&!e.querySelector(".headnote,.edinl");
      const _mnP=e=>!!e&&e.tagName==="P"&&!e.matches(".mnp,.vlem,.apx,.monogram,.editorial,.caps,.edblock");
      // a note that opens a new piece of the argument says the paragraph break is real: a bare section number ("4", "98"), or
      // an answer, objection or question ("Resp. 1.", "Obj.", "Q. 2"). Measured on Twisse vol. 1: 16 of 22 joins right before
      // these rules, the misses all of this kind, a margin letter ending the text ("... by others. E") or a capitals opening.
      const _mnBreak=blocks=>(blocks||[]).some(b=>[...b.querySelectorAll(".mnote")].some(m=>{const t=m.textContent.trim();
        return /^\(?\d{1,4}\)?[.)]?$/.test(t)||/^(?:Resp(?:on(?:sio|deo|se))?|Obj(?:ectio|icitur|ection)?|Sol(?:utio)?|Arg(?:umentum)?|Quaest(?:io)?|Q)\b/i.test(t);}));
      const _mnJoinable=(p1,p2,blocks)=>{
        if(!_mnP(p1)||!_mnP(p2))return false;
        if(/^[IM]$/.test(p1.dataset.part||"")&&/^[FM]$/.test(p2.dataset.part||""))return true;   // the corpus says one paragraph
        if(_mnBreak(blocks))return false;
        const a=_mnTxt(p1).replace(/(?:\s+[A-Z]){1,3}$/,""),b=_mnTxt(p2);   // margin letters at the end are not the sentence
        if(a.length<40||!b)return false;
        if(!/[\p{L},&\-‐–—]$/u.test(a))return false;            // ends in a letter, comma or hyphen: mid-sentence
        if(/^[A-Z\u00c0-\u00de]{2,}\b/.test(b))return false;                       // a paragraph opening in capitals ("DOES it seem")
        if(/^(?:[*\[§¶|]|\d+[.)]\s|[IVXLC]+\.\s)/.test(b))return false;   // a starred, bracketed, numbered or table line
        if(/\|/.test(a.slice(-80))||/\|/.test(b.slice(0,80)))return false;
        if((a.match(/\p{Lu}/gu)||[]).length>(a.match(/\p{Ll}/gu)||[]).length)return false;   // a title set in capitals
        return true;};
      // the notes of one or more .mnp blocks as one inline group; the emptied blocks go
      const _mnGroup=blocks=>{const g=document.createElement("span");g.className="mnin";
        blocks.forEach(b=>{[...b.childNodes].forEach(n=>{if(n.nodeType===1&&n.classList.contains("mnote"))g.appendChild(n);});b.remove();});
        return g.childNodes.length?g:null;};
      // the mark sits against the word the note stood beside: the paragraph's trailing space goes
      const _mnTrimEnd=p=>{for(let n=p.lastChild;n;n=p.lastChild){if(n.nodeType===3&&!n.nodeValue.trim()){n.remove();continue;}if(n.nodeType===3)n.nodeValue=n.nodeValue.replace(/\s+$/,"");break;}};
      const _mnJoin=(p1,blocks,p2,an)=>{
        const g=_mnGroup(blocks);
        // a word the note split ('contra-' | 'dictio') closes up without its hyphen
        const hy=/[-‐]$/.test(_mnTxt(p1))&&/^[a-zà-ÿ]/.test(_mnTxt(p2));
        if(hy){const w=document.createTreeWalker(p1,NodeFilter.SHOW_TEXT);let n,last=null;while((n=w.nextNode()))if(!n.parentElement.closest(_MNX)&&n.nodeValue.trim())last=n;
          if(last)last.nodeValue=last.nodeValue.replace(/[-‐]\s*$/,"");}
        _mnTrimEnd(p1);
        if(an)p1.appendChild(an);
        if(g){g.classList.add("mnin-j");p1.appendChild(g);}   // .mnin-j: a group at a join (the sentence the note had split)
        if(!hy)p1.appendChild(document.createTextNode(" "));
        while(p2.firstChild)p1.appendChild(p2.firstChild);
        // what the joined paragraph still continues: from the page before (M|F first), onto the page after (M|I second)
        {const pa=p1.dataset.part||"",pb=p2.dataset.part||"";
         if(pa||pb){const from=pa==="M"||pa==="F",onto=pb==="M"||pb==="I";
           if(from||onto)p1.dataset.part=from&&onto?"M":from?"F":"I";else p1.removeAttribute("data-part");}}
        p2.remove();};
      const _mnSkipRow=r=>!r||!r.classList.contains("row")||r.matches(".rhead,.rapp,.rtoc,.furn,.pflow");
      secs.forEach(sec=>{
        if(sec.classList.contains("dense"))return;
        // (1) rows: a row that opens with a note block, after a row whose paragraph stops mid-sentence, joins it
        [...sec.querySelectorAll(":scope>.row")].forEach(cur=>{
          const prv=cur.previousElementSibling;
          if(!cur.isConnected||_mnSkipRow(cur)||_mnSkipRow(prv))return;
          const lanes=["la","en"].map(ln=>{const a=prv.querySelector(":scope>."+ln),b=cur.querySelector(":scope>."+ln);if(!a||!b)return null;
            const kids=[...b.children];let i=0;while(i<kids.length&&_mnBlock(kids[i]))i++;
            return {a,b,lead:kids.slice(0,i),p1:a.lastElementChild,p2:kids[i]};}).filter(Boolean);
          if(!lanes.some(x=>x.lead.length)||lanes.some(x=>_mnBreak(x.lead))||!lanes.some(x=>_mnJoinable(x.p1,x.p2,x.lead)))return;
          // the row's own address stays reachable (#b12-3 links, bookmarks), at the point where its text now begins, in the
          // English lane where there is one: it is the lane every view but Latin-only shows, and a hidden anchor scrolls nowhere
          const an=cur.id?Object.assign(document.createElement("span"),{className:"rowjoin",id:cur.id}):null;
          const anLane=lanes.find(x=>x.a.classList.contains("en"))||lanes[0];
          lanes.forEach(x=>{const mine=x===anLane?an:null;
            if(_mnJoinable(x.p1,x.p2,x.lead))_mnJoin(x.p1,x.lead,x.p2,mine);
            else if(mine)x.a.appendChild(mine);
            while(x.b.firstChild)x.a.appendChild(x.b.firstChild);});
          cur.remove();
        });
        // (2) inside a lane: paragraph, note block(s), paragraph -> one paragraph when the first stops mid-sentence
        // (3) every other note block moves into the paragraph beside it
        sec.querySelectorAll(".row>.la,.row>.en,.stkwrap>.stk").forEach(cell=>{
          if(cell.closest(".rhead,.rapp,.rtoc"))return;
          for(let k=cell.firstElementChild;k;){
            if(!_mnBlock(k)){k=k.nextElementSibling;continue;}
            const run=[k];let nx=k.nextElementSibling;while(nx&&_mnBlock(nx)){run.push(nx);nx=nx.nextElementSibling;}
            const pv=run[0].previousElementSibling;
            if(_mnJoinable(pv,nx,run)){_mnJoin(pv,run,nx);k=pv.nextElementSibling;continue;}
            if(_mnP(nx)){const g=_mnGroup(run);if(g)nx.insertBefore(g,nx.firstChild);k=nx.nextElementSibling;continue;}
            if(_mnP(pv)){const g=_mnGroup(run);if(g){_mnTrimEnd(pv);pv.appendChild(g);}k=nx;continue;}
            k=nx;
          }
          // a note already inline in its paragraph: consecutive ones share one group
          cell.querySelectorAll("p>span.mnote:not(.headnote):not(.edinl)").forEach(m=>{
            if(!m.isConnected||m.parentElement.classList.contains("mnin"))return;
            const g=document.createElement("span");g.className="mnin";m.before(g);g.appendChild(m);
            for(let n=g.nextSibling;n;){const nn=n.nextSibling;
              if(n.nodeType===3&&!n.nodeValue.trim()&&nn&&nn.nodeType===1&&nn.matches("span.mnote:not(.headnote):not(.edinl)")){n.remove();n=nn;continue;}
              if(n.nodeType===1&&n.matches("span.mnote:not(.headnote):not(.edinl)")){g.appendChild(n);n=nn;continue;}
              break;}
          });
        });
      });
    }
    // cross-page run continuation
    let prev=null,_seamIdx=null;
    for(const cur of secs){
      // WINDOWED READER (2026-09-23, Davenant Treatise p.135 read into p.49, Contzen p.300 into p.50; reported by the Ask session): a
      // 400+ page work mounts only the folios near the reader, so the folio before this one in the DOM can be pages away -- a seam
      // joins only the true next page
      {const _i=+cur.dataset.idx,_adj=_seamIdx==null||!Number.isFinite(_i)||_i===_seamIdx+1;_seamIdx=_i;if(!_adj){prev=cur;continue;}}
      if(!prev){prev=cur;continue;}
      if(prev.querySelector(".pld-editorial")||cur.querySelector(".pld-editorial")){prev=cur;continue;}
      // THE PAGE IS THE UNIT in every PG view (owner 2026-09-17 "just make sure the latin and greek is shown completely per page";
      // 2026-09-22: in the Greek view pg-131 col. 1337 and pg-2018 col. 739 were stacked flows folded whole into the page before and
      // read as empty pages with hidden chips). The Greek · Latin view already kept its opening boundaries; the Greek and Latin
      // views of a PG work now do too: a page's flow stays on its own folio, under its own scan.
      if(DATA.pg_source){prev=cur;continue;}   // preserve aligned source-opening boundaries and their citation IDs
      if(cur.classList.contains("frontmatter")!==prev.classList.contains("frontmatter")){prev=cur;continue;}
      const kidsP=[...prev.children].filter(x=>!x.classList.contains("apptog")&&!x.classList.contains("rapp"));
      const kidsC=[...cur.children].filter(x=>!x.classList.contains("ixchip"));
      const pw=kidsP[kidsP.length-1],cw=kidsC[0];
      if(!pw||!cw||!pw.classList.contains("stkwrap")||!cw.classList.contains("stkwrap")){prev=cur;continue;}
      const mk=cls=>{const s=document.createElement("span");s.className="pganchor "+cls;
        s.dataset.idx=cur.dataset.idx;s.dataset.page=cur.dataset.page;
        s.textContent=pageSay(cur.dataset.page);s.title="page "+cur.dataset.page;return s;};
      const [pl,pe]=pw.children,[cl,ce]=cw.children;
      if(!pl||!pe||!cl||!ce){prev=cur;continue;}
      pl.appendChild(mk("an-la"));while(cl.firstChild)pl.appendChild(cl.firstChild);
      pe.appendChild(mk("an-en"));while(ce.firstChild)pe.appendChild(ce.firstChild);
      cw.remove();
      // if the page had nothing but that run, the run rolls on — keep merging into the same host;
      // the emptied folio must drop its content-visibility placeholder or it leaves a phantom gap
      if(![...cur.children].some(x=>x.classList.contains("stkwrap")||x.classList.contains("row"))){
        cur.classList.add("rolled");continue;}
      prev=cur;
    }
    // ROW-path seam merge (owner 2026-08-10 "smooth this out"): a sentence split across the
    // leaf on ORDINARY rows carries .tail/.cont marks — merge the continuation's cells into
    // the tail row with an inline page anchor, same treatment the stacked runs get.
    prev=null;_seamIdx=null;
    for(const cur of R.querySelectorAll(".folio")){
      {const _i=+cur.dataset.idx,_adj=_seamIdx==null||!Number.isFinite(_i)||_i===_seamIdx+1;_seamIdx=_i;if(!_adj){prev=cur;continue;}}   // WINDOWED READER (above)
      if(!prev){prev=cur;continue;}
      if(prev.querySelector(".pld-editorial")||cur.querySelector(".pld-editorial")){prev=cur;continue;}
      // THE PAGE IS THE UNIT (above) -- the continuation row too: a PG page's first paragraph is often most of the page (PG 142 col.
      // 699 kept 4 letters when it joined the page before); the page ends where its print ends, mid-sentence if the print does.
      if(DATA.pg_source){prev=cur;continue;}
      const pk=[...prev.children].filter(x=>!x.classList.contains("apptog")&&!x.classList.contains("rapp"));
      const pr=pk[pk.length-1],cr=[...cur.children].find(x=>!x.classList.contains("ixchip"));
      if(pr&&cr&&pr.classList.contains("row")&&pr.classList.contains("tail")
         &&cr.classList.contains("row")&&cr.classList.contains("cont")
         &&!pr.classList.contains("furn")&&!cr.classList.contains("furn")   // Grotius Rom. p.5→6 (owner 2026-09-04): a signature-mark row ('A 3') tagged .furn swallowed the next page's opening paragraph — hidden in Flow, dimmed as "print furniture" in page view
         &&!cr.classList.contains("rhead")&&!pr.classList.contains("rhead")
         &&!pr.querySelector(".sp")&&!cr.querySelector(".sp")){
        const made={};
        const mk=cls=>{const s=document.createElement("span");s.className="pganchor "+cls;
          s.dataset.idx=cur.dataset.idx;s.dataset.page=cur.dataset.page;s.textContent=pageSay(cur.dataset.page);made[cls]=s;return s;};
        ["la","en"].forEach(ln=>{
          const a=pr.querySelector("."+ln),b=cr.querySelector("."+ln);
          if(a&&b){
            // print split a word across the leaf ('antece-' | 'dent'): butt-join without the hyphen
            const lp=a.querySelector("p:last-of-type"),fp=b.querySelector("p:first-of-type");
            if(lp&&fp&&/-\s*$/.test(lp.textContent)&&/^[a-zà-ÿ]/.test(fp.textContent)){
              lp.innerHTML=lp.innerHTML.replace(/-\s*$/,"");
              // THE MARK STANDS AT THE TURN (11-27): it was appended to the cell, so it stood after the whole joined paragraph, up to a
              // paragraph late, and the next turn's mark landed on top of it (Bavinck's letters, "p. 31" under "p. 32" where p. 32
              // begins). The rest of the divided word comes first, then the mark, then the page's words, all inside the paragraph.
              {const t=fp.firstChild,m=t&&t.nodeType===3?/^\S+\s*/.exec(t.nodeValue):null;
               if(m){lp.appendChild(document.createTextNode(m[0]));t.nodeValue=t.nodeValue.slice(m[0].length);}}
              lp.appendChild(mk(ln==="en"?"an-en":"an-la"));while(fp.firstChild)lp.appendChild(fp.firstChild);fp.remove();
            } else if(lp&&fp&&/^[IM]$/.test(lp.dataset.part||"")&&/^[FM]$/.test(fp.dataset.part||"")){
              // ONE PARAGRAPH (owner 2026-10-08, Bucer Defensio p. 24/25: "these have a para break in the
              // reader but dont seem to be an actual break"): the corpus marks the pair as one paragraph the
              // page turn cut (part I|M → F|M), so the page anchor goes INSIDE it at the turn and the
              // continuation's words join it, instead of opening a new paragraph under the anchor.
              lp.appendChild(document.createTextNode(" "));lp.appendChild(mk(ln==="en"?"an-en":"an-la"));
              while(fp.firstChild)lp.appendChild(fp.firstChild);
              {const before=lp.dataset.part==="M",after=fp.dataset.part==="M";   // what the joined paragraph still continues
               if(before||after)lp.dataset.part=before&&after?"M":(before?"F":"I");else lp.removeAttribute("data-part");}
              fp.remove();
            } else {
              // A SENTENCE THE PAGE TURN BROKE IS ONE PARAGRAPH (11-27, owner: "im concerned about page flow and typesetting"): where
              // the corpus marks no parts, the continuation opened a new paragraph under the mark, indented and set off, in the
              // middle of its sentence. The lane's own words decide (FRReaderNavigation.seamJoin: plain paragraphs, no closing stop
              // before the turn, lower case after it); the mark goes inside the paragraph at the turn, as in the marked case above.
              const j=window.FRReaderNavigation?.seamJoin?.(a,b);
              if(j){j.last.appendChild(document.createTextNode(" "));j.last.appendChild(mk(ln==="en"?"an-en":"an-la"));while(j.first.firstChild)j.last.appendChild(j.first.firstChild);j.first.remove();}
              else a.appendChild(mk(ln==="en"?"an-en":"an-la"));
            }
            while(b.firstChild)a.appendChild(b.firstChild);
          }
        });
        // THE PAGE KEEPS ITS ADDRESS (2026-11-09, owner: "iterate until scripture can be used as a daily driver"; the Scripture pane's
        // "Open in the reader" for Calov's Illustrated Old Testament I, p. 717, at Joshua 11:16, and Jansen's Pentateuch, p. 562): the
        // row merged here was the page's first, b717-0, and its id left with it, so #b717-0 named nothing once this merge had run (the
        // arrival fell back to the page anchor and stood right, but a link check, a saved place or the next rebuild found no such
        // block). The anchor at the turn takes the row's id, in the English lane where there is one (the lane every view but Latin-only
        // shows), as the margin-note join (span.rowjoin) and __healSeams (.folin) already do.
        {const an=made["an-en"]||made["an-la"];if(an&&cr.id){an.id=cr.id;cr.removeAttribute("id");}}
        cr.remove();
        // A PAGE LEFT WITH ONLY ITS NOTES (11-27, Pusey's Occasional Sermons p. 40/41): its one paragraph went up into the run, its notes
        // stayed, and because a notes row is a row the page became the new "previous page" with no text to read on from. The sentence
        // then broke at the next turn ("all-radiant with" | "glory") with the page's notes toggle between the halves. The run still ends
        // in the row that carries it, so that row stays the place the next page reads on from; the notes follow the paragraph.
        if(![...cur.children].some(x=>x.classList.contains("stkwrap")||x.classList.contains("row")))
          cur.classList.add("rolled");
        else if([...cur.children].some(x=>x.classList.contains("stkwrap")||(x.classList.contains("row")&&!x.classList.contains("rapp"))))prev=cur;
        continue;
      }
      prev=cur;
    }
    // POST-MERGE HYGIENE (owner 2026-09-04, Grotius Rom. pp.4–6): (a) a .furn tag is only valid on a row
    // that is STILL nothing but furniture — a row that gained real text in the seam merges above is a
    // body row again; (b) a folio whose whole content rolled into the previous page's run has no page of
    // its own to head — its "pg. N" chip would stack on the next page's chip (the inline p. N anchor at
    // the true seam already names the page for scan-sync and citations), so the chip is hidden.
    R.querySelectorAll(".row.furn").forEach(r=>{const t=((r.querySelector(".la")||{}).textContent||"")+" "+((r.querySelector(".en")||{}).textContent||"");if(t.replace(/p\.\s*\d+/g,"").trim().length>12)r.classList.remove("furn");});
    R.querySelectorAll(".folio.rolled").forEach(f=>{const m=f.previousElementSibling;if(m&&m.classList&&m.classList.contains("fmark"))m.classList.add("rolled");});
    // a BLANK leaf (title verso, blank page: no rows at all) has nothing to head either — its chip would stack on the next page's (owner 2026-09-04)
    R.querySelectorAll(".folio:not(.titlepage)").forEach(f=>{if(f.querySelector(".row,.stkwrap"))return;const m=f.previousElementSibling;if(m&&m.classList&&m.classList.contains("fmark"))m.classList.add("rolled");});
    // THE PAGE IS NAMED ONCE (11-27): a page whose opening paragraph was carried up into the page before begins at the inline mark at
    // the turn. Its own folio mark was left standing at its first WHOLE paragraph, so in Flow the margin named the page twice, the
    // second time up to a paragraph late (Turretin's Institutes p. 120: at "Hypothetically" and again beside "III."). The folio mark
    // of such a page is tagged .carried and Flow does not draw its label; Pages keeps its rule between the pages.
    {const byPage=new Map();R.querySelectorAll(":scope > section.folio").forEach(f=>byPage.set(String(f.dataset.page),f));
     R.querySelectorAll(".pganchor[data-page]").forEach(a=>{const f=byPage.get(String(a.dataset.page));if(!f||f.contains(a)||!(a.compareDocumentPosition(f)&4))return;
       const m=f.previousElementSibling;if(m&&m.classList&&m.classList.contains("fmark")&&!m.classList.contains("titlepage"))m.classList.add("carried");});}
    // RUNNING-HEAD ECHO HEADS (owner 2026-09-04, Urraburu Psych. II p.13 "DISPUTATIO PRIMA." printed as the leaf's
    // running head AND as the display head): within one folio, a head row whose Latin (or English) repeats the
    // text of a head row earlier in the same consecutive run of heads is the echo — hide it, keep the first.
    R.querySelectorAll(".folio").forEach(f=>{let run=[];const flush=()=>{const seen=new Set();run.forEach(h=>{const k=((h.querySelector(".hla")||h.querySelector(".hen")||{}).textContent||"").toLowerCase().replace(/[^a-z0-9]+/g,"");if(!k)return;if(seen.has(k))h.classList.add("rhecho");else seen.add(k);});run=[];};
      [...f.children].forEach(k=>{if(k.classList.contains("rhead"))run.push(k);else if(k.classList.contains("row"))flush();});flush();});
    // REHAUL P2 (2026-08-17): margin-note rail tagging — runs LAST in this pass, after the
    // cross-page/cross-row seam merges above have finished moving DOM between rows, so a .mnp
    // that migrated into a merged tail row is still correctly found. Purely additive: tags the
    // lane cell (.la/.en) that DIRECTLY holds a margin-note paragraph with .hasmn so the CSS at
    // ≥1250px (the file's existing, previously-inert `.en .mnote,.la .mnote{position:relative}`
    // hook) can promote it into an outer-margin rail — no DOM reparenting, teiCell's emitted
    // markup (<p class="mnp"><span class="mnote">) is untouched, only how it's later targeted.
    // Gated on the cell literally containing a .mnp child, so a page with no margin notes is a
    // no-op scan and every other page renders byte-identical to before this patch.
    // notes that met at a page turn when the seam merges joined the pages (the last notes of one page, the first of the next)
    // are one group with one mark (owner 2026-10-11, Acts of Dort p. 20/21: "notes" and "note" side by side)
    R.querySelectorAll(".mnin").forEach(g=>{
      if(!g.isConnected)return;
      for(let n=g.nextSibling;n;){const nn=n.nextSibling;
        if(n.nodeType===3&&!n.nodeValue.trim()){n=nn;continue;}
        if(n.nodeType===1&&n.classList.contains("pganchor")){n=nn;continue;}
        if(n.nodeType===1&&n.classList.contains("mnin")){while(n.firstChild){const c=n.firstChild;if(c.nodeType===1&&c.classList.contains("rm-marker"))c.remove();else g.appendChild(c);}n.remove();n=nn;continue;}
        break;}
    });
    R.querySelectorAll(".row > .la, .row > .en").forEach(cell=>{
      cell.classList.toggle("hasmn",!!cell.querySelector(":scope > .mnp, .mnin"));
    });
    placeSeamNotes();
  }catch(e){}};
  // phone parallel zip: interleave each stacked run's Latin/English columns into per-paragraph
  // pairs (called from applyLanes when both lanes are on at <=880px; anchors stay in sequence)
  window.__frZipStacks=()=>{try{
    R.querySelectorAll(".stkwrap:not(.zipped)").forEach(w=>{
      const [c1,c2]=w.children;if(!c1||!c2)return;
      const A=[...c1.children],B=[...c2.children];
      const zip=document.createElement("div");zip.className="zipcol";
      const N=Math.max(A.length,B.length);
      for(let i=0;i<N;i++){
        if(A[i])zip.appendChild(A[i]);
        if(B[i])zip.appendChild(B[i]);
      }
      w.appendChild(zip);w.classList.add("zipped");
    });
  }catch(e){}};
  // PROGRESSIVE RENDER: first screenful synchronously (instant paint), the rest in rAF chunks so the
  // main thread never freezes — turns a 3,000-folio work from a multi-second lock into immediate reading.
  window.__readerBuilt=false;
  const pages=DATA.pages, FIRST=Math.min(pages.length,50);
  const RENDER=(p,i)=>(TEI_ON?renderFolioTEI:renderFolio)(p,i);
  // ── WINDOWED RENDERING (owner 2026-08-20, Suárez vol 16 = 5,210 rows built up front) ──
  // Big works mount a light PLACEHOLDER per folio and hydrate it only as it nears the
  // viewport. content-visibility already skipped PAINT for off-screen folios; this skips
  // DOM CREATION too, which is what actually cost seconds. Hydrated folios are never
  // unmounted (nothing that scans #reading can lose ground it already had), and
  // __ensureAllFolios() force-hydrates everything for search / export / print / restore.
  const WINDOWED = pages.length >= 400;
  if(WINDOWED){
    // PLACEHOLDER HEIGHT MUST FOLLOW THE TEXT (owner 2026-08-20: Arriaga "fails on
    // mobile"). A flat 760px guess over a work of 3,130 SHORT source-pages built a
    // 2.4-MILLION-pixel scroll column: on a phone that is an unusable scroller and a
    // compositing load, and the reader looked broken. Estimate each folio from its own
    // character mass at the current column width, clamped so a stub still has a target
    // and a giant folio does not blow the column back up. Hydration corrects it anyway.
    const _cw = Math.max(280, (R.clientWidth || 640));
    const _cpl = Math.max(26, _cw / 9.2);            // characters per rendered line
    const _lh = 30;                                  // line box, px
    const _chars = (p)=>{ if(!p)return 0;
      let n = (p.la ? p.la.length : 0) + (p.en ? p.en.length : 0);
      // a TEI work carries no text on DATA.pages — its mass lives in TEI_PAGES, keyed by
      // the same normalised page key the renderer uses
      if(!n && TEI_ON && typeof TEI_PAGES !== 'undefined' && typeof teiNorm === 'function'){
        try{ const k = teiNorm(p.n);
          const one = (side)=>(TEI_PAGES[side] && TEI_PAGES[side][k] || [])
            .reduce((s,e)=>s + ((e.textContent||'').length), 0);
          n = one('la') + one('en');
        }catch(e){}
      }
      return n; };
    const _est = (p)=>{ const n=_chars(p);
      if(!n) return 420;                             // unknown: a modest, honest guess
      return Math.max(90, Math.min(1600, Math.round((n / _cpl) * _lh) + 60)); };
    const PH_H = 760;                       // intrinsic guess; corrected on hydration
    const phs = new Array(pages.length);
    const hydrated = new Array(pages.length).fill(false);
    const hydrate = (i)=>{
      if(i<0||i>=pages.length||hydrated[i])return;
      hydrated[i]=true;
      const ph = phs[i]; if(!ph||!ph.isConnected)return;
      const mark = R.childNodes.length;
      try{ RENDER(pages[i], i); }catch(e){ console.warn('[window] folio',i,e); }
      const added = [...R.childNodes].slice(mark);   // renderFolio* appends to R
      added.forEach(n=>R.insertBefore(n, ph));
      ph.remove(); phs[i]=null;
      const sec = added.find(n=>n.classList&&n.classList.contains('folio'));
      if(window.__afterHydrate)window.__afterHydrate(sec||null);
      schedSeamNotes();   // a newly mounted page can end or finish a split paragraph (NOTES OFF THE SENTENCE)
    };
    window.__hydrateFolio = hydrate;
    const phIO = new IntersectionObserver(es=>{
      es.forEach(e=>{ if(!e.isIntersecting)return;
        const i = +e.target.dataset.i;
        phIO.unobserve(e.target);
        hydrate(i-1); hydrate(i); hydrate(i+1);   // neighbours too: scrolling never hits a gap
      });
    },{root:sc, rootMargin:'1800px 0px 2400px 0px'});
    for(let i=0;i<pages.length;i++){
      const ph=document.createElement('div');
      ph.className='fph'; ph.dataset.i=String(i); ph.style.height=_est(pages[i])+'px';
      R.appendChild(ph); phs[i]=ph; phIO.observe(ph);
    }
    // SCROLL FALLBACK (owner 2026-08-20: Arriaga "fails on mobile"). On a 3,130-section
    // work the IntersectionObserver was not delivering — the reader scrolled through
    // thousands of placeholders and hydrated nothing, so the work looked empty past its
    // first folios. Never let the observer be the only path: on every scroll, hydrate the
    // placeholders that are actually near the viewport. Document order lets the scan stop
    // as soon as it is past them, so this stays cheap on the longest work in the corpus.
    let _phTick=0;
    const scanNear=()=>{
      const vh=window.innerHeight||800;
      let started=false;
      for(let i=0;i<phs.length;i++){
        const ph=phs[i];
        if(!ph||!ph.isConnected)continue;
        const r=ph.getBoundingClientRect();
        if(r.top>3*vh){ if(started)break; else continue; }
        if(r.bottom< -2*vh)continue;
        started=true;
        hydrate(i-1);hydrate(i);hydrate(i+1);
      }
    };
    const onScroll=()=>{ if(_phTick)return;
      _phTick=setTimeout(()=>{_phTick=0;scanNear();},160); };
    (sc||window).addEventListener('scroll',onScroll,{passive:true});
    window.addEventListener('scroll',onScroll,{passive:true});
    window.addEventListener('resize',onScroll,{passive:true});
    setTimeout(scanNear,400);
    // first screenful + EVERY deep-link target, immediately (owner 2026-08-20: a cited link
    // landed on page 1 and only later jumped — the target folio was still a placeholder, so
    // the anchor did not exist for the browser OR for __frBlockLand's first ticks).
    for(let i=0;i<FIRST;i++)hydrate(i);
    const _hashPg=frReaderBlockReference(location.hash)?.page;
    const _qp=new URLSearchParams(location.search).get("p");
    [window.__frTgt,_hashPg,_qp].forEach(v=>{
      if(v==null||v==="")return;
      const k=pages.findIndex(p=>String(p.n)===String(v));
      if(k>=0)for(let j=Math.max(0,k-2);j<=Math.min(pages.length-1,k+2);j++)hydrate(j);
    });
    window.__ensureAllFolios = ()=>{ for(let i=0;i<pages.length;i++)hydrate(i);
      try{readingEditionPass();}catch(e){} return true; };
    // hydrate by PAGE NUMBER (TOC clicks, jump(), deep links all speak page numbers)
    window.__ensurePage = (n)=>{
      const k = pages.findIndex(p=>String(p.n)===String(n));
      if(k<0) return false;
      for(let j=Math.max(0,k-1);j<=Math.min(pages.length-1,k+1);j++)hydrate(j);
      return true; };
    if(window.__mkGrip)window.__mkGrip();
    setFolio((TP&&pages.find(p=>p.n>=TP))||pages[0]);
    readingEditionPass();window.__readerBuilt=true;buildNav();
    if(window._afterBuild)window._afterBuild();
    return;
  }
  window.__ensureAllFolios = ()=>true;      // small works are fully built already
  window.__ensurePage = ()=>true;
  for(let i=0;i<FIRST;i++)RENDER(pages[i],i);
  if(window.__mkGrip)window.__mkGrip();                          // re-attach the column-split grip (R was wiped)
  setFolio((TP&&pages.find(p=>p.n>=TP))||pages[0]);              // open on the title page, not the front matter
  let _i=FIRST;
  // rAF pauses in background tabs, stranding big works at ~140 folios (2026-07-20) — fall back to
  // setTimeout when hidden so the column keeps building even while the reader isn't looking.
  const _sched=cb=>{if(document.hidden)setTimeout(cb,200);else requestAnimationFrame(cb);};
  (function chunk(){if(_buildGen!==window.__frBuildGen)return;   // superseded by a newer build (ONE BUILD AT A TIME, above)
    const end=Math.min(pages.length,_i+90);for(;_i<end;_i++)(TEI_ON?renderFolioTEI:renderFolio)(pages[_i],_i);   // TEI PATH (2026-08-10)
    if(_i<pages.length){_sched(chunk);} else {readingEditionPass();window.__readerBuilt=true;buildNav();if(window._afterBuild)window._afterBuild();}})();
  if(pages.length<=FIRST){readingEditionPass();window.__readerBuilt=true;buildNav();if(window._afterBuild)window._afterBuild();}
  // rebuild a single folio's rows in place (used by the owner inline editor for optimistic update)
  window.__rebuildFolio=function(n){if(typeof TEI_ON!=="undefined"&&TEI_ON){console.warn("[__rebuildFolio] TEI-rendered work — md rebuild skipped (Reader Map #1)");return;}
    const pg=DATA.pages.find(p=>p.n===n),sec=R.querySelector(`.folio[data-page="${n}"]`);if(!pg||!sec)return;
    sec.innerHTML="";const SL=splitApp(pg.la),SE=splitApp(pg.en);
    let _lb=blocks(SL.main),_eb=blocks(SE.main);if(DATA&&DATA.has_pages===false){const _s=symLanes(_lb,_eb);_lb=_s[0];_eb=_s[1];}
    const r=buildRows(_lb,_eb,false);r.nodes.forEach(nd=>sec.appendChild(nd));
    let bi=0;sec.querySelectorAll(".row").forEach(rw=>{if(!rw.classList.contains("rhead")&&!rw.classList.contains("rtoc")&&!rw.classList.contains("rapp"))rw.id="b"+n+"-"+(bi++);});
    const ab=appBank(SL.notes,SE.notes);if(ab)sec.appendChild(ab);};
  // navigator built AFTER the reading column (sidebar is collapsed by default, so this is never on the
  // critical path); TEI contents for born-digital, page-scan filmstrip for scanned.
  function buildNav(){
    // TEI-DERIVED OUTLINE (2026-08-13): fleet facsimile works have no authored structure,
    // but their TEI carries section heads — synthesize the contents tree from the EN lane
    // (fallback LA) so CONTENTS is an outline, not a bare page filmstrip.
    if((!DATA.structure||!DATA.structure.length)&&!STRUCT){
      try{
        const syn=[];
        document.querySelectorAll("section.folio").forEach(sec=>{
          const pg=sec.dataset.page??DATA.pages?.[Number(sec.dataset.idx)]?.n;if(pg==null)return;
          let hs=sec.querySelectorAll(".en h3,.en h4,.stk-en h3,.stk-en h4");
          if(!hs.length)hs=sec.querySelectorAll(".la h3,.la h4,.stk-la h3,.stk-la h4");
          hs.forEach(h=>{
            const t=(h.textContent||"").trim().replace(/\s+/g," ");
            if(t.length<3||t.length>160)return;
            syn.push({depth:h.tagName==="H4"?2:1,page:pg,title:t});
          });
        });
        if(syn.length>=3){DATA.structure=syn;STRUCT=true;}
      }catch(e){}
    }
    const nav=$("#nav");if(window.FRReaderContents?.release)window.FRReaderContents.release(nav);else window.FRReaderContents?.capture(nav);nav.innerHTML="";
    // NEVER A DEAD END ON A PHONE (owner 2026-08-31 "when I'm in a confession I can't get
    // out"): the brand home link is hidden on small screens, so the contents sheet opens
    // with the ways OUT — home, and the section this work belongs to. Library-tab work
    // switching stays one tab over.
    if(document.documentElement.classList.contains("g-mobile")){
      const esc2=x=>String(x).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
      const home=el("div","nav-home");
      home.style.cssText="display:flex;gap:.4rem;flex-wrap:wrap;padding:.15rem 0 .5rem;border-bottom:1px solid var(--border);margin-bottom:.4rem";
      const mk=(href,label)=>`<a href="${href}" style="font:600 .78rem/1 var(--sans);color:var(--accent);text-decoration:none;border:1px solid var(--border);border-radius:999px;padding:.45rem .7rem">${label}</a>`;
      const conf=window.FRReaderNavigation?.isConfession(DATA)||/confessio|catechis|bekenntnis|helvetic|augsburg|westminster-confession|dennison/i.test((DATA.slug||"")+" "+(DATA.title||""));
      /* MereO delta: the first two chips were written for a site where
         "/" IS the library. Here "/" is the Mere Orthodoxy homepage, so
         "Library" landed a reader on our front page and "All
         confessions" landed them there with a fragment that does not
         exist. The toolbar's own back-link already goes to the real
         library and goes there correctly, so those two are dropped
         rather than repointed — three controls labelled "Library" was
         itself the problem. Scripture is /scripture/ here, not /bible/.
         Re-apply when re-vendoring. */
      home.innerHTML=mk("/the-faith-received/fathers/","Authors")+mk("/the-faith-received/scripture/","Scripture");
      nav.appendChild(home);
    }
    // A facsimile work with an authoritative outline can be browsed two ways: the OUTLINE tree
    // or the PAGE-scan filmstrip. Offer a toggle; born-digital (no scans) is outline-only.
    const canPages=DATA.has_pages&&DATA.pages&&DATA.pages.length>0;
    {const vt=el("div","nav-vt");                                          // view tabs — Library is always offered
      const tab=(label,view)=>{const b=el("button",_navView===view?"on":"");b.textContent=label;b.onclick=()=>{_navView=view;buildNav();};vt.appendChild(b);};
      if(STRUCT)tab("Outline","outline");
      if(canPages)tab("Pages","pages");
      // REHAUL P6 (2026-08-17): fourth tab, shown only when this work actually has a true
      // back-of-book index (INDEX_PAGES, §2.2/P5) — same gate as P5's render dispatch, so the
      // tab and the content it opens always agree. Everything else in this tab strip/state
      // machine (_navView, the "on" class, buildNav() re-invocation on click) is untouched.
      // 10-21 (owner: "every work needs a scripture index? and i can see it on mobile"): the Index tab also carries the index made from
      // the text (v1/enrich/index: Scripture, subjects, persons, terms, questions, through work-hub.js), so every work with one shows
      // the tab, on a phone too, and a printed index is named by the book's own heading for it
      if((INDEX_PAGES&&INDEX_PAGES.size)||window.FRWorkHub)tab("Index","index");
      tab("Library","library");
      if(vt.children.length>1)nav.appendChild(vt);
    }
    if(_navView==="library"){renderLibrary(nav);return;}
    if(_navView==="index"&&((INDEX_PAGES&&INDEX_PAGES.size)||window.FRWorkHub)){renderIndexNav(nav);return;}
    if(_navView==="outline"&&window.FRReaderNavigation?.isConfession(DATA)&&renderConfessionContents(nav))return;
    const showOutline=STRUCT&&_navView!=="pages";
    if(showOutline) renderOutline(nav);
    else renderPages(nav);
    // light ONLY the deepest node at-or-before the current page — `page<=cur` used to light every
    // top-level entry from the first to the current one (UX review 2026-07-13)
    if(cur){const _nodes=[...nav.querySelectorAll(".nav-node,.fol")];let _best=null;
      _nodes.forEach(f=>{const p=+f.dataset.page;
        if(p===cur)_best=f;else if(showOutline&&p<=cur&&(!_best||+_best.dataset.page<=p))_best=f;});
      _nodes.forEach(f=>f.classList.toggle("on",f===_best));}
  }
  // REHAUL P6 (2026-08-17): INDEX nav destination, sibling to renderOutline/renderPages/
  // renderLibrary (DESIGN.md §3.2). Lists each true-index page (usually just one — most works
  // have at most one back-of-book finding aid) by its kind-appropriate label; a click is a page
  // jump via the existing goNav(), same as every .nav-node in renderOutline. When a page's
  // ordering is genuinely alphabetic (the rare case — see ixOrdering()), the entry additionally
  // shows an A–Z chip rail: clicking a letter jumps to the page (goNav, unmodified) and then —
  // once the page's own .ixletter markers exist in the DOM — scrolls to the matching one. This
  // extra scroll-to-letter step is layered ON TOP of goNav rather than inside it, so goNav's own
  // poll-until-rendered contract (2560ish) stays exactly as every other nav destination uses it.
  function renderIndexNav(nav){
    const KIND_LABEL={quaestionum:"Index Quaestionum",errata:"Errata",citations:"Index of Citations",topical:"Index",alphabetic:"Index",contents:"Contents"};
    const box=el("div","nav-index");
    const printed=!!(INDEX_PAGES&&INDEX_PAGES.size);
    // a printed index page by the book's own heading for it ("Index of the Passages of Holy Scripture"), not four rows of "Index"
    const outline=printed?readerDisplayOutline().filter(r=>r&&r.title&&r.page!=null&&!isNaN(+r.page)):[];
    const named=page=>{let best=null;for(const r of outline){if(+r.page<=+page&&(!best||+r.page>=+best.page))best=r;}
      return best&&/\bind(?:ex|ice|ices)\b|register|catalog/i.test(best.title)?String(best.title).split(" — ")[0]:null;};
    if(printed){const h=el("h3","index-h");h.textContent="Printed in this book";box.appendChild(h);}
    [...(printed?INDEX_PAGES.entries():[])].forEach(([page,kind])=>{
      const row=el("div","nav-node nd1 ixnavrow");
      row.dataset.page=page;
      row.innerHTML=`<span class="cv leaf">▾</span><span class="nn-t">${esc(named(page)||KIND_LABEL[kind]||"Index")}</span><span class="nn-p">${window.FRColumns.on()?esc(window.FRColumns.label(page)):"p. "+esc(String(page))}</span>`;
      row.onclick=()=>goNav(+page,row);
      box.appendChild(row);
      if(kind==="alphabetic"){
        const rail=el("div","ixnav-az");
        "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(L=>{
          const chip=el("button","ixnav-chip");chip.type="button";chip.textContent=L;
          chip.onclick=ev=>{ev.stopPropagation();
            goNav(+page,row);
            // same plain-then-zero-padded data-page lookup the .pgo jump handler already uses
            // (readingEditionPass, ~3288) — INDEX_PAGES' key comes from teiNorm() (padding
            // stripped) while .folio's own data-page mirrors pg.n, which isn't always in the
            // same padded/unpadded form across works.
            let k=0;const iv=setInterval(()=>{
              const sec=document.querySelector(`.folio[data-page="${page}"]`)||document.querySelector(`.folio[data-page="${String(page).padStart(4,"0")}"]`);
              const hit=sec&&[...sec.querySelectorAll(".ixletter")].find(h=>h.textContent.trim()===L);
              if(hit){clearInterval(iv);hit.scrollIntoView({behavior:"smooth",block:"start"});}
              else if(++k>40)clearInterval(iv);
            },200);};
          rail.appendChild(chip);
        });
        box.appendChild(rail);
      }
    });
    // the index made from the text, opened on Scripture (work-hub.js, the work page's own index)
    const HUB=window.FRWorkHub;
    if(HUB&&DATA&&DATA.slug){
      const made=el("section","index-made");
      made.innerHTML='<h3 class="index-h">Made from the text</h3><p class="index-guidance" role="status">Loading the index…</p>';
      box.appendChild(made);
      HUB.guide(DATA.slug).then(d=>{
        if(!made.isConnected)return;
        if(!d||!d.full){made.querySelector(".index-guidance").textContent="No index has been made for this work yet.";return;}
        made.innerHTML='<h3 class="index-h">Made from the text</h3>'+HUB.render("index",d,{first:"scripture"});
        HUB.wire(made,(p,b)=>{const at=window.FRColumns.page(p)??p;goNav(/^\d+$/.test(String(at))?+at:at,b);});
      }).catch(()=>{if(made.isConnected)made.querySelector(".index-guidance").textContent="The index could not be loaded.";});
    }
    nav.appendChild(box);
  }
  // LIBRARY: browse every work in the corpus without leaving the reader — a filterable
  // author-sorted list in the drawer; the open work is marked. Index cached across views.
  function renderLibrary(nav){
    const box=el("div","nav-lib");
    box.innerHTML='<input class="nl-q" placeholder="Filter by title or author…" autocomplete=off spellcheck=false><div class="nl-list"><div class="nl-msg">Loading the library…</div></div>';
    nav.appendChild(box);
    const list=box.querySelector(".nl-list"),inp=box.querySelector(".nl-q");
    const norm=s=>(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");  // Suárez matches "suarez"
    const paint=(ws,f)=>{
      const t=norm(f).trim();
      const m=t?ws.filter(w=>(w._q||(w._q=norm((w.title||"")+" "+(w.author||"")+" "+(w.title_en||"")+" "+(w.title_la||"")))).includes(t)):ws;
      // organized by AUTHOR, groups COLLAPSED by default (click to expand; filtering expands matches).
      // Titles show the ENGLISH title when available (user 2026-07-20).
      let h="",lastA=null;
      m.slice(0,900).forEach(w=>{
        const a=w._confession?"Confessions":w.author||"No named author";
        if(a!==lastA){h+='<div class="nl-au'+(t?" open":"")+'" data-au="'+esc(a)+'"><span class="nl-cv">▸</span>'+esc(a)+'</div>';lastA=a;}
        h+='<a class="nl-w'+(DATA&&w.slug===DATA.slug?" here":"")+'" href="/the-faith-received/read/?w='+encodeURIComponent(w.slug)+'">'
          +'<span class="nl-t">'+esc(w.title_en||w.title||w.slug)+(w.volume?' <span class="nl-v">· '+esc(String(w.volume))+'</span>':'')+'</span></a>';
      });
      list.innerHTML=h||'<div class="nl-msg">No matches.</div>';
      if(!t)list.classList.add("nl-collapsed");else list.classList.remove("nl-collapsed");
      list.querySelectorAll(".nl-au").forEach(g=>{g.onclick=()=>g.classList.toggle("open");});
      // keep the current work's author expanded
      if(DATA){let group=list.querySelector("a.here")?.previousElementSibling;while(group&&!group.classList.contains("nl-au"))group=group.previousElementSibling;if(group)group.classList.add("open");}
      if(m.length>900)list.insertAdjacentHTML("beforeend",'<div class="nl-msg">'+(m.length-900)+' more — narrow the filter</div>');
    };
    const go=ws=>{if(!box.isConnected)return;paint(ws,inp.value);inp.oninput=()=>paint(ws,inp.value);};
    const load=async()=>{
      list.innerHTML='<div class="nl-msg" role="status">Loading the library…</div>';
      try{
        if(window.__WORKSLIST){go(window.__WORKSLIST);return;}
        const v=window.__FR_VER?'?v='+window.__FR_VER:'';
        const [d,te,confs,sets]=await Promise.all([
          fetch(BLOB+'/v1/works-index.json'+v,{signal:AbortSignal.timeout(25000)}).then(r=>{if(!r.ok)throw Error('Catalogue '+r.status);return r.json();}),
          fetch(BLOB+'/v1/titles_en.json'+v,{signal:AbortSignal.timeout(25000)}).then(r=>r.ok?r.json():{}).catch(()=>({})),
          fetch(BLOB+'/v1/confessions-index.json'+v,{signal:AbortSignal.timeout(25000)}).then(r=>{if(!r.ok)throw Error('Confessions '+r.status);return r.json();}).then(d=>Array.isArray(d.confessions)?d:null).catch(()=>null),
          window.FRVolumes?window.FRVolumes.ready():null   // a work's volumes in printed order (reader-volumes.js, 2026-10-11)
        ]);
        let ws=FRReaderNavigation.catalogue(d,te,confs?.confessions||[]);if(window.FRVolumes)ws=window.FRVolumes.order(ws,sets);if(confs)window.__WORKSLIST=ws;go(ws);
        if(!confs&&box.isConnected){list.insertAdjacentHTML('afterbegin','<p class="nl-msg">The confession catalogue could not load. <button type="button" class="nl-retry">Retry loading</button></p>');list.querySelector('.nl-retry').onclick=load;}
      }catch(error){if(!box.isConnected)return;list.innerHTML='<div class="nl-msg" role="status">The library could not load. <button type="button" class="nl-retry">Retry loading</button> <a href="/the-faith-received/all-works/?collection=all">Open library</a></div>';list.querySelector('.nl-retry').onclick=load;}
    };load();
  }
  // Confessions can carry chapter rubrics in the text that their brief metadata outline omits.
  // Navigate the existing elements directly; never alter text, rows, or source pagination.
  function renderConfessionContents(nav){
    const rows=FRReaderNavigation.contents($('#reading'));if(rows.length<2)return false;
    if(window.FRReaderContents){
      const depths=rows.map(row=>Math.max(1,row.depth||1)),parents=rows.map(()=>-1),children=rows.map(()=>false),stack=[];
      rows.forEach((row,i)=>{while(stack.length&&depths[stack[stack.length-1]]>=depths[i])stack.pop();if(stack.length){parents[i]=stack[stack.length-1];children[parents[i]]=true;}stack.push(i);});
      const views=rows.map((row,i)=>{
        const view=el('div','nav-node nd'+Math.min(depths[i],5));view.dataset.page=row.page;view.dataset.idx=i;view.title=row.title;view.style.paddingLeft=(.5+(Math.min(depths[i],6)-1)*.85)+'rem';view.style.setProperty('--nav-depth',Math.min(depths[i]-1,3));
        view.innerHTML=(children[i]?'<button type="button" class="cv" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button>':'<span class="cv leaf" aria-hidden="true"></span>');
        const link=el('a','nn-t nav-open'),url=new URL(location.href);url.searchParams.delete('section');url.searchParams.delete('heading');if(row.page!=='')url.searchParams.set('p',window.FRColumns.own(row.page));url.hash=window.FRColumns.row(row.anchor);link.href=url.href;link.textContent=row.title;view.appendChild(link);
        link.onclick=e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();if(row.element.closest('.frontmatter'))app.classList.add('show-fm');
          history.replaceState(history.state,'',url);window.__frRestoreReaderPosition({page:row.page,id:row.anchor,title:row.title,anchor:true,choice:true,offset:null});_navClickT=performance.now();
          window.FRReaderContents.highlight(nav,i);if(innerWidth<1500)app.classList.add('nosb');};
        const caret=view.querySelector('button.cv');if(caret)caret.dataset.label=row.title;nav.appendChild(view);return view;
      });
      window.FRReaderContents.bind({nav,items:rows,rows:views,parents,children,depths,key:(DATA.slug||DATA.workspace)+':confession',onCurrent:()=>window.FRReaderContents.currentIndex(rows,DATA.pages,cur,window.__readerChoice)});
      return true;
    }
    const box=el('div','conf-contents');box.innerHTML='<label class="cc-label">Find a chapter or article<input type="search" class="cc-search" placeholder="Filter contents"></label><p class="cc-count" role="status"></p><div class="cc-list"></div>';
    nav.appendChild(box);const list=box.querySelector('.cc-list'),input=box.querySelector('input');
    const draw=()=>{
      const q=input.value.toLocaleLowerCase().trim(),hits=rows.filter(r=>!q||r.title.toLocaleLowerCase().includes(q));
      box.querySelector('.cc-count').textContent=hits.length+' contents entries';list.replaceChildren();
      for(const r of hits){const a=el('a','nav-node nd'+r.depth);a.href='#'+encodeURIComponent(r.anchor);a.dataset.page=r.page;a.innerHTML='<span class="nn-t">'+esc(r.title)+'</span>';
        a.onclick=e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();
          window.__frUserScrolled=true;_navClickT=performance.now();if(innerWidth<1500)app.classList.add('nosb');
          if(r.element.closest('.frontmatter'))app.classList.add('show-fm');
          const url=new URL(location.href);url.hash=r.anchor;history.replaceState(null,'',url);
          requestAnimationFrame(()=>{const target=r.element.isConnected?r.element:document.getElementById(r.anchor);if(target){target.scrollIntoView({block:'start'});target.tabIndex=-1;target.focus({preventScroll:true});}});
          list.querySelectorAll('.on').forEach(n=>n.classList.remove('on'));a.classList.add('on');};list.appendChild(a);
      }
      if(!hits.length)list.innerHTML='<p class="nl-msg">No headings match. Try another word.</p>';
    };input.oninput=draw;draw();return true;
  }

  // OUTLINE: a collapsible hierarchical tree of arbitrary depth (Book › Distinction › Question ›
  // Article › …). A node with deeper-depth successors gets a caret; collapsing hides its subtree.
  function renderOutline(nav){
    const S=readerDisplayOutline();
    // parent[i] = index of the nearest preceding node with smaller depth (its container)
    const dep=S.map(s=>Math.max(1,s.depth||1)), par=new Array(S.length).fill(-1), stack=[];
    // SIBLING-RANK HARMONIZATION (owner 2026-08-31, Westminster Annotations: Isaiah..Peter
    // stamped depth 1 while Genesis..Chronicles sit at depth 3 — same rank, mixed bolding).
    // Entries sharing the same two-word title stem in bulk are the same rank: snap the
    // group to its majority depth. Display-only; the stored outline is untouched.
    // THREE-word stems (2026-09-01 Baxter Methodus): two-word stems unified a PARENT
    // ("Part I — The Kingdom…") with its CHILDREN ("Part I. Chapter II…") and snapped the
    // Part heads under the Preface; word 3 ('the' vs 'chapter') separates the ranks while
    // Westminster's 66 "annotations on the" books still unify.
    {const stem=t=>String(t||"").toLowerCase().replace(/[^a-z ]/g," ").split(/\s+/).filter(Boolean).slice(0,3).join(" ");
     const g={};S.forEach((s2,i)=>{const k=stem(s2.title);if(k.length>3)(g[k]=g[k]||[]).push(i);});
     Object.values(g).forEach(ix=>{
       if(ix.length<6)return;
       const ds=ix.map(i=>dep[i]);if(new Set(ds).size<2)return;
       const cnt={};ds.forEach(d=>cnt[d]=(cnt[d]||0)+1);
       const maj=+Object.keys(cnt).sort((x,y)=>cnt[y]-cnt[x])[0];
       // NESTING GUARD (2026-09-02, Becanus Summa from its printed index): the same stem lives at
       // two TRUE depths ("Question 1" d3 under the prooemial Disputatio, d5 under Part›Treatise›
       // Chapter). Snapping the d3 group to the d5 majority put questions BELOW their own articles.
       // Snap only when the target depth still sits strictly between the node's container and
       // its first child (structure from the ORIGINAL depths); otherwise the node keeps its depth.
       ix.forEach(i=>{
         if(S[i].navDepthExact||dep[i]===maj)return;
         let pd=0;for(let j=i-1;j>=0;j--){if(S[j].depth<S[i].depth){pd=Math.max(1,S[j].depth||1);break;}}
         // first DEEPER entry inside the same container (siblings may separate a node from the
         // level its container's children live at): scan forward until the container is left
         let cd=Infinity;for(let j=i+1;j<S.length;j++){const dj=S[j].depth||1;if(dj<(S[i].depth||1))break;if(dj>(S[i].depth||1)){cd=Math.max(1,dj);break;}}
         if(maj>pd&&maj<cd)dep[i]=maj;
       });
     });}
    // DEPTH FLOOR (owner 2026-08-31, Westminster Annotations: "one part bold, other not"):
    // a work whose outline happens to start at depth 3 rendered with NO bold top level,
    // while its sister volume starting at depth 1 got bold books — normalize the floor so
    // the top level of every work is nd1 and weight is consistent corpus-wide.
    {const d0=dep.reduce((m,v)=>v<m?v:m,9);if(d0>1)for(let i=0;i<dep.length;i++)dep[i]=dep[i]-d0+1;}
    for(let i=0;i<S.length;i++){while(stack.length&&dep[stack[stack.length-1]]>=dep[i])stack.pop();
      par[i]=stack.length?stack[stack.length-1]:-1;stack.push(i);}
    const kids=S.map(()=>false);par.forEach(p=>{if(p>=0)kids[p]=true;});
    // default collapse: large trees open compact (top level only); small trees fully open
    const big=S.length>60;
    const collapsed=new Set();if(big)for(let i=0;i<S.length;i++)if(kids[i]&&dep[i]>=1)collapsed.add(i);
    // a lone top entry (a volume title over everything) stays open, and any chain of lone children, so the first real level shows (owner 09-28, Junius)
    {let lv=S.map((_,i)=>i).filter(i=>par[i]<0);while(lv.length===1&&kids[lv[0]]){collapsed.delete(lv[0]);const at=lv[0];lv=S.map((_,i)=>i).filter(i=>par[i]===at);}}
    const frag=document.createDocumentFragment();     // batch DOM writes: 1,900-entry trees were appended live one-by-one
    const rows=S.map((s,i)=>{
      const d=Math.min(dep[i],5);const a=el("div","nav-node nd"+d);a.dataset.page=s.page;a.dataset.idx=i;if(s.navSourcePath)a.dataset.sourcePath=s.navSourcePath;if(s.navSourceKey)a.dataset.sourceKey=s.navSourceKey;
      a.style.paddingLeft=(.5+(Math.min(dep[i],6)-1)*.85)+"rem";
      a.style.setProperty("--nav-depth",Math.min(dep[i]-1,3));
      let raw=deBracket(s.title||"");
      // DISPLAY CASE (2026-08-31): EEBO prints heads as caps runs — "ANNOTATIONS ON THE
      // PENTATEVCH…", "THE ARGUMENT." — ragged next to mixed-case siblings. Title-case
      // them for the outline DISPLAY only (the lane keeps the printed form; the data is
      // untouched). Roman numerals after a division word stay upper.
      const mi=raw.indexOf(" — ");
      // BILINGUAL SPLIT, not every dash (owner 2026-08-28, Gregory of Rimini): the AS convention
      // is "English — LATIN ECHO" where the echo is ALL-CAPS (see enHalf ~2791). A dash that
      // merely separates a rubric from its own text ("Question 1 — Whether the divine will …")
      // is NOT a language boundary: splitting it tore 28,512 outline titles across 600 works
      // into a bare rubric plus an orphan line. Split only when the tail is the caps echo.
      let en=raw,la="";
      if(mi>=0){const _b=raw.slice(mi+3),_l=_b.replace(/[^A-Za-z]/g,"");
        if(_l&&_l===_l.toUpperCase()){en=raw.slice(0,mi).trim();la=_b.trim();}}
      // DISPLAY CASE (2026-08-31, Westminster): caps runs title-cased for the outline ONLY —
      // AFTER the bilingual split (the caps echo IS the split's detection signal), English
      // half only, data untouched. Roman numerals stay upper; roman-lookalike words don't.
      if(!/[Ͱ-Ͽἀ-῿]/.test(en)){
        const SMALL=/^(OF|THE|AND|IN|ON|TO|A|AN|OR|FOR|BY|WITH|VPON|UPON|FROM|AT|AS)$/;
        const LOOKALIKE=/^(DID|DIM|MID|MIX|LID|ILL|MILL|MILD|CIVIL|LIVID|VIVID|DILL)$/;
        let first=true;
        en=en.replace(/[A-Za-z]{2,}/g,w=>{
          const isFirst=first;first=false;
          if(w!==w.toUpperCase())return w;                       // mixed already — printed that way
          if(/^[IVXLCDM]+$/.test(w)&&!LOOKALIKE.test(w))return w;// roman numeral stays upper
          if(SMALL.test(w)&&!isFirst)return w.toLowerCase();
          return w.charAt(0)+w.slice(1).toLowerCase();
        });
        en=en.replace(/\s*\.\s*$/,"");
      }
      const cv=kids[i]?`<button type="button" class="cv" aria-expanded="${!collapsed.has(i)}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button>`:`<span class="cv leaf" aria-hidden="true"></span>`;
      a.title=s.navFullTitle||raw;a.innerHTML=cv+`<a class="nn-t nav-open" href="${esc(readerOutlineHref(s))}">${esc(en||raw)}</a>`+(la?`<span class="nn-la">${esc(la)}</span>`:"");
      const caret=a.querySelector(".cv");
      if(kids[i]){caret.dataset.label=en||raw;caret.onclick=(e)=>{e.stopPropagation();if(collapsed.has(i))collapsed.delete(i);else collapsed.add(i);refresh();};}
      a.onclick=e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();goNav(s.page,a);};
      frag.appendChild(a);return a;});
    nav.appendChild(frag);
    function refresh(){
      for(let i=0;i<rows.length;i++){
        rows[i].classList.toggle("collapsed",collapsed.has(i));
        const caret=rows[i].querySelector("button.cv");if(caret){caret.setAttribute("aria-expanded",String(!collapsed.has(i)));caret.setAttribute("aria-label",(collapsed.has(i)?"Expand ":"Collapse ")+caret.dataset.label);}
        // hidden if ANY ancestor is collapsed
        let p=par[i],hide=false;while(p>=0){if(collapsed.has(p)){hide=true;break;}p=par[p];}
        rows[i].classList.toggle("nd-hidden",hide);
      }
    }
    if(window.FRReaderContents){
      window.FRReaderContents.bind({nav,items:S,rows,parents:par,children:kids,depths:dep,key:DATA.slug||DATA.workspace||location.pathname,onCurrent:()=>window.FRReaderContents.currentIndex(S,DATA.pages,cur,window.__readerChoice)});
    }else refresh();
  }
  // PAGES: the page-scan filmstrip, grouped under the outline's top-level headings (collapsible).
  function renderPages(nav){
    if(FM_N){const ft=el("div","fmnav");ft.title="Show / hide the front matter";ft.innerHTML=`Front matter (${FM_N})`;ft.onclick=()=>app.classList.toggle("show-fm");nav.appendChild(ft);}
    const sects=readerDisplayOutline().slice().filter(s=>(s.depth||1)<=1).sort((a,b)=>a.page-b.page);
    let si=0, curBody=nav;
    DATA.pages.forEach(pg=>{
      while(si<sects.length&&sects[si].page<=pg.n){
        const sc2=sects[si];const wrapper=el("div","nav-sec");const sc2t=deBracket(sc2.title);
        const h=el("div","nav-sech");h.innerHTML=`<span class="cv">▾</span>${esc(sc2t.length>52?sc2t.slice(0,52)+"…":sc2t)}`;
        h.title=sc2t;h.onclick=()=>wrapper.classList.toggle("closed");
        const body=el("div","nav-secb");wrapper.appendChild(h);wrapper.appendChild(body);nav.appendChild(wrapper);
        curBody=body;si++;
      }
      const a=el("div","fol"+(TP&&pg.n<TP?" frontmatter":""));a.dataset.page=pg.n;
      const w=(pg.en||"").replace(/[#*\[\]^]/g,"").trim().split(/\s+/).slice(0,10).join(" ");
      // Migne is cited by column and has no folios, so the rail says what the
      // pager and the margin say. locOf() already knows which word the volume
      // takes; before today it was asked everywhere but here.
      const face=(/^P[LG]\s*\d/i.test(DATA?.volume||"")?`col. ${pg.n}`:`fol. ${pg.n}`);
      a.innerHTML=`${pg.thumb?`<img src="${pg.thumb}" loading="lazy" alt="">`:""}<div><div class="fn">${face}</div><div class="fp">${esc(w)}…</div></div>`;a.onclick=()=>goNav(pg.n);curBody.appendChild(a);});
  }
}
// PAGE DENOMINATOR IN THE SAME UNIT AS THE INPUT (owner 2026-09-04 '191 / 70'): the
// jump box takes the PRINTED label (Migne column, folio number) — showing the folio
// COUNT beside it read as nonsense on column-numbered works. When the labels ascend,
// the denominator is the last printed label (how the edition itself is cited); the
// count remains in the tooltip.
function goReaderReference(pg){
 // An explicit choice supersedes the arrival/resume position, including late shard loads.
 rememberReaderChoice(pg.n);
 window.__frUserScrolled=true;window.__frTgt=pg.n;window.__folioLock=Date.now()+1600;
 const url=new URL(location.href);url.hash='b'+String(pg.n)+'-0';history.replaceState(null,'',url);
 jump(pg.n);setFolio(pg);
 setTimeout(()=>{if(window.__frTgt===pg.n&&window.__jumpSettle)window.__jumpSettle(pg.n);},900);
}
function renderSourceView(){
  const box=$('#reader-source-view'),view=DATA?.pld_source_view;if(!box)return;
 const external=window.FRPldReading?.publisherNotes(DATA?.slug);
 box.hidden=!view&&!external;if(!view){box.replaceChildren();if(external){
  const title=document.createElement('strong');title.textContent='Editorial notes';
  const note=document.createElement('p');note.textContent=external.text;
  const link=document.createElement('a');link.href=external.url;link.target='_blank';link.rel='noopener';link.textContent='Read notes in PLD';box.append(title,note,link);
 }return;}
 if(box.dataset.view===DATA.slug+':'+view.id)return;
 box.dataset.view=DATA.slug+':'+view.id;box.replaceChildren();
 const label=document.createElement('label');label.htmlFor='pld-source-select';label.textContent='Read a source division';
 const select=document.createElement('select');select.id='pld-source-select';
 for(const option of view.options){const el=document.createElement('option');el.value=option.id;el.textContent=option.label;select.appendChild(el);}select.value=view.id;
 select.onchange=()=>{const url=new URL(location.href);url.searchParams.set('pldpart',select.value);
  for(const key of ['p','section','heading','hl'])url.searchParams.delete(key);url.hash='';
  // A deliberate source choice starts at its opening, not the other division's resume point.
  url.searchParams.set('p',view.options.find(o=>o.id===select.value)?.start||(select.value==='3'||select.value==='5'?'1':'73'));location.assign(url.href);};
 const note=document.createElement('p');note.textContent=view.explanation||(view.notes?'These editorial notes are in Latin.':'The PLD source contains two text divisions, each with its own notes.');
 const link=document.createElement('a');link.href=view.source;link.target='_blank';link.rel='noopener';link.textContent=view.notes?'Open linked notes in PLD':'View this division in PLD';
 box.append(label,select,note);if(view.sourceLinks?.length){for(const source of view.sourceLinks){const item=link.cloneNode(false);item.href=source.url;item.textContent=source.label;box.appendChild(item);}}else box.appendChild(link);
 let button=$('#reader-source-choice');if(!button){button=document.createElement('button');button.id='reader-source-choice';button.type='button';$('.reader-reference').appendChild(button);}
 button.textContent=view.buttonLabel||(view.notes?'Notes '+(view.id==='3'?'1':'2'):'Text '+(view.id==='2'?'1':'2'));button.title='Choose a PLD text division or its notes';
 button.onclick=()=>{app.classList.remove('nosb');window.__frThumbSync?.();select.focus();};
}
function syncReaderHeader(n){
 if(!DATA)return;
 const author=$("#reader-author"),volume=$("#reader-volume"),place=$("#reader-location");
 author.textContent=DATA.author||"";author.href="/the-faith-received/author/?a="+encodeURIComponent(DATA.author||"");
 {const se=seriesOf(DATA.volume);if(se){volume.textContent=se.label;volume.title=se.note+'. This work is in volume '+se.vol+(se.key==='PO'?'; cite as PO '+se.vol+', p. '+n:'; cite as '+se.key+' '+se.vol+', '+(locOf(n)||'col. '+n))+'.';
   // the volume on its shelf, every work it holds (owner 2026-10-11, the PG shelf on a phone)
   const room=frShelfVolumeHref(se);if(room){const a=document.createElement('a');a.href=room;a.textContent=se.label;a.title='All the works in '+se.key+' '+se.vol;volume.replaceChildren(a);}}
   else{volume.textContent=String(DATA.volume||"").replace(/\b(P[LG]|PO)\s*(\d+)/g,"$1 $2");volume.removeAttribute('title');}}
 place.textContent=locOf(n);place.dataset.page=String(n);place.setAttribute('aria-label','Go to a place in this work, currently '+locOf(n));
 const column=DATA.pld_source_view?.hasColumns!==false&&(!DATA.pld_source_view?.notes||DATA.pld_source_view?.columnNotes)&&/^P[LG]\s*\d/i.test(DATA.volume||"")||!!window.FRColumns?.on(),unit=column?'column':DATA.has_pages?'page':'section';
 $("#pgJump").setAttribute('aria-label',unit[0].toUpperCase()+unit.slice(1)+' number');$("#pgJump").title='Go to '+unit;
 $("#reader-jump-label").textContent='Go to '+unit;
 if(!$("#aaPop").classList.contains('on'))$("#reader-jump").value=window.FRColumns?.short(n)??String(n);
 // the arrows step a whole printed page (stepFolio: folio to folio), whatever unit the jump box takes (PG reading audit 2026-10-02)
 const step=column?'page':unit;
 $("#pPrev").setAttribute('aria-label','Previous '+step);$("#pNext").setAttribute('aria-label','Next '+step);
 $("#pPrev").title='Previous '+step+' (←)';$("#pNext").title='Next '+step+' (→)';
 const source=DATA.pld_source_view?.sourceName||window.__SRCNAME||'Latin',enOnly=app.classList.contains('en-only')||DATA?.src_lang==='en';
 app.style.setProperty('--source-label',JSON.stringify(source));
 $("#source-size-name").textContent=source;$("#source-size").hidden=enOnly;
 $("#source-size .lt").textContent=source==='Greek'?'Gr':source==='Latin'?'La':'Aa';
 $("#source-size label").title=source+' text size';$("#lzs")?.setAttribute('aria-label',source+' text size');
 {const cl=$("#nbCopyLa");if(cl){cl.textContent='Copy '+source;cl.title='Copy the whole '+source+' column to the clipboard';}
  const gr=$("#colgrip");if(gr)gr.title='Drag to resize the '+source+' ∥ English columns · double-click to reset';}
 if(DATA.pld_source_view?.sourceName){window.__SRCNAME=source;$("#m-par").textContent=source;}
 $("#m-par").disabled=DATA.source_only===true;$("#m-par").title=DATA.source_only?'Source edition notes in their original language':'Show '+source+' text';$("#m-en").title='Show English translation';
 syncEdition(n);
}
// THE OTHER EDITION (owner 2026-09-22: "our vercel site highlights / indicates two editions of the same work"; the same day,
// reading the facsimile of Gerhard's Confessio: "I dont see these works digitized"). The library badged a work held both as a
// facsimile and as a born-digital text (v1/work-relations.json complementary_witnesses), but the reader said nothing. Now
// the header links to the page being read in the other edition. Page links (v1/witnesses/<slug>.json, tools/
// build_witness_pages.py) come from the text: each page was matched to the page of the other edition that shares its Latin;
// a page without its own link uses the nearest linked page before it. Two small requests, and only for a work in a group.
let _edition=null;
function editionFor(slug){
 if(_edition&&_edition.slug===slug)return _edition.p;
 const V=window.__FR_VER?("?v="+window.__FR_VER):"";   // the library's own URL for the file, so a visit from it is a cache hit
 const p=!BLOB||!slug||/^(pld|pg|po|eebo)-/.test(slug)?Promise.resolve(null):fetch(BLOB+"/v1/work-relations.json"+V).then(r=>r.ok?r.json():null).then(rel=>{
  const g=(rel?.complementary_witnesses||[]).find(x=>(x.fac||[]).includes(slug)||(x.dig||[]).includes(slug));
  // TWO EDITIONS, BOTH DIGITAL (owner 2026-10-01: the Ordinatio's two forms "aren't yet linked in the reader as editions of the
  // same work"): the critical text and Wadding's Opus Oxoniense sit in rel.other_editions, each side with its own label.
  const o=g?null:(rel?.other_editions||[]).find(x=>(x.a||[]).includes(slug)||(x.b||[]).includes(slug));
  if(o){
   const side=((o.a||[]).includes(slug)?o.b:o.a)||[],first=((o.volumes||{})[slug]||[])[0]?.[0]||side[0];
   return fetch(BLOB+"/v1/witnesses/"+encodeURIComponent(slug)+".json"+V).then(r=>r.ok?r.json():null).catch(()=>null)
    .then(w=>({kind:"ed",labels:o.labels||{},about:o.about||{},others:w?.others||side,first,map:(w?.map||[]).filter(x=>typeof x[0]==="number"&&typeof x[2]==="number").sort((a,b)=>a[0]-b[0])}));
  }
  if(!g)return null;
  const kind=(g.fac||[]).includes(slug)?"fac":"dig",side=(kind==="fac"?g.dig:g.fac)||[];
  const first=((g.volumes||{})[slug]||[])[0]?.[0]||side[0];
  return fetch(BLOB+"/v1/witnesses/"+encodeURIComponent(slug)+".json"+V).then(r=>r.ok?r.json():null).catch(()=>null)
   .then(w=>({kind,others:w?.others||side,first,map:(w?.map||[]).filter(x=>typeof x[0]==="number"&&typeof x[2]==="number").sort((a,b)=>a[0]-b[0])}));
 }).catch(()=>null);
 _edition={slug,p};return p;
}
function syncEdition(n){
 const slug=DATA?.slug;if(!slug)return;
 editionFor(slug).then(e=>{
  if(!DATA||DATA.slug!==slug)return;
  const row=document.getElementById("reader-editions");if(!row)return;
  if(!e||!e.first){row.hidden=true;return;}
  const m=e.map,k=Number(n);let lo=0,hi=m.length-1,at=-1;
  while(lo<=hi){const mid=(lo+hi)>>1;if(m[mid][0]<=k){at=mid;lo=mid+1;}else hi=mid-1;}
  const hit=at>=0?m[at]:m[0],other=hit?e.others[hit[1]]:e.first,page=hit?hit[2]:null;
  if(!other){row.hidden=true;return;}
  const fac=e.kind==="fac",ed=e.kind==="ed",unit=fac?"section":"page";
  const mine=ed?(e.labels[slug]||"This edition"):fac?"Facsimile":"Digital text",theirs=ed?(e.labels[other]||"Other edition"):fac?"Digital text":"Facsimile";
  if(row.dataset.work!==slug){row.dataset.work=slug;
   row.innerHTML='<span>Edition</span><span class="ed-on" aria-current="true"></span><a></a><span class="ed-where"></span>';
   row.children[1].textContent=mine;
   row.children[1].title=ed?"You are reading "+(e.about[slug]||"this edition")+".":fac?"You are reading the facsimile: the printed page, with its scan beside the text.":"You are reading the born-digital text: the Latin with its English translation.";}
  const a=row.querySelector("a");
  a.href="/the-faith-received/read/?w="+encodeURIComponent(other)+(page!=null?"&p="+encodeURIComponent(page)+"#b"+encodeURIComponent(page)+"-0":"");   // this site's reader, not the corpus site's /read (2026-10-11)
  a.textContent=theirs+" \u21c4";
  a.title=(ed?"This work is also held in another edition: "+(e.about[other]||theirs)+".":fac?"This work is also held as a born-digital text: the Latin with its English translation.":"This work is also held in facsimile: the printed page, with its scan beside the text.")+(page!=null?" Opens "+unit+" "+page+", where this page's text is.":"");
  a.setAttribute("aria-label",(ed?"Open this passage in the "+theirs:fac?"Open this passage in the born-digital text":"Open this passage in the facsimile")+(page!=null?", "+unit+" "+page:""));
  row.querySelector(".ed-where").textContent=page!=null?unit+" "+page:"";
  row.hidden=false;
 });
}
function pgDenom(){if(typeof window!=='undefined'&&window.FRColumns?.on()){const last=window.FRColumns.last();return {txt:String(last),tip:'Last printed column: '+last};}
  const ns=(DATA&&DATA.pages||[]).map(x=>+x.n).filter(Number.isFinite);
  if(DATA?.pld_source_view?.notes){if(!DATA.pld_source_view.columnNotes)return {txt:String(DATA.pages.length),tip:'Notes sections'};const last=Math.max(...ns);return {txt:String(last),tip:'Last indexed note starting column: '+last};}
  // Migne names printed columns in the numerator. Repeated or out-of-order source
  // entries must not switch its denominator to a count of stored openings.
  if(/^P[LG]\s/.test(DATA?.volume||'')&&ns.length){const last=ns.reduce((a,b)=>Math.max(a,b),0);
    return {txt:String(last),tip:'Last available column: '+last};}
  if(ns.length>1&&ns.every((v,i)=>i===0||v>=ns[i-1])&&ns[ns.length-1]!==ns.length)
    return {txt:String(ns[ns.length-1]),tip:(DATA.pages.length)+" pages, numbered to "+ns[ns.length-1]};
  return {txt:String(DATA&&DATA.pages?DATA.pages.length:0),tip:""};}
// THE ADDRESS FOLLOWS THE READING (2026-12-25). Scrolling on, or choosing an entry in the contents, changed the page shown in
// the header but not the address, so a reader who then copied the link sent people to the page they had arrived on, not the
// one they were reading. The address now names the page under the header, as the page box already made it do. It is replaced,
// not pushed, so Back still leaves the work, and it waits for the scrolling to settle. The parameters that named the arrival
// (?p=, section, heading, at, hl) go with it: some of them would win over the page on a reload.
let _addressTimer=0,_arrivalPage=frReaderBlockReference(location.hash)?.page||(location.hash.length>1?null:new URLSearchParams(location.search).get('p'));
// a link into the councils names the printed column; the page it stands on is known once the work has loaded (FRColumns)
function arrivalPage(){return window.FRColumns?window.FRColumns.landed(_arrivalPage):_arrivalPage;}
function followAddress(){
  clearTimeout(_addressTimer);
  _addressTimer=setTimeout(()=>{
    if(cur==null||window.__readerNavigationSuspended)return;
    // a rebuild (late shards, a change of source) or a page turn is still placing the text: ask again when it is done
    if(!window.__readerBuilt||window.__readerPendingPosition||Date.now()<(window.__folioLock||0)){followAddress();return;}
    // only the reader's own movement or choice counts, never the text settling by itself
    const choice=window.__readerChoice;
    if(choice?(choice.id||String(choice.page)!==String(cur)):!window.__frUserScrolled)return;
    // a link whose page has not been reached yet (scrolled while the volume was loading) keeps that page for a reload
    if(_arrivalPage!=null&&(DATA.__loadRest||DATA.pages.some(p=>String(p.n)===arrivalPage())))return;
    if(String(frReaderBlockReference(location.hash)?.page)===String(cur))return;
    try{const url=new URL(location.href);['p','section','heading','at','hl'].forEach(k=>url.searchParams.delete(k));
      url.hash='b'+String(cur)+'-0';history.replaceState(history.state,'',url);}catch(_){/* the address stays as it was */}
  },600);
}
function setFolio(pg){if(!pg||cur===pg.n)return;cur=pg.n;if(_arrivalPage!=null&&String(cur)===arrivalPage())_arrivalPage=null;followAddress();syncReaderHeader(pg.n);try{if(window.__relFollow)window.__relFollow(pg.n);}catch(e){}{const pj=$("#pgJump");if(pj){if(document.activeElement!==pj)pj.value=window.FRColumns?.short(pg.n)??pg.n;pj.min=DATA.pages[0].n;pj.max=DATA.pages[DATA.pages.length-1].n;}const pt=$("#pgTotal");if(pt){const _pd=pgDenom();pt.textContent="/ "+_pd.txt+(DATA.__loadRest?"+":"");pt.title=DATA.__loadRest?"Loading the rest of the volume…":_pd.tip;}}
  {const pl=$("#phLoc");if(pl){let _sv=SECMAP&&SECMAP[pg.n];
    if(!_sv&&SECMAP){const _ks=Object.keys(SECMAP).map(Number).filter(n2=>n2<=pg.n);if(_ks.length)_sv=SECMAP[Math.max(..._ks)];}
    const t=_sv?String(_sv).slice(0,90):"";
    if(pl.textContent!==t){pl.textContent=t;}
    /* MereO delta: the section label opens the outline, and used to only ever open
       it — app.classList.remove("nosb") with nothing on the other side. Pressing it
       again did nothing at all, which is the same thing ☰ next to it does in one
       press, so it goes through setContentsOpen like ☰ and the thumb bar's Contents
       do. Opening still centres the current node; closing is now reachable here. */
    if(!pl.onclick)pl.onclick=()=>{const wasOpen=!app.classList.contains("nosb");
      setContentsOpen(!wasOpen,true);
      if(!wasOpen){const n=$(".nav-node.on");if(n)n.scrollIntoView({block:"center"});}};}}
  try{const lr=JSON.parse(lsGet("fr_lastread")||"{}");
    {const _q=new URLSearchParams(location.search);const _k=(window.frIS||function(x){return x;})(_q.get("ws"))||(window.frIS||function(x){return x;})(_q.get("w"))||DATA.slug||DATA.workspace;
     // top:1 marks a reader who is at the top of the volume, whether they arrived there or scrolled back to it (and no
     // arrival, saved place or choice is still being placed). It still feeds "continue reading", but it is not a place to resume.
     const _sc=document.getElementById("scroll"),
       _opening=!!_sc&&_sc.scrollTop<8&&!window.__readerPendingPosition&&!window.__readerChoice&&!document.getElementById("app")?.classList.contains("prelanding");
     lr[_k]={page:pg.n,slug:DATA.slug||"",title:DATA.title_en||DATA.title||"",author:DATA.author||"",ts:Date.now(),...(_opening?{top:1}:{}),...(DATA.pld_source_view?{pldpart:DATA.pld_source_view.id}:{} )};
     if(lr["undefined"])delete lr["undefined"];}
    lsSet("fr_lastread",JSON.stringify(lr));
    if(window._frSyncLastread)window._frSyncLastread(lr);
    if(window._frSyncReading)window._frSyncReading();}catch(e){}
  if(DATA.has_pages){const f=$("#fimg");
    // SEGMENT-STACK scans (PO): a printed page arrives as ordered strip segments — stack
    // them where the single scan would sit; single-image works keep the classic path.
    let fs=$("#fimgs");
    if(pg.imgs&&pg.imgs.length){
      if(!fs){fs=document.createElement("div");fs.id="fimgs";f.parentElement.insertBefore(fs,f);}
      f.style.display="none";fs.style.display="block";
      const key=pg.imgs.join("|");
      if(fs.dataset.key!==key){fs.dataset.key=key;
        fs.innerHTML=pg.imgs.map(u=>`<img src="${esc(u)}" loading="eager" decoding="async" style="width:100%;display:block">`).join("");}
      // PAGE BY PAGE (owner 2026-08-28 "the scan is not broken up by page"): when the
      // sidecar knows this page's band inside the strip, show THAT page — the stack is
      // translated up by the band start inside a clipping window sized to the band. The
      // whole strip is still one image, so zoom and pan are unaffected.
      const band=pg.fband;
      if(band&&band[1]>band[0]){
        fs.style.overflow="hidden";fs.style.position="relative";
        const apply=()=>{const inner=fs.firstElementChild&&fs.firstElementChild.parentElement===fs?fs:null;
          const h=[...fs.querySelectorAll("img")].reduce((a,im)=>a+(im.naturalWidth?im.clientHeight:0),0);
          if(!h)return;
          const top=band[0]*h, hgt=Math.max(24,(band[1]-band[0])*h);
          [...fs.querySelectorAll("img")].forEach(im=>{im.style.marginTop="";});
          fs.style.height=hgt+"px";
          const first=fs.querySelector("img");
          if(first)first.style.marginTop=(-top)+"px";};
        setTimeout(apply,120);
        [...fs.querySelectorAll("img")].forEach(im=>{if(!im.complete)im.addEventListener("load",apply,{once:true});});
        const st0=fs.closest(".fstage");if(st0)setTimeout(()=>{try{st0.scrollTop=0;}catch(e){}},160);
      }else if(pg.fseek!=null){
        fs.style.overflow="";fs.style.height="";fs.style.position="";
        const fi=fs.querySelector("img");if(fi)fi.style.marginTop="";
        const st=fs.closest(".fstage");
        const doSeek=()=>{if(!st)return;const h=fs.scrollHeight;if(h>st.clientHeight+40)st.scrollTop=Math.max(0,pg.fseek*(h-st.clientHeight*0.25)-8);};
        setTimeout(doSeek,150);
        [...fs.querySelectorAll("img")].forEach(im=>{if(!im.complete)im.addEventListener("load",doSeek,{once:true});});}
    }else{
      if(fs)fs.style.display="none";f.style.display="";
      f.style.opacity=0;f.style.visibility="visible";f.setAttribute("fetchpriority","high");f.decoding="async";setTimeout(()=>{f.src=pg.img;f.style.opacity=1;},110);
    }
    $("#ffol").textContent=locOf(pg.n);
    if(window.__fscrubSync)window.__fscrubSync();{const c=$("#fhct");if(c)c.textContent=(DATA.pages.indexOf(pg)+1)+" of "+DATA.pages.length;}
    // SCAN PRELOAD (owner 2026-08-10 "the facsimile loads slow"): warm the next/prev page
    // scans while this one is viewed — a page turn then paints from cache instantly.
    {const ix=DATA.pages.indexOf(pg);clearTimeout(window.__frPre);
     window.__frPre=setTimeout(()=>{[1,-1,2].forEach(d=>{const q=DATA.pages[ix+d];
       if(q&&q.img){const im=new Image();im.decoding="async";im.src=q.img;}});},350);}
    // warm the neighbors: paging through scans is the reader's hottest loop — prefetching ±1
    // makes the next turn paint from cache instead of a fresh CDN round-trip (perf pass 2026-07-16)
    {const i=DATA.pages.indexOf(pg);[DATA.pages[i+1],DATA.pages[i-1]].forEach(q=>{if(q&&q.img)(new Image()).src=q.img;});}}
  if(performance.now()-_navClickT>800){const nav=$("#nav");let active=null;const outline=STRUCT&&_navView!=="pages";   // after a TOC click keep the clicked node lit; don't let the jump's own scroll re-pick a neighbour
  // Update the current branch without moving a contents list the reader is browsing.
  if(outline&&window.FRReaderContents){const items=window.FRReaderContents.itemsFor(nav)||readerDisplayOutline();window.FRReaderContents.highlight(nav,window.FRReaderContents.currentIndex(items,DATA.pages,pg.n,window.__readerChoice));}
  else{
    nav.querySelectorAll(".nav-node,.fol").forEach(f=>{const fp=String(f.dataset.page);if(outline){if(f.classList.contains("nd-hidden"))return;if(Number.isFinite(Number(fp))&&Number(fp)<=Number(pg.n)&&(!active||Number(fp)>Number(active.dataset.page)))active=f;}else if(fp===String(pg.n))active=f;});
    nav.querySelectorAll(".nav-node,.fol").forEach(f=>f.classList.toggle("on",f===active));
  }}}
$("#scroll").addEventListener("scroll",()=>{const s=$("#scroll");$("#prog").style.width=(s.scrollTop/(s.scrollHeight-s.clientHeight)*100)+"%";
  if(!_tick){_tick=true;requestAnimationFrame(()=>{pickFolio();_tick=false;});}},{passive:true});
// Read · Parallel · Study. Read = English-primary single column; Parallel = EN∥LA (rows are
// locus-paired, so the columns stay in sync inherently); Study = Parallel + the source scan.
/* the masthead never auto-hides: .app's padding-top never reclaims the space (dead strip), the
   deep-link settle scroll hid it before any user gesture, and the Aa popover is anchored inside
   the header so it rode the transform off-screen. */
/* ── independent lanes: English · Latin · Scan combine freely (EN+LA+Scan, EN+Scan, LA+Scan, …).
   LN is the single source of truth; the old preset mode() survives as a thin wrapper (thumb bar,
   deep links, saved fr_mode values). At least one TEXT lane stays on — turning the last one off
   flips the other on, so the reading column can never go empty. */
window.LN={en:true,la:true,fx:false};   // owner 2026-08-17: the Latin lane shows by DEFAULT ("no latin" report) — this is a Latin library
/* Keep your place across a relayout. Call before changing anything that reflows
   the reading column and call the returned function after: it notes how far
   down the scrollport a visible row is sitting and puts that same row back at
   that same height once the new layout has settled.

   The height matters. The lane switch used to end in scrollIntoView(block:
   "start"), which drags the row's TOP to the top of the scrollport — and the
   row it picks is the first one still showing, whose top is usually well above
   the fold. On a work with long paragraph rows that threw the reader 850 to 900
   pixels for a button that was only meant to add a column. Offset arithmetic
   moves nobody who was not already moving.

   Measured against the scrollport's own top edge rather than the viewport's, so
   the sums hold whether or not the chrome is showing; a fixed 120px assumption
   is wrong by the height of the bars in one of the two states. */
function frKeepPlace(){
  const sc=document.getElementById("scroll"),rd=$("#reading");
  if(!sc||!rd)return ()=>{};
  const edge=sc.getBoundingClientRect().top;
  const row=[...rd.querySelectorAll(".row[id]")].find(r=>r.getBoundingClientRect().bottom>edge+8);
  if(!row)return ()=>{};
  const at=row.getBoundingClientRect().top-edge,serial=window.__readerNavSerial||0;
  const fix=()=>{
    if(serial!==(window.__readerNavSerial||0)||!row.isConnected)return;
    const d=(row.getBoundingClientRect().top-sc.getBoundingClientRect().top)-at;
    if(d){sc.scrollTop+=d;if(window.__frScrollSettled)window.__frScrollSettled();}
  };
  // Twice: once now, before the frame is painted, because a style change has
  // already reflowed by the time we can measure it and correcting on the next
  // animation frame instead lets the browser paint the displaced text first —
  // a 95px flash that reads as exactly the jump this is here to prevent. Then
  // again on the next frame for the reflow that has not happened yet: a lane
  // rebuild, an off-screen section re-rendering, a web font arriving late.
  return ()=>{fix();requestAnimationFrame(fix);};
}
/* THE SCAN PANE IS A RESEARCH TOOL (Ian, 2026-10-24: "the Scan pane inside the reader for signed-out readers must be gated; the plain
   reader text stays open"). Every way into it ends in LN.fx, so applyLanes() drops it for a reader with no account (silently: a
   saved fr_lanes2 from before the gate must not open a modal on arrival), and the two click doors below ask scanDoor() first, which
   shows the subscribe modal. MOFeatureGate is a bundle global that does not exist yet while this file parses, so the quiet check reads
   the same body[data-member-status] feature-gate.js reads. The guided tour (MOTour.active) counts as allowed, through MOFeatureGate. */
function scanAllowed(){
  if(window.MOFeatureGate)return window.MOFeatureGate.allowed('tfr-scans');
  const st=(document.body&&document.body.getAttribute('data-member-status')||'anonymous').toLowerCase();
  return st==='free'||st==='paid'||st==='comped'||st==='gift';
}
function scanDoor(){return !LN.fx&&!scanAllowed()&&!!window.MOFeatureGate&&window.MOFeatureGate.open('tfr-scans');}
function applyLanes(){
  // An English source is already read in the English lane. A parallel preference
  // carried from a Latin work must not open two English versions side by side.
  const englishSource=DATA?.src_lang==='en';
  const singleLane=englishSource||DATA?.en_only===true||app.classList.contains('en-only');
  if(singleLane){LN.en=true;LN.la=false;}
  if(DATA?.source_only){LN.en=false;LN.la=true;}
  if(!LN.en&&!LN.la)LN.en=true;
  if(!(DATA&&DATA.has_pages))LN.fx=false;                 // born-digital: no scan exists
  if(LN.fx&&!scanAllowed())LN.fx=false;                   // the Scan pane needs an account (see scanAllowed)
  app.classList.toggle("only-en",LN.en&&!LN.la);
  if(typeof schedSeamNotes==="function")schedSeamNotes();   // the notes toggles are laid out by the lanes shown (NOTES TOGGLES DO NOT PILE UP)
  app.classList.toggle("only-la",LN.la&&!LN.en);
  app.classList.toggle("no-facs",!LN.fx);
  const P={en:LN.en,par:LN.la,study:LN.fx};
  ["en","par","study"].forEach(x=>{const b=$("#m-"+x);if(b)b.setAttribute("aria-pressed",!!P[x]);});
  if(!LN.fx){app.classList.remove("facs-only");const fe=$("#facsExp");if(fe){fe.setAttribute("aria-pressed","false");fe.textContent="⤢";}}  // dropping the scan drops facsimile-only too
  if(!singleLane&&!DATA?.source_only&&!window.__frLanesFromURL)lsSet("fr_lanes2",JSON.stringify(LN));if(window.__frThumbSync)window.__frThumbSync();
  // PHONE PARALLEL (owner 2026-08-10 "work on this on mobile"): stacked runs render la-column-
  // then-en-column — pages of Latin before any English on a phone. Zip them into la∥en pairs,
  // paragraph by paragraph, whenever both lanes are on at phone width. One-way per stkwrap
  // (desktop grid ignores .zpair children order via column re-split? no — zip is phone-only
  // and phones don't grow into desktops mid-read; a rebuild restores columns).
  if(LN.en&&LN.la&&matchMedia("(max-width:880px)").matches&&window.__frZipStacks)window.__frZipStacks();
  // keep your place: the row that was under the top of the viewport stays there across the relayout
  if(window.__frKeepPlace)window.__frKeepPlace();
}
function mode(m){                                          // legacy presets → lane states
  if(m==="en")Object.assign(LN,{en:true,la:false,fx:false});
  else if(m==="par")Object.assign(LN,{en:true,la:true,fx:false});
  else if(m==="study")Object.assign(LN,{en:true,la:true,fx:true});
  applyLanes();}
// A lane button relays the column out from under the reader, so the place has to
// be taken before the click lands — by the time applyLanes runs, the old layout
// it needs to measure is gone.
document.addEventListener("pointerdown",ev=>{if(ev.target.closest&&ev.target.closest(".ph .seg,[data-t]"))
  window.__frKeepPlace=frKeepPlace();},true);
$("#m-en").onclick=()=>{LN.en=!LN.en;if(!LN.en&&!LN.la)LN.la=true;applyLanes();};
$("#m-par").onclick=()=>{LN.la=!LN.la;if(!LN.en&&!LN.la)LN.en=true;applyLanes();};
$("#m-study")&&($("#m-study").onclick=()=>{if(scanDoor())return;LN.fx=!LN.fx;applyLanes();});
function setContentsOpen(open,restoreFocus=false){
  const sidebar=document.querySelector('.sidebar'),focused=document.activeElement;
  app.classList.toggle('nosb',!open);
  if(open)document.documentElement.classList.remove('mh-hide','mh-mini');
  /* 09-26 (owner: "nav placement is a bit weird when clicking around on toc"): the drawer closes after a TOC click and reopened on
     whatever it last showed, the current entry often 2,000px below. Reopening now centres the outline's current row (the outline's
     own row, never the volume list — see the volume box note above). */
  if(open)requestAnimationFrame(()=>{try{const n=document.querySelector('#nav .nav-node.on, #nav .fol.on, #nav [aria-current="location"]');if(n)n.scrollIntoView({block:'center',inline:'nearest'});}catch(e){}});
  if(!open&&sidebar?.contains(focused))focused.blur();
  window.__frThumbSync?.();
  if(!open&&restoreFocus){const target=document.documentElement.classList.contains('g-mobile')?document.querySelector('.frthumb [data-t="toc"]'):$('#sbT');target?.focus({preventScroll:true});}
}
$("#sbT").onclick=()=>setContentsOpen(app.classList.contains('nosb'),true);
if($("#contentsClose"))$("#contentsClose").onclick=()=>setContentsOpen(false,true);
// mobile: scrim behind the open sidebar + tap-to-dismiss; nav taps auto-close the sheet
(function(){const sc=document.createElement("div");sc.id="sbScrim";app.appendChild(sc);
  sc.onclick=()=>setContentsOpen(false);
  $("#nav").addEventListener("click",e=>{
    // Folding a branch changes the outline, not the reading location. A row's
    // data-page also surrounds its disclosure button, so never use it alone.
    if(e.target.closest("button.cv,summary,.nav-sech,.fmnav,input"))return;
    if(matchMedia("(max-width:880px)").matches&&e.target.closest("a[href],.fol[data-page]")){
      setContentsOpen(false);
    }
  });})();
/* MOBILE SHELL (ported from Patrologia Graeca, 2026-07-04) — the phone reading model:
   a fixed bottom thumb bar [English · + Latin · Scan · ☰ Contents · ★ Notebook] driving the
   EXISTING mode()/sidebar/notebook controls. html.g-mobile flips live with the 880px query;
   CSS shows the bar only there, so desktop is untouched. */
(function mobileShell(){
  const HTML=document.documentElement,mq=matchMedia("(max-width:880px)");
  const applyM=()=>HTML.classList.toggle("g-mobile",mq.matches);
  applyM();mq.addEventListener?mq.addEventListener("change",applyM):mq.addListener(applyM);
  const bar=document.createElement("nav");bar.className="frthumb";bar.setAttribute("aria-label","Reading controls");
  const toolbarIcon=path=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
  bar.innerHTML=
    '<button type="button" data-t="en"><span class="ic" aria-hidden="true">A</span><span class="lb">English</span></button>'+
    '<button type="button" data-t="par"><span class="ic" aria-hidden="true">'+toolbarIcon('<path d="M9 4v16M15 4v16"/>')+'</span><span class="lb">+ Latin</span></button>'+
    '<button type="button" data-t="study"><span class="ic" aria-hidden="true">'+toolbarIcon('<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M8 7h8M8 11h8M8 15h5"/>')+'</span><span class="lb">Scan</span></button>'+
    '<button type="button" data-t="find"><span class="ic" aria-hidden="true">'+toolbarIcon('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>')+'</span><span class="lb">Search</span></button>'+
    '<button type="button" data-t="toc"><span class="ic" aria-hidden="true">'+toolbarIcon('<path d="M4 6h16M4 12h16M4 18h16"/>')+'</span><span class="lb">Contents</span></button>'+
    '<button type="button" data-t="nb"><span class="ic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v15M12 5C8 2 3 4 2 4v15c4-2 7-1 10 1 3-2 6-3 10-1V4c-1 0-6-2-10 1Z"/></svg></span><span class="lb">Research</span></button>'+
    '<button type="button" data-t="ask"><span class="ic" aria-hidden="true">'+toolbarIcon('<path d="M20 11a8 8 0 0 1-8 8H5l-3 3V11a9 9 0 0 1 18 0Z"/>')+'</span><span class="lb">Ask</span></button>';
  document.body.appendChild(bar);
  const B={};bar.querySelectorAll("button").forEach(b=>{B[b.dataset.t]=b;
    b.style.touchAction="manipulation";
    });
  // Lane model (2026-07-19, after user confusion): "English" is an absolute switch — always
  // lands on English-only (and exits the scan). "Latin" cycles Both → Latin-only → Both, so
  // every state is reachable in ≤2 taps and the highlights literally mean "this lane is visible".
  B.en.onclick=()=>{LN.fx=false;LN.en=true;LN.la=false;applyLanes();};
  B.par.onclick=()=>{
    if(LN.fx)LN.fx=false;
    if(!LN.la){LN.la=true;LN.en=true;}          // from English-only → Both
    else if(LN.en){LN.en=false;}                 // from Both → Latin-only
    else{LN.en=true;}                            // from Latin-only → Both
    applyLanes();};
  B.study.onclick=()=>{if(scanDoor())return;LN.fx=!LN.fx;applyLanes();};                   // "Scan" = toggle the facsimile
  /* MereO delta: Search and Research were open-only on the thumb bar, so a second
     tap on a lit button did nothing and the panel had to be dismissed from its own
     ✕. Contents and Scan beside them have always toggled; these two now match, and
     through the same toggles the desktop ⌕ and Research buttons use, so a control
     means the same thing at both widths. Each keeps its old open-only call as the
     fallback, because the globals are published by read-tools.js, which loads
     after this.
     ASK IS DELIBERATELY NOT TOGGLED HERE, and a toggle on this line would be dead
     code. ask-workspace.js listens for clicks on `.frthumb [data-t="ask"]` in the
     CAPTURE phase and calls stopImmediatePropagation, so this handler never runs
     for a real tap. It does not need to: below 1100px the workspace is modal and
     syncPresentation() marks the thumb bar inert while it is open, so the button
     cannot be pressed at all. What that left missing was a keyboard exit, and
     that is fixed in ask-workspace.js by giving the panel the focus. */
  B.find.onclick=()=>{if(window.__frToggleSearch)window.__frToggleSearch();else if(window.__frOpenSearch)window.__frOpenSearch();};
  if(B.ask)B.ask.onclick=()=>{if(window.__openAsk)window.__openAsk("");};
  B.toc.onclick=()=>setContentsOpen(app.classList.contains("nosb"),true);
  B.nb.onclick=()=>{if(window.__frToggleNotebook)window.__frToggleNotebook();else if(window.__frOpenNotebook)window.__frOpenNotebook();};
  // chrome auto-hide while reading down (phones): accumulate same-direction travel so tiny
  // jitters don't flap it; near the top it is always shown. A tap on the prose toggles it
  // (the Books model) — interactive elements, active selections, and review mode excluded.
  (function(){const sc=document.getElementById("scroll");if(!sc)return;
    let y0=sc.scrollTop,acc=0;
    sc.addEventListener("scroll",()=>{
      const mob=mq.matches;
      const y=sc.scrollTop,d=y-y0;
      // Phone: steps under 4px are jitter; leave y0 alone so a slow drag still adds up.
      // Constants live in header-behaviors.js (window.moScrollReveal).
      const R=window.moScrollReveal||{};
      if(mob&&y>=90&&Math.abs(d)<(R.JITTER||4)&&app.classList.contains("nosb"))return;
      y0=y;
      if(mob&&!app.classList.contains("nosb")){acc=0;return;}
      if(y<90){HTML.classList.remove("mh-hide","mh-mini");acc=0;return;}
      acc=(d>0)===(acc>0)?acc+d:d;
      if(acc>140)HTML.classList.add(mob?"mh-hide":"mh-mini");
      else if(acc<=-(mob?(R.REVEAL_UP||600):24))HTML.classList.remove("mh-hide","mh-mini");   // phone: about 25 lines up (600px) to bring it back
    },{passive:true});
    // Focus inside the hidden chrome (Tab, a screen reader) brings it back at once.
    document.addEventListener("focusin",e=>{
      if(HTML.classList.contains("mh-hide")||HTML.classList.contains("mh-mini")){
        if(e.target.closest&&e.target.closest("header.site-header,.ph.fr-reader-head,.tfr-rail")){HTML.classList.remove("mh-hide","mh-mini");acc=0;}
      }
    });
    const rd=document.getElementById("reading");
    if(rd)rd.addEventListener("click",e=>{
      if(!mq.matches||document.body.classList.contains("cloud-review"))return;
      if(e.target.closest("a,button,sup,input,textarea,select,mark,[contenteditable],.la-rev,.fmark,.rowx,.trpencil"))return;
      const s=document.getSelection();if(s&&!s.isCollapsed)return;
      if(!HTML.classList.contains("mh-hide")&&sc.scrollTop<90)return;   // at the top, chrome stays
      HTML.classList.toggle("mh-hide");acc=0;
    });
    // Both bars are fixed, but the page reserves their height in padding, so
    // this state does not merely uncover the prose, it re-lays the scroller out
    // 152px higher on a desktop and 120px on a phone. Every line the reader was
    // looking at leapt with it, both ways, unasked: read down and the text fled
    // upward, nudge back up 24px and it was thrown down again. Pin the prose
    // instead — give back whatever the box moved, every frame of the .28s
    // slide, so the line under the eye stays where the eye left it while the
    // chrome comes and goes.
    //
    // Driven by the box's size rather than by the class because the class has
    // four other doors — the contents sidebar, Find, a lane change that
    // re-anchors, a tap on the prose — and a reduced-motion reader gets no
    // transition to listen for. Measured off the scroller's own top edge, which
    // is the one landmark scrolling does not move; measuring the prose instead
    // makes the sample stale by however far the reader travelled since the last
    // resize, and the correction then hurls them that whole distance.
    //
    // Read scrollTop live rather than trusting y0. The scroll steps run before
    // the observer callbacks in the same frame, so a reader who is still moving
    // has already scrolled past what y0 remembers, and landing them on y0+d
    // spends the correction undoing their own gesture: a 480px drag arrived as
    // 87px. Re-point y0 at what landed, though, so the correction stays
    // invisible to the accumulator above, which would otherwise read the 152px
    // handed back as a 152px scroll and re-trigger the hide it was correcting.
    // Every keep-your-place correction in this file moves the scroller on the
    // reader's behalf, and the accumulator above cannot tell that from a
    // gesture: changing the body font scrolled 300px to hold the line still,
    // which then read as 300px of reading and hid the chrome for it. Anything
    // that moves the scroller itself says so through here.
    window.__frScrollSettled=()=>{y0=sc.scrollTop;acc=0;};
    if(typeof ResizeObserver==="function"){
      let edge=sc.getBoundingClientRect().top;
      new ResizeObserver(()=>{
        const now=sc.getBoundingClientRect().top,d=now-edge;
        edge=now;
        if(d)sc.scrollTop+=d;
        window.__frScrollSettled();
      }).observe(sc);
    }})();
  window.__frThumbSync=()=>{
    const hasScan=(typeof DATA!=="undefined")&&!!(DATA&&DATA.has_pages),enOnly=app.classList.contains("en-only")||DATA?.src_lang==='en';
    B.study.style.display=hasScan?"":"none";
    B.par.style.display=enOnly?"none":"";B.par.disabled=DATA?.source_only===true;
    B.en.style.display=DATA?.source_only?'none':'';
    B.en.classList.toggle("on",!!(window.LN&&LN.en&&!LN.fx));
    B.par.classList.toggle("on",!!(window.LN&&LN.la&&!LN.fx));
    {const lb=B.par.querySelector(".lb");const SN=window.__SRCNAME||"Latin";
     if(lb)lb.textContent=SN==="Greek \u00b7 Latin"?(window.LN&&LN.la?"Sources":"+ Sources"):(window.LN&&LN.la&&!LN.en)?(SN+" only"):(window.LN&&LN.la)?"∥ Both":("+ "+SN);B.par.setAttribute("aria-label",(window.LN&&LN.la?"Hide ":"Show ")+SN+" source text");}
    B.study.classList.toggle("on",!!(window.LN&&LN.fx));
    B.toc.classList.toggle("on",!app.classList.contains("nosb"));
    for(const key of ["en","par","study"])B[key].setAttribute("aria-pressed",String(B[key].classList.contains("on")));
    B.toc.setAttribute("aria-expanded",String(!app.classList.contains("nosb")));B.toc.setAttribute("aria-controls","nav");
    {const w=document.getElementById("m-wit"),bp=document.querySelector(".aamob [data-x=\'m-wit\']");
     if(bp){bp.style.display=w?"":"none";if(w)bp.textContent="⇄ "+w.textContent+" text";}}
  };
  window.__frThumbSync();
  setTimeout(window.__frThumbSync,1600);   // the witness pill is created ~800ms after canon load
  // fold the header controls hidden under g-mobile into the Aa menu (proxy the originals)
  const pop=$("#aaPop");
  if(pop&&!pop.querySelector(".aamob")){
    const row=document.createElement("div");row.className="aamob";
    row.innerHTML='<button data-x="pPrev" aria-label="Previous place">Previous</button><button data-x="pNext" aria-label="Next place">Next</button>'
      +'<button data-x="rdAbout">About this work</button><button data-x="rdRel">Related passages</button>';
    const jumpBox=document.createElement('form');jumpBox.className='reader-jump-form';
    jumpBox.innerHTML='<label id="reader-jump-label" for="reader-jump">Go to page</label><div><input id="reader-jump" type="text" autocomplete="off" aria-describedby="reader-jump-status"><button type="submit">Go</button></div><p id="reader-jump-status" role="status"></p>';
    pop.prepend(jumpBox);
    jumpBox.onsubmit=e=>{e.preventDefault();const value=$('#reader-jump').value.trim(),opening=window.FRMigneNavigation?.openingKey(DATA,value)??value,at=window.FRColumns.on()?window.FRColumns.page(value):null,pg=DATA?.pages.find(p=>String(p.n)===String(at??opening));if(pg){pop.classList.remove('on');delete pop.dataset.locJump;$('#reader-jump').blur();$('#aaBtn').setAttribute('aria-expanded','false');$('#reader-jump-status').textContent='';goReaderReference(pg);}else{$('#reader-jump-status').textContent='That reference is not available in this work.';}};
    /* MereO delta: the location button is a toggle now. It only ever ADDED `on`,
       and it stops the click reaching the document handler that would otherwise
       dismiss the menu, so once opened from here the panel could not be closed
       from here. The press it opened it with is tracked on the panel, because
       when the menu was opened by Aa instead, closing it is not what the reader
       asked for: that press focuses the page field, and the one after it closes. */
    $('#reader-location').onclick=e=>{e.stopPropagation();
      if(pop.classList.contains('on')&&pop.dataset.locJump==='1'){pop.classList.remove('on');delete pop.dataset.locJump;$('#aaBtn').setAttribute('aria-expanded','false');$('#reader-location').focus({preventScroll:true});return;}
      $('#reader-jump').value=cur==null?'':window.FRColumns.short(cur);pop.classList.add('on');pop.dataset.locJump='1';$('#aaBtn').setAttribute('aria-expanded','true');$('#reader-jump').focus();$('#reader-jump').select();};
    pop.insertBefore(row,pop.firstChild);
    row.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
      const tgt=$("#"+b.dataset.x);if(tgt)tgt.click();});
  }
})();
// mobile: ✕ on the facsimile overlay exits Study back to single-column reading
{const fx=$("#facsX");if(fx)fx.onclick=()=>{LN.fx=false;applyLanes();};}   // ✕ closes only the scan; text lanes keep their state
// facsimile-only: fill the window with the scan, hide the text (same control toggles back). Contextual —
// the button lives in the scan header, only visible in Study, so the main mode toggle stays uncrowded.
{const fe=$("#facsExp");if(fe)fe.onclick=function(){const on=app.classList.toggle("facs-only");
  this.setAttribute("aria-pressed",on?"true":"false");this.textContent=on?"⤡":"⤢";
  this.title=on?"Bring the text back":"Fill the window with the scan (click again to bring the text back)";};}
// text-size + facsimile-zoom controls (persisted), like server.py's image slider
// "Aa" settings popover open/close
(function(){const b=$("#aaBtn"),p=$("#aaPop");if(!b||!p)return;
  const set=on=>{if(on)$("#reader-jump").value=cur==null?'':window.FRColumns.short(cur);if(!on)delete p.dataset.locJump;/* whoever opened it, this closed it */p.classList.toggle("on",on);b.setAttribute("aria-expanded",on?"true":"false");};
  b.onclick=e=>{e.stopPropagation();set(!p.classList.contains("on"));};
  document.addEventListener("click",e=>{if(p.classList.contains("on")&&!p.contains(e.target)&&e.target!==b)set(false);});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&p.classList.contains("on")){set(false);b.focus();}});})();
// Flow (continuous reading) — default ON; remembered across works
(function(){const on=lsGet("fr_flow")!=="0";app.classList.toggle("rflow",on);
  const b=$("#rdFlow");if(b){const sync=()=>{const flow=app.classList.contains("rflow");b.textContent=flow?"Flow":"Pages";b.setAttribute("aria-pressed",String(flow));b.title=flow?"Continuous reading. Switch to page view.":"Page view. Switch to continuous reading.";$("#readerFlowView")?.setAttribute("aria-pressed",String(flow));$("#readerPageView")?.setAttribute("aria-pressed",String(!flow));};sync();
    $("#readerFlowView").onclick=()=>{if(!app.classList.contains("rflow"))b.click();};$("#readerPageView").onclick=()=>{if(app.classList.contains("rflow"))b.click();};
    b.onclick=()=>{const now=!app.classList.contains("rflow");
      // keep the reader's place across the reflow: pin the topmost visible folio/row to the same viewport offset
      const els=document.querySelectorAll("#reading .folio,#reading .row");
      let anchor=null,top0=0;
      for(const el of els){const r=el.getBoundingClientRect();if(r.bottom>90){anchor=el;top0=r.top;break;}}
      app.classList.toggle("rflow",now);
      placeSeamNotes();   // Pages: every page keeps its own notes; Flow: notes follow the end of a split paragraph
      sync();lsSet("fr_flow",now?"1":"0");
      // the reader scrolls an INNER container (.app is overflow:hidden) — window.scrollBy was a
      // no-op there, so the toggle lost the reading position (Leibniz UX 2026-07-18). Walk to the
      // real scroll parent, then settle-correct over ~1.3s: content-visibility re-measures folio
      // heights lazily after the reflow, so a single-frame delta reads as zero (same lesson as the
      // deep-link settle chain, 2026-07-13). A deliberate user scroll cancels the correction.
      if(anchor){let sc=anchor.parentElement;
        while(sc&&sc!==document.body&&sc.scrollHeight<=sc.clientHeight+4)sc=sc.parentElement;
        let k=0;const navigation=window.__readerNavSerial||0;const iv=setInterval(()=>{
          if(navigation!==(window.__readerNavSerial||0)||!anchor.isConnected){stop();return;}
          const r=anchor.getBoundingClientRect(),d=r.top-top0;
          if(Math.abs(d)>1){if(sc&&sc!==document.body)sc.scrollTop+=d;else window.scrollBy(0,d);}
          if(++k>14)stop();},90);
        const stop=()=>{clearInterval(iv);removeEventListener("wheel",stop,true);removeEventListener("touchstart",stop,true);};
        addEventListener("wheel",stop,true);addEventListener("touchstart",stop,true);}};}})();
// ── Related passages panel: where this folio's themes appear elsewhere in the library and in the
// Fathers (Patrologia Latina/Orientalis). Query = the page's own stored vector (api/related). ──
(function(){
  const btn=$("#rdRel");if(!btn)return;
  let pn=null,lastPg=null,relatedSerial=0,relatedController=null;
  const localRelatedPreview=()=>['localhost','127.0.0.1','::1','[::1]'].includes(location.hostname);
  const relatedSlug=()=>(window.frIS||function(x){return x;})(new URLSearchParams(location.search).get('w'))||DATA?.slug||'';
  function liveRelatedReader(pg){const url=new URL('/the-faith-received/read/',location.origin);url.searchParams.set('w',relatedSlug());if(pg!=null){const at=window.FRColumns?.own(pg)??String(pg);url.searchParams.set('p',at);url.hash='b'+at+'-0';}return url.href;}
  function cancelRelated(){relatedSerial++;relatedController?.abort();relatedController=null;}
  async function relatedJSON(url,signal){const response=await fetch(url,{signal});if(!response.ok){const error=Error('Related service returned HTTP '+response.status);error.status=response.status;throw error;}let data;try{data=await response.json();}catch(_){throw Error('The related service returned an unreadable response.');}if(!data||typeof data!=='object'||Array.isArray(data)||data.error)throw Error('The related service could not return results.');return data;}
  function relatedState(kind,pg,error,retry){
    const box=$('#rpB'),preview=kind==='preview',missing=kind==='missing',auth=error?.status===401||error?.status===403;
    const message=preview?'Related passages use the live library. This local preview does not include its search service.':missing?'No similarity results are available for this page yet. You can still search the library or ask about this passage.':auth?'Your library session needs renewing. Open the live reader to sign in, then try again.':'Related passages could not load. Your place in the book is unchanged.';
    box.innerHTML='<div class="rp-note" role="status">'+esc(message)+'</div><div class="rp-act">'+(preview||auth?'<a href="'+esc(liveRelatedReader(pg))+'" target="_blank" rel="noopener">Open this page on the live site</a>':'')+(!preview?'<button type="button" class="rp-refresh" id="rpRetry">Retry related passages</button><a href="/the-faith-received/ask/?q='+encodeURIComponent('Help me understand '+(DATA?.title||relatedSlug())+', '+locOf(pg)+'.')+'" target="_blank" rel="noopener">Ask about this page</a>':'')+'<a href="/the-faith-received/search/?q='+encodeURIComponent(DATA?.author||DATA?.title||relatedSlug())+'" target="_blank" rel="noopener">Search the library</a></div>';
    const button=box.querySelector('#rpRetry');if(button)button.onclick=retry;
  }
  function panel(){if(pn)return pn;
    pn=el("aside","relpanel");
    pn.setAttribute("role","complementary");pn.setAttribute("aria-label","Related passages");pn.setAttribute("aria-hidden","true");
    pn.innerHTML='<div class=relpanel-h><b>✧ Related passages</b><span class=rp-pg id=rpPg></span><button class=rp-pins id=rpHist title="Saved parallels — every lookup is kept automatically">⏱</button><button class=rp-pins id=rpPins title="Your pinned parallels">★ <span id=rpPinN>0</span></button><button class=relpanel-x aria-label=Close>✕</button></div><div class=relpanel-b id=rpB></div>';
    document.body.appendChild(pn);
    pn.querySelector(".relpanel-x").onclick=()=>setRelOpen(false);
    // dismissal parity with Notebook/search: Escape closes when open
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&pn&&pn.classList.contains("on")){setRelOpen(false);}});
    pn.querySelector("#rpPins").onclick=paintPins;
    pn.querySelector("#rpHist").onclick=paintHist;
    const n=$("#rpPinN");if(n)n.textContent=pins().length;
    pn.addEventListener("click",ev=>{
      const pb=ev.target.closest(".rp-pin");if(!pb)return;
      ev.preventDefault();ev.stopPropagation();
      const [s,page]=pb.dataset.pin.split("|");
      let P=pins();
      if(isPinned(s,page))P=P.filter(x=>!((x.site||'fr')==='fr'&&x.slug===s&&String(x.page)===String(page)));
      else{const wb={};(window.__WORKS||[]).forEach(w=>wb[w.slug]=w);const m=wb[s]||{};
        P.unshift({slug:s,page,title:m.title||s,author:m.author||"",tradition:m.tradition||""});}
      setPins(P);
      const on=isPinned(s,page);pb.classList.toggle("on",on);pb.textContent=on?"★":"☆";pb.title=on?"Unpin":"Pin to your reading list";});
    return pn;}
  // ── THE MINED LAYER (2026-08-20): works with a mined unit sidecar open the panel with
  // "§ On this page" — the unit's title, the page's gist, its verified positions (with
  // evidence spans), authorities with intent chips, definitions. 404 = silently absent.
  let _mineP=null;
  function mineUnits(){
    if(_mineP)return _mineP;
    const slug=((window.frIS||function(x){return x;})(new URLSearchParams(location.search).get("w")))||DATA.slug||"";
    _mineP=fetch(BLOB+"/v1/mine/units/"+encodeURIComponent(slug)+".json").then(r=>r.ok?r.json():null).catch(()=>null);
    return _mineP;}
  function mineHtml(d,pg){
    if(!d||!d.units)return "";
    const keys=window.FRColumns.keys(pg),here=p=>keys.includes(String(p));
    const u=d.units.find(x=>x.pages&&x.pages.some(here));
    if(!u)return "";
    const pos=(u.positions||[]).filter(x=>here(x.page)).slice(0,4);
    const auth=(u.authorities||[]).filter(x=>here(x.page)).slice(0,6);
    const defs=(u.definitions||[]).filter(x=>here(x.page)).slice(0,3);
    const gi=(u.gists||[])[Math.max(0,(u.pages||[]).findIndex(here))]||"";
    if(!pos.length&&!auth.length&&!defs.length&&!gi)return "";
    let h='<div class=rp-mined><div class=rpm-h>§ On this page <span class=rpm-u>'+esc(String(u.title).slice(0,60))+'</span></div>';
    if(gi)h+='<div class=rpm-gist>'+esc(String(gi).slice(0,200))+'</div>';
    pos.forEach(x=>{
      const v=x.verify||{};const ok=x.tier==="verified";
      h+='<div class="rpm-pos'+(ok?" ok":"")+'" title="'+(v.span?esc(String(v.span).slice(0,180)):"unverified")+'">'
        +(ok?'<span class=rpm-tick title="Verified against the page">✓</span>':'<span class=rpm-tick title="Proposed — not yet verified">○</span>')
        +'<b>'+esc(String(x.stance||""))+'</b> '+esc(String(x.claim).slice(0,140))
        +(x.against?' <span class=rpm-ag>vs '+esc(String(x.against).slice(0,30))+'</span>':"")+'</div>';});
    if(auth.length)h+='<div class=rpm-auth>'+auth.map(a=>{
      // RESOLVED CITATIONS ARE DOORS (owner 2026-08-28 'can our related go to the works
      // mentioned'): a class-A authority names a held work — the chip opens it.
      const rz=a.resolved||{};
      const inner=esc(String(a.surface).slice(0,26))+(a.intent==="DISAGREES"?" ⚔":a.intent==="AUTHORITY"?" ✓":"");
      const tt=esc((a.locator?a.locator+" · ":"")+(a.intent||""));
      if(rz.cls==="A"&&rz.work_slug)
        return '<a class="rpm-chip rpm-go" href="/the-faith-received/read/?w='+encodeURIComponent(rz.work_slug)+'" target=_blank title="'+tt+' — open the cited work">'+inner+' ↗</a>';
      return '<span class=rpm-chip'+(tt?' title="'+tt+'"':"")+'>'+inner+'</span>';}).join("")
      +'<a class="rpm-chip rpm-web" href="/the-faith-received/connections/#a='+encodeURIComponent(String((window.DATA&&DATA.author)||"").trim())+'" target=_blank title="This author in Connections of Theology">✧ Web</a></div>';
    defs.forEach(x=>{h+='<div class=rpm-def><i>'+esc(String(x.term).slice(0,40))+'</i> — '+esc(String(x.definition).slice(0,120))+'</div>';});
    return h+'</div>';}
  async function load(pg){
    cancelRelated();const request=relatedSerial;lastPg=pg;
    const b=$("#rpB");$("#rpPg").textContent=locOf(pg);
    if(localRelatedPreview()){relatedState('preview',pg);return;}
    const current=()=>request===relatedSerial&&!txtMode&&pn?.classList.contains('on');
    const controller=new AbortController();relatedController=controller;const timeout=setTimeout(()=>controller.abort(),20000);
    b.innerHTML='<div class=rp-skel><div></div><div></div><div></div></div><div class=rp-skel><div></div><div></div><div></div></div><div class=rp-skel><div></div><div></div><div></div></div>';
    // EVERY terminal branch below assigns b.innerHTML and was WIPING this block (found
    // 2026-08-27 when the units sidecars went live corpus-wide) — insert is re-run per
    // branch, guarded so it never doubles.
    const _mineIn=()=>mineUnits().then(md=>{const mh=mineHtml(md,pg);
      if(mh&&current()&&String(lastPg)===String(pg)&&!b.querySelector(".rp-mined")){const w=document.createElement("div");w.innerHTML=mh;b.insertBefore(w.firstChild,b.firstChild);}});
    _mineIn();
    let d;
    try{d=await relatedJSON('https://mo-tfr-ask-dev.mo-podcast-feed.workers.dev/v1/related?'+new URLSearchParams({s:relatedSlug(),p:window.FRColumns?.keys(pg)[0]??String(pg)}),controller.signal);}catch(error){if(current()){relatedState('error',pg,error,()=>load(pg));_mineIn();}return;}finally{clearTimeout(timeout);if(relatedController===controller)relatedController=null;}
    if(!current())return;
    if(!Array.isArray(d.works)||!Array.isArray(d.fathers)){relatedState('error',pg,null,()=>load(pg));_mineIn();return;}
    if(d.missing){relatedState('missing',pg,null,()=>load(pg));_mineIn();return;}
    const wb={};(window.__WORKS||[]).forEach(w=>wb[w.slug]=w);
    let h='<div class=rp-follow><i></i>Following your reading — parallels update as you scroll</div>';
    if(d.works&&d.works.length){
      h+='<div class=rp-sec>Elsewhere in the library</div>'+d.works.map(w=>card(w,wb[w.slug]||{})).join("");}
    if(d.fathers&&d.fathers.length){
      h+='<div class=rp-sec>Among the authors</div>'+d.fathers.map(fRow).join("");}
    if(!(d.works&&d.works.length)&&!(d.fathers&&d.fathers.length))h+='<div class=rp-note>No strong parallels found for this page.</div>';
    saveRun("page",pg,d);
    b.innerHTML=h;hydrate(b);_mineIn();
    // documented reception: explicit patristic citations mined from THIS page's text —
    // similarity above, citation below: the two kinds of connective tissue side by side
    const cts=await cites();
    if(!current())return;
    const here=(window.FRColumns?.keys(pg)??[String(pg)]).flatMap(k=>(cts&&cts[k])||[]);
    if(here.length){
      b.insertAdjacentHTML('beforeend','<div class=rp-sec>Cited on this page — documented reception</div><div class=rp-cites>'
        +here.map(c=>'<a class=rp-cite href="/?tq='+encodeURIComponent(c.a+" "+(c.m||"").replace(/[^A-Za-z0-9 .]/g," ").slice(0,60))+'" target=_blank title="'+esc(c.m||c.a)+'">'
          +'<span class="cbadge cb-'+c.c+'">'+(c.c==="pg"?"PG":"PL")+'</span>'+esc(c.a)+'</a>').join("")+'</div>');}
    const re=$("#rpRe");if(re)re.onclick=()=>{if(cur)load(cur);};
  }
  // AUTO-FOLLOW (2026-09-02): the panel tracks the page in view — no manual refresh
  let _fT=null;
  window.__relFollow=n=>{
    if(!pn||!pn.classList.contains("on")||txtMode)return;
    clearTimeout(_fT);_fT=setTimeout(()=>{if(pn?.classList.contains('on')&&!txtMode&&String(n)!==String(lastPg))load(n);},800);};
  // PEEK inside the panel: the passage itself, embedded
  document.addEventListener("click",e=>{
    const pk=e.target.closest(".rp-peek");if(!pk)return;
    e.preventDefault();e.stopPropagation();
    const host=pk.closest("a.rsr");
    let wrap=host&&host.nextElementSibling&&host.nextElementSibling.classList&&host.nextElementSibling.classList.contains("rp-peekwrap")?host.nextElementSibling:null;
    if(wrap){const on=wrap.classList.toggle("on");pk.classList.toggle("on",on);return;}
    const [w,pp]=String(pk.dataset.pk).split("|");
    wrap=document.createElement("div");wrap.className="rp-peekwrap";
    wrap.innerHTML='<div><iframe loading=lazy src="/the-faith-received/read/?w='+encodeURIComponent(w)+'#b'+pp+'-0" title=Passage></iframe></div>';
    host.insertAdjacentElement("afterend",wrap);
    requestAnimationFrame(()=>{wrap.classList.add("on");pk.classList.add("on");});
  });
  let _cites=null;
  function cites(){
    if(_cites)return _cites;
    _cites=fetch(BLOB+"/v1/works/"+DATA.slug+"/cites.json").then(r=>r.ok?r.json():{}).catch(()=>({}));
    return _cites;}
  // excerpts: pull a short passage snippet for the top result cards (meta → shard → page), cached
  const _exc={};
  async function excerpt(slug,page){
    const k=slug+"|"+page;
    if(k in _exc)return _exc[k];
    try{
      const meta=await fetch(BLOB+"/v1/works/"+slug+"/meta.json").then(r=>r.json());
      const f=meta.single?"work.json":((meta.shards||[]).find(s=>s.from<=page&&page<=s.to)||{}).file;
      if(!f)return _exc[k]=null;
      const d=await fetch(BLOB+"/v1/works/"+slug+"/"+f).then(r=>r.json());
      const pg=(d.pages||[]).find(x=>x.n===page);
      const tx=(pg&&(pg.en||pg.la)||"").replace(/\[\^[^\]]*\]:?/g,"").replace(/[#*]+/g,"").replace(/\s+/g," ").trim();
      return _exc[k]=tx?tx.slice(0,190):null;
    }catch(e){return _exc[k]=null;}
  }
  function hydrate(container){
    [...container.querySelectorAll("a.rsr[data-x]")].slice(0,5).forEach(a=>{
      excerpt(a.dataset.x.split("|")[0],+a.dataset.x.split("|")[1]).then(tx=>{
        if(tx&&!a.querySelector(".rsx2"))a.insertAdjacentHTML("beforeend",'<span class=rsx2>'+esc(tx)+'…</span>');});});
  }
  // ── pinned parallels: a persistent reading list (localStorage) — the researcher's notebook seed ──
  const isReference=i=>!!i&&i.type!=='note'&&!i.quoteImage&&!i.askAnswer&&!i.askTurn&&!!(i.slug||i.u);
  const referenceKey=i=>JSON.stringify([i.site||'fr',i.slug||'',String(i.page??''),i.u||'']);
  const legacyPins=()=>{try{const a=JSON.parse(lsGet('fr_pins')||'[]');return Array.isArray(a)?a:[];}catch(e){return [];}};
  const pins=()=>{try{const C=JSON.parse(lsGet('fr_collections_v1')||'[]'),act=C.find(c=>c.id===(lsGet('fr_pincol')||'default'))||C[0];if(act)return(act.items||[]).filter(isReference);}catch(e){}return legacyPins().filter(isReference);};
  const setPins=a=>{
    const references=a.filter(isReference);
    try{ // Collections own research objects; fr_pins is only a reference mirror.
      let C=JSON.parse(lsGet('fr_collections_v1')||'[]');
      if(!C.length)C=[{id:'default',name:'Reading list',items:legacyPins()}];
      const act=C.find(c=>c.id===(lsGet('fr_pincol')||'default'))||C[0],old=act.items||[];
      const remaining=new Map(references.map(i=>[referenceKey(i),i])),items=[];
      for(const i of old){
        if(!isReference(i)){items.push(i);continue;}
        const key=referenceKey(i),next=remaining.get(key);
        if(next){items.push({...i,...next});remaining.delete(key);}
      }
      act.items=[...remaining.values(),...items];
      lsSet('fr_collections_v1',JSON.stringify(C));
      if(window._frSyncCollections)window._frSyncCollections(C);
    }catch(e){}
    lsSet('fr_pins',JSON.stringify(references.slice(0,300)));if(window._frSyncPins)window._frSyncPins(references.slice(0,300));const n=$('#rpPinN');if(n)n.textContent=references.length;
    window.dispatchEvent(new Event('fr-notebook-updated'));
  };
  // notebook/selpop hooks: pin the current page; run a parallels query for arbitrary text
  window.__frPinToggle=(page)=>{
    const at=String(page);page=window.FRColumns.own(page);let P=pins();const on=!isPinned(DATA.slug,page);
    if(on){const wb={};(window.__WORKS||[]).forEach(w=>wb[w.slug]=w);const m=wb[DATA.slug]||{};
      let label="";try{label=(typeof locOf==="function"?locOf(at):"")||"";}catch(e){}
      P.unshift({site:"fr",slug:DATA.slug,page,label:label.slice(0,90),title:m.title||DATA.title||DATA.slug,author:m.author||DATA.author||"",tradition:m.tradition||""});}
    else P=P.filter(x=>!((x.site||'fr')==='fr'&&x.slug===DATA.slug&&String(x.page)===page));
    setPins(P);return on;};
  const isPinned=(s,p)=>pins().some(x=>(x.site||'fr')==='fr'&&x.slug===s&&String(x.page)===String(p));
  function card(w,m){
    const pinned=isPinned(w.slug,+w.page);
    const aff=w.score?Math.max(8,Math.round((w.score-0.55)/0.45*100)):null;
    return '<a class=rsr data-x="'+esc(w.slug)+'|'+w.page+'" href="/the-faith-received/read/?w='+encodeURIComponent(w.slug)+'#b'+w.page+'-0" target=_blank rel=noopener>'
      +'<span class=rst>'+esc(m.title||w.slug)+'</span>'
      +'<span class=rsm>'+esc(m.author||"")+(m.author?" · ":"")+'pg. '+w.page
      +'<button class=rp-peek data-pk="'+esc(w.slug)+'|'+w.page+'" title="Peek — read it right here">⌄</button></span>'
      +(aff?'<span class=rsaff style="width:'+Math.min(100,aff)+'%" title="affinity '+w.score+'"></span>':'')
      +'<button class="rp-pin'+(pinned?' on':'')+'" data-pin="'+esc(w.slug)+'|'+w.page+'" title="'+(pinned?'Unpin':'Pin to your reading list')+'">'+(pinned?'★':'☆')+'</button></a>';}
  function paintPins(){
    cancelRelated();
    const b=$("#rpB");$("#rpPg").textContent="pinned parallels";txtMode=true;
    const P=pins();
    if(!P.length){b.innerHTML='<div class=rp-note>Nothing pinned yet — ☆ a result to keep it here.</div><a class=rp-copy href="/the-faith-received/pins/" style="text-align:center;text-decoration:none">▤ Open collections</a><button class=rp-refresh id=rpRe>↻ Back to parallels for this page</button>';}
    else{
      b.innerHTML='<a class=rp-copy href="/the-faith-received/pins/" style="text-align:center;text-decoration:none">▤ Open collections — group, share, manage</a>'
        +'<button class=rp-copy id=rpCopy>⧉ Copy as citation list</button>'
        +P.map(x=>card({slug:x.slug,page:x.page},{title:x.title,author:x.author,tradition:x.tradition})).join("")
        +'<button class=rp-refresh id=rpRe>↻ Back to parallels for this page</button>';
      const c=$("#rpCopy");if(c)c.onclick=()=>{
        const txt=P.map(x=>(x.author?x.author+", ":"")+(x.title||x.slug)+", pg. "+x.page+" — "+location.origin+"/the-faith-received/read/?w="+x.slug+"%23b"+x.page+"-0").join("\n");
        navigator.clipboard.writeText(txt).then(()=>{c.textContent="✓ copied";setTimeout(()=>{c.textContent="⧉ Copy as citation list";},1200);});};
      hydrate(b);}
    const re=$("#rpRe");if(re)re.onclick=()=>{txtMode=false;if(cur)load(cur);};}
  function fRow(f){
    // Our own reader, never the source sites (Stiven 2026-10-01: nothing on MereO touches Vercel). Their doc ids map onto
    // our slugs: PO 15 -> po-15, PL 7607 -> pld-7607, Aquinas Sent_I_1 -> aq-sent-i-1. Aquinas r-ids (#r123) have no
    // anchor in our reader, so those open the work at its start; PL/PO pages land on #b<page>-0.
    const slug=f.src==='PO'?'po-'+f.doc:f.src==='AQ'?'aq-'+String(f.doc||'').toLowerCase().replace(/_/g,'-'):'pld-'+f.doc;
    const a=String(f.anchor||''),frag=f.src==='AQ'||!a?'':'#b'+encodeURIComponent(a.includes('-')?a:a+'-0');
    const inner='<span class=cit>'+esc(f.cit||f.src)+(f.era?' <span class=era>s. '+_rom(f.era)+'</span>':'')+'</span><span class=tx>'+esc(f.tx)+'…</span>';
    return f.doc?'<a class=rp-f href="/the-faith-received/read/?w='+encodeURIComponent(slug)+frag+'" target=_blank style="display:block;text-decoration:none;color:inherit">'+inner+'</a>'
                :'<div class=rp-f>'+inner+'</div>';}
  // ── auto-saved parallels: every lookup that returns results is kept, no action needed
  // (owner 2026-07-21: "allow me to save these parallels automatically"). localStorage, cap 40,
  // deduped by source (same page / same selection refreshes its entry to the top). ──
  const hist=()=>{try{return JSON.parse(lsGet("fr_parhist_v1")||"[]");}catch(e){return [];}};
  const setHist=a=>{try{lsSet("fr_parhist_v1",JSON.stringify(a.slice(0,40)));}catch(e){}};
  function saveRun(kind,src,d){
    if(!d)return;
    const works=(d.works||[]).slice(0,12).map(w=>({slug:w.slug,page:w.page,score:w.score}));
    const fathers=(d.fathers||[]).slice(0,8).map(f=>({src:f.src,cit:f.cit,tx:String(f.tx||"").slice(0,130),doc:f.doc,anchor:f.anchor,era:f.era}));
    if(!works.length&&!fathers.length)return;
    const key=kind==="page"?("p|"+DATA.slug+"|"+src):("s|"+String(src).toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,80));
    const e={k:key,ts:Date.now(),kind,slug:DATA.slug,title:DATA.title||DATA.slug,
      page:kind==="page"?src:undefined,q:kind==="sel"?String(src).slice(0,220):undefined,works,fathers};
    setHist([e].concat(hist().filter(x=>x.k!==key)));}
  function paintHist(){
    cancelRelated();
    const b=$("#rpB");$("#rpPg").textContent="saved parallels";txtMode=true;
    const H=hist();
    let h='';
    if(!H.length)h+='<div class=rp-note>Every parallels lookup is saved here automatically — run one and it will appear.</div>';
    else h+='<div class=rp-note>Saved automatically, newest first — nothing to do on your side.</div>'
      +H.map((e2,i)=>{
        const when=new Date(e2.ts).toLocaleDateString(undefined,{month:"short",day:"numeric"});
        const lab=e2.kind==="page"?esc(e2.title||e2.slug)+' · pg. '+e2.page
                                  :'“'+esc((e2.q||"").slice(0,64))+((e2.q||"").length>64?"…":"")+'”';
        const n=(e2.works||[]).length+(e2.fathers||[]).length;
        return '<a class=rsr href=# data-h="'+i+'"><span class=rst>'+(e2.kind==="page"?"✧ ":"❝ ")+lab+'</span>'
          +'<span class=rsm>'+n+' parallels · '+when+'</span>'
          +'<button class=rp-del data-hx="'+esc(e2.k)+'" title="Remove from saved">✕</button></a>';}).join("");
    h+='<button class=rp-refresh id=rpRe>↻ Back to parallels for this page</button>';
    b.innerHTML=h;
    [...b.querySelectorAll("a[data-h]")].forEach(a=>a.onclick=ev=>{
      if(ev.target.closest(".rp-del"))return;ev.preventDefault();
      const e2=hist()[+a.dataset.h];if(e2)renderSaved(e2);});
    [...b.querySelectorAll("button[data-hx]")].forEach(x=>x.onclick=ev=>{
      ev.preventDefault();ev.stopPropagation();
      setHist(hist().filter(e2=>e2.k!==x.dataset.hx));paintHist();});
    const re=$("#rpRe");if(re)re.onclick=()=>{txtMode=false;if(cur)load(cur);};}
  function renderSaved(e2){
    txtMode=true;
    const b=$("#rpB");
    $("#rpPg").textContent=e2.kind==="page"?"saved · pg. "+e2.page:"saved selection";
    const paint=()=>{
      const wb={};(window.__WORKS||[]).forEach(w=>wb[w.slug]=w);
      let h='<button class=rp-refresh id=rpHb>⏱ Back to saved parallels</button>';
      if(e2.kind==="page")h+='<div class=rp-note>From '+esc(e2.title||e2.slug)+', pg. '+e2.page+'.</div>';
      else h+='<div class=rp-note>“'+esc((e2.q||"").slice(0,120))+((e2.q||"").length>120?"…":"")+'”</div>';
      if(e2.works&&e2.works.length)h+='<div class=rp-sec>Elsewhere in the library</div>'+e2.works.map(w=>card(w,wb[w.slug]||{})).join("");
      if(e2.fathers&&e2.fathers.length)h+='<div class=rp-sec>In the Fathers</div>'+e2.fathers.map(fRow).join("");
      b.innerHTML=h;hydrate(b);
      const hb=$("#rpHb");if(hb)hb.onclick=paintHist;};
    if(!window.__WORKS&&BLOB)fetch(BLOB+"/v1/works-index.json").then(r=>r.json()).then(d=>{window.__WORKS=d.works||[];paint();}).catch(()=>{window.__WORKS=[];paint();});
    else paint();}
  // SELECTION → parallels: highlight any passage and query the corpus with it directly.
  let txtMode=false;
  window.__frParallels=q=>{const p=panel();p.classList.add("on");loadText(q);};
  async function loadText(q){
    cancelRelated();const request=relatedSerial;txtMode=true;
    if(localRelatedPreview()){$('#rpPg').textContent='your selection';relatedState('preview',cur);return;}
    if(!window.__WORKS&&BLOB){try{const [d,te]=await Promise.all([fetch(BLOB+"/v1/works-index.json").then(r=>r.json()),fetch(BLOB+"/v1/titles_en.json").then(r=>r.json()).catch(()=>({}))]);window.__WORKS=d.works||[];window.__TEN=te||{};}catch(e){window.__WORKS=[];window.__TEN={};}}
    if(request!==relatedSerial||!pn?.classList.contains('on'))return;
    const b=$("#rpB");$("#rpPg").textContent="your selection";
    b.innerHTML='<div class=rp-note>Finding parallels for “'+esc(q.slice(0,70))+(q.length>70?"…":"")+'”…</div>';
    let lib=null,pl=null;
    const controller=new AbortController();relatedController=controller;const timeout=setTimeout(()=>controller.abort(),20000);let failure;
    try{[lib,pl]=await Promise.all([
      relatedJSON("https://mo-tfr-ask-dev.mo-podcast-feed.workers.dev/v1/vsearch?q="+encodeURIComponent(q.slice(0,480))+"&k=12&sparse=1",controller.signal),
      (lsGet("fr_srchpl")!=="0"?relatedJSON("https://mo-tfr-ask-dev.mo-podcast-feed.workers.dev/v1/vsearch?q="+encodeURIComponent(q.slice(0,480))+"&k=4&corpus=pl",controller.signal).catch(()=>null):Promise.resolve(null))]);}catch(error){failure=error;}finally{clearTimeout(timeout);if(relatedController===controller)relatedController=null;}
    if(request!==relatedSerial||!txtMode||!pn?.classList.contains('on'))return;
    if(!lib||!Array.isArray(lib.results)){relatedState('error',cur,failure,()=>loadText(q));return;}
    const wb={};(window.__WORKS||[]).forEach(w=>wb[w.slug]=w);
    let h='<button class=rp-refresh id=rpRe>↻ Back to parallels for this page</button>';
    const res=(lib.results||[]).filter(x=>!(x.slug===DATA.slug));
    if(res.length)h+='<div class=rp-sec>Elsewhere in the library</div>'+res.map(w=>card(w,wb[w.slug]||{})).join("");
    const fr=((pl&&pl.results)||[]).filter(x=>x.score>=0.6);
    if(fr.length)h+='<div class=rp-sec>In the Fathers — Patrologia</div>'+fr.map(f=>
      '<div class=rp-f><span class=cit>'+esc(f.cit)+(f.era?' <span class=era>s. '+_rom(f.era)+'</span>':'')+'</span><span class=tx>'+esc(f.tx)+'…</span></div>').join("");
    if(!res.length&&!fr.length)h+='<div class=rp-note>No strong parallels for that passage.</div>';
    b.innerHTML=h;hydrate(b);
    saveRun("sel",q,{works:res,fathers:fr.map(f=>({src:'PL',cit:f.cit,tx:f.tx,era:f.era}))});
    const re=$("#rpRe");if(re)re.onclick=()=>{txtMode=false;if(cur)load(cur);};
  }
  const chip=el("div","selchip");
  chip.innerHTML='<button class=sc-b id=scPar>✧ Parallels</button><button class=sc-b id=scAsk>✦ Ask</button>';
  chip.title="Research the selected passage";
  document.body.appendChild(chip);
  let selTxt="";
  // Selection actions live in RIGHT-CLICK, not an auto-popup (owner 2026-07-21: the chip jumping
  // out at every selection breaks reading). Pointer devices: contextmenu on a selection inside
  // #reading shows the chip at the cursor. Touch (no right-click): the old auto-chip remains —
  // it is the only reachable affordance there.
  const _touchOnly=matchMedia("(hover: none)").matches;
  document.addEventListener("selectionchange",()=>{
    const s=document.getSelection();
    const t=s&&!s.isCollapsed?String(s):"";
    const inR=s&&s.anchorNode&&$("#reading")&&$("#reading").contains(s.anchorNode);
    if(t.trim().length>=25&&t.length<=600&&inR){
      selTxt=t.trim();
      if(_touchOnly){try{const r=s.getRangeAt(0).getBoundingClientRect();
        chip.style.left=Math.max(8,Math.min(r.left+r.width/2-46,innerWidth-104))+"px";
        chip.style.top=Math.max(8,r.top-40)+"px";chip.classList.add("on");}catch(e){}}
    } else chip.classList.remove("on");
  });
  if(!_touchOnly)document.addEventListener("contextmenu",e=>{
    const s=document.getSelection();
    const t=s&&!s.isCollapsed?String(s).trim():"";
    if(t.length>=25&&t.length<=600&&$("#reading")&&$("#reading").contains(s.anchorNode)){
      e.preventDefault();selTxt=t;
      chip.style.left=Math.max(8,Math.min(e.clientX-46,innerWidth-104))+"px";
      chip.style.top=Math.max(8,e.clientY-46)+"px";chip.classList.add("on");
      const off=ev=>{if(!chip.contains(ev.target))chip.classList.remove("on");};
      setTimeout(()=>document.addEventListener("pointerdown",off,{once:true}),0);
    }
  });
  chip.querySelector("#scPar").onclick=()=>{chip.classList.remove("on");const p=panel();p.classList.add("on");
    if(!window.__WORKS&&BLOB)fetch(BLOB+"/v1/works-index.json").then(r=>r.json()).then(d=>{window.__WORKS=d.works||[];}).catch(()=>{window.__WORKS=[];});
    loadText(selTxt);};
  chip.querySelector("#scAsk").onclick=()=>{chip.classList.remove("on");
    const q='Regarding the passage “'+selTxt.slice(0,240)+(selTxt.length>240?"…":"")+'” — ';
    if(window.__openAsk)window.__openAsk(q);};
  // panel follows the reading position: when open in page mode, refresh after the reader settles on a new page
  let _rt=null;
  addEventListener("scroll",()=>{chip.classList.remove("on");
    if(!pn||!pn.classList.contains("on")||txtMode)return;
    clearTimeout(_rt);_rt=setTimeout(()=>{if(pn.classList.contains("on")&&!txtMode&&cur&&cur!==lastPg)load(cur);},1400);
  },{passive:true});
  function setRelOpen(open){const p=panel();
    if(!open){cancelRelated();clearTimeout(_fT);clearTimeout(_rt);}
    p.classList.toggle("on",open);
    p.setAttribute("aria-hidden",open?"false":"true");
    btn.setAttribute("aria-pressed",open?"true":"false");   // the CSS active-dot keys off this
  }
  window.__frSetRelOpen=setRelOpen;
  btn.onclick=()=>{const p=panel();
    if(p.classList.contains("on")){setRelOpen(false);return;}
    setRelOpen(true);txtMode=false;
    // lazy works index for titles/authors on the result cards
    if(!localRelatedPreview()&&!window.__WORKS&&BLOB){fetch(BLOB+"/v1/works-index.json").then(r=>r.json()).then(d=>{window.__WORKS=d.works||[];if(pn?.classList.contains('on')&&!txtMode&&String(cur)===String(lastPg))load(lastPg);}).catch(()=>{window.__WORKS=[];});fetch(BLOB+"/v1/titles_en.json").then(r=>r.json()).then(d=>{window.__TEN=d||{};}).catch(()=>{window.__TEN={};});}
    if(cur)load(cur);};
})();
const _mobSz=matchMedia("(max-width:880px)").matches;   // phones read smaller by default — more text per screen
let rdsz=+lsGet(_mobSz?"fr_rdsz_m":"fr_rdsz")||(_mobSz?17:21),imz=+lsGet("fr_imz")||100;
// Type size, line spacing and body font all reflow the column under the reader,
// and none of the three used to put them back: a step of line spacing carried
// the line they were on 128px up the screen. Same treatment the lanes get.
function applySz(){const put=frKeepPlace(),rd=$("#reading");rd.style.fontSize=rdsz+"px";rd.style.setProperty("--rdszm",rdsz+"px");if($("#tzs"))$("#tzs").value=rdsz;lsSet(_mobSz?"fr_rdsz_m":"fr_rdsz",rdsz);put();}
function applyImz(){app.style.setProperty("--imz",imz+"%");if($("#izs"))$("#izs").value=imz;lsSet("fr_imz",imz);}
$("#tzs").oninput=e=>{rdsz=+e.target.value;applySz();};
$("#szDn")&&($("#szDn").onclick=()=>{rdsz=Math.max(14,rdsz-1);applySz();});
$("#szUp")&&($("#szUp").onclick=()=>{rdsz=Math.min(34,rdsz+1);applySz();});
$("#izs").oninput=e=>{window.__imzManual=1;const _fc=$("#facs");if(_fc)_fc.style.removeProperty("--imz");imz=+e.target.value;applyImz();};
{const zi=$("#fzIn"),zo=$("#fzOut");
 const man=()=>{window.__imzManual=1;const fc=$("#facs");if(fc)fc.style.removeProperty("--imz");};
 if(zi)zi.onclick=()=>{man();imz=Math.min(400,imz+20);applyImz();};
 if(zo)zo.onclick=()=>{man();imz=Math.max(50,imz-20);applyImz();};}
// per-lane sizes: Latin and English scale independently around the base size (Study/Parallel)
let lasz=+lsGet("fr_lasz")||100, ensz=+lsGet("fr_ensz")||100;
function applyLaneSizes(){$("#reading").style.setProperty("--lasz",(lasz/100).toFixed(2));
  // RENAMED from applyLanes (2026-07-12): the duplicate declaration shadowed the REAL lane
  // switcher at ~1827 via function hoisting — every lane toggle silently ran this instead.
  $("#reading").style.setProperty("--ensz",(ensz/100).toFixed(2));
  if($("#lzs"))$("#lzs").value=lasz;if($("#ezs"))$("#ezs").value=ensz;
  lsSet("fr_lasz",lasz);lsSet("fr_ensz",ensz);}
applyLaneSizes();
$("#lzs")&&($("#lzs").oninput=e=>{lasz=+e.target.value;applyLaneSizes();});
$("#ezs")&&($("#ezs").oninput=e=>{ensz=+e.target.value;applyLaneSizes();});
$("#lzs")&&($("#lzs").ondblclick=()=>{lasz=100;applyLaneSizes();});
$("#ezs")&&($("#ezs").ondblclick=()=>{ensz=100;applyLaneSizes();});
// adjustable la∥en column split: drag the gap between the columns; double-click resets.
// Default gives English (the primary reading text, ~15% wordier) the larger share.
let lar=+lsGet("fr_split")||0.44;
function applySplit(){lar=Math.min(.75,Math.max(.25,lar));
  app.style.setProperty("--laf",lar.toFixed(3)+"fr");app.style.setProperty("--enf",(1-lar).toFixed(3)+"fr");
  app.style.setProperty("--lar",lar.toFixed(3));lsSet("fr_split",lar.toFixed(3));}
applySplit();
window.__mkGrip=function(){const rd=$("#reading");if(!rd||$("#colgrip"))return;   // build() wipes #reading -> re-attach after every build
  const grip=document.createElement("div");grip.id="colgrip";
  grip.title="Drag to resize the "+(window.__SRCNAME||"Latin")+" ∥ English columns · double-click to reset";
  rd.appendChild(grip);let gdn=false;
  grip.addEventListener("pointerdown",e=>{gdn=true;grip.setPointerCapture(e.pointerId);document.body.classList.add("gripping");e.preventDefault();});
  grip.addEventListener("pointermove",e=>{if(!gdn)return;const r=rd.getBoundingClientRect();lar=(e.clientX-r.left)/r.width;applySplit();});
  const up=()=>{gdn=false;document.body.classList.remove("gripping");};
  grip.addEventListener("pointerup",up);grip.addEventListener("pointercancel",up);
  grip.addEventListener("dblclick",()=>{lar=0.44;applySplit();});};
window.__mkGrip();
applySz();applyImz();
// reading theme — Light / Sepia / Dark (persisted; honors prefers-color-scheme until first choice)
const THEMES=["light","sepia","dark"],thIcon=t=>t==="sepia"?"☼":t==="dark"?"☾":"◐";
function applyTheme(t){document.documentElement.setAttribute("data-theme",t);lsSet("fr_theme",t);for(const id of ["th","thTop"]){const b=$("#"+id);if(b){b.textContent=thIcon(t);b.title="Reading theme: "+t+" — click to change";}}}
// Kindle-style reading options: body font (Serif / Sans / Easy=Atkinson Hyperlegible) + line spacing
function applyFont(f){const put=frKeepPlace();
  if(f==="serif")document.documentElement.removeAttribute("data-font");
  else document.documentElement.setAttribute("data-font",f);
  lsSet("fr_font",f);
  const M={serif:"fSerif",sans:"fSans",easy:"fEasy"};
  Object.entries(M).forEach(([k,id])=>{const b=$("#"+id);if(b)b.setAttribute("aria-pressed",k===f?"true":"false");});put();}
function applyLH(l){const put=frKeepPlace();
  if(l==="normal")document.documentElement.removeAttribute("data-lh");
  else document.documentElement.setAttribute("data-lh",l);
  lsSet("fr_lh",l);
  const M={compact:"lhC",normal:"lhN",relaxed:"lhR"};
  Object.entries(M).forEach(([k,id])=>{const b=$("#"+id);if(b)b.setAttribute("aria-pressed",k===l?"true":"false");});put();}
(function(){
  const f=lsGet("fr_font")||"serif",l=lsGet("fr_lh")||"normal";
  applyFont(f);applyLH(l);
  const on=(id,fn)=>{const b=$("#"+id);if(b)b.onclick=fn;};
  on("fSerif",()=>applyFont("serif"));on("fSans",()=>applyFont("sans"));on("fEasy",()=>applyFont("easy"));
  on("lhC",()=>applyLH("compact"));on("lhN",()=>applyLH("normal"));on("lhR",()=>applyLH("relaxed"));
})();
(function(){const s=lsGet("fr_theme");if(s)applyTheme(s);
else if(matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches){document.documentElement.setAttribute("data-theme","dark");const b=$("#th");if(b)b.textContent="◐";}
else{const b=$("#th");if(b)b.textContent="◐";}})();   /* OS dark by default; the Aa choice still wins (owner 2026-08-29) */
const _thCycle=()=>{const cur=document.documentElement.getAttribute("data-theme")||(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light");applyTheme(THEMES[(THEMES.indexOf(cur)+1)%THEMES.length]);};
$("#th")&&($("#th").onclick=_thCycle);
$("#thTop")&&($("#thTop").onclick=_thCycle);   /* masthead theme switch — light/dark reachable without opening Aa (owner 2026-09-05) */
// keep the content offset equal to the fixed masthead's height (it wraps taller on narrow screens)
/* MereO note: --phh stays the TOOLBAR's height, exactly as upstream.
   An earlier delta added our masthead to it, reasoning that --phh means
   "fixed chrome above the text" and this site has two headers. It does,
   but .app already begins below our masthead — the shell reserves that
   space in flow — so adding it again double-counted: .app's padding-top
   became 158 where the toolbar is 73, and the sidebar and reading column
   both started 85px lower than they should, leaving a band of nothing
   under the toolbar and pushing the sidebar past the fold. The toolbar
   is positioned against our masthead by `top: var(--mo-head)` in
   faith-port-reader-skin.css, which is the right place for that offset
   because the toolbar is fixed to the viewport and .app is not. */
function setPhh(){const p=$(".ph");if(p)document.documentElement.style.setProperty("--phh",p.offsetHeight+"px");}
addEventListener("resize",setPhh);new ResizeObserver(setPhh).observe($(".ph"));setTimeout(setPhh,60);setTimeout(setPhh,600);
// seamless facsimile navigation: plain wheel = pan (down/across), Ctrl/Cmd+wheel = zoom the scan
// (contained — never the browser), drag = pan. So you zoom in and still move freely.
const fst=$(".fstage");
if(fst){
  // ── FRONTIER ZOOM (owner 2026-09-04 'zooming in and out left and right natural and
  // frontier'): the point under the pointer STAYS under the pointer. Continuous
  // cursor-anchored wheel/trackpad zoom (a Mac trackpad pinch arrives as ctrl+wheel),
  // Safari gesture events, a true two-finger pinch on touch, desktop double-click
  // fit↔200%, and a fading % HUD. Any manual zoom clears the per-image autofit
  // override (the old wheel handler didn't — wheel-zoom was a silent no-op on
  // autofitted works).
  const _zman=()=>{window.__imzManual=1;const fc=$("#facs");if(fc)fc.style.removeProperty("--imz");fst.style.removeProperty("--imz");};
  let _hudT=null;
  const _zhud=v=>{let h=document.getElementById("zoomHud");
    if(!h){h=document.createElement("div");h.id="zoomHud";(fst.closest(".facs")||fst.parentElement).appendChild(h);}
    h.textContent=Math.round(v)+"%";h.classList.add("on");
    clearTimeout(_hudT);_hudT=setTimeout(()=>h.classList.remove("on"),850);};
  const zoomAt=(nz,cx,cy)=>{
    nz=Math.min(400,Math.max(50,nz));
    const r=fst.getBoundingClientRect();
    const ox=(cx-r.left+fst.scrollLeft)/Math.max(1,fst.scrollWidth),
          oy=(cy-r.top+fst.scrollTop)/Math.max(1,fst.scrollHeight);
    _zman();imz=nz;applyImz();_zhud(nz);
    // SYNCHRONOUS correction: reading scrollWidth after applyImz flushes layout at the
    // new size — an rAF here let a fast tick-chain compute anchors from a half-updated
    // pane (the point drifted under the cursor; measured 0.60→0.41 over 3 ticks)
    const w2=fst.scrollWidth,h2=fst.scrollHeight;
    fst.scrollLeft=ox*w2-(cx-r.left);
    fst.scrollTop=oy*h2-(cy-r.top);
  };
  window.__zoomAt=zoomAt;
  fst.addEventListener("wheel",e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();
    zoomAt(imz*Math.exp(-e.deltaY*0.0028),e.clientX,e.clientY);}},{passive:false}); // else: native scroll = pan
  // Safari trackpad pinch: gesture events, scale cumulative from gesturestart
  let _gz0=100;
  fst.addEventListener("gesturestart",e=>{e.preventDefault();_gz0=imz;},{passive:false});
  fst.addEventListener("gesturechange",e=>{e.preventDefault();zoomAt(_gz0*e.scale,e.clientX,e.clientY);},{passive:false});
  fst.addEventListener("gestureend",e=>e.preventDefault(),{passive:false});
  // desktop double-click: fit ↔ 200% at the cursor (mobile has double-tap below)
  fst.addEventListener("dblclick",e=>{e.preventDefault();
    if(fst.scrollWidth>fst.clientWidth+24){_zman();imz=100;applyImz();_zhud(100);fst.scrollLeft=0;}
    else zoomAt(200,e.clientX,e.clientY);});
  // true two-finger pinch: pointer-tracked, midpoint-anchored; native pan is suspended
  // for exactly the duration of the pinch
  {const _pts=new Map();let _p0=null;
   fst.addEventListener("pointerdown",e=>{if(e.pointerType!=="touch")return;
     _pts.set(e.pointerId,[e.clientX,e.clientY]);
     if(_pts.size===2){const [a,b]=[..._pts.values()];
       _p0={d:Math.hypot(a[0]-b[0],a[1]-b[1]),z:imz};fst.style.touchAction="none";}});
   fst.addEventListener("pointermove",e=>{if(e.pointerType!=="touch"||!_pts.has(e.pointerId))return;
     _pts.set(e.pointerId,[e.clientX,e.clientY]);
     if(_p0&&_pts.size===2){const [a,b]=[..._pts.values()];
       const d=Math.hypot(a[0]-b[0],a[1]-b[1]);
       if(d>10&&_p0.d>10)zoomAt(_p0.z*d/_p0.d,(a[0]+b[0])/2,(a[1]+b[1])/2);}});
   const _pdrop=e=>{_pts.delete(e.pointerId);if(_pts.size<2){_p0=null;fst.style.removeProperty("touch-action");}};
   fst.addEventListener("pointerup",_pdrop);fst.addEventListener("pointercancel",_pdrop);}
  let dn=false,sx,sy,sl,st,tx=null,ty=null;
  // jumpSettle: jump() lands the page's fmark AT the spy's probe line, so after the
  // lock expires the spy re-picked the PREVIOUS page ("stuck at p.533", 2026-08-17).
  // Nudge the scroll until the target folio's own top crosses the probe.
  window.__jumpSettle=(n)=>{const sc2=document.getElementById("scroll");
    const f=document.querySelector('#reading .folio[data-page="'+n+'"]');
    if(!sc2||!f)return;
    const ph2=document.querySelector(".ph");
    const probe=(ph2?ph2.offsetHeight:90)+12;
    const y=f.getBoundingClientRect().top-sc2.getBoundingClientRect().top;
    if(y>probe-4)sc2.scrollTop+=y-(probe-8);};
  // ── MOBILE SCAN GESTURES (2026-08-17) ─────────────────────────────────────
  (function(){
    const st=document.querySelector(".fstage");if(!st)return;
    const mobile=()=>matchMedia("(max-width:880px)").matches;
    // swipe = page turn (only when the scan is NOT zoomed past the pane width)
    let tx0=0,ty0=0,tt0=0;
    st.addEventListener("touchstart",e=>{if(e.touches.length!==1)return;
      tx0=e.touches[0].clientX;ty0=e.touches[0].clientY;tt0=Date.now();},{passive:true});
    st.addEventListener("touchend",e=>{
      window.__swDbg={m:mobile(),ct:!!(e.changedTouches&&e.changedTouches[0])};
      if(!mobile())return;
      const t=e.changedTouches&&e.changedTouches[0];if(!t)return;
      const dx=t.clientX-tx0,dy=t.clientY-ty0,dt=Date.now()-tt0;
      Object.assign(window.__swDbg,{dx,dy,dt,sw:st.scrollWidth,cw:st.clientWidth});
      if(st.scrollWidth>st.clientWidth+24)return;          // zoomed in: horizontal pan wins
      if(dt>600||Math.abs(dx)<64||Math.abs(dx)<Math.abs(dy)*1.6)return;
      window.__swDbg.fired=1;
      // in scan mode the SCAN is the page: step by the pages array and set it directly —
      // stepFolio's text-scroll can land the scroll-spy back on the boundary page.
      {const pgs=(typeof DATA!=="undefined"&&DATA)?DATA.pages:null;
       const i2=pgs?pgs.findIndex(x=>String(x.n)===String(cur)):-9;
       const nx=pgs?pgs[i2+(dx<0?1:-1)]:null;
       Object.assign(window.__swDbg,{pgsN:pgs?pgs.length:null,i2,nxn:nx?nx.n:null,curv:(typeof cur!=="undefined")?cur:"nd"});
       if(nx){window.__folioLock=Date.now()+1600;if(typeof jump==="function")jump(nx.n);
         setTimeout(()=>setFolio(nx),80);setTimeout(()=>window.__jumpSettle(nx.n),900);}}
    },{passive:true});
    // double-tap = zoom toggle (fit ↔ 2×), centered on the tap
    let lastTap=0,lastX=0,lastY=0;
    st.addEventListener("touchend",e=>{
      if(!mobile())return;
      const t=e.changedTouches&&e.changedTouches[0];if(!t)return;
      const now=Date.now();
      if(now-lastTap<320&&Math.hypot(t.clientX-lastX,t.clientY-lastY)<40){
        const cur=parseFloat(getComputedStyle(st).getPropertyValue("--imz"))||1;
        const zoomed=st.scrollWidth>st.clientWidth+24;
        if(zoomed){st.style.setProperty("--imz","100%");st.scrollLeft=0;}
        else{const rx=(t.clientX-st.getBoundingClientRect().left+st.scrollLeft)/st.scrollWidth;
          st.style.setProperty("--imz","200%");
          requestAnimationFrame(()=>{st.scrollLeft=rx*st.scrollWidth-st.clientWidth/2;});}
        lastTap=0;return;
      }
      lastTap=now;lastX=t.clientX;lastY=t.clientY;
    },{passive:true});
    // page scrubber: drag to any page, released = jump (shows "p. N · i/total" while dragging)
    const fx=document.querySelector(".facs");
    if(fx&&!document.getElementById("fscrub")){
      const sc=document.createElement("div");sc.id="fscrub";
      sc.innerHTML='<span class="fsc-n" id="fscN">&#8212;</span><input type="range" min="0" max="1" value="0" step="1" aria-label="Go to page">';
      fx.appendChild(sc);
      const rg=sc.querySelector("input"),nEl=sc.querySelector("#fscN");
      const sync=()=>{const pgs=(typeof DATA!=="undefined"&&DATA)?DATA.pages:null;if(!pgs||!pgs.length)return;
        rg.max=String(pgs.length-1);
        const ci=(typeof cur!=="undefined"&&cur!=null)?pgs.findIndex(x=>String(x.n)===String(cur)):-1;   // cur is the page NUMBER
        const cur2=ci>=0?ci:0;
        rg.value=String(cur2);const column=/^(PG|PL)\b/.test(DATA.volume||"");rg.setAttribute("aria-label",column?"Go to column":"Go to page");nEl.textContent=(column?"col. ":"p. ")+(pgs[cur2]?pgs[cur2].n:"");};
      rg.addEventListener("input",()=>{const pgs=(typeof DATA!=="undefined"&&DATA)?DATA.pages:null;if(!pgs)return;
        const i2=+rg.value;nEl.textContent=(/^(PG|PL)\b/.test(DATA.volume||"")?"col. ":"p. ")+(pgs[i2]?pgs[i2].n:"")+" \u00b7 "+(i2+1)+"/"+pgs.length;});
      rg.addEventListener("change",()=>{const pgs=(typeof DATA!=="undefined"&&DATA)?DATA.pages:null;if(!pgs)return;
        const pg2=pgs[+rg.value];
        if(pg2){window.__folioLock=Date.now()+1600;if(typeof jump==="function")jump(pg2.n);
          setTimeout(()=>setFolio(pg2),120);setTimeout(()=>window.__jumpSettle(pg2.n),900);}   // jump the text AND set the scan authoritatively
        setTimeout(sync,900);});
      window.__fscrubSync=sync;
      setTimeout(sync,1500);
    }
  })();
  // drag-pan is MOUSE-only: touch keeps native scrolling (touch-action pan-x pan-y) so phones pan the
  // zoomed scan with a finger; a horizontal SWIPE (image fits the width → nothing to pan) turns the page.
  fst.addEventListener("pointerdown",e=>{
    if(e.pointerType==="touch"){tx=e.clientX;ty=e.clientY;return;}
    dn=true;sx=e.clientX;sy=e.clientY;sl=fst.scrollLeft;st=fst.scrollTop;try{fst.setPointerCapture(e.pointerId);}catch(_){}fst.classList.add("grabbing");});
  fst.addEventListener("pointermove",e=>{if(!dn)return;fst.scrollLeft=sl-(e.clientX-sx);fst.scrollTop=st-(e.clientY-sy);});
  fst.addEventListener("pointerup",e=>{
    if(e.pointerType==="touch"&&tx!=null){
      const dx=e.clientX-tx,dy=e.clientY-ty;tx=ty=null;
      if(Math.abs(dx)>70&&Math.abs(dy)<50&&fst.scrollWidth<=fst.clientWidth+8)stepFolio(dx<0?1:-1);
    }
    dn=false;fst.classList.remove("grabbing");});
  fst.addEventListener("pointercancel",()=>{dn=false;tx=ty=null;fst.classList.remove("grabbing");});
}
// page nav (‹ ›, ← →) + sidebar close (×, [ )
function stepFolio(dir){const c=$("#reading").querySelector('.folio[data-page="'+cur+'"]');if(!c)return;let e=c;while(e=(dir>0?e.nextElementSibling:e.previousElementSibling)){if(e.classList&&e.classList.contains("folio")){rememberReaderChoice(e.dataset.page);jump(e.dataset.page);return;}}
  try{volStep(dir);}catch(_){}}   /* no folio that way: the volume continues in the neighbouring work */  // step to the next/prev RENDERED folio (skips hidden blank pages)
$("#pPrev").onclick=()=>stepFolio(-1);$("#pNext").onclick=()=>stepFolio(1);
{const a=$("#fPrev"),b=$("#fNext");
 const stepScan=d=>{const pgs=DATA&&DATA.pages;if(!pgs)return stepFolio(d);
   const i2=pgs.findIndex(x=>String(x.n)===String(cur));const nx=pgs[i2+d];
   if(nx){rememberReaderChoice(nx.n);window.__folioLock=Date.now()+1600;jump(nx.n);setTimeout(()=>setFolio(nx),80);
     if(window.__jumpSettle)setTimeout(()=>window.__jumpSettle(nx.n),900);}
    else{try{volStep(d);}catch(_){}}};
 if(a)a.onclick=()=>stepScan(-1);if(b)b.onclick=()=>stepScan(1);}   // page-turn from the scan header (the only nav on a phone's full-screen scan)
{const pj=$("#pgJump");if(pj){const go=e=>{const value=e.target.value.trim(),opening=window.FRMigneNavigation?.openingKey(DATA,value)??value,at=window.FRColumns.on()?window.FRColumns.page(value):null,exact=DATA&&DATA.pages.find(x=>String(x.n)===String(at??opening)),p=at??(/^\d+$/.test(value)?Number(value):null);
   if(exact)goReaderReference(exact);   // exact printed label; a new choice replaces the arrival target
   else if(p&&DATA&&p>=1&&p<=(DATA.n_pages||0)){
     // folio lives in a shard that hasn't loaded yet (large works stream in chunks):
     // queue it as the settle target — the shard-complete rebuild jumps there (Leibniz UX 2026-07-18)
     rememberReaderChoice(p);
     if(DATA.__loadRest)DATA.__loadRest().catch(()=>{});}
   else if(DATA)e.target.value=cur==null?"":window.FRColumns.short(cur);};
   pj.addEventListener("focus",e=>{try{e.target.select();}catch(_){}});   // click-then-type replaces the whole number
   pj.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();go(e);e.target.blur();}});
   pj.addEventListener("change",go);}}
// mobile: the on-screen keyboard shrinks only the VISUAL viewport — a 100dvh sheet keeps its
// composer underneath it. Track visualViewport and pin the open sheet to the visible height.
if(window.visualViewport&&document.documentElement.classList.contains("g-mobile")){
  const vv=window.visualViewport;
  const fit=()=>{const ov=document.querySelector(".rsov .rsp");if(!ov)return;
    const kb=innerHeight-vv.height>80;   // keyboard open
    ov.style.height=kb?vv.height+"px":"";
    if(kb){const th=document.getElementById("rsathread");if(th)th.scrollTop=th.scrollHeight;}};
  vv.addEventListener("resize",fit);vv.addEventListener("scroll",fit);
}
/* sidebar close button removed with the brand block; masthead ☰ (#sbT) + [ ] keys toggle the sidebar */
addEventListener("keydown",e=>{if(/^(TEXTAREA|INPUT|SELECT)$/.test(e.target.tagName))return;
  if(e.key==="ArrowLeft")stepFolio(-1);
  else if(e.key==="ArrowRight")stepFolio(1);
  else if(e.key==="["||e.key==="]")app.classList.toggle("nosb");});
const rz=$("#rz");let rd=false;rz.addEventListener("pointerdown",e=>{rd=true;rz.classList.add("drag");rz.setPointerCapture(e.pointerId);document.body.style.userSelect="none";});
rz.addEventListener("pointermove",e=>{if(!rd)return;app.style.setProperty("--fw",Math.min(Math.max(innerWidth-e.clientX,280),Math.max(360,innerWidth-740))+"px");});
function er(){if(!rd)return;rd=false;rz.classList.remove("drag");document.body.style.userSelect="";}rz.addEventListener("pointerup",er);rz.addEventListener("pointercancel",er);
rz.addEventListener("dblclick",()=>app.style.removeProperty("--fw"));
const light=$("#light"),limg=$("#limg");$("#fimg").onclick=function(){if(!this.src)return;limg.src=this.src;light.classList.add("open");};light.onclick=()=>light.classList.remove("open");
// a missing/unmigrated scan hides quietly instead of showing the broken-image icon
{const f=$("#fimg");f.onerror=()=>{if(!f.src)return;f.style.visibility="hidden";const ff=$("#ffol");if(ff&&!/unavailable/.test(ff.textContent))ff.textContent+=" — scan unavailable";};
 // SMART INK-FIT (owner 2026-08-28 'the reader can be better'): the raw leaf photos carry
 // wide paper margins, so the printed block floated small in the pane. Measure the ink box
 // once per image on a 96px canvas and zoom+scroll the pane to the PRINT, not the paper.
 // The outer 3% frame is ignored (fore-edge scan bands); a manual zoom disables the fit
 // for the session; blank/tainted images fall through untouched.
 const _fitInk=()=>{if(window.__imzManual)return;const st=document.querySelector(".fstage");
   if(!st||!f.naturalWidth)return;
   try{
     const W=96,H=Math.max(24,Math.round(f.naturalHeight/f.naturalWidth*96));
     const c=document.createElement("canvas");c.width=W;c.height=H;
     const g=c.getContext("2d",{willReadFrequently:true});
     g.drawImage(f,0,0,W,H);
     const d=g.getImageData(0,0,W,H).data;
     const fx=Math.round(W*0.03),fy=Math.round(H*0.03);
     const colD=new Array(W).fill(0),rowD=new Array(H).fill(0);
     for(let y=fy;y<H-fy;y++)for(let x=fx;x<W-fx;x++){
       const i=(y*W+x)*4;
       if((d[i]*0.3+d[i+1]*0.6+d[i+2]*0.1)<200){colD[x]++;rowD[y]++;}}
     const thC=(H-2*fy)*0.035,thR=(W-2*fx)*0.035;
     let x0=fx;while(x0<W-fx-1&&colD[x0]<thC)x0++;
     let x1=W-fx-1;while(x1>x0&&colD[x1]<thC)x1--;
     let y0=fy;while(y0<H-fy-1&&rowD[y0]<thR)y0++;
     if(x1-x0<W*0.25)return;
     const z=Math.min(1.7,Math.max(1,0.95*W/(x1-x0+2)));
     const fc=$("#facs");if(!fc)return;
     fc.style.setProperty("--imz",(z*100).toFixed(0)+"%");
     requestAnimationFrame(()=>{
       st.scrollLeft=Math.max(0,x0/W*f.clientWidth-10);
       st.scrollTop=Math.max(0,(y0/H)*f.clientHeight-8);});
   }catch(e){}};
 f.onload=()=>{f.style.visibility="visible";const ff=$("#ffol");if(ff)ff.textContent=ff.textContent.replace(/ — scan unavailable$/,"");_fitInk();};}
addEventListener("keydown",e=>{if(e.key==="Escape")light.classList.remove("open");});
// ---- owner review layer: inline edit + progress + mark + redo, over server.py's APIs ----
const REVIEW=location.pathname==="/the-faith-received/review/"&&!BLOB;   // local server: the /api/* admin review machinery (initReview)
const CLOUD_REVIEW=location.pathname==="/the-faith-received/review/"&&BLOB;  // deployed (Blob): a clear "Review mode" banner over the live reader — owner review = masthead ✎/✓/⚑/⟳ + double-click (Blob-authoritative)
const stripPM=s=>(s||"").replace(/\[\[p\.\d+\]\]/g,"").trim();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function jget(p){const r=await fetch(p);if(!r.ok)throw new Error(p+" → "+r.status);return r.json();}
async function jpost(p,b){const r=await fetch(p,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)});if(!r.ok)throw new Error(p+" → "+r.status);return r.json();}
function rerenderFolio(sec,pi){if(typeof TEI_ON!=="undefined"&&TEI_ON){console.warn("[rerenderFolio] TEI-rendered work: md rebuild skipped (Reader Map #1)");return;}placeSeamNotes(true);const pg=DATA.pages[pi],ed=sec.querySelector(".rv-edit");
  sec.querySelectorAll(".row").forEach(r=>r.remove());                       // .rapp rows are .row too — auto-cleaned
  const SL=splitApp(pg.la),SE=splitApp(pg.en);
  buildRows(blocks(SL.main),blocks(SE.main),false).nodes.forEach(n=>sec.insertBefore(n,ed));
  const ab=appBank(SL.notes,SE.notes);if(ab)sec.insertBefore(ab,ed);placeSeamNotes();}
// READER-TOOLS SPLIT (owner 2026-08-18 'first-text under a second'): initReview/initSearch/
// initReaderTools (~100KB) live in /read-tools.js, loaded deferred — none run until after
// build() paints. __frTools resolves when the file lands; the boot awaits it lazily.
window.__frToolsReady=new Promise(res=>{window.__frToolsRes=res;});
window.__frLoadTools=()=>{if(window.__frToolsTag)return;window.__frToolsTag=1;
  const sc=document.createElement("script");sc.src=(document.getElementById("frPortAssets")||{dataset:{}}).dataset.readTools||("/assets/js/port/read-tools.js?v="+encodeURIComponent(window.__FR_VER||"local"));document.body.appendChild(sc);};
function _lateInit(name){return async function(){await window.__frToolsReady;return window[name].apply(null,arguments);};}
const initReview=_lateInit("__initReview"),initSearch=_lateInit("__initSearch"),initReaderTools=_lateInit("__initReaderTools");
async function jfetch(u,tries){for(let i=0;;i++){try{const r=await fetch(u);if(!r.ok){const e=new Error("HTTP "+r.status+" "+u);if(r.status===404)e.no_retry=1;throw e;}return await r.json();}catch(e){if(e.no_retry||i>=(tries||1))throw e;await new Promise(z=>setTimeout(z,400*(i+1)));}}}

// VOLUME TRAVEL (generalized 2026-08-17): every canon work knows its tome — sidebar
// spine ("In this volume"), ‹ › adjacent tomes, end-of-work continuation. Used by the
// PL, PG and PO loaders with their own stores.
// ENGLISH AUTHOR NAMES (owner 2026-08-19 'can a user just type in Augustine — use english
// names'): canon TEI headers carry Migne's Latin ('Augustinus Hipponensis'); the corpus-wide
// alias table (v1/authors_en.json, built with runs/authors_en_map.json) maps them to the
// standard English form for the masthead. Prefetched in the early block, so the await is free.
function _auEn(a){
  if(!a)return Promise.resolve(a);
  window.__frEarly=window.__frEarly||{};
  const p=window.__frEarly.auEn||(window.__frEarly.auEn=fetch(BLOB+"/v1/authors_en.json").then(r=>r.ok?r.json():{}).catch(()=>({})));
  return p.then(m=>(m&&m[a])||a).catch(()=>a);
}
function wireVolTravel(volWord,volN,meId,prefix,store){
  if(!volN)return;
  const spineP=fetch(BLOB+"/v1/"+store+"/"+volN+".json?v="+encodeURIComponent(window.__FR_VER||"")).then(r=>r.ok?r.json():null).catch(()=>null);
  const wire=()=>{spineP.then(sp=>{
    if(!sp||!sp.works||!sp.works.length)return;
    const nav=document.getElementById("nav");
    const i=sp.works.findIndex(x=>+x.id===meId);
    window.__volCtx={volWord,volN,meId,prefix,store,sp,i};   /* VOLUME CONTINUITY (owner 2026-09-26): the ends of a work continue into its neighbours */
    // the volume row under the title (reader-volumes.js FRVolumes.migne; owner 2026-10-11, "make navigation easy especially for
    // pg shelf"), and the links here open in the same tab: on a phone a new tab per volume left a stack of tabs to find the way back
    {let tries=0;const row=()=>{if(window.FRVolumes&&window.FRVolumes.migne){try{window.FRVolumes.migne(window.__volCtx);}catch(e){}}else if(tries++<20)setTimeout(row,250);};row();}
    if(nav&&!document.getElementById("volnav")){
      const box=document.createElement("div");box.id="volnav";
      // NESTED SPINE (owner 2026-08-18 'the site shows nested, here it is flat'):
      // when the family voltoc hierarchy is present, mirror it — work heads with their
      // chapter children indented, in the volume's printed order. Flat works[] is the
      // fallback for volumes without a harvested voltoc.
      let rows;
      const _fm=t=>/^(Admonitio|Admonition|Monitum|Praefatio|Preface|Prooemium|Index|Elenchus|Notice|Notitia|Ordo|Retractat|Editorial)/i.test(String(t||""));
      if(sp.toc&&sp.toc.length>3){
        const ranges={};(sp.works||[]).forEach(x=>{if(x.c)ranges[+x.id]=x.c;});
        let seenWork=null,lastAu=null;
        // as patrologia-graeca prints the contents (owner 2026-09-28): the author once above a work's own head, the English title
        // with Migne's Latin beside it, every entry at its depth, opening the work that prints it
        rows=sp.toc.map(e=>{
          const lvl=Math.min(+e.lvl||0,4);
          const cur=e.id===meId&&lvl===0;
          const column=window.FRMigneNavigation?.indexLabel(e,ranges[e.id],lvl===0&&e.id!=null&&seenWork!==e.id)??String(e.c??'');
          const cc=column?`<span class=vnc>${esc(column)}</span>`:'';
          if(lvl===0)seenWork=e.id;
          const au=lvl===0&&e.au&&e.au!==lastAu?`<div class="vnau">${esc(e.au)}</div>`:"";
          if(lvl===0&&e.au)lastAu=e.au;
          const la=e.la&&e.la!==e.t?`<span class=vnla> · ${esc(e.la)}</span>`:"";
          const body=`${cc}<span class=vnt>${esc(e.t||"")}${la}</span>`;
          const fm=lvl===0&&_fm(e.t)?" vnfm":"";
          if(e.id==null)return `${au}<span class="vnrow vnd${lvl} off${fm}">${body}</span>`;
          return `${au}<a class="vnrow vnd${lvl}${cur?" on":""}${fm}" href="/the-faith-received/read/?w=${prefix}-${e.id}${e.c!=null?`#b${e.c}-0`:""}">${body}</a>`;
        }).join("");
      }else rows=sp.works.map((x,xi)=>{
        const cur=+x.id===meId;
        // The enumeration beside the columns. Migne printed 46 pieces into PL 140 in an
        // order, and nine of them carry no column range in the catalogue, so a list
        // showing only ranges broke into ragged groups and stopped reading as a
        // sequence. The number is the volume's own order; the range sits beside it
        // where the catalogue has one, and an em dash holds the place where it does not.
        const nn=`<span class=vni>${xi+1}</span>`;
        const cc=x.c?`<span class=vnc>${x.c[0]===x.c[1]?x.c[0]:x.c[0]+"&#8211;"+x.c[1]}</span>`:`<span class="vnc vnc-none">&#8212;</span>`;
        return `<a class="vnrow vnrow--num${cur?" on":""}${_fm(x.t)?" vnfm":""}" href="/the-faith-received/read/?w=${prefix}-${x.id}">${nn}${cc}<span class=vnt>${esc(x.t||(prefix+"-"+x.id))}</span></a>`;}).join("");
      // Folded, as it is on the corpus site. Forty-six rows standing open between the
      // reader and the outline is why the volume could only be reached by scrolling
      // past it; a summary that names the volume puts it in front of them instead.
      box.innerHTML=`<details class="vncontents"><summary class="vnhead">Browse ${volWord} ${volN}${i>=0?` &middot; ${i+1} of ${sp.works.length}`:""}</summary><div class=vnhead><span>Volume navigation</span>`+
        `<span class=vnnav>${sp.prev?`<a href="/the-faith-received/read/?w=${prefix}-${sp.prev.first}" title="${volWord} ${sp.prev.vol}">&#8249; ${volWord} ${sp.prev.vol}</a>`:""}`+
        `${sp.next?`<a href="/the-faith-received/read/?w=${prefix}-${sp.next.first}" title="${volWord} ${sp.next.vol}">${volWord} ${sp.next.vol} &#8250;</a>`:""}</span></div>`+
        `<label class="vnsw">Go to volume <select class="vnsel" title="Every volume of this shelf"><option value="">${volWord} ${volN}</option></select></label><div class="vnlist">`+rows+`</div></details>`;
      nav.appendChild(box);
      /* VOLUME SWITCHER (owner 2026-09-26 "a system for the user to switch to different volumes in Latin Fathers, Greek Fathers"):
         one select listing every volume of the shelf (v1/pgvols.json | v1/plvols.json: vol, first work, author, work count), loaded on first use;
         choosing a volume opens its first work, whose own volume box then lists that volume. */
      try{const sel=box.querySelector('select.vnsel');if(sel){let loaded=false;
        const fill=()=>{if(loaded)return;loaded=true;fetch(BLOB+"/v1/"+(prefix==='pg'?'pgvols':'plvols')+".json").then(r=>r.ok?r.json():null).then(j=>{if(!j||!j.vols||!j.vols.length)return;
          sel.innerHTML=j.vols.map(v=>{const id=v.first&&v.first.id!=null?String(v.first.id):'';const au=v.first&&v.first.a?String(v.first.a).slice(0,40):'';
            return `<option value="${esc(id)}"${+v.vol===+volN?' selected':''}>${volWord} ${v.vol}${au?' \u00b7 '+esc(au):''}${v.n?' ('+v.n+')':''}</option>`;}).join('');}).catch(()=>{});};
        sel.addEventListener('focus',fill);sel.addEventListener('mousedown',fill);sel.addEventListener('touchstart',fill,{passive:true});
        sel.addEventListener('change',()=>{const id=sel.value;if(id)location.href=`/the-faith-received/read/?w=${prefix}-${id}`;});}}catch(e){}
      // NEVER scrollIntoView here: #nav is the SHARED scroll container — centering the
      // volume row dragged the outline 8,800px away from the reader's position on every
      // canon work (Opus audit P0). Center the OUTLINE's active node; the volume list
      // keeps its own place below it.
      const onN=nav.querySelector(".nav-node.on");
      if(onN)nav.scrollTop=Math.max(0,onN.offsetTop-nav.clientHeight/3);
      else nav.scrollTop=0;
    }
    const R=document.getElementById("reading");
    if(R&&!document.getElementById("volnext")){
      const nx=i>=0?sp.works[i+1]:null;
      const band=document.createElement("div");band.id="volnext";
      let nxUrl=nx?`/the-faith-received/read/?w=${prefix}-${nx.id}`:(sp.next?`/the-faith-received/read/?w=${prefix}-${sp.next.first}`:null);
      if(nxUrl&&prefix==='pg'){const source=new URL(location.href).searchParams.get('src');if(['grc','grcla','la','ocr'].includes(source))nxUrl+='&src='+source;if(nx?.c?.[0]!=null){const start=encodeURIComponent(String(nx.c[0]));nxUrl+='&p='+start+'#b'+start+'-0';}}
      band.innerHTML=nx
        ?`<span class=vk>Next in ${volWord} ${volN}</span><a href="${nxUrl}">${esc(nx.t||"")} &#8250;</a>`
        :(sp.next?`<span class=vk>End of ${volWord} ${volN}</span><a href="${nxUrl}">Continue into ${volWord} ${sp.next.vol} &#8250;</a>`:"");
      if(band.innerHTML)R.appendChild(band);
      try{volPrevBand(R,sp,i,volWord,volN,prefix);volGapPlates(band,nx,1);}catch(e){}
      // CONTINUOUS VOLUME SCROLLING (owner 2026-08-27): scrolling past the end of a work
      // flows into the next one — once the band is in view, a deliberate further
      // downward scroll (350px accumulated) advances in the SAME tab.
      if(nxUrl){
        const hint=document.createElement("div");
        hint.style.cssText="text-align:center;font:600 .72rem/1 var(--sans);color:var(--muted);margin:-1.6rem 0 2.4rem;opacity:.7";
        hint.textContent="keep scrolling to continue";
        band.after(hint);
        const pane=document.getElementById('scroll');
        window.__frVolumeTravelCleanup?.();
        const events=new AbortController();let observer;
        window.__frVolumeTravelCleanup=()=>{events.abort();observer?.disconnect();};
        let armed=false,acc=0,fired=false;
        try{observer=new IntersectionObserver(es=>{es.forEach(x=>{armed=x.isIntersecting;if(!x.isIntersecting)acc=0;});},{root:pane,threshold:.9});observer.observe(band);}catch(e){}
        const eligible=ev=>armed&&!fired&&band.isConnected&&pane?.contains(ev.target)&&
          pane.scrollHeight-pane.clientHeight-pane.scrollTop<8&&
          !String(window.getSelection?.()||'')&&!document.querySelector('#aaPop.on,.notebook.open')&&app.classList.contains('nosb');
        const go=()=>{if(fired)return;fired=true;hint.textContent="continuing\u2026";location.href=nxUrl;};
        pane?.addEventListener("wheel",ev=>{if(!eligible(ev)){acc=0;return;}
          if(ev.deltaY>0){acc+=ev.deltaY;if(acc>350)go();}else acc=0;},{passive:true,signal:events.signal});
        let ty=null;
        pane?.addEventListener("touchstart",ev=>{ty=ev.touches[0]?.clientY;acc=0;},{passive:true,signal:events.signal});
        pane?.addEventListener("touchmove",ev=>{if(ty==null)return;
          const y=ev.touches[0]?.clientY,dy=ty-y;ty=y;
          if(!eligible(ev)){acc=0;return;}
          if(dy>0){acc+=dy;if(acc>350)go();}else acc=0;},{passive:true,signal:events.signal});
      }
    }
  });};
  const t=setInterval(()=>{if(window.__readerBuilt){clearInterval(t);wire();}},700);
  setTimeout(()=>clearInterval(t),30000);
}
// VOLUME CONTINUITY (owner 2026-09-26 "PL should smoothly move across works within the volume; PG the same, with plates"):
// a work's first page steps back into the previous work of the volume, its last page forward into the next (keyboard, the scan
// header's arrows, and the bands at either end); PG shows the plates of columns no work holds so nothing in the volume is skipped.
function volUrl(w,dir,prefix){const source=new URL(location.href).searchParams.get('src');let u=`/the-faith-received/read/?w=${prefix}-${w.id}`;
  if(prefix==='pg'&&['grc','grcla','la','ocr'].includes(source))u+='&src='+source;
  const col=w?.c?(dir>0?w.c[0]:w.c[1]):null;if(col!=null){const c=encodeURIComponent(String(col));if(prefix==='pg')u+='&p='+c;u+='#b'+c+'-0';}
  return u;}
function volNeighbor(dir){const V=window.__volCtx;if(!V||!V.sp)return Promise.resolve(null);const w=V.i>=0?V.sp.works[V.i+dir]:null;
  if(w)return Promise.resolve({w,url:volUrl(w,dir,V.prefix)});
  const nb=dir>0?V.sp.next:V.sp.prev;if(!nb)return Promise.resolve(null);
  if(dir>0)return Promise.resolve({w:{id:nb.first},url:`/the-faith-received/read/?w=${V.prefix}-${nb.first}`,vol:nb.vol});
  return fetch(BLOB+"/v1/"+V.store+"/"+nb.vol+".json").then(r=>r.ok?r.json():null).then(sp2=>{const last=sp2?.works?.[sp2.works.length-1];return last?{w:last,url:volUrl(last,-1,V.prefix),vol:nb.vol}:null;}).catch(()=>null);}
function volStep(dir){if(window.__volStepping)return;if(DATA&&DATA.__loadRest)return;   /* a streaming work is not at its end yet */
  window.__volStepping=true;volNeighbor(dir).then(t=>{if(t&&t.url)location.href=t.url;else window.__volStepping=false;}).catch(()=>{window.__volStepping=false;});}
function volPrevBand(R,sp,i,volWord,volN,prefix){if(!R||document.getElementById("volprev"))return;const pv=i>0?sp.works[i-1]:null;
  const band=document.createElement("div");band.id="volprev";
  if(pv)band.innerHTML=`<a href="${volUrl(pv,-1,prefix)}">&#8249; ${esc(pv.t||"")}</a><span class=vk>Previous in ${volWord} ${volN}</span>`;
  else if(sp.prev)band.innerHTML=`<a href="/the-faith-received/read/?w=${prefix}-${sp.prev.first}">&#8249; ${volWord} ${sp.prev.vol}</a><span class=vk>Start of ${volWord} ${volN}</span>`;
  if(!band.innerHTML)return;const first=R.querySelector('.folio');if(first&&first.parentNode)first.parentNode.insertBefore(band,first);else R.prepend(band);
  volGapPlates(band,pv,-1);}
function volGapPlates(band,nb,dir){const V=window.__volCtx;if(!band||!nb||!nb.c||!V||V.prefix!=='pg'||!DATA||!DATA.pages||!DATA.pages.length)return;
  const ns=DATA.pages.map(x=>+x.n).filter(Boolean);if(!ns.length)return;const lo=Math.min(...ns),hi=Math.max(...ns);
  const a=dir>0?hi+(hi%2?2:1):nb.c[1]+(nb.c[1]%2?2:1),b=dir>0?nb.c[0]-1:lo-1;   /* the columns between the two works, odd-keyed openings */
  if(!(b>=a)||b-a>60)return;const url=window.__PGPV_URL;if(!url)return;window.__pgpvCache=window.__pgpvCache||{};
  (window.__pgpvCache[url]=window.__pgpvCache[url]||fetch(url).then(r=>r.ok?r.text():null).catch(()=>null)).then(x=>{if(!x)return;
    const plates=[];for(const m of x.matchAll(/<surface[^>]*\bn="(\d+)"[^>]*facs="([^"]+)"/g)){const n=+m[1];if(n>=a&&n<=b&&n%2)plates.push([n,m[2]]);}
    if(!plates.length)return;const g=document.createElement("div");g.className="volgap";
    g.innerHTML=`<span class=vk>Plates ${a}&#8211;${b} are not indexed to a work in this volume</span><div class=vgrow>`+plates.map(([n,f],j)=>`<a href="${esc(f)}" class="vgp" data-j="${j}" title="Columns ${n}&#8211;${n+1} \u2014 opens in the reader; \u2190 \u2192 step through the plates"><img src="${esc(f)}" loading="lazy" alt="Plate ${n}"><span>${n}&#8211;${n+1}</span></a>`).join("")+`</div>`;
    /* VOLUME COMPLETENESS (owner 2026-09-26 "all pages for each volume can be seen"): a plate no work indexes opens in the reader's own
       lightbox, and the arrow keys walk the strip, so every printed opening of the volume is reachable from the works around it. */
    g._plates=plates;
    g.addEventListener('click',ev=>{const a_=ev.target.closest('a.vgp');if(!a_)return;const light=document.getElementById('light'),limg=document.getElementById('limg');if(!light||!limg)return;
      ev.preventDefault();window.__gapStrip={plates:g._plates,j:+a_.dataset.j};limg.src=a_.href;light.classList.add('open');});
    if(!window.__gapKeys){window.__gapKeys=true;document.addEventListener('keydown',ev=>{const S=window.__gapStrip,light=document.getElementById('light'),limg=document.getElementById('limg');
      if(!S||!light||!light.classList.contains('open')||!limg)return;const d=ev.key==='ArrowRight'?1:ev.key==='ArrowLeft'?-1:0;if(!d)return;
      const j=S.j+d;if(j<0||j>=S.plates.length)return;ev.preventDefault();ev.stopPropagation();S.j=j;limg.src=S.plates[j][1];},true);
      document.addEventListener('click',ev=>{const light=document.getElementById('light');if(light&&!light.classList.contains('open'))window.__gapStrip=null;});}
    if(dir>0)band.before(g);else band.after(g);});}
// SOURCE-LANE SELECTOR (PG/PO): the source column can carry more than one witness —
// PG: Greek (vision) · Latin (Migne's facing column) · OCR (the scholarios diplomatic
// floor the graeca site never exposed); PO: the original script · the fascicle's printed
// translation. Rendered as quiet links in the sidebar; switching reloads with ?src=.
function wireSrcSel(options,cur){
  const t=setInterval(()=>{const nav=document.getElementById("nav");
    if(!nav||!window.__readerBuilt)return;clearInterval(t);
    if(document.getElementById("srcsel"))return;
    const box=document.createElement("div");box.id="srcsel";
    const u=new URL(location.href);
    box.innerHTML='<div class=sshead>Source column</div>'+options.map(o=>{
      u.searchParams.set("src",o.v);
      return `<a class="ssopt${o.v===cur?" on":""}" href="${u.pathname+u.search+u.hash}">${o.l}</a>`;}).join("");
    nav.insertBefore(box,nav.firstChild);
  },600);
  setTimeout(()=>clearInterval(t),30000);
}
  // PORTED WHOLE from the corpus site (2026-09-17). The copy this replaced was cut
  // before the PL source views existed, so it knew nothing of pld_source_view,
  // pld_editorial, the ?pldpart= address or FRPldReading — and the editorial notes,
  // which are the point of the Patrologia Latina reader, could not appear here at all.
  // Two lines differ from the corpus copy and only two: this site reads the canon from
  // /v1/tei/pld/ on R2 rather than tei/pld/ on Blob, and its reader lives under
  // /the-faith-received/read/. Keep it that way — everything else must stay identical,
  // or the two readers drift again.
async function loadPldCanon(ws){
  const id=ws.slice(4);
  const pldReady=(!window.FRPldReading&&window.FRLoadPld)?window.FRLoadPld().catch(()=>window.FRLoadPld()):null;   // its own script, for these works only
  const [xml,toc]=await Promise.all([
    ((window.__frEarly&&window.__frEarly.canon)?window.__frEarly.canon.catch(()=>fetch(BLOB+"/v1/tei/pld/"+id+".xml").then(r=>{if(!r.ok)throw new Error("canon "+r.status);return r.text();})):fetch(BLOB+"/v1/tei/pld/"+id+".xml").then(r=>{if(!r.ok)throw new Error("canon "+r.status);return r.text();})),
    fetch(BLOB+"/v1/pldtoc/"+id+".json").then(r=>r.ok?r.json():{}).catch(()=>({})),pldReady]);
  let doc=new DOMParser().parseFromString(xml,"application/xml"),sourceView=null;
  if(doc.querySelector("parsererror"))throw new Error("canon parse");
  if(window.FRPldReading.hasSourceViews(ws)){
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(xml))),b=>b.toString(16).padStart(2,'0')).join('');
    const params=new URLSearchParams(location.search),reference=params.get('p')||frReaderBlockReference(location.hash)?.page;
    sourceView=window.FRPldReading.sourceView(doc,ws,digest,params.get('pldpart'),reference);
    if(sourceView){doc=sourceView.doc;const url=new URL(location.href);url.searchParams.set('pldpart',sourceView.id);history.replaceState(history.state,'',url);}
  }
  const gt=(sel)=>{const e=doc.querySelector(sel);return e?e.textContent.trim():"";};
  const title=gt("titleStmt > title")||("PL "+id);
  const author_la=gt("titleStmt > author")||"", author=await _auEn(author_la);
  const vol=(()=>{const e=[...doc.querySelectorAll("idno")].find(x=>x.getAttribute("type")==="PL-volume");return e?("PL "+e.textContent.trim()):"";})();
  const IS_PL_INDEX=/^PL 2(1[89]|2[01])$/.test(vol);   // Migne's index tomes
  // PRINT MARKS (owner reports #32, #48): the export leaves the source edition's note and page numerals loose in the
  // text of both lanes ("quisquam 341 bene proferre"). Removed by sequence in pld-reading.js, for the reading view only;
  // the index tomes and the editorial-notes views, where numerals are the content, are left exactly as printed.
  if(!IS_PL_INDEX&&!sourceView?.notes&&!sourceView?.combined){try{window.FRPldReading.cleanPrintMarks(doc);}catch(e){console.warn("[PLD] print-mark cleanup skipped",e);}}
  // Build the la/en sidecar DOMs the TEI renderer already consumes: milestones→<pb>,
  // heads→both lanes (identical-echo guard shows once), p pairs by xml:lang, unpaired→la.
  const NS="http://www.tei-c.org/ns/1.0";
  const mk=()=>{const d=document.implementation.createDocument(null,"TEI",null);
    const tx=d.createElement("text");d.documentElement.appendChild(tx);return [d,tx];};   // site sidecars put pb/p directly under <text> — teiSegment walks THAT
  const [laD,laB]=mk(),[enD,enB]=mk();
  const seen=new Set();const pages=[];const struct=[];
  // PLD milestones carry n="vol:col" ("35:1380") with one bare volume marker ("35") up
  // front. parseInt read every one as the volume number, so after the first ALL columns
  // were "seen" and the whole work rendered as ONE mega-folio (pld-2824: 3.8M chars,
  // 11s frozen). Colon format present ⇒ key on the column part, skip bare vol markers.
  const COLONFMT=[...doc.querySelectorAll("milestone")].some(m=>/:/.test(m.getAttribute("n")||""));
  const colN=raw=>{raw=String(raw||"");
    if(COLONFMT){if(!raw.includes(":"))return 0;return parseInt(raw.split(":")[1],10)||0;}
    return parseInt(raw,10)||0;};
  let depth0=null;
  const pairedHeads=new Set(),letterTitleTwins=new Set();
  // CHAPTER TITLES LEFT AS PARAGRAPHS (owner 2026-09-25, a Mere Orthodoxy reader on Anselm's De libertate arbitrii: "it skips
  // chapters I and IV in the outline view"): the PL canon made a <head> only where a chapter title opened its division; a CAPUT
  // title printed after a page number stayed a <p>, so chapters I, IV and VI never reached the outline (206+ PL documents,
  // 2,400+ titles). A Latin paragraph that IS a chapter title joins the outline under its English translation, at the depth of
  // the chapter headings; the bold repeat that follows a real heading (same number) is not counted twice.
  const CAPORD={PRIMUM:1,SECUNDUM:2,TERTIUM:3,QUARTUM:4,QUINTUM:5,SEXTUM:6,SEPTIMUM:7,OCTAVUM:8,NONUM:9,DECIMUM:10,UNDECIMUM:11,DUODECIMUM:12};
  const capNum=w=>{w=String(w||'').toUpperCase();if(CAPORD[w])return CAPORD[w];let n=0,last=0;for(const c of w.split('').reverse()){const v={I:1,V:5,X:10,L:50,C:100}[c];if(!v)return null;n+=v<last?-v:v;last=v;}return n||null;};
  const CAPRX=/^(?:CAPUT|CAP\.)\s+(PRIMUM|SECUNDUM|TERTIUM|QUARTUM|QUINTUM|SEXTUM|SEPTIMUM|OCTAVUM|NONUM|DECIMUM|UNDECIMUM|DUODECIMUM|[IVXLC]+)\b/i;
  let lastChapterNum=null,chapterDepth=null,lastHeadEntry=null,lastHeadHadEn=false;
  // Some heads open with the old edition's page number ("311 Caput XVIII. De eo …"): it is not part of the title.
  // a page or note number printed before a head ("311 Caput XVIII", "2 CAPUT PRIMUM") — in the Latin and in its English
  // ("2 Chapter One", pld-8725): not part of the title
  const unPage=t=>String(t||'').trim().replace(/^\d{1,4}\s+(?=(?:CAPUT|Caput|PRAEFATIO|Praefatio|PROLOGUS|Prologus|LIBER|Liber|CHAPTER|Chapter|BOOK|Book|PREFACE|Preface|PROLOGUE|Prologue)\b|(?:CAP|Cap|CHAP|Chap)\.)/,'');
  // The edition's note numbers were flattened into its chapter titles ("CHAPTER II 9 . That … man 10 sinned"); in the OUTLINE a
  // number standing before punctuation, between two lower-case words or at the end of a chapter title is a note mark and goes.
  // The page text keeps them as printed.
  const chapterTitle=t=>{const m=/^((?:chapter|caput)\s+(?:[IVXLC]+|\d{1,3}|[A-Za-z]+))(\s+\d{1,3})?\s*([.:]?)\s*([\s\S]*)$/i.exec(String(t||''));if(!m)return t;
    const rest=m[4].replace(/\s+\d{1,3}\s*(?=[.,:;!?])/g,'').replace(/([a-z,;:])\s+\d{1,3}\s+(?=[a-z])/g,'$1 ').replace(/\s+\d{1,3}\s*$/,'').replace(/\s+([.,:;!?])/g,'$1').trim();
    return (m[1]+(m[3]||(rest?'.':''))+(rest?' '+rest:'')).trim();};
  const advance=n=>{if(n&&!seen.has(n)){seen.add(n);pages.push(n);
    for(const [d,b] of [[laD,laB],[enD,enB]]){const pb=d.createElement("pb");pb.setAttribute("n",String(n));b.appendChild(pb);}}};
  // The first source column also owns any opening text printed before its marker.
  const firstColumn=sourceView?.notes&&!sourceView.columnNotes?null:[...doc.querySelectorAll('milestone[unit="column"]')].map(m=>colN(m.getAttribute('n'))).find(Boolean);
  advance(firstColumn);
  window.__pldLastEnHead=null;window.__pldLastEnHeadEcho=false;
  const walk=(node,depth)=>{
    for(const ch of node.children){
      const ln=ch.localName;
      if(ln==="milestone"&&ch.getAttribute("unit")==="column"){
        if(sourceView?.notes&&!sourceView.columnNotes)continue;
        advance(colN(ch.getAttribute("n")));
      }else if(ln==="head"){
        if(pairedHeads.has(ch))continue;
        const info=window.FRPldReading.heading(ch);
        if(info.companion)pairedHeads.add(info.companion);
        // A new division's explicit column belongs to its heading, not the prior chapter.
        if(!sourceView?.notes||sourceView.columnNotes)advance(colN(info.rawColumn));
        const t=info.source;
        const did=(ch.parentElement.getAttribute("xml:id")||"").replace(/^w\d+-d/,"").replace(/_/g," ");
        const en=info.english||(!sourceView?.notes&&toc&&toc[did])||"";
        if(depth0===null)depth0=depth;
        if(t||en){struct.push({title:chapterTitle(unPage(en)||unPage(t)),page:pages.length?pages[pages.length-1]:1,depth:Math.min(Math.max(depth-depth0+1,1),5),pld_division:ch.parentElement.getAttribute("xml:id")||""});lastHeadEntry=struct[struct.length-1];lastHeadHadEn=!!en;}
        {const hm=CAPRX.exec(unPage(t));if(hm){lastChapterNum=capNum(hm[1]);chapterDepth=Math.min(Math.max(depth-depth0+1,1),5);}else lastChapterNum=null;}
        window.__pldLastEnHead=null;window.__pldLastEnHeadEcho=false;
        // Exact source head/p + corresp translation: retain the complete canonical
        // paragraphs once. The sidecar label is navigation metadata, often truncated.
        if(info.repeated)continue;
        if(t){const h=laD.createElement("head");h.textContent=t;laB.appendChild(h);}
        {const h=enD.createElement("head");h.textContent=en||t;enB.appendChild(h);window.__pldLastEnHead=h;window.__pldLastEnHeadEcho=!en;}
      }else if(ln==="p"){
        const lang=ch.getAttribute("xml:lang");
        if(sourceView?.notes){
          // The export's note "translations" were Latin echoes: keep the source once, in Latin,
          // and use note sections rather than false columns. A real translation — a <p corresp>
          // that follows its Latin note and differs from it (pld-448, 2026-09-14) — joins the
          // English lane; anything else in English is still an echo and is dropped.
          if(lang==='en'){const prev=ch.previousElementSibling,norm=s=>String(s||'').replace(/\s+/g,' ').trim();
            const echo=!prev||prev.localName!=='p'||prev.getAttribute('xml:lang')==='en'||'#'+(prev.getAttribute('xml:id')||'')!==(ch.getAttribute('corresp')||'')||norm(prev.textContent)===norm(ch.textContent);
            if(echo)continue;}
          else if(!sourceView.columnNotes)advance(pages.length+1);
        }
        let t=ch.textContent.replace(/\s+/g," ").trim();
        // DEHYPHENATION (owner 2026-08-18 mobile screenshot 'ho- moeusion', 'un- derstanding'):
        // the canon keeps the print's line-break hyphens; a hyphen + space + lowercase
        // continuation is a break residue, never a compound — join it. Caps runs too
        // ('A PI- OUS'), where the continuation is uppercase inside an all-caps stretch.
        t=t.replace(/([A-Za-zÀ-ÿæœ])-\s+([a-zà-ÿæœ])/g,"$1$2")
           .replace(/([A-Z]{2,})-\s+([A-Z]{2,})/g,"$1$2");
        if(!t)continue;
        // LETTER TITLES LEFT AS PARAGRAPHS (owner #44, pld-5640 col. 568 "EPISTOLA LVII. AD PAMMACHIUM"): the export made a <head> for
        // most letters and left the rest as a plain paragraph, so those letters had no heading and no outline entry. A SHORT title
        // in capitals (EPISTOLA <roman> ... , at most one short Sentence-case subtitle, no salutation) that is not the bold repeat of
        // a head just above it is set as an inline heading ("### " is what teiCell turns into one) and joins the outline. It stays a
        // <p>, so the row count and every b<column>-<n> id is exactly what it was; the English twin follows its Latin.
        if(lang!=='en'&&!sourceView?.notes&&t.length<=80&&/^EPISTOLAE?\s+[IVXLCDM]+\b[^a-z]*(?:\s[A-Z][a-z][^.]{3,50}\.)?$/.test(t)&&!/salut|dicit/i.test(t)&&!(()=>{let q=ch.previousElementSibling;while(q&&q.localName==='milestone')q=q.previousElementSibling;return q&&q.localName==='head';})()){
          const nx=ch.nextElementSibling,id=ch.getAttribute('xml:id')||'';
          const twin=nx&&id&&nx.localName==='p'&&nx.getAttribute('corresp')==='#'+id?nx:null;
          const en=twin?twin.textContent.replace(/\s+/g," ").trim():'';
          if(depth0===null)depth0=depth;
          struct.push({title:chapterTitle(unPage(en)||unPage(t)),page:pages.length?pages[pages.length-1]:1,depth:Math.min(Math.max(depth-depth0+1,1),5),pld_division:(ch.parentElement&&ch.parentElement.getAttribute('xml:id'))||''});
          lastHeadEntry=struct[struct.length-1];lastHeadHadEn=!!en;lastChapterNum=null;
          if(twin)letterTitleTwins.add(twin);
          t='### '+t;
        }
        if(lang==='en'&&letterTitleTwins.has(ch))t='### '+t;
        // A chapter printed INLINE ("CAP. II.--Audiens haec…", the Lives in PL 73; pld-2018) is one long paragraph that
        // opens with its number: it heads the outline as that number alone. Without it the reader fell back to a folio
        // list naming only the chapters that begin a page (I, IV, VI, VIII), and the rest vanished from the contents.
        const ut=!sourceView?.notes&&lang!=='en'?unPage(t):'',cm0=ut?CAPRX.exec(ut):null;
        const inline=!!cm0&&ut.length>400&&/^\.?\s*(?:--|\u2014|\u2013)/.test(ut.slice(cm0.index+cm0[0].length));
        const headOf=x=>inline?String(x||'').split(/\s*(?:--|\u2014|\u2013)\s*/)[0]:x;
        if(!sourceView?.notes&&lang!=='en'&&(t.length<=400||inline)){const cm=cm0;
          if(cm){const num=capNum(cm[1]);
            const nx=ch.nextElementSibling,id=ch.getAttribute('xml:id')||'';
            const en=headOf(nx&&id&&nx.getAttribute('corresp')==='#'+id?nx.textContent.replace(/\s+/g,' ').trim():'');
            if(num!==null&&num!==lastChapterNum){
              struct.push({title:chapterTitle(unPage(en)||headOf(ut)).slice(0,180),page:pages.length?pages[pages.length-1]:1,depth:chapterDepth??1,pld_division:(ch.parentElement&&ch.parentElement.getAttribute('xml:id'))||''});lastHeadEntry=null;}
            // the same chapter as the head just made, which had only its Latin: the head takes this English title
            else if(num!==null&&lastHeadEntry&&!lastHeadHadEn&&en){lastHeadEntry.title=chapterTitle(unPage(en)).slice(0,180);lastHeadHadEn=true;}
            if(num!==null)lastChapterNum=num;}}
        if(sourceView?.notes&&lang!=='en'){const notePage=pages.at(-1);if(sourceView.columnNotes){if(!struct.some(s=>s.page===notePage))struct.push({title:'Notes at column '+notePage,page:notePage,depth:1});}else{const incipit=t.split(/[.!?]\s/)[0];struct.push({title:'Notes '+pages.length+': '+incipit.slice(0,90),page:notePage,depth:1});}}
        // INDEX-VOLUME FORMATTING (owner 2026-08-17 'one big block'): Migne's index tomes
        // (PL 218-221) print thousands of entries glued with ".--"; give each its own line.
        const parts=(IS_PL_INDEX&&t.length>500&&t.split(" .--").length>3)?t.split(/\s*\.--\s*/):[t];
        const [D,B]=lang==="en"?[enD,enB]:[laD,laB];
        // EN HEAD-TWIN PROMOTION (owner 2026-08-18 'fix the cosmetic issue'): ~10% of PLD
        // works carry the English chapter label as a plain <p> right after the Latin
        // <head> (CAPUT II. / CHAPTER II.) — the EN lane then shows the untranslated Latin
        // echo as its heading and the real translation as body text. When a bare-label EN
        // p follows a head whose EN slot was only the Latin echo, it IS the head.
        if(lang==="en"&&window.__pldLastEnHead&&window.__pldLastEnHeadEcho&&t.length<70
           &&/^(BOOK|CHAPTER|QUESTION|PART|PREFACE|PROLOGUE|SERMON|HOMILY|LETTER|EPISTLE)\b/i.test(t)
           &&!window.__pldLastEnHead.nextSibling){
          window.__pldLastEnHead.textContent=t;window.__pldLastEnHeadEcho=false;continue;}
        parts.forEach(pt=>{pt=pt.trim();if(!pt)return;const e=D.createElement("p");e.textContent=pt;if(ch.getAttribute("rend")==="pagemark")e.setAttribute("rend","pagemark");B.appendChild(e);});
      }else if(ln==="div"){walk(ch,depth+1);}
    }
  };
  const body=doc.querySelector("body");if(body)walk(body,0);
  if(!pages.length){const count=Math.max(Object.keys(teiSegment(laD)).length,Object.keys(teiSegment(enD)).length,1);for(let i=1;i<=count;i++)pages.push(i);}
  if(sourceView?.combined){for(const key of Object.keys(sourceView.editorial||{}))if(key!=='editorial'&&!pages.some(n=>String(n)===key))pages.push(Number(key));pages.sort((a,b)=>Number(a)-Number(b));if(sourceView.editorial?.editorial?.length)pages.push('editorial');}
  if(!pages.length)pages.push(1);
  if(IS_PL_INDEX){
    // CLICKABLE CITATIONS (owner 2026-08-17 'this is not clickable'): every "S. August.,
    // XXXIX, 2183" in an index entry resolves through the family refindex (236k
    // vol:col -> doc mappings) to the passage itself. Linkified post-render, lazily.
    window.__plrRefidx=window.__plrRefidx||fetch(BLOB+"/v1/plresearch/refindex.json").then(r=>r.ok?r.json():null).catch(()=>null);
    const ROM={i:1,v:5,x:10,l:50,c:100,d:500,m:1000};
    const romN=r=>{let n=0,p=0;for(const c of r.toLowerCase().split("").reverse()){const v=ROM[c]||0;n+=v<p?-v:v;p=Math.max(p,v);}return n;};
    const linkify=idx=>{
      document.querySelectorAll(".la p,.en p,.la,.en").forEach(elm=>{
        if(elm.dataset.plref||elm.querySelector("a.plref"))return;
        if(!/[IVXLCDM]{1,9},\s*\d/.test(elm.textContent))return;
        elm.dataset.plref="1";
        elm.innerHTML=elm.innerHTML.replace(/\b([IVXLCDM]{1,9})\b(,\s*)(\d{1,4})/g,(m,rom,sep,col)=>{
          const vol2=romN(rom);if(!vol2||vol2>221)return m;
          const doc2=idx["PL"+vol2+":"+col];
          if(doc2==null)return m;
          return `<a class=plref target="_blank" rel="noopener" href="/the-faith-received/read/?w=pld-${doc2}#b${col}-0" title="PL ${vol2}, col. ${col}">${rom}${sep}${col}</a>`;});
      });};
    window.__plrRefidx.then(idx=>{if(!idx)return;
      const tick=()=>linkify(idx);
      setTimeout(tick,1200);setTimeout(tick,3500);setTimeout(tick,8000);   // catch late-rendered folios
      document.addEventListener("scroll",()=>{clearTimeout(window.__plrT);window.__plrT=setTimeout(tick,600);},{passive:true});});
  }
  wireVolTravel("PL",(vol.match(/\d+/)||[])[0],+id,"pld","plvol");
  window.__pldCanonDocs={la:laD,en:enD};   // loadTEI consumes these instead of fetching sidecars
  return {slug:ws,title,title_en:title,author,author_la:author_la!==author?author_la:undefined,volume:vol,tradition:"Latin Fathers",
    has_pages:false,has_tei:true,tei_v:0,en_only:false,source_only:!!sourceView?.notes&&!sourceView.hasEnglish||!!sourceView?.combined&&!sourceView.hasMainEnglish,n_pages:pages.length,
    pld_editorial:sourceView?.combined?sourceView.editorial:null,
    pld_source_view:sourceView?{id:sourceView.id,label:sourceView.label,combined:!!sourceView.combined,hasColumns:firstColumn!=null,options:sourceView.options,notes:sourceView.notes,columnNotes:sourceView.columnNotes,sourceName:sourceView.sourceName,buttonLabel:sourceView.buttonLabel,explanation:sourceView.explanation,sourceLinks:sourceView.sourceLinks,source:sourceView.source}:null,
    structure:struct,base:null,reader_introduction:window.FRPldReading.introduction(doc.querySelectorAll('head'),colN,ws,struct),
    pages:pages.map(n=>({n,la:"",en:""}))};
}


// ── PG CANON (2026-08-17): Greek Fathers hydrate from tei/pg/{id}.xml. The printed page
// is a DOUBLE COLUMN — the Greek and Migne's own Latin of the same text — plus our
// English and the diplomatic OCR floor. ?src= picks the source column; facsimile URLs
// ride on every <pb facs>, so the scan pane syncs exactly like a native TFR facsimile.
// READABLE COLUMNS (owner 2026-08-17 'reader interface sucks — upgrade it'): a Migne
// column arrives as ONE wall of text per lane. Split each lane into sentence-bounded
// chunks (~600 chars) and pair them proportionally — the eye gets paragraphs again.
// SPEAKER TURNS (owner 11-04, Justin's Dialogue with Trypho; a reader: "since this is a dialogue genre, the formatting should
// reflect that"): an English lane marks where a speaker's turn begins with an empty <milestone unit="turn" who="Trypho"/> (a line
// of narration: type="narration", no who). The lanes are read as text, so each mark becomes the sentinel \u000E<who>\u000F before
// any text is read; the sentence splitter looks through it, inl() makes it a token and teiCell() opens the turn there, the
// speaker's name in small capitals. No word of the text changes.
function frTurnSentinels(doc){
  doc.querySelectorAll('div[type="translation"] milestone[unit="turn"]').forEach(m=>{
    const who=m.getAttribute("type")==="narration"?"":String(m.getAttribute("who")||"").replace(/^#/,"").replace(/[\u000E\u000F<>&"]/g,"").trim();
    m.parentNode.replaceChild(doc.createTextNode("\u000E"+who+"\u000F"),m);});}
// ...and once a reader's lane documents are built, each sentinel becomes the turn element again, so the documents' text (this-work
// search, notebook export, the outline) carries no sentinel; teiInline() draws the element as the token teiCell() breaks at
function frTurnElements(d){
  if(!d||!d.documentElement)return;
  const w=d.createTreeWalker(d.documentElement,4),hits=[];
  for(let t=w.nextNode();t;t=w.nextNode())if(/[\u000E\u000F]/.test(t.nodeValue))hits.push(t);
  hits.forEach(t=>{const parts=t.nodeValue.split(/\u000E([^\u000E\u000F]*)\u000F/),f=d.createDocumentFragment();
    parts.forEach((x,i)=>{if(i%2===0){x=x.replace(/[\u000E\u000F]/g,"");if(x)f.appendChild(d.createTextNode(x));return;}
      const m=d.createElement("milestone");m.setAttribute("unit","turn");if(x)m.setAttribute("who",x);else m.setAttribute("type","narration");f.appendChild(m);});
    t.parentNode.replaceChild(f,t);});}
// a speaker-turn sentinel takes no room: every cutter that measures text measures it as it reads, so a mark never moves where a
// long paragraph is cut or how a page's lanes are shared out (without marks this is the plain length)
function _tlen(s){s=String(s);return s.indexOf("\u000E")<0?s.length:s.replace(/\u000E[^\u000E\u000F]*\u000F/g,"").length;}
// PRINTED SPEAKERS (owner 11-04, option 2: the dialogues whose print already names each speaker): in a listed work, a printed label
// that opens a paragraph, or follows a sentence end or a dash inside one ('ERAN.', '\u2014M.', 'A. --There'), opens a turn there and is
// set in small capitals, as the speaker turns are; nothing in the text changes. The tokens are each work's own, in every lane that
// prints them (runs/acct20/reader_dialogue_1103/survey: survey, lexicon, verification).
const FR_SPEAKERS={
  "pg-1746":["NEST.", "CYRIL.", "CYR.", "NESTORIUS.", "\u039d\u0395\u03a3\u03a4.", "\u039a\u03a5\u03a1.", "\u039d\u0395\u03a3\u03a4\u039f\u03a1\u0399\u039f\u03a3."],
  "pg-1875":["ERAN.", "ORTH.", "ERANISTES.", "ORTHODOX.", "ORTHODOXUS.", "\u0395\u03a1\u0391\u039d.", "\u039f\u03a1\u0398.", "\u039f\u03a1\u0398\u039f\u0394\u039f\u039e\u039f\u03a3.", "\u0395\u03a1\u0391\u039d\u0399\u03a3\u03a4\u0397\u03a3."],
  "pg-1902":["AXITH.", "THEOPH.", "AXITHEUS.", "THEOPHRASTUS.", "EGYPT.", "AEGYPT.", "AXITII.", "EGYPTUS.", "EGYPTIAN.", "\u0391\u039e\u0399\u0398.", "\u0398\u0395\u039f\u03a6.", "\u0391\u0399\u0393\u03a5\u03a0\u03a4.", "\u0391\u03a3\u0399\u0398.", "\u0391\u0399\u0393\u03a5\u03a0\u03a4\u039f\u03a3.", "\u0391\u039e\u0399\u0398\u0395\u039f\u03a3.", "\u0398\u0395\u03a5\u03a6.", "\u0398\u0395\u039f\u03a6\u03a1.", "THEOP.", "THEOPHR."],
  "pg-2681":["Cleric.", "Bishop.", "Pontiff.", "Cleric:", "Bishop:", "Pontiff:", "\u039a\u03bb\u03b7\u03c1\u03b9\u03ba\u03cc\u03c2.", "Pontifex.", "Clericus."],
  "pg-2920":["N.", "C.", "NESTORIAN.", "CATHOLIC.", "NESTORIANUS.", "CATHOLICUS."],
  "pg-3523":["SARAC.", "CHRIST.", "SARACEN.", "THEODORE.", "CHRISTIAN.", "THEOD.", "\u03a3\u0391\u03a1\u0391\u039a.", "\u03a7\u03a1\u0399\u03a3\u03a4.", "\u0398\u0395\u039f\u0394.", "\u03a7\u03a1\u0399\u03a3\u03a4\u0399\u0391\u039d\u039f\u03a3.", "\u03a3\u0391\u03a1\u0391\u039a\u0397\u039d\u039f\u03a3.", "\u0398\u0395\u039f\u0394\u03a9\u03a1\u039f\u03a3.", "CHRISTIANUS.", "SARACENUS.", "THEODORUS."],
  "pg-3610":["SARACEN.", "CHRISTIAN.", "ADVERSARY.", "SARAC.", "CHRIST.", "ADVERSARIUS.", "CHR."],
  "pg-612":["M.", "G.", "\u039c.", "\u0393."],
  "pg-1734":["A.", "B.", "\u0391.", "\u0392."],
  "pg-202":["A.", "M.", "E.", "D.", "ADAMANTIUS.", "MEG.", "EUTR.", "\u0391.", "\u039c.", "\u0395.", "\u0394.", "\u039c\u0391."],
  "pg-3280":["Orth.", "Anom.", "\u039f\u03a1\u0398.", "\u0391\u039d\u039f\u039c.", "\u1f48\u03c1\u03b8.", "\u1f08\u03bd\u03bf\u03bc."],
  "pg-3281":["Orth.", "Maced.", "MACEDONIAN.", "MACEDONIANUS.", "\u039c\u03b1\u03ba\u03b5\u03b4.", "\u1f48\u03c1\u03b8."],
  "pg-3634":["Orth.", "Maced.", "Apoll.", "ORTHODOX.", "APOLLINARIST.", "Orthodox.", "ORTHODOXUS.", "APPOLLINARISTES.", "\u1f48\u03c1\u03b8.", "\u039c\u03b1\u03ba\u03b5\u03b4.", "\u1f08\u03c0\u03bf\u03bb\u03bb."],
  "pld-141":["AGIUS.", "RESPONSE.", "RESPONSIO."],
  "pld-2079":["A.", "M.", "ANSELM.", "MARY.", "ANSELMUS.", "MARIA."],
  "pld-2265":["CHRIST.", "JUD.", "JEW.", "CHRISTIAN.", "JUDAEUS.", "CHRISTIANUS."],
  "pld-3059":["Disc.", "Mag.", "Mast.", "Disciple.", "Master.", "Discipulus.", "Magister."],
  "pld-3207":["G.", "B."],
  "pld-433":["ANS.", "BOS."],
  "pld-443":["MASTER.", "DISC.", "MAG.", "DISCIPLE.", "MAST.", "DISCIPULUS.", "MAGISTER."],
  "pld-444":["MASTER.", "DISC.", "MAG.", "DISCIPLE.", "MAST.", "DISCIPULUS.", "MAGISTER."],
  "pld-445":["MASTER.", "DISC.", "MAG.", "DISCIPLE.", "MAST.", "DISCIPULUS.", "MAGISTER."],
  "pld-446":["MASTER.", "DISC.", "MAG.", "DISCIPLE.", "MAST.", "DISCIPULUS.", "MAGISTER."],
  "pld-5274":["GREGORY.", "PETER.", "PETR.", "GREG.", "GREGOR.", "PET.", "GREGORIUS.", "PETRUS."],
  "pld-5973":["MAN.", "SOUL.", "HOMO.", "ANIMA."],
  "pld-60":["Reason.", "Soul.", "Ratio.", "Anima."],
  "pld-7180":["D.", "M."],
  "pld-7241":["H.", "O.", "Heinr.", "Othl."],
  "pld-7455":["PHILOS.", "CHRISTIAN.", "JEW.", "PHILOSOPHER.", "JUDGE.", "JUDAEUS.", "PHILOSOPHUS.", "JUDEX."],
  "pld-7472":["PETER.", "MOSES.", "MOYSES.", "PETRUS."],
  "pld-7489":["KING.", "ABBOT.", "REX.", "ABBAS."],
  "pld-8078":["MONK.", "CLERIC.", "CLERK.", "MONACHUS.", "CLERICUS."],
  "pld-8098":["CHRIST.", "JEW.", "JUD.", "CHRISTIAN.", "CHRISTIANUS.", "JUDAEUS."],
  "pld-5616":["A.", "C."],
  "pld-5615":["L.", "O."],
  "pld-2855":["R.", "A."],
  "pld-2780":["Aug.", "Ad."],
  "pld-2779":["E.", "A."],
  "pld-2784":["M.", "D."],
  "pld-2721":["MAX.", "AUG."],
  "pld-1066":["Deceitful Tongue:", "Love of God:", "Amor Dei:", "Lingua dolosa:"],
  "po-285":["M.", "A.", "B."],
  "po-286":["M.", "A.", "B."],
  "baxter-full-easie-satisfaction-which-is-true":["R.", "P.", "D."],
  "walker-the-svmme-of-a-dispvtation-betweene-mr-vvalk":["Mr. Walker.", "Mr. Smith.", "M. Smith.", "M. Walker.", "Mr. VValker.", "Mr. Smith, alias Norrice.", "Another Priest.", "Priest."]};
function frSpeakerRe(toks){
  const E=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&").replace(/ /g,"\\s+");
  return new RegExp("("+[...toks].sort((a,b)=>b.length-a.length).map(E).join("|")+")(?=\\s)","g");}
function frSpeakerCuts(html,re){
  const out=[],CL="[\\u00bb\\u201d\"'\\u2019)\\]]",one=/^[^\s.:]{1}[.:]$/;
  const LEAD=/^(\s*(?:<span class="in(?:head|arg)">[\s\S]*?<\/span>\s*)*)((?:\d{1,4}\s+)?(?:\[\s*|[\u2014\u2013]\s*|--\s*)?)$/;
  const END=new RegExp("(?:[.!?;:\\u037e\\u00b7](?:<\\/[a-z]+>)*"+CL+"*\\s+|"+CL+"+\\s+)$");
  const DASH=/(?:\u2014|\u2013|--)\s*$/;
  const FOL=/^\s+(?:(?:--|\u2014|\u2013|-)\s*)?(?:\d{1,4}\s+)?(?:<[^>]+>)*([^\s<])/;
  re.lastIndex=0;let m;
  while((m=re.exec(html))){
    const a=m.index,tok=m[1],b=a+tok.length,before=html.slice(0,a),tail=before.slice(-80);
    // a label is a word of its own, followed by a space and some text
    if(/[\w\u0370-\u03ff\u1f00-\u1fff]$/.test(tail))continue;
    const f=FOL.exec(html.slice(b,b+120));if(!f)continue;
    // the paragraph opens with it (after its printed head, an edition number, a bracket or a dash)
    const lead=(before.length<=12||/^\s*<span class="in(?:head|arg)">/.test(before))?LEAD.exec(before):null;
    if(lead){out.push({at:lead[1].length,lab:a,end:b});continue;}
    // inside a paragraph a one-letter label needs a capital, a quote or a bracket after it
    if(one.test(tok)&&!/[A-Z\u00c0-\u00de\u0386-\u03ab\u1f08-\u1f6f\u1fb8-\u1ffc\u201c"'\u2018\u00ab(\[]/.test(f[1]))continue;
    // a dash brings the turn in (the dash opens the turn), or a sentence ends before it
    const d=DASH.exec(tail);
    if(d){out.push({at:a-d[0].length,lab:a,end:b});continue;}
    if(END.test(tail))out.push({at:a,lab:a,end:b});
  }
  return out.length?out:null;}
let __frSpk=null;
function frSpeakerFor(){const ws=(typeof DATA!=="undefined"&&DATA&&DATA.slug)||new URLSearchParams(location.search).get("w")||"";
  if(__frSpk&&__frSpk.ws===ws)return __frSpk.re;const t=FR_SPEAKERS[ws];__frSpk={ws,re:t?frSpeakerRe(t):null};return __frSpk.re;}
function _splitSents(t){
  // sentence enders incl. the Greek ano teleia (·) and erotimatiko (;) — and Greek prose
  // may continue lowercase after an ender, so no capital requirement follows · or ;
  const parts=String(t).split(/(?<=[.!?\u00b7;:\u037e\u00bb"\u201d])\s+(?=(?:\u000e[^\u000e\u000f]*\u000f)?[\u00abA-Za-z\u0370-\u03ff\u1f00-\u1fff\u2018\u201c0-9])/g).filter(x=>x.trim());
  return parts;}
function _chunkText(t,target){
  const sents=_splitSents(t);
  let out=[];let cur="";
  for(const sn of (sents.length?sents:[t])){
    if(cur&&(_tlen(cur)+_tlen(sn))>target){out.push(cur.trim());cur=sn;}
    else cur=cur?cur+" "+sn:sn;}
  if(cur.trim())out.push(cur.trim());
  // BULLETPROOF: whatever the punctuation, no chunk may remain a wall — hard-split
  // oversized survivors at word boundaries near the target.
  const final=[];
  for(const c of out){
    if(_tlen(c)<=target*2.5){final.push(c);continue;}
    const words=c.split(/\s+/);let w="";
    for(const wd of words){
      if(w&&(_tlen(w)+_tlen(wd))>target){final.push(w);w=wd;}
      else w=w?w+" "+wd:wd;}
    if(w)final.push(w);}
  return final.length?final:[t];}
function _alignPair(laArr,enArr){
  // both lanes for ONE column → equal-count chunk lists, paired by index
  const la=laArr.join(" ").trim(),en=enArr.join(" ").trim();
  if(!la&&!en)return [];
  if(!la)return _chunkText(en,700).map(e=>["",e]);
  if(!en)return laArr.flatMap(x=>x.length>1500?_chunkText(x,900):[x.trim()]).filter(Boolean).map(l=>[l,""]);
  // the transcription's OWN paragraphs are the reading unit (owner 2026-08-17 'are we
  // formatting the transcription the best way' — re-chunking real paragraphs was not);
  // only genuine walls split, and the machine translation is shaped to those units.
  let L=laArr.flatMap(x=>x.length>1500?_chunkText(x,900):[x.trim()]).filter(Boolean);
  let E=enArr.flatMap(x=>_tlen(x)>1600?_chunkText(x,950):[x.trim()]).filter(Boolean);
  const k=Math.max(L.length,E.length);
  const stretch=(arr,n)=>{ // re-chunk to n pieces proportionally by sentences
    if(arr.length===n)return arr;
    const sents=_splitSents(arr.join(" "));if(sents.length<n)return arr.length<n?arr.concat(Array(n-arr.length).fill("")):arr.slice(0,n-1).concat([arr.slice(n-1).join(" ")]);
    const tot=sents.reduce((a,x)=>a+_tlen(x),0);const per=tot/n;const out=[];let cur="",acc=0;
    for(const sn of sents){cur=cur?cur+" "+sn:sn;acc+=_tlen(sn);
      if(acc>=per*(out.length+1)&&out.length<n-1){out.push(cur.trim());cur="";}}
    if(cur.trim())out.push(cur.trim());
    while(out.length<n)out.push("");
    return out;};
  L=stretch(L,k);E=stretch(E,k);
  // never hand the renderer one-sided pairs — a lane-count mismatch on any page makes it
  // collapse the WHOLE page into a .pfallback wall. Merge stragglers into neighbours.
  const pairs=L.map((l,i)=>[l||"",E[i]||""]);
  const out=[];
  for(const pr of pairs){
    const [l,e]=pr;
    if(l&&e){out.push([l,e]);continue;}
    if(!l&&!e)continue;
    if(out.length){out[out.length-1][0]+=l?" "+l:"";out[out.length-1][1]+=e?" "+e:"";}
    else out.push([l,e]);
  }
  // HARD CEILING (pg-627 86K wall): an oversize pair splits into aligned sub-pairs —
  // both sides re-chunked to the same count so lane parity survives.
  const final2=[];
  for(const [l,e] of out){
    const mx=Math.max(l.length,e.length);
    if(mx<=6000){final2.push([l,e]);continue;}
    const n=Math.ceil(mx/2000);
    const Ls=_chunkText(l,Math.ceil(l.length/n)||1),Es=_chunkText(e,Math.ceil(e.length/n)||1);
    const k2=Math.max(Ls.length,Es.length);
    for(let i2=0;i2<k2;i2++)final2.push([Ls[i2]||"\u00A0",Es[i2]||"\u00A0"]);
  }
  return final2;}
// PGZONE SIDECAR (owner 2026-08-18 'optimize speed to text'): the whole-volume pageview is
// 1-4 MB and sat on the FIRST-TEXT path of every mixed/zone work — per-work v1/pgzone/{id}.json
// (zones+facs already sliced to the work's columns, ~50-200 KB) replaces it; the volume file
// remains the fallback for works without a sidecar.
async function pgZoneSidecar(id){
  window.__pgzCache=window.__pgzCache||{};
  if(!(id in window.__pgzCache)){
    window.__pgzCache[id]=fetch(BLOB+"/v1/pgzone/"+id+".json"+(window.__pgV||(window.__pgV="?v="+Math.floor(Date.now()/6e5)))).then(r=>r.ok?r.json():null).catch(()=>null);
  }
  return window.__pgzCache[id];
}
async function loadPgCanon(ws){
  const id=ws.slice(3),pgVersion=window.__pgV||(window.__pgV="?v="+Math.floor(Date.now()/6e5));
  // PG DATA IN TEN-MINUTE VERSIONS (10-06, owner: PG 148's fixed Contents still showed the old order on MereO). The library
  // worker serves v1/ with max-age=86400 and these URLs carried no version, so a browser that had opened a work kept its old
  // Contents, text and navigation for up to a day after a fix went out. One token per ten minutes (set in read.in02.js for the
  // early canon fetch, or here): a publish reaches every reader within ten minutes, and within a window the files stay cached.
  // Before 10-06: this site reads the PG canon from R2 under /v1/ and
  // versions nothing by query: every pg fetch below has always been bare and the store's own
  // cache headers decide. Kept as an empty string so the lines stay identical to the corpus
  // site's, which is the copy this region is ported from.
  // THE VOLUME PAGEVIEW IS ON R2 UNDER /v1/ LIKE EVERYTHING ELSE. Its URL comes out of
  // the TEI as the Vercel Blob address it was written with, and fr-noblob.js rebases the
  // HOST onto the library worker but leaves the path alone, so this asked the worker for
  // /tei/pgpv/089.xml and got a 404. The pageview is where Migne's facing Latin lives, one
  // MainText_ColLatin zone per opening, so losing it made the Greek + Latin view fall back
  // to Greek alone — silently, with the label still reading Greek. Same /v1/ adaptation the
  // canon fetch above already carries. (/v1/tei/pgpv/089.xml is 5,417,500 chars.)
  const _pvR2=u=>u?String(u).replace(/\/(?!v1\/)tei\//,"/v1/tei/"):u;
  let _pgZone=null;   // page-keyed ColGreek zones (set when the body is mixed)
  const _healGrc=s=>String(s)
    .replace(/([\u0370-\u03FF\u1F00-\u1FFF])-\s?(?=[\u0370-\u03FF\u1F00-\u1FFF])/g,"$1")
    .replace(/\u00A1/g,"i").replace(/[{}]/g,"")
    // ZONE GREEK AS READING TEXT (owner 2026-09-23 "clean, readable ... reading"): the plate's OCR keeps Migne's margin letters -- a
    // lone capital A-E (Greek or Latin) between words ('μὴ Β συναναμίγνυσθαι') -- a closing 'NOTE.'/'ΝΟΤΕ.' and dotted leaders
    // read as 'ο ο ο'; reading text drops them (the English lane already drops its cue letters, owner 2026-09-03)
    .replace(/(^|\s)[\u0391-\u0395A-E](?=\s+[\u03b1-\u03c9\u1f00-\u1fff])/g,"$1")
    .replace(/(?:\s+\u03bf){3,}(?=\s|$)/g,"")
    .replace(/\s+(?:NOTE|NOT\u00c6|\u039d\u039f\u03a4\u0395)[.:]?\s*$/,"");

  let _zoneReplace=true;   // false = CLEAN body (owner 2026-08-18 pg-3223: dirty vol-34 zones
                           // were OVERWRITING a 99%-Greek body with Latin+apparatus glue) —
                           // zones then serve ARBITRATION only (post-walk <0.15 disagreement)
  window.__pgAuth=window.__pgAuth||fetch(BLOB+"/v1/pgauthors.json"+pgVersion).then(r=>r.ok?r.json():{}).catch(()=>({}));
  window.__pgFetchCache=window.__pgFetchCache||{};
  const _pfc=window.__pgFetchCache[id]=window.__pgFetchCache[id]||{};
  const _cached=(k,mk)=>(_pfc[k]=_pfc[k]||mk().catch(e=>{delete _pfc[k];throw e;}));
  const [xml,toc,vtx,pgen,pggap]=await Promise.all([
    _cached("xml",()=>((window.__frEarly&&window.__frEarly.canon)?window.__frEarly.canon.catch(()=>fetch(BLOB+"/v1/tei/pg/"+id+".xml"+pgVersion).then(r=>{if(!r.ok)throw new Error("canon "+r.status);return r.text();})):fetch(BLOB+"/v1/tei/pg/"+id+".xml"+pgVersion).then(r=>{if(!r.ok)throw new Error("canon "+r.status);return r.text();}))),
    _cached("toc",()=>fetch(BLOB+"/v1/pgtoc/"+id+".json"+pgVersion).then(r=>r.ok?r.json():null).catch(()=>null)),
    // the PG site's own cleaned vision transcription, per column (owner 2026-08-17
    // 'let the reader just copy the page') — staged for mixed works; absent elsewhere
    _cached("vtx",()=>fetch(BLOB+"/v1/pgvtx/"+id+".json"+pgVersion).then(r=>r.ok?r.json():null).catch(()=>null)),
    // EN top-up sidecar (2026-08-17): column-keyed translations for the 28 works the
    // canon (and the PG site) never carried English for
    _cached("pgen",()=>fetch(BLOB+"/v1/pgen/"+id+".json"+pgVersion).then(r=>r.ok?r.json():null).catch(()=>null)),
    // BOUNDARY-LOSS sidecar (owner 2026-08-18 'transition between works — one work ending
    // and another beginning on the same page'): the opening column(s) the canon never
    // carried, recovered from the volume pageview zones / plate vision (125 works,
    // pg-105 class — Justin's Apology opened mid-sentence at col 329)
    _cached("pggap",()=>fetch(BLOB+"/v1/pggap/"+id+".json"+pgVersion).then(r=>r.ok?r.json():null).catch(()=>null))]);
  // the SITE vtx / gap sidecars are reading surfaces too — heal them like the canon
  const _healDeep=o=>{if(!o)return o;for(const k in o){const v=o[k];
    if(typeof v==="string")o[k]=_healGrc(v);
    else if(v&&typeof v==="object")_healDeep(v);}return o;};
  _healDeep(vtx);_healDeep(pggap);
  const doc=new DOMParser().parseFromString(xml,"application/xml");
  if(doc.querySelector("parsererror"))throw new Error("canon parse");
  frTurnSentinels(doc);
  // Preserve old links when a verified plate is moved to its owning work.
  {const oldPage=frReaderBlockReference(location.hash)?.page||new URLSearchParams(location.search).get('p');
    const _rel=[...doc.querySelectorAll('ref[type="relocated-opening"]')];
    const move=_rel.find(el=>el.getAttribute('n')===String(oldPage))||_rel.find(el=>el.getAttribute('n')==='*');
    const target=(move?.getAttribute('target')||'').match(/^(pg-\d+)#(\d+)$/);
    if(target&&target[1]!==ws){const url=new URL(location.href);url.searchParams.set('w',target[1]);url.searchParams.delete('ws');url.searchParams.set('p',target[2]);url.hash='b'+target[2]+'-0';location.replace(url);return new Promise(()=>{});}}

  // PAGES FILED UNDER THE WRONG WORK, AND LATIN PLATES THAT BREAK ELSEWHERE (reader tickets 2026-10-19: pg-119 ended with the
  // Pedagogue's title page, pg-3834's English outran its Latin). The decisions and node moves live in pg-canon-heal.js; this is the
  // only place that knows the volume spine and can fetch a neighbour. Every failure leaves the canon as printed.
  if(window.FRPgCanonHeal){try{
    const H=window.FRPgCanonHeal,pbs0=H.primaryPbs(doc),_vol0=(()=>{const e=[...doc.querySelectorAll("idno")].find(x=>x.getAttribute("type")==="PG-volume");return e?e.textContent.trim():"";})();
    if(_vol0&&H.mayNeedSpine(pbs0)){
      const spine=await fetch(BLOB+"/v1/pgvol/"+_vol0+".json"+pgVersion).then(r=>r.ok?r.json():null).catch(()=>null),works=(spine&&spine.works)||[],at=works.findIndex(w=>String(w.id)===String(id));
      const other=async oid=>{const x=await fetch(BLOB+"/v1/tei/pg/"+oid+".xml"+pgVersion).then(r=>r.ok?r.text():null).catch(()=>null);
        const d=x&&new DOMParser().parseFromString(x,"application/xml");return d&&!d.querySelector("parsererror")?d:null;};
      if(at>=0){
        const claim=H.frontMatterClaim(pbs0,works[at-1]),cand=H.trailingForeign(pbs0,works[at+1]);
        // ONE hand-over seen from both sides: the donor's trailing pages (cand.from, at most cand.count of them) are what the owner
        // takes and what the donor gives up, and neither acts until the other's scans agree
        if(claim){const dd=await other(claim.donor),dc=dd&&H.trailingForeign(H.primaryPbs(dd),works[at]);
          if(dc&&H.confirmDonor(dc,pbs0)&&H.giveFront(doc,H.takeFront(dd,dc.from,dc.count,H.handOverTo(pbs0)))){
            // the donor's per-column sidecars for the handed-over pages come with them
            const fill=async(kind,o)=>{const sc=o&&typeof o==="object"?await fetch(BLOB+"/v1/"+kind+"/"+claim.donor+".json"+pgVersion).then(r=>r.ok?r.json():null).catch(()=>null):null;
              if(sc)for(const k of Object.keys(sc))if(Number(k)>=dc.from&&Number(k)<=H.handOverTo(pbs0)&&!(k in o))o[k]=sc[k];};
            await Promise.all([fill("pgen",pgen),fill("pgvtx",vtx)]);}}
        if(cand){const nd=await other(cand.nextId);
          if(nd&&H.confirmDonor(cand,H.primaryPbs(nd))){
            // an older link to the title page's column belongs to the work that now holds it
            const ref=frReaderBlockReference(location.hash)?.page||new URLSearchParams(location.search).get('p');
            if(ref&&Number(ref)>=cand.from){const url=new URL(location.href);url.searchParams.set('w','pg-'+cand.nextId);url.searchParams.delete('ws');url.searchParams.set('p',ref);url.hash='b'+ref+'-0';location.replace(url);return new Promise(()=>{});}
            H.takeFront(doc,cand.from,cand.count);   // the donor gives up its whole tail; the owner took only the columns before its own first page
            // the per-column sidecars (English top-up, transcription, boundary text) keep the column the canon no longer holds
            for(const o of [pgen,vtx,pggap])if(o&&typeof o==="object")for(const k of Object.keys(o))if(Number(k)>=cand.from)delete o[k];}}
      }
    }
    // the Latin version on plates of its own: re-cut the one paragraph that crosses each page seam (parallel view only; the Latin
    // view keeps the plate's own breaks)
    if(["","grcla"].includes(window.__srcOverride||new URLSearchParams(location.search).get("src")||""))H.rebalanceSeams(doc);
  }catch(e){window.__pgHealErr=String(e&&e.stack||e).slice(0,300);}}
  // CANON TEXT HEAL (owner 2026-08-27 screenshots): line-break hyphens kept inside Greek
  // words (ὕαπι-ζόμενοι) — Greek never hyphenates internally, join them; plus the
  // Migne-OCR garble chars ({ } ¡) that are never legitimate in the canon.
  try{const w=doc.createTreeWalker(doc.documentElement,NodeFilter.SHOW_TEXT);let nd;
    const GR="[\u0370-\u03FF\u1F00-\u1FFF]";
    const reG=new RegExp("("+GR+")-\\s?(?="+GR+")","g");
    while((nd=w.nextNode())){const t=nd.nodeValue;
      if(!t||t.length<3)continue;
      let s2=t.replace(reG,"$1").replace(/\u00A1/g,"i").replace(/[{}]/g,"")
        // double-escaped entities leak as literals (owner 2026-09-01, po-170 "d&#x27;un")
        .replace(/&#x27;|&#039;|&apos;/g,"'").replace(/&quot;/g,'"')
        .replace(/&#xe9;/gi,"\u00E9").replace(/&amp;(?=[a-z#])/g,"&");
      if(s2!==t)nd.nodeValue=s2;}}catch(e){}
  const gt=sel=>{const e=doc.querySelector(sel);return e?e.textContent.replace(/\s+/g," ").trim():"";};
  const auEl=doc.querySelector("titleStmt > author");
  let author="",author_gr="";
  if(auEl){author_gr=(auEl.querySelector("persName")||{textContent:""}).textContent.trim();
    author=(auEl.childNodes[0]&&auEl.childNodes[0].textContent||auEl.textContent).replace(/\s+/g," ").trim();}
  const title=gt("titleStmt > title")||("PG "+id);
  const vol=(()=>{const e=[...doc.querySelectorAll("idno")].find(x=>x.getAttribute("type")==="PG-volume");return e?e.textContent.trim():"";})();
  const _srcParam=window.__srcOverride||new URLSearchParams(location.search).get("src");
  // GREEK · LATIN BY DEFAULT (owner 2026-09-30 "default readers to greek+latin"): a PG work opens in the Migne parallel -- the Greek
  // with its Latin beneath, per opening -- unless the link names a view (?src=). The Latin-dominant rules below still apply.
  let src=_srcParam||"grcla";
  // MOSTLY-LATIN WORKS DEFAULT TO THE PAGE TRANSCRIPTION (owner 2026-08-18 'for works that
  // are mostly latin with some greek this division by lane is very bad'): when the reading
  // body is Latin-dominant, the split lanes serve Greek fragments out of context — the
  // whole-page vtx (both columns as printed) is the faithful reading surface. Explicit
  // ?src= always wins.
  if(!_srcParam&&doc.querySelector('div[type="diplomatic"]')){
    let _lat=0,_grc=0;
    (function _cnt(node){for(const ch of node.children){
      const ty=ch.getAttribute?ch.getAttribute("type"):null;
      if(ch.localName==="div"&&!window.FRMigneNavigation.isReadingDivision(ty))continue;
      if(ch.localName==="p"){const t=ch.textContent;
        _lat+=(t.match(/[A-Za-z]/g)||[]).length;_grc+=(t.match(/[Ͱ-Ͽἀ-῿]/g)||[]).length;}
      else if(ch.localName==="div")_cnt(ch);}})(doc.querySelector("body")||doc.documentElement);
    if(_lat+_grc>2000&&_lat>(_lat+_grc)*0.6){
      // LATIN-ONLY WORKS READ IN THE PARALLEL VIEW (owner 2026-09-16 'fix the residue', after PG 78 col. 61): when the canon carries Latin
      // and no Greek column anywhere — a Latin dissertation, a preface, a set of editor's notes — the parallel path now lays the site's
      // paragraphs beside their English column by column, so it is the faithful surface; the whole-page transcription stays the default
      // for a Latin-dominant work that still prints Greek columns (the 2026-08-18 rule).
      let _latinOnly=false;
      try{const _co=Object.values(window.FRPgParallel.canonicalOpenings(doc));_latinOnly=_co.length>0&&_co.some(o=>o.la)&&!_co.some(o=>o.grc);}catch(e){}
      if(_latinOnly){src="grcla";window.__pgLatinOnly=true;}else src="ocr";
    }
  }
  // A LATIN-ONLY WORK under the new default reads as "Latin", as the parallel path already labels it when the transcription rule above
  // chose it (a Petau dissertation in PG 19 has Latin columns and no Greek one).
  if(!_srcParam&&src==="grcla"&&!window.__pgLatinOnly){try{const _co=Object.values(window.FRPgParallel.canonicalOpenings(doc));
    if(_co.length>0&&_co.some(o=>o.la)&&!_co.some(o=>o.grc))window.__pgLatinOnly=true;}catch(e){}}
  // The opening can be Latin even in a predominantly Greek work. Inspect only
  // its first original-language column, never the translation or catalogue head.
  // Explicit source choices and the existing whole-page transcription default win.
  if(!_srcParam&&src==='grc'&&window.FRMigneNavigation?.sourceForOpening){
    let firstColumn=null,finished=false;const opening=[];
    const visit=node=>{for(const child of node.children){
      if(finished)return;const type=child.getAttribute?.('type'),tag=child.localName;
      if(tag==='div'&&(!window.FRMigneNavigation.isReadingDivision(type)||type==='contents'))continue;
      if(tag==='pb'||tag==='milestone'&&child.getAttribute('unit')==='column'){
        const n=child.getAttribute('n');if(!/^\d+$/.test(n||''))continue;
        if(firstColumn==null)firstColumn=n;else if(n!==firstColumn&&opening.length){finished=true;return;}
      }else if(tag==='p'&&child.getAttribute('xml:lang')!=='en'){const text=child.textContent.trim();if(text)opening.push(text);}
      else if(tag==='div')visit(child);
    }};
    const body=doc.querySelector('body');if(body)visit(body);
    // A GREEK WORK STAYS IN THE GREEK VIEW (owner 2026-09-22 "good to deploy for the public"; pg-3328 opens with a Latin page, so the
    // whole of De sacerdotio opened in the Latin view and every Greek page -- col. 843 on -- showed English beside an empty lane).
    // The Greek view keeps a Latin page's own text and fills an empty page from its plate; the first opening decides only when the
    // work's reading text is under 30% Greek.
    let _g0=0,_l0=0;
    (function _cnt0(node){for(const ch of node.children){const ty=ch.getAttribute?ch.getAttribute("type"):null;
      if(ch.localName==="div"&&!window.FRMigneNavigation.isReadingDivision(ty))continue;
      if(ch.localName==="p"){const t=ch.textContent;_l0+=(t.match(/[A-Za-z]/g)||[]).length;_g0+=(t.match(/[\u0370-\u03ff\u1f00-\u1fff]/g)||[]).length;}
      else if(ch.localName==="div")_cnt0(ch);}})(doc.querySelector("body")||doc.documentElement);
    if(window.FRMigneNavigation.sourceForOpening(opening.join(' '))==='la'&&_g0<0.3*(_g0+_l0))src='la';
  }
  const mk=()=>{const d=document.implementation.createDocument(null,"TEI",null);
    const tx=d.createElement("text");d.documentElement.appendChild(tx);return [d,tx];};
  const [laD,laB]=mk(),[enD,enB]=mk();
  const seen=new Set();const pages=[];const struct=[];const facs={};let depth0=null;
  [...doc.querySelectorAll("pb[facs]")].forEach(pb=>{const n=+pb.getAttribute("n");
    if(n&&!facs[n])facs[n]=pb.getAttribute("facs");});
  // the translation witness repeats as ONE DIV PER SECTION (28 in pg-658) — read them ALL
  const enByCol={};
  // a short ALL-CAPS block is a printed division rubric (Menologion "OF THE SAME MONTH. /
  // THE THIRD DAY."), never a paragraph — sentinel it as a head at EVERY EN fill site,
  // canon translation and pgen sidecar alike (owner 2026-08-31 pg-2239)
  const _capsHead=t=>{const _c=String(t).replace(/\[[^\]]{1,10}\]/g,"").replace(/\s+/g," ").trim();
    const _lets=_c.replace(/[^A-Za-z]/g,"");
    return (_c.length>=6&&_c.length<=90&&_lets.length>=5&&_lets===_lets.toUpperCase())?_c:null;};
  // carve embedded rubrics — caps runs AND the sentence-case day form — out of a paragraph
  const _RXC=/(?:^|(?<=[.!?:\u00bb]))\s*((?:[A-Z][A-Z'\u2019.\-]*[.,]?\s+){1,8}[A-Z][A-Z'\u2019.\-]*\s*[.:])(?=\s+|$)/;
  const _DAYRX=/(?:^|(?<=[.!?:\u00bb]))\s*((?:On|Of|In)\s+the\s+same\s+(?:month|day)[.,]?(?:\s+(?:the\s+)?[A-Za-z-]{3,14}\s+day\.?)?)(?=\s+[A-Z\u201c"(]|$)/i;
  // a 3-6k-char English wall reads as badly as a Greek one (owner 2026-09-03 pg-16
  // append columns): group long prose into ~800-char paragraphs at sentence ends --
  // the same law the Greek lane already applies
  const _pushEn=(s2,bucket)=>{
    if(_tlen(s2)<=1600){bucket.push(s2);return;}
    let cur="";
    s2.split(/(?<=[.!?\u201d"]) +/).forEach(sn=>{
      if(cur&&_tlen(cur)+_tlen(sn)>800){bucket.push(cur);cur=sn;}
      else cur=cur?cur+" "+sn:sn;});
    if(cur)bucket.push(cur);};
  const _carveEn=(t,bucket)=>{
    let _rest=window.FRPgParallel.cleanEnglish(t),_guard=0;
    while(_rest&&_guard++<12){
      const m2=_rest.match(_RXC),cand2=m2&&_capsHead(m2[1]);
      const m3=_rest.match(_DAYRX);
      let mm=null,hd=null;
      if(m2&&cand2&&(!m3||m2.index<=m3.index)){mm=m2;hd=cand2;}
      else if(m3){mm=m3;hd=m3[1].replace(/\s+/g," ").trim();}
      if(!mm){_pushEn(_rest,bucket);break;}
      const pre=_rest.slice(0,mm.index).trim();
      if(pre)_pushEn(pre,bucket);
      bucket.push("\u0001H"+hd);
      _rest=_rest.slice(mm.index+mm[0].length).trim();
    }
    return bucket;};
  let _lastEnCol=0;
  // THE SITE SIDECAR WINS PER COLUMN (owner 2026-09-15, PG 78 col. 61 default view: 'PART THREE…' printed twice): a work that carries both
  // the old machine English and the site's column-keyed English showed both for the same column. Where the sidecar speaks for a column,
  // the machine lane's paragraphs for that column stay out of the English lane.
  // the English section heads the canon marks (rend="heading"), for the display pass (readingEditionPass: ENGLISH HEADINGS)
  window.__enHeadings=[...new Set([...doc.querySelectorAll('div[type="translation"] p[rend="heading"], div[type="translation"] hi[rend="heading"]')]
    .map(e=>e.textContent.replace(/\*/g,"").replace(/\s+/g," ").trim()).filter(t=>t.length>=4&&/[a-z]/.test(t)))];
  const _sidecarCols=new Set([...doc.querySelectorAll('div[type="translation"][resp="#site-sidecar"] p, div[type="translation"][resp="#site-sidecar"] head')].map(el=>{
    let n=+(el.getAttribute("n")||0);if(!n){const m=(el.getAttribute("corresp")||"").match(/-c(\d+)/);if(m)n=+m[1];}return n;}).filter(Boolean));
  // the translation's <head>s walk with its <p>s, in printed order (owner 2026-10-06, PG 148 col. 119: the Greek showed its title and
  // 'ΛΟΓΟΣ Α´', the Latin 'LIBER PRIMUS' and 'CAPUT PRIMUM', and the English began at 'I. As I often read' -- this walk read <p> only, so
  // every opening that falls back from the paragraph basis lost the English book, chapter and title heads)
  // A HEAD WITH ITS ARGUMENT (owner 10-06, PG 148 col. 119: 'CHAPTER ONE. The excellent duty of the historian ...' ran into the first
  // paragraph): Migne's chapter summary rides inside the English head as <hi rend="argument">, and the inline renderer makes a head only
  // of a marked run of 160 characters at most -- the head with its argument (~290) lost its marker and fused with the text. The entry
  // carries head and argument apart (\u0007); the renderers draw the head, then the argument as its own italic line, as the scan prints them.
  const _hdArg=(el,t)=>{const a=[...el.querySelectorAll('hi[rend="argument"]')];if(!a.length)return t;
    const c=el.cloneNode(true);c.querySelectorAll('hi[rend="argument"]').forEach(x=>x.remove());
    const h=c.textContent.replace(/\s+/g," ").trim(),g=a.map(x=>x.textContent).join(" ").replace(/\s+/g," ").trim();
    return h&&g?h+"\u0007"+g:t;};
  // MIGNE'S MARGIN "A" OR THE ARTICLE (owner 2026-11-09 "fix this", item 8 of Ian's list: Justin's Dialogue with Trypho, pg-105
  // col. 473, read "certain man, meeting me along with others, said" -- the paragraph's own "A" was taken for the letter Migne prints
  // beside the top of a column). The letter stands at a column's top, so a harvested column's English can open with it ("A who would
  // attempt to separate them?", pg-2083 col. 89): of the 1,243 column tops opening "A <word>" in the PG lanes, about 85% are the letter.
  // Further down a column an opening "A" is the article (about 2,900 paragraphs: "A certain bishop", "A few days later"), and it now
  // stays wherever an article can stand. A column's own opening "A" stays only before certain, few, great, man, woman, short or good:
  // as written after a finished sentence or a heading; as "a" after an unfinished one, the sentence the print carries over the turn
  // ("in the walks of the xystus a certain man"); never where the column before leaves a phrase open ("of the", "a horrible",
  // "Earth's", a hyphen) or a plural follows "certain" ("A certain matters" is the letter). Every other opening "A" goes, as
  // before. The judgement is made here, per paragraph, and applied only where flushCol writes the English out, so no pairing ever
  // sees it.
  const _oaKey=s=>String(s||"").replace(/\s+/g," ").trim().slice(0,64);
  const _frOpenA=new Map();
  const _OA_SAFE=new Set(["certain","few","great","man","woman","short","good"]);
  const _OA_OPEN=new Set("the a an this that these those his her its our their your my thy whose every each some any no same such other own of to in into on upon by for from with at as than".split(" "));
  const _frOpenAJudge=(t,prev,prevHead)=>{
    const m=/^A ([a-z][a-z'’-]*)(?:[\s,;:]+([a-z][a-z'’-]*))?/.exec(String(t||""));if(!m)return;
    const p=String(prev||"").replace(/\u000E[^\u000E\u000F]*\u000F/g,"").replace(/\s+$/,""),ws=p.toLowerCase().match(/[a-z'’]+/g)||[];
    const done=!!prevHead||!p||/[.!?…:;]["'”’)\]]*$/.test(p);
    const lw=ws[ws.length-1]||"",poss=/['’]s$/.test(lw)&&!/^(?:it|that|there|he|she|what|who|here|let|where)['’]s$/.test(lw);
    const open=!done&&(/[-‐]$/.test(p)||_OA_OPEN.has(lw)||poss||/^an?$/.test(ws[ws.length-2]||""));
    const plural=m[1]==="certain"&&!!m[2]&&/s$/.test(m[2])&&!/(?:ss|us|is)$/.test(m[2]);
    _frOpenA.set(_oaKey(t),_OA_SAFE.has(m[1])&&!open&&!plural?(done?"keep":"lower"):"drop");};
  let _oaN=0,_oaPrev="",_oaPrevHead=true;
  // a column's top is the first block of a new column number, or the first block after the lane's own column milestone (pg-2083 keys
  // the block after <milestone unit="column" n="97"/> to col. 95: "A shows himself mighty in wars?" is the letter of col. 97)
  const _oaTop=new Set();
  {let _f=true;doc.querySelectorAll('div[type="translation"] p, div[type="translation"] head, div[type="translation"] milestone[unit="column"], div[type="translation"] pb').forEach(x=>{
    if(x.localName==="milestone"||x.localName==="pb"){_f=true;return;}
    if(!x.textContent.trim())return;
    if(_f)_oaTop.add(x);_f=false;});}
  [...doc.querySelectorAll('div[type="translation"] p, div[type="translation"] head')].forEach(pp=>{
    let n=+(pp.getAttribute("n")||0);
    if(!n){const m=(pp.getAttribute("corresp")||"").match(/-c(\d+)/);if(m)n=+m[1];}
    if(!n)n=_lastEnCol;else _lastEnCol=n;   // unanchored p continues the previous column
    if(!n)return;
    if(_sidecarCols.size&&_sidecarCols.has(n)&&(pp.closest?pp.closest('div[type="translation"]'):null)?.getAttribute("resp")!=="#site-sidecar")return;
    const t=pp.textContent.replace(/\s+/g," ").trim();if(!t)return;
    // the first block of a column (a head counts: the paragraph after a column's heading is never the letter's place)
    {const _first=n!==_oaN||_oaTop.has(pp);_oaN=n;
     if(_first&&pp.localName==="p")_frOpenAJudge(t,_oaPrev,_oaPrevHead);
     _oaPrev=t;_oaPrevHead=pp.localName==="head"||!!_capsHead(t);}
    if(pp.localName==="head"){(enByCol[n]=enByCol[n]||[]).push("\u0001H"+_hdArg(pp,t));return;}
    // a whole-block caps line is a printed division head — 'HOMILY I' (no period, so the
    // embedded-rubric regex never fires) arrived as body text and the outline lost the
    // division (owner 2026-09-03 pg-16). Same law the pgen path already applies.
    {const _wh=_capsHead(t);
     if(_wh){(enByCol[n]=enByCol[n]||[]).push("\u0001H"+_wh);return;}}
    // the canon prints day-rubrics EMBEDDED mid-paragraph ("…rescued her from death. OF
    // THE SAME MONTH. THE THIRD DAY. The contest…") — carve every caps-run out as its own
    // head block so the aligner can never fuse a division into a paragraph
    _carveEn(t,enByCol[n]=enByCol[n]||[]);});
  // PRINTED ENGLISH PARAGRAPHS (owner 2026-09-15 'rich labelled inner text like the patrologia site'): the site-sidecar's own
  // <p>/<head> sequence per column, UNCARVED — the paragraph basis in alignOpening pairs these with the source paragraphs when the
  // counts agree; the carved enByCol stays the fallback for every other opening.
  const enParasByCol={};
  [...doc.querySelectorAll('div[type="translation"][resp="#site-sidecar"] p, div[type="translation"][resp="#site-sidecar"] head')].forEach(el=>{
    let n=+(el.getAttribute("n")||0);if(!n){const m=(el.getAttribute("corresp")||"").match(/-c(\d+)/);if(m)n=+m[1];}
    if(!n)return;const t=el.textContent.replace(/\s+/g," ").trim();if(!t)return;
    (enParasByCol[n]=enParasByCol[n]||[]).push(el.localName==="head"?"\u0001H"+_hdArg(el,t):t);});
  // MACHINE ENGLISH FILLS WHAT THE SIDECAR DOES NOT SPEAK FOR (2026-09-21, pg-48 col. 115, pg-2193 col. 31): a column whose only
  // English is the older #machine translation rendered an EMPTY English lane in the column and printed-paragraph bases, which pair
  // from this map alone. Its printed <p>s join the map, uncarved, with the carved lane's continuation rule and caps-head law.
  {let _lm=0;[...doc.querySelectorAll('div[type="translation"]:not([resp="#site-sidecar"]) p')].forEach(pp=>{
    let n=+(pp.getAttribute("n")||0);if(!n){const m=(pp.getAttribute("corresp")||"").match(/-c(\d+)/);if(m)n=+m[1];}
    if(!n)n=_lm;else _lm=n;if(!n||_sidecarCols.has(n))return;
    const t=pp.textContent.replace(/\s+/g," ").trim();if(!t)return;const _wh=_capsHead(t);
    (enParasByCol[n]=enParasByCol[n]||[]).push(_wh?"\u0001H"+_wh:t);});}
  // page spans (n -> next pb) for span-union of vtx and EN lanes
  window.__pgNotes=(()=>{try{const m={};let cur=null;const alt=new Set(["translation","secondary","diplomatic","witness","edition","contents"]);
  const walk=n=>{for(const ch of n.children||[]){if(ch.localName==="div"){if(alt.has(ch.getAttribute("type")||""))continue;walk(ch);continue;}
    if(ch.localName==="pb")cur=ch.getAttribute("n")||cur;else if(ch.localName==="note"&&cur&&(ch.getAttribute("place")||"foot")!=="margin"){(m[cur]||(m[cur]=[])).push((ch.textContent||"").replace(/\s+/g," ").trim());}}};
  walk(doc.querySelector("body")||doc.documentElement);return m;}catch(e){return {};}})();
  // THE ENGLISH OF MIGNE'S NOTES (owner 2026-10-01, pg-5: "The Greek text and the notes are mixed together"): a note's English travels in the
  // translation div as <note place="foot" n="col"> (runs/pg_notes_1001) -- never the English lane; it joins the folio's note band beside its
  // Latin. Keyed by column; the site sidecar speaks for a column where it carries notes there, else the machine translation.
  window.__pgEnNotes=(()=>{try{const side={},mach={};
    doc.querySelectorAll('div[type="translation"] note').forEach(nt=>{if((nt.getAttribute("place")||"foot")==="margin")return;
      const n=+(nt.getAttribute("n")||0),t=(nt.textContent||"").replace(/\s+/g," ").trim();if(!n||!t)return;
      const m=nt.closest('div[type="translation"]')?.getAttribute("resp")==="#site-sidecar"?side:mach;(m[n]||(m[n]=[])).push(t);});
    // a bare head ("VARIOUS NOTES") adds nothing to the band; where the sidecar dropped the printed numbers the machine English kept them,
    // and a numbered note is the one that can stand beside its Latin
    const _hd=t=>/^\W*(?:VARIOUS\s+NOTES|(?:THE\s+)?NOTES\s+OF\s+(?:VARIOUS|DIFFERENT|SEVERAL)\s+\w+|VARIORUM\s+NOT\S*)\W*$/i.test(t),
          _nn=a=>(a||[]).filter(t=>/^\s*\[?\(\d{1,3}\)/.test(t)).length;
    const out={};new Set([...Object.keys(side),...Object.keys(mach)]).forEach(k=>{const pick=(side[k]&&!(_nn(side[k])===0&&_nn(mach[k])>0))?side[k]:mach[k];
      out[k]=(pick||[]).filter(t=>!_hd(t));});return out;}catch(e){return {};}})();
const _canonOpenings=window.FRPgParallel.canonicalOpenings(doc),_printedColumns=window.FRPgParallel.printedColumns(doc);
  const _pgOwned=new Set(Object.keys(_canonOpenings).filter(k=>_canonOpenings[k].verified));
  // Roman-numbered preliminaries have their own scan and must not borrow ordinary column zones.
  const _pgFrontLabels=Object.fromEntries([...doc.querySelectorAll('pb[type="front-matter"][label]')].map(pb=>[pb.getAttribute("n"),pb.getAttribute("label")]));
  // Older links could name a following work's column while retaining this work's ID.
  // Resolve only a verified overrun into the immediately following catalogue work.
  if(_pgOwned.size){
    const reference=frReaderBlockReference(location.hash)?.page||new URLSearchParams(location.search).get('p');
    const lastColumn=Math.max(...[..._pgOwned].flatMap(k=>Object.keys(_canonOpenings[k].columns).map(Number)));
    if(reference&&Number(reference)>lastColumn){try{
      const spine=await fetch(BLOB+'/v1/pgvol/'+vol+'.json'+pgVersion).then(r=>r.ok?r.json():null);
      const next=window.FRPgParallel.nextWorkReference(spine?.works||[],id,reference,lastColumn);
      if(next){const url=new URL(location.href);url.searchParams.set('w','pg-'+next);url.searchParams.delete('ws');url.searchParams.set('p',reference);url.hash='b'+reference+'-0';location.replace(url);return new Promise(()=>{});}
    }catch(_){/* Keep the explicit link when a neighbouring work cannot be verified. */}}
  }
  const _bodyPage={};
  {let _bp=null;
   (function bt(node){for(const ch of node.children){
     const ty=ch.getAttribute?ch.getAttribute("type"):null;
     if(ch.localName==="div"&&!window.FRMigneNavigation.isReadingDivision(ty))continue;
     if(ch.localName==="pb"||(ch.localName==="milestone"&&ch.getAttribute("unit")==="column")){const nn=+ch.getAttribute("n");if(nn)_bp=nn;}
     else if(ch.localName==="p"&&_bp!=null){const t=ch.textContent.replace(/\s+/g," ").trim();
       if(t)_bodyPage[_bp]=(_bodyPage[_bp]?_bodyPage[_bp]+" ":"")+t;}
     else if(ch.localName==="div")bt(ch);}})(doc.querySelector("body")||doc.documentElement);}
  {window.__pgPbNext={};window.__enUsed=new Set();window.__vtxApplied=new Set();window.__vtxByCanon=undefined;window.__vtxDelta=undefined;
   const pbs=[];
   (function pw(node){for(const ch of node.children){
     const ty=ch.getAttribute?ch.getAttribute("type"):null;
     if(ch.localName==="div"&&!window.FRMigneNavigation.isReadingDivision(ty))continue;
     if(ch.localName==="pb"||(ch.localName==="milestone"&&ch.getAttribute("unit")==="column")){const nn=+ch.getAttribute("n");if(nn)pbs.push(nn);}
     else if(ch.localName==="div")pw(ch);}})(doc.querySelector("body")||doc.documentElement);
   for(let i=0;i<pbs.length;i++){if(window.__pgPbNext[pbs[i]]!==undefined)continue;
     let j=i+1;while(j<pbs.length&&pbs[j]===pbs[i])j++;
     window.__pgPbNext[pbs[i]]=j<pbs.length?pbs[j]:pbs[i]+2;}
   // PARITY-SHIFT EN (pg-1737 Cyril class, owner 2026-08-19 work-transition case): a few
   // volumes key the translation to the column AFTER the Greek it translates (verified on
   // 1737: EN[1191] 'Entirely so' = Greek[1190] 'Καὶ μάλα'). No structural signature
   // separates this class from the healthy 99.85% (tracking audit 2026-08-18), so the
   // correction is a CURATED per-work list — extend as verified reports arrive.
   {const SHIFT=new Set(["1737"]);
    if(SHIFT.has(String(id))){
      const ek=Object.keys(enByCol).map(Number).filter(Boolean).sort((a,b)=>a-b);
      const shifted={};
      ek.forEach(n=>{(shifted[n-1]=shifted[n-1]||[]).push(...enByCol[n]);});
      for(const k in enByCol)delete enByCol[k];
      Object.assign(enByCol,shifted);
    }}}
  // pgen top-up: columns the canon translation never covered take the sidecar English
  // (the sidecar's columns judge their opening "A" as the canon's do: MIGNE'S MARGIN "A" OR THE ARTICLE, above)
  let _pgenPrev="",_pgenPrevHead=true;
  if(pgen&&!_pgOwned.size)Object.keys(pgen).forEach(k=>{const n=+k;
    if(!n||(enByCol[n]&&enByCol[n].join("").length>120))return;
    // a '## ' line is the printed division heading (HOMILY III. On the firmament), not a
    // paragraph — mark it so the renderer sets a head and the outline can see it
    {const _out=[];let _first=true;
     String(pgen[k]).split(/\n\s*\n+/).forEach(t=>{t=t.trim();if(!t)return;
       const _isH=/^#{1,6}\s/.test(t)||!!_capsHead(t);
       if(_first&&!_isH)_frOpenAJudge(t.replace(/\s+/g," "),_pgenPrev,_pgenPrevHead);
       _first=false;_pgenPrev=t;_pgenPrevHead=_isH;
       if(/^#{1,6}\s/.test(t)){_out.push("\u0001H"+t.replace(/^#+\s*/,""));return;}
       const _ch=_capsHead(t);if(_ch){_out.push("\u0001H"+_ch);return;}
       _carveEn(t,_out);});
     enByCol[n]=_out;}});
  // SPREAD-FOLIO LAW (owner 2026-09-03 pg-1445 'HOMILY II … don't want the greek in the
  // middle'): the Chrysostom-commentary class keys BOTH its <pb>s and its English at the
  // opening's odd column — the milestone between two pbs is the SAME physical page.
  // Paginating per column guaranteed one page carrying all the opening's English against
  // half its Greek, then a page with Greek and none. When pbs step by 2 and the English
  // keys sit on the pbs, the even milestone continues the folio instead of opening one.
  window.__pgSpread=null;
  {const pbOnly=[];
   (function pspd(node){for(const ch of node.children){
     const ty=ch.getAttribute?ch.getAttribute("type"):null;
     if(ch.localName==="div"&&!window.FRMigneNavigation.isReadingDivision(ty))continue;
     if(ch.localName==="pb"){const nn=+ch.getAttribute("n");if(nn&&!pbOnly.includes(nn))pbOnly.push(nn);}
     else if(ch.localName==="div")pspd(ch);}})(doc.querySelector("body")||doc.documentElement);
   if(pbOnly.length>=5){
     let s2=0;for(let i=1;i<pbOnly.length;i++)if(pbOnly[i]-pbOnly[i-1]===2)s2++;
     const ek=Object.keys(enByCol).map(Number).filter(Boolean);
     const pset=new Set(pbOnly);
     const onPb=ek.length?ek.filter(n=>pset.has(n)).length/ek.length:0;
     if(s2>=(pbOnly.length-1)*0.8&&ek.length>=5&&onPb>=0.9){
       window.__pgSpread=pset;
       for(let i=0;i<pbOnly.length;i++)window.__pgPbNext[pbOnly[i]]=i+1<pbOnly.length?pbOnly[i+1]:pbOnly[i]+2;
     }
   }}
  // VTX GAP-FILL (owner 2026-08-17 'do we use the PG pageview for vtx to account for the
  // greek and latin'): columns whose English exists but whose Greek the work file never
  // carried are re-hydrated from the volume PAGEVIEW — the diplomatic vision transcription,
  // surfaces keyed by the opening's odd column, MainText_ColGreek zones. One fetch per
  // volume, cached for the session.
  const pgpvFill={};
  {
    // mixed-body detection: strip the witness divs, then script census
    {
      const bodyEl=doc.querySelector("body");
      if(bodyEl){
        const clone=bodyEl.cloneNode(true);
        clone.querySelectorAll('div[type="translation"],div[type="secondary"],div[type="diplomatic"],div[type="witness"],div[type="edition"]').forEach(d=>d.remove());
        const t=clone.textContent;
        const g=(t.match(/[\u0370-\u03ff\u1f00-\u1fff]/g)||[]).length;
        const l=(t.match(/[A-Za-z]/g)||[]).length;
        const ratio=l/Math.max(1,l+g);
        if(ratio<0.9&&g>1500){   // any Greek work: zones are the scan-true ALIGNMENT authority (spot-check 2026-08-17: pg-658 body offset, pg-105 site-numbering offset)
          _zoneReplace=ratio>=0.10;   // essentially-pure-Greek bodies keep their own text
          const _sc=await pgZoneSidecar(id);
          if(_sc&&_sc.zones&&Object.keys(_sc.zones).length){
            _pgZone={};
            for(const k in _sc.zones){
              _pgZone[+k]=_healGrc(String(_sc.zones[k])
                .replace(/^\d+\s+[^\u0370-\u03ff]{0,120}?(?=[\u0370-\u03ff])/,"")
                .replace(/\s+\d+\s*$/,""));
            }
          }else{
          const pvW0=[...doc.querySelectorAll("witness")].find(w=>w.getAttribute("xml:id")==="pageview");
          const pvUrl0=_pvR2(pvW0?((pvW0.textContent.match(/https?:\/\/\S+/)||[])[0]||null):null);
          if(pvUrl0){
            try{
              window.__pgpvCache=window.__pgpvCache||{};
              window.__pgpvCache[pvUrl0]=window.__pgpvCache[pvUrl0]||fetch(pvUrl0).then(r=>r.ok?r.text():null).catch(()=>null);
              const pvXml=await window.__pgpvCache[pvUrl0];
              if(pvXml){
                const pv=new DOMParser().parseFromString(pvXml,"application/xml");
                _pgZone={};
                [...pv.querySelectorAll("surface")].forEach(sf=>{
                  const n=+sf.getAttribute("n");if(!n)return;
                  const grc=[...sf.querySelectorAll("zone")]
                    .filter(z=>(z.getAttribute("type")||"").includes("ColGreek"))
                    .map(z=>z.textContent.replace(/\s+/g," ").trim()).join(" ").trim();
                  if(grc)_pgZone[n]=_healGrc(grc
                    .replace(/^\d+\s+[^\u0370-\u03ff]{0,120}?(?=[\u0370-\u03ff])/,"")   // strip the runhead
                    .replace(/\s+\d+\s*$/,""));
                });
              }
            }catch(e){_pgZone=null;}
          }}
        }
      }
    }
    const bodyCols=new Set();
    [...doc.querySelectorAll("body pb, body milestone")].forEach(x=>{
      if(x.closest&&x.closest('div[type="translation"],div[type="secondary"],div[type="diplomatic"],div[type="witness"],div[type="edition"]'))return;
      const n=+x.getAttribute("n");if(n)bodyCols.add(n);});
    const gaps=Object.keys(enByCol).map(Number).filter(n=>!bodyCols.has(n)).sort((a,b)=>a-b);
    const pvW=[...doc.querySelectorAll("witness")].find(w=>w.getAttribute("xml:id")==="pageview");
    const pvUrl=_pvR2(pvW?((pvW.textContent.match(/https?:\/\/\S+/)||[])[0]||null):null);
    let gapsLeft=gaps;
    if(gaps.length&&_pgZone){
      gapsLeft=[];
      gaps.forEach(g=>{const z=_pgZone[g];
        if(z&&z.length>80)pgpvFill[g]=z;else gapsLeft.push(g);});
    }
    if(gapsLeft.length&&pvUrl){
      try{
        window.__pgpvCache=window.__pgpvCache||{};
        window.__pgpvCache[pvUrl]=window.__pgpvCache[pvUrl]||fetch(pvUrl).then(r=>r.ok?r.text():null).catch(()=>null);
        const pvXml=await window.__pgpvCache[pvUrl];
        if(pvXml){
          const pv=new DOMParser().parseFromString(pvXml,"application/xml");
          const surfs=[...pv.querySelectorAll("surface")].map(sf=>({n:+sf.getAttribute("n"),
            grc:[...sf.querySelectorAll("zone")].filter(z=>(z.getAttribute("type")||"").includes("ColGreek"))
              .map(z=>z.textContent.replace(/\s+/g," ").trim()).join(" ")})).filter(x=>x.n&&x.grc).sort((a,b)=>a.n-b.n);
          const usedSurf=new Set();
          gapsLeft.forEach(g=>{
            let best=null;for(const sf of surfs){if(sf.n<=g)best=sf;else break;}
            if(best&&!usedSurf.has(best.n)){usedSurf.add(best.n);
              pgpvFill[g]=best.grc.replace(/^\d+\s+[^\u0370-\u03ff]*?(?=[\u0370-\u03ff])/,"");}
          });
        }
      }catch(e){window.__pgDbgErr=String(e).slice(0,120);}
    }
    window.__pgDbg={gaps:gaps.length,bodyCols:bodyCols.size,enCols:Object.keys(enByCol).length,
      pvUrl:!!pvUrl,fill:Object.keys(pgpvFill).length};
  }
  let _colLa=[],_colEn=[];
  // A PAGE LAID FROM ITS SOURCE STAYS LAID (report 2026-11-18, pg-3102 ?src=grc: 27,492 Greek letters against the site's 20,981):
  // when addPb lays a page from the opening's Greek, its zone, the site vtx or the gap sidecar, _colLa._zoned tells the walk to skip
  // the canon's own <p>s. A <head> in the middle of that page flushes, and the fresh _colLa forgot the flag, so every paragraph after
  // the head was carved a second time with no English beside it (Gregory Nazianzen Or. 22 cols. 1131, 1139, 1143, 1147; Gregory of
  // Nyssa pg-578 col. 187). The page remembers it was laid until the next page opens.
  let _pageZoned=false;
  let _pvFill=null;   // page -> paragraphs for pages whose reading lanes carry no text (A PAGE WITH NO SOURCE TEXT, built before the walk)
  // READING-SURFACE TIDY (owner 2026-08-18 'page transcription good + read cleanly'):
  // join line-break hyphens (the facsimile shows the break; the reading text joins the
  // word — standard editorial practice), strip Migne margin letters and OCR bullets,
  // close space-before-punctuation. Display-only — the canon text is untouched.
  const _tidy=t=>{if(!t)return t;
    for(let i=0;i<2;i++)t=t.replace(/([\u0370-\u03ff\u1f00-\u1fff])-\s+([\u0370-\u03ff\u1f00-\u1fff])/g,"$1$2");
    t=t.replace(/([a-zæœ])-\s+([a-zæœ])/g,"$1$2");
    t=t.replace(/([\u0370-\u03ff\u1f00-\u1fff][\s.,;·]+)[A-Fa-f]\s+(?=[\u0370-\u03ff\u1f00-\u1fff])/g,"$1");
    t=t.replace(/\s*[\u2022\ufffd]+\s*/g," ");
    t=t.replace(/\bDigitized\s+by\s+Google\b/gi," ").replace(/\bOriginal\s+from\b[\sA-Z]{0,40}/g," ");   // scanner watermarks (owner 2026-08-27 pg-557)
    t=t.replace(/\s+([.,;·:!?\u00bb)])/g,"$1");
    return t.replace(/\s{2,}/g," ").trim();};
  // RUN-TOGETHER PRINTED HEADS + LONG ARGUMENTA (owner 2026-08-27 pg-419 'CLASS FIRST
  // EPISTLE I *Basil feigns…*'): Migne's translation runs epistle heads and italic
  // argumenta INSIDE the paragraph text — no <head> exists to fix. Sentinel them here
  // (\u0002…\u0003 = block head, \u0004…\u0005 = italic; inl() renders both). Display-only,
  // the canon is untouched. Anchored to block start / sentence end / a preceding caps
  // word so prose mentions ("in his letter…") never match.
  const _MKRE=/(^|[.!?\u00bb\u201d\u2026]\s+|[A-Z\u00c6\u0152]{2,}[.,]?\s+)((?:CLASS(?:IS|E)?\s+[A-Z]+\.?\s+)?)((?:EPISTLE|LETTER|EPISTOLA|HOMILY|HOMILIA|ORATIONS?|ORATIO|SERMONS?|SERMO|BOOK|LIBER|CHAPTER|CAPUT|CANON|PSALMUS|PSALM|CARMEN|QUAESTIO|QUESTION)\s+(?:[IVXLCD]+|\d+)[.\u2019']{0,2})(?=\s)/g;
  const _mk=t=>{if(!t)return t;
    t=t.replace(_MKRE,(m,pre,cls,ep)=>pre+(cls?"\u0002"+cls.trim()+"\u0003":"")+"\u0002"+ep+"\u0003 ");
    return t.replace(/\*([^*\n]{2,600}?)\*/g,"\u0004$1\u0005");};
  // A BLOCK'S OPENING LETTER (MIGNE'S MARGIN "A" OR THE ARTICLE, above; owner 2026-11-09, pg-105 col. 473): B to F before a lowercase
  // word are cue letters and go, as before. "A" goes where an article cannot stand -- before a pronoun, a preposition, a conjunction, a
  // verb form or a relative ("A its punishment", pg-1445; "A which God the Father approved", pg-2434 col. 1413), the words
  // pg-parallel.js's dropGutterLetters already reads so, and a few more -- and at a column's top as judged above; elsewhere it is the
  // article and stays ("A certain bishop", "A few days later").
  const _OA_NOT=new Set("who whom whose which what shall should would could might must all both such even having regarding himself herself itself themselves thee thou ye there here how why let indeed however already now only perhaps again always one many".split(" "));
  const _frNoArticle=w=>{w=String(w||"").toLowerCase();return _OA_NOT.has(w)||window.FRPgParallel.dropGutterLetters(`A ${w}`)!==`A ${w}`;};
  const _frLeadA=(e,l,w,m)=>{if(l!=="A")return "";const d=_frOpenA.get(_oaKey(e));return d==="lower"?"a ":(d==="drop"||_frNoArticle(w))?"":m;};
  const flushCol=()=>{
    if(_colLa._zoned)_pageZoned=true;   // laid by its source (see _pageZoned); a later fill in this flush does not count
    // A PAGE WITH NO SOURCE TEXT (owner 2026-09-22, pg-1924 page 27, Greek view: the English of Fabricius' Notitia beside an empty
    // lane; 666 pages in 151 works on the live canon carry English and no source text). The page reads its own scan: _pvFill holds its
    // canon opening's Greek, else its pageview Greek zone when column-sized, else its canon (secondary) Latin, else its pageview Latin
    // zone. Only a page with no text of its own at flush time is filled; the choke-point carve below paragraphs the Greek.
    if(_pvFill&&pages.length&&!_colLa.some(t=>String(t||"").replace(/[^A-Za-z\u0370-\u03ff\u1f00-\u1fff]/g,"").length>=20)){
      const _fp=_pvFill[pages[pages.length-1]];
      if(_fp&&_fp.length&&_colEn.join(" ").replace(/\u000E[^\u000E\u000F]*\u000F/g,"").length>=120){_colLa.length=0;_fp.forEach(t=>_colLa.push(t));_colLa._zoned=true;_colLa._prune=false;}}
    // CHOKE-POINT CARVE (owner 2026-09-03 PG audit): a dozen builders feed _colLa (canon
    // walk, zones, vtx, pggap, pageview, grcla) and several push whole columns raw — the
    // walls and fused running-titles land here regardless of path. Carve once, for the
    // Greek reading lane only: paired greek\u0006latin blocks and non-Greek witnesses
    // pass through verbatim.
    if(src==="grc"&&_colLa.length&&!_colLa._carved){
      const _out=[];
      const _hd=_colLa._heads;
      _colLa.forEach(x=>{
        if(typeof x!=="string"||x.indexOf("\u0006")>=0||!/[\u0370-\u03ff\u1f00-\u1fff]/.test(x)||(_hd&&_hd.has(x))){_out.push(x);return;}
        _carveGr(x,_out);});
      // the LONG leading caps-run is the printed running title — page furniture the EN
      // lane already demotes to the folio head; drop it so the letter-address rubric is
      // the one Greek head and the section aligner pairs it with the EN head 1:1
      // (a leading head the walk put ahead of the page's text is the work's printed title, which the English opens with a head to
      // face: it is not the running title this drops)
      if(_out.length>1&&!(_hd&&_hd.has(_out[0]))){
        const f0=String(_out[0]||"");
        const gcaps=f0.replace(/[^\u0370-\u03FF\u1F00-\u1FFF]/g,"");
        if(gcaps.length>=30&&gcaps===gcaps.toUpperCase())_out.shift();
      }
      const _pr=_colLa._prune,_zn2=_colLa._zoned;
      _colLa=_out;_colLa._prune=_pr;_colLa._zoned=_zn2;_colLa._carved=true;
    }
    let src2=_colLa;
    if(_colLa._prune&&!_colLa._zoned){
      // page had no ColGreek zone in a mixed work — whole-cell Latin bleed pruned
      src2=_colLa.filter(t=>{const g2=(t.match(/[\u0370-\u03ff\u1f00-\u1fff]/g)||[]).length;
        const l2=(t.match(/[A-Za-z]/g)||[]).length;
        return !(t.length>60&&l2>3*g2);});
      // A PRUNE THAT EMPTIES THE PAGE IS NO PRUNE (owner 2026-09-22, pg-2193 page 33, Allatius' Latin diatriba: every paragraph was
      // pruned as bleed and the Greek view set the English beside an empty lane). With no Greek zone and no Greek left, the Latin is
      // the page's own text, not a facing column's bleed.
      if(!src2.some(t=>String(t||"").replace(/[^A-Za-z\u0370-\u03ff\u1f00-\u1fff]/g,"").length>=20))src2=_colLa;
      // A PAGE WITHOUT A GREEK COLUMN KEEPS ITS LATIN (owner 2026-09-22, pg-2175 col. 71, the Latin 'Ex adversariis Leichianis'
      // front matter): the bleed prune is for a Greek page carrying its facing column's Latin; a page whose Greek is a crumb
      // (< 200 letters) has no Greek column, and its Latin is the page's own text.
      else if(_colLa.reduce((n,t)=>n+(String(t||"").match(/[\u0370-\u03ff\u1f00-\u1fff]/g)||[]).length,0)<200)src2=_colLa;
    }
    // SEGMENT AT THE PRINTED RUBRICS (owner 2026-08-31 pg-2239): the aligner re-chunks by
    // sentences, which FUSED day-rubrics into paragraphs. Both lanes now split at their
    // rubric markers (EN: \u0001H sentinels; LA: short caps runs) — when the counts agree,
    // each day/section aligns on its own and a boundary can never fuse across.
    const _enM=_colEn.map(x=>typeof x==="string"&&x.charCodeAt(0)!==1?_mk(x):x);
    const _isLaRub=t=>{const c=String(t).trim();const lets=c.replace(/[^A-Za-z]/g,"");
      if(c.length>=6&&c.length<=90&&lets.length>=5&&lets===lets.toUpperCase())return true;
      // GREEK rubrics too (2026-09-03): the choke-point carver emits caps-run rows
      // (running titles, letter addresses) — A-Za-z stripping scored them zero and the
      // aligner re-fused them into the walls it was meant to prevent
      const gl=c.replace(/[^\u0370-\u03FF\u1F00-\u1FFF]/g,"");
      return c.length>=6&&c.length<=160&&gl.length>=6&&gl===gl.toUpperCase();};
    // LOPSIDED PAIRS ARE NO PAIRS (owner 2026-09-22, pg-1924 page 27, Latin view: the sentence stretch cut the page's Latin into 18
    // pieces of equal length for 18 catalogue entries of 18 to 2,200 letters -- 'Ejus concio in quadragesima...' faced 'Syri. VII,
    // p. 292.' with a gap under every English line). When a quarter of the stretched rows are lopsided (one cell over four times the
    // other), the stretch paired nothing: each lane keeps its own paragraphs and they flow as two independent columns -- the Greek ·
    // Latin view's unpaired-flow rendering (rows marked flow, equal block counts kept, the row builder stacks them).
    const _pairOrFlow=(laArr,enArr)=>{
      const pr=_alignPair(laArr,enArr),_t=x=>String(x||"").replace(/\u00A0/g," ").trim();
      const both=pr.filter(([l,e])=>_t(l)&&_t(e));
      const bad=both.filter(([l,e])=>{const a=_tlen(_t(l)),b=_tlen(_t(e));return Math.max(a,b)>=240&&Math.max(a,b)>4*Math.min(a,b);}).length;
      if(both.length<3||bad<Math.max(2,both.length/4))return pr;
      const L=laArr.map(_t).filter(Boolean).flatMap(x=>x.length>900?_chunkText(x,700):[x]),E=enArr.map(_t).filter(Boolean),out=[];
      for(let i=0;i<Math.max(L.length,E.length);i++){const p=[L[i]||"",E[i]||""];p.flow=true;out.push(p);}
      return out;};
    let _pairs;
    if(_colLa._aligned){_pairs=_colLa.map((text,i)=>[text,_colEn[i]||" "]);}
    else {
      const sE=[[]],hE=[null];
      _enM.forEach(x=>{if(typeof x==="string"&&x.charCodeAt(0)===1){hE.push(x);sE.push([]);}else sE[sE.length-1].push(x);});
      const sL=[[]],hL=[null];
      src2.forEach(t=>{if(_isLaRub(t)&&sL.length<hE.length){hL.push(t);sL.push([]);}else sL[sL.length-1].push(t);});
      if(hE.length>1&&hL.length===hE.length){
        _pairs=[];
        for(let i=0;i<sE.length;i++){
          if(i>0)_pairs.push([hL[i],hE[i]]);   // the head pair rides through to the head branch below
          _pairs.push(..._pairOrFlow(sL[i],sE[i]));
        }
      }else if(hE.length>1){
        // the LA lane has no matching caps rubric (p.189's "Die tertia" prints lowercase):
        // keep the EN heads anyway and hand each EN segment a proportional sentence-slice
        // of the Latin — the head can never fuse back into a paragraph
        const sents=_splitSents(src2.join(" ").trim());
        const totE=sE.reduce((a2,seg)=>a2+seg.join(" ").replace(/\u000E[^\u000E\u000F]*\u000F/g,"").length,0)||1;
        _pairs=[];let si=0;
        for(let i=0;i<sE.length;i++){
          const isLast=i===sE.length-1;
          const share=Math.round(sents.length*(sE[i].join(" ").replace(/\u000E[^\u000E\u000F]*\u000F/g,"").length/totE));
          const take=isLast?sents.slice(si):sents.slice(si,si+Math.max(share,0));
          si+=take.length;
          if(i>0)_pairs.push(["\u00A0",hE[i]]);
          const laSeg=take.join(" ").trim();
          if(laSeg||sE[i].length)_pairs.push(..._pairOrFlow(laSeg?[laSeg]:[],sE[i]));
        }
      }else _pairs=_pairOrFlow(src2,_enM.map(x=>(typeof x==="string"&&x.charCodeAt(0)===1)?x.slice(2):x));
    }
    _pairs.forEach(([l,e],_pi)=>{const _fl=_colLa._flow||!!_pairs[_pi].flow;
      // A DIVISION HEADING IS A HEADING, not a paragraph (owner 2026-08-20: "make sure
      // inline headers etc for pg are good"). The English sidecar marks the printed heads
      // — HOMILY III. On the firmament — and rendering them as body text left the reading
      // lane with no divisions at all and nothing for the outline to hang on.
      if(typeof e==="string"&&e.charCodeAt(0)===1&&e[1]==="H"){
        const _hp=e.slice(2).split("\u0007"),ht=_hp[0].trim(),harg=(_hp[1]||"").trim();
        if(ht){
          // the structural div-head ('Homilia II') is a catalogue label parked at the pb \u2014
          // the PRINTED head is the true boundary (mid-page, after the previous homily's
          // tail). When both announce the same division the printed pair wins; the echo
          // (same trailing numeral, both lanes, within the last few rows) goes.
          const _hnum=s=>{const m=String(s).toUpperCase().match(/\b([IVXLCDM]+|\d+)\b(?=[.\s]*$)/);return m?m[1]:null;};
          const hn=_hnum(ht);
          if(hn){
            const _tailH=B=>{const els=[...B.children];
              for(let i=els.length-1;i>=0&&i>=els.length-14;i--)
                if(els[i].localName==="head"&&_hnum(els[i].textContent)===hn)return els[i];
              return null;};
            const eh=_tailH(enB),lh=_tailH(laB);
            if(eh&&lh){enB.removeChild(eh);laB.removeChild(lh);
              for(let i=struct.length-1;i>=Math.max(0,struct.length-6);i--)
                if(_hnum(struct[i].title)===hn){struct.splice(i,1);break;}}
          }
          const h1=enD.createElement("head");h1.textContent=ht;enB.appendChild(h1);
          const h2=laD.createElement("head");h2.textContent=_tidy(l)||"\u00A0";laB.appendChild(h2);
          if(harg){const ea=enD.createElement("p");ea.textContent="\u0004"+harg+"\u0005";enB.appendChild(ea);   // the argument, its own italic row
            const la0=laD.createElement("p");la0.textContent="\u00A0";laB.appendChild(la0);}
          struct.push({title:ht.slice(0,140),page:pages.length?pages[pages.length-1]:1,depth:2});
          return;}
      }
      // equal block counts per page, ALWAYS — an empty side gets a placeholder cell
      // (renders as a quiet solo row, never a page-collapsing mismatch)
      // punctuation-only residue (a lone '.' after a watermark strip) is not a row
      if(!(String(l||"").replace(/[^A-Za-z0-9\u0370-\u1FFF]/g,""))&&!(String(e||"").replace(/[^A-Za-z0-9\u0370-\u1FFF]/g,"")))return;
      const el2=laD.createElement("p");el2.textContent=_mk(_tidy(l))||"\u00A0";if(_fl)el2.setAttribute("rend","flow");laB.appendChild(el2);
      // harvest residue is not reading text (owner 2026-09-03 pg-1445): the site EN pages
      // carry '[alt-version omitted]' markers and bare apparatus cue letters ('A its
      // punishment', 'therefore: B *But you shall\u2026', 'shown A For by the fire') \u2014 strip
      // the marker always, a lone A\u2013F only in cue positions (after :;, before a function
      // word, or block-initial before lowercase) so the article 'A Christian' survives
      // (2026-11-09, owner "fix this", pg-105 col. 473 "certain man, meeting me": block-initial before lowercase, "A" goes only where
      // no article can stand or where a column's top was judged the letter -- A BLOCK'S OPENING LETTER, above)
      const e2=enD.createElement("p");e2.textContent=(e?_mk(e.replace(/\bDigitized\s+by\s+Google\b/gi," ").replace(/\s*\[alt-version omitted\]\s*/g," ").replace(/(^|[a-z][;:] )[A-F] (?=[A-Z\u201c"*])/g,"$1").replace(/([a-z][.,;:] )[A-F] (?=\u0004)/g,"$1").replace(/^([A-F]) (?=([a-z][a-z'\u2019-]*)|\u0004)/,(m,l,w)=>w?_frLeadA(e,l,w,m):"").replace(/\b[A-F] (?=\u0004?(?:For|But|And|When|Then|Thus|Yet|Nor|Therefore|Moreover|Wherefore|The|This|That|These|Those|Saint|Holy)\b)/g,"").replace(/([.!?\u201d"]) [A-F]$/,"$1").replace(/([a-z])-\s+([a-z])/g,"$1$2").replace(/\s*[\u2022\ufffd]+\s*/g," ").replace(/\s+([.,;:!?\u00bb)])/g,"$1").replace(/\s{2,}/g," ").trim()):"")||"\u00A0";if(_fl)e2.setAttribute("rend","flow");enB.appendChild(e2);});
    // THE PAGE'S FOOTNOTES (owner 2026-09-23 'a clean transcription ... of each volume'): the site's per-opening notes travel in the canon as
    // <note place="foot"> (resp #pg-site-vtx); they join the synthetic page here and the folio builder's note band shows them on demand.
    // ONCE PER PAGE (2026-09-30): this flush runs once per block group, so a page carrying headings appended its notes once per
    // group -- PG 39 pg-480 col. 447 (25 empty chapter heads) showed its 74 notes 25 times (1,850 rows, 526K letters); pg-2379
    // doubled them on 20 pages. The set of pages already given their notes belongs to the current work's notes map.
    try{const _pn=pages.length?pages[pages.length-1]:null;const _nm=window.__pgNotes||{};
      const _nd=(window.__pgNotesDone&&window.__pgNotesDone.m===_nm)?window.__pgNotesDone.s:(window.__pgNotesDone={m:_nm,s:new Set()}).s;
      const _first=_pn!=null&&!_nd.has(String(_pn));
      const _ns=_pn!=null&&!_nd.has(String(_pn))?[...(_nm[String(_pn)]||[]),...((+_pn)%2===1?(_nm[String(+_pn+1)]||[]):[])]:[];
      if(_pn!=null)_nd.add(String(_pn));
      _ns.forEach((t,i)=>{if(!t)return;const nn=laD.createElement("note");nn.setAttribute("place","foot");nn.setAttribute("xml:id",`fn-${_pn}-${i+1}`);nn.textContent=t;laB.appendChild(nn);});
      // ...and their English (2026-10-01): a note that prints its number "(83)" stands beside the Latin note of that number; an English
      // note with no numbered twin shows on its own row.
      if(_first&&window.__pgEnNotes){const _en=window.__pgEnNotes,_es=[+_pn,...((+_pn)%2===1?[+_pn+1]:[])].flatMap(c=>_en[String(c)]||[]);
        if(_es.length){const _num=t=>{const m=/^\s*\[?\((\d{1,3})\)\]?/.exec(String(t||""));return m?m[1]:null;};
          const _byNum={},_used=new Set();_ns.forEach((t,i)=>{const k=_num(t);if(k)(_byNum[k]||(_byNum[k]=[])).push(i);});
          // a number printed twice on a page (the Scripture line "(98) I Pet. v, 5." and the variorum note "(98) Πάντες …"): the Latin note
          // whose first word the English repeats is its twin
          const _w1=t=>(String(t).replace(/^\s*\[?\(\d{1,3}\)\]?\s*\**/,"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").match(/[\p{L}]{3,}/u)||[""])[0].toLowerCase();
          const _twin=(k,t)=>{const c=(_byNum[k]||[]).filter(i=>!_used.has(i));if(c.length<2)return c.length?c[0]:null;
            const w=_w1(t);return c.find(i=>_w1(_ns[i])===w)??c[0];};
          // only the printed number pairs a note with its English: the two lanes break their unnumbered runs differently, and a guess
          // would set one note's English beside another (pg-5 col. 205); an unpaired English note keeps its own row (a plain numeric id)
          _es.forEach((t,j)=>{const k=_num(t);const i=k!=null?_twin(k,t):null;
            if(i!=null)_used.add(i);const ne=enD.createElement("note");ne.setAttribute("place","foot");if(i==null)ne.setAttribute("subtype","unpaired");
            ne.setAttribute("xml:id",i!=null?`fn-${_pn}-${i+1}`:`fn-${_pn}-${500+j}`);ne.textContent=t;enB.appendChild(ne);});}}}catch(e){}
    const _pr=_colLa._prune;_colLa=[];_colEn=[];_colLa._prune=_pr;};
  // PG READABILITY (owner 2026-09-03 audit: canon columns render as 2-5k-char walls with
  // the printed running titles fused in): carve UPPERCASE-GREEK rubric runs out as their
  // own blocks, then group the rest into ~700-char paragraphs at Greek sentence terminals
  // (the same law the vtx lane already applies).
  const _parasG=t=>{const out=[];let cur="";
    String(t).split(/(?<=[.;\u0387!?])\s+/).forEach(sn=>{
      if(cur&&_tlen(cur)+_tlen(sn)>700){out.push(cur);cur=sn;}
      else cur=cur?cur+" "+sn:sn;});
    if(cur)out.push(cur);return out;};
  const _GRCAPS=/((?:[\u0391-\u03A9\u1F08-\u1FFC\u0386-\u038F][\u0391-\u03A9\u1F08-\u1FFC\u0386-\u038F'\u2019.,\u0374\u00b4\u02b9\u0384\u1fbd()\d\u2014\u2013-]*\s+){2,14}[\u0391-\u03A9\u1F08-\u1FFC\u0386-\u038F][\u0391-\u03A9\u1F08-\u1FFC'\u2019.\u0374\u00b4\u02b9\u0384\u1fbd()\d]*\s*[.:]?)(?![\u0370-\u03ff\u1f00-\u1fff])/;
  const _carveGr=(t0,bucket)=>{
    let _rest=String(t0),_g=0;
    while(_rest&&_g++<10){
      const m=_rest.match(_GRCAPS);
      if(!m||m[1].replace(/[^\u0391-\u03A9\u1F08-\u1FFC]/g,"").length<8)break;
      const pre=_rest.slice(0,m.index).trim();
      if(pre)_parasG(pre).forEach(x=>bucket.push(x));
      bucket.push(m[1].replace(/\s+/g," ").trim());
      _rest=_rest.slice(m.index+m[0].length).trim();
    }
    if(_rest)_parasG(_rest).forEach(x=>bucket.push(x));
  };
  const addPb=n=>{if(!n||seen.has(n))return;
    // spread-folio: the even milestone is the same physical page — no flush, no new page,
    // the opening's Greek keeps flowing into the current folio
    if(window.__pgSpread&&!window.__pgSpread.has(n)){seen.add(n);return;}
    // A PAGE IS TWO COLUMNS, in every PG work (owner 2026-09-17 "the page is the unit", 2026-09-23 "some works are greek only, latin
    // only, both, some alternate"): Migne prints an opening as two columns, n (odd) and n+1. The spread rule above covered one class
    // (pbs stepping by 2 with the English on them); everywhere else the right column's milestone opened a folio of its own -- pg-237
    // col. 1520 read as its own page, and where the milestone sits before the left column's text (pg-293 col. 833: <pb 833/>
    // <milestone 834/> Greek … Latin) the page's Greek was filed under 834 and 833 stood empty. The right column continues the page
    // it belongs to, whatever its language; its English joins the folio. Links to the even column land on the opening
    // (FRMigneNavigation.openingKey).
    {const _last=pages.length?pages[pages.length-1]:null;
     if(!window.__pgSpread&&_last!=null&&_last%2===1&&n===_last+1){seen.add(n);
       if(enByCol[n]&&enByCol[n].length&&!(window.__enUsed&&window.__enUsed.has(n))){_colEn.push(...enByCol[n]);(window.__enUsed=window.__enUsed||new Set()).add(n);}
       return;}}
    flushCol();seen.add(n);pages.push(n);_pageText=false;_pageHeads=0;_pageRun=null;_pageZoned=false;
    for(const [D,B] of [[laD,laB],[enD,enB]]){const pb=D.createElement("pb");pb.setAttribute("n",String(n));B.appendChild(pb);}
    // EN SPAN-UNION (owner 2026-08-18 'matching vol by col'): opening-keyed canons carry
    // EN under BOTH columns of the opening — consume every EN column in [n .. nextPb-1],
    // and mark them so the tail loop can't re-append them as orphan pages.
    _colEn=[];{
      // A PAGE IS TWO COLUMNS (owner 2026-09-22, pg-2572 col. 725 carried 336,492 characters of English: its reading lane skips from
      // 725 to a far column, and the span union swallowed every English column in between). Columns past the opening are later
      // pages' English; the orphan-opening loop gives them pages of their own, and their plates fill the source lane.
      const nx=Math.min((window.__pgPbNext&&window.__pgPbNext[n])||n+1,n+2);
      for(let k=n;k<nx;k++){if(enByCol[k]&&enByCol[k].length){_colEn.push(...enByCol[k]);(window.__enUsed=window.__enUsed||new Set()).add(k);}}
      if(!_colEn.length&&enByCol[n])_colEn=(enByCol[n]||[]).slice();
    }
    // witness lanes (?src=la|ocr) take the walked witness VERBATIM — the vtx/zone/
    // pageview machinery below is Greek-reading-lane authority only (2026-08-18:
    // it was injecting pageview Greek into the Latin witness on every even column)
    if(src!=="grc"){_colLa._prune=false;return;}
    const canonicalOpening=_canonOpenings[String(n)];
    if(_pgFrontLabels[n]&&canonicalOpening){_carveGr(canonicalOpening.grc||canonicalOpening.la||"",_colLa);_colLa._zoned=true;_colLa._prune=false;return;}
    if(canonicalOpening?.grc&&(window.__pgSpread?.has(n)||Object.keys(canonicalOpening.columns).length===1)){
      _carveGr(canonicalOpening.grc,_colLa);_colLa._zoned=true;_colLa._prune=false;
      // A PAGE PRINTS ONCE (owner 2026-09-17 'just get it right page by page'): the opening's Greek was just carved for the PAGE, so
      // the column milestones inside it open no folio of their own -- pg-3288 page 1583 keys its Greek under milestone 1584 and printed
      // twice, as page 1583 and again as column 1584 (8,888 pages in 991 works carry this shape). Their English joins this folio.
      for(const c of Object.keys(canonicalOpening.columns).map(Number)){if(c&&c!==n&&!seen.has(c)&&!_canonOpenings[String(c)]){seen.add(c);
        if(enByCol[c]&&enByCol[c].length&&!(window.__enUsed&&window.__enUsed.has(c))){_colEn.push(...enByCol[c]);(window.__enUsed=window.__enUsed||new Set()).add(c);}}}
      return;
    }

    // PAGE-KEYED SOURCE (owner 2026-08-17 'the PG site doesn't have these issues —
    // everything is keyed by page'): when the volume pageview has this opening's
    // layout-zoned Greek column, it IS the source text — the mixed vision/OCR body
    // is bypassed entirely for this page (deterministic column separation).
    // THE GREEK LANE SHOWS THE GREEK COLUMN (owner 2026-09-23 'the transcription fully as is', pg-67 col. 877): the body now carries both
    // printed columns of every page, so the Latin column is pruned from the Greek view on any page that has Greek of its own -- the
    // guards below keep a page without a Greek column whole. It no longer waits for a volume zone map.
    _colLa._prune=true;
    // ALIGNMENT AUTHORITY = the zone (derived from the very scan shown beside the text).
    // The site vtx is cleaner typography — used only at the offset that MATCHES the zone.
    const _zn=_pgZone&&_pgZone[n]&&_pgZone[n].length>200?_pgZone[n]:null;
    const _sh=(t,k)=>{t=(t||"").replace(/[^\u0370-\u03ff\u1f00-\u1fff]/g,"");const o=new Set();
      for(let i=0;i+12<=t.length;i+=3)o.add(t.slice(i,i+12));return o;};
    const _ov=(a,b)=>{const A=_sh(a),B2=_sh(b);if(!A.size||!B2.size)return 0;
      let c=0;A.forEach(x=>{if(B2.has(x))c++;});return c/Math.min(A.size,B2.size);};
    // A PAGE BEGINS WHERE THE PAGE BEGINS (owner 2026-09-17, pg-3288 col. 1589): whole-text overlap cannot tell two recensions of one
    // creed apart -- the site's Regio 2356 confession and the printed quarta formula share most of their wording, so column 1588's
    // text scored 'the same' as page 1589 and was printed under it. Compare the OPENING of each instead: text one column adrift has
    // a different first third.
    const _head=t=>{t=String(t||"").replace(/[^\u0370-\u03ff\u1f00-\u1fff]/g,"");return t.slice(0,Math.max(120,Math.round(t.length*0.4)));};
    const _ovHead=(a,b)=>_ov(_head(a),_head(b));
    if(window.__vtxByCanon===undefined&&vtx){
      // SPAN-UNION vtx assembly (owner 2026-08-18 'do whatever is needed — perfect'):
      // the canon may key OPENINGS (odd pbs only) while the site keys individual COLUMNS —
      // a scalar offset silently drops half of every opening (pg-3223). Each canon page
      // takes the JOIN of all site columns in its span [n .. nextPb-1], at the best
      // work-level offset verified against the body (clean works) or zones (mixed).
      window.__vtxByCanon=null;
      try{
        const refMap={};let curN=null;const pbList=[];
        (function bw(node){for(const ch of node.children){
          const ty=ch.getAttribute?ch.getAttribute("type"):null;
          if(ch.localName==="div"&&!window.FRMigneNavigation.isReadingDivision(ty))continue;
          if(ch.localName==="pb"||(ch.localName==="milestone"&&ch.getAttribute("unit")==="column")){const nn=+ch.getAttribute("n");if(nn){curN=nn;if(!pbList.includes(nn))pbList.push(nn);}}
          else if(ch.localName==="p"&&curN)refMap[curN]=(refMap[curN]||"")+" "+ch.textContent;
          else if(ch.localName==="div")bw(ch);}})(doc.querySelector("body")||doc.documentElement);
        // spread-folio: vtx spans must cover the whole opening [pb .. nextPb-1], so the
        // span list is the pb-only list — otherwise the folio's Greek is one column short
        if(window.__pgSpread){const pl2=pbList.filter(n2=>window.__pgSpread.has(n2));
          if(pl2.length){pbList.length=0;pbList.push(...pl2);}}
        let ref=_zoneReplace&&_pgZone?_pgZone:refMap;
        const spanOf=(i)=>{const a=pbList[i];const b=i+1<pbList.length?pbList[i+1]-1:a+1;return [a,Math.max(a,b)];};
        const assemble=(i,d)=>{const [a,b]=spanOf(i);const out=[];
          for(let k=a+d;k<=b+d;k++){const t=vtx[String(k)];if(t&&t.length>60)out.push(t);}
          return out.join(" ");};
        let best=null;
        for(const d of [0,-1,1,-2,2,-3,3,-5,5,-12,12]){
          let sc=0,tries=0;
          for(let i=0;i<Math.min(16,pbList.length);i++){
            const t=assemble(i,d),r=ref[pbList[i]];
            if(!t||!r||_sh(r).size<4)continue;
            sc+=_ov(t,r);tries++;
          }
          if(tries>=2&&(best===null||sc/tries>best[1]))best=[d,sc/tries];
        }
        if((!best||best[1]<0.3)&&ref!==refMap){
          // dirty volume zones can veto a good site map — re-verify against the body itself
          ref=refMap;best=null;
          for(const d of [0,-1,1,-2,2,-3,3,-5,5,-12,12]){
            let sc=0,tries=0;
            for(let i=0;i<Math.min(16,pbList.length);i++){
              const t=assemble(i,d),r=ref[pbList[i]];
              if(!t||!r||_sh(r).size<4)continue;
              sc+=_ov(t,r);tries++;
            }
            if(tries>=2&&(best===null||sc/tries>best[1]))best=[d,sc/tries];
          }
        }
        if(best&&best[1]>=0.3){
          const map={};
          for(let i=0;i<pbList.length;i++){const t=assemble(i,best[0]);if(t.length>120)map[pbList[i]]=t;}
          // PAGE IDENTITY FOR THE SITE TEXT (owner 2026-09-17: "i care about the right pages, not cols ... just get it right page by
          // page"). The site keys its own carve of a volume, not the plate: for pg-3288 its columns hold a DIFFERENT Greek recension
          // (the Regio 2356 confession), so ONE work-level offset put column 1588's text on page 1589, where the plate prints
          // "Allē gar hypostasis". A work-level offset can only ever be right on average. Each page is now verified against its OWN
          // witness -- the scan zone where the volume has one, else the page's own body text -- and a page the offset gets wrong
          // takes the offset that matches IT. A page that matches nothing keeps its own text; a page with no witness of its own
          // (the blank pages this fill exists for) still takes the work-level offset.
          for(let i=0;i<pbList.length;i++){const p0=pbList[i];
            // THE PAGE'S OWN TEXT WINS. A page that HAS a witness of its own -- its scan zone, or its own body Greek -- keeps it: no
            // similarity score can separate two recensions of one creed (the site's Regio 2356 confession scored 'the same' as the
            // printed quarta formula and was printed one column adrift under pg-3288 page 1589), and the page's own material is the
            // page. The site's columns fill the pages that carry nothing -- the blank-column gap fill this path exists for.
            const _z0=String((_pgZone&&_pgZone[p0])||""),_b0=String(refMap[p0]||"");
            // ... of ANY script: a Latin column is not a blank column (PG 28 col. 1582 prints 'QUICUNQUE vult salvus esse' and took the
            // site's Greek of col. 1581 as a 'fill' -- the page's Greek twice, once under a Latin column).
            const _bg0=(_b0.match(/\p{L}/gu)||[]).length;   // \p{L}: without the u flag \W is ASCII and a Greek column counts as empty
            if(_z0.length>200||_bg0>=200){if(map[p0]){delete map[p0];(window.__vtxRefused=window.__vtxRefused||new Set()).add(p0);}continue;}
            const r0=ref[p0]||refMap[p0];
            if(!r0||_sh(r0).size<4)continue;
            if(map[p0]&&_ov(map[p0],r0)>=0.3&&_ovHead(map[p0],r0)>=0.25)continue;
            let cand=null;
            for(const d of [0,-1,1,-2,2,-3,3,-4,4,-5,5,-6,6,-8,8,-10,10,-12,12]){
              const t=assemble(i,d);if(t.length<120)continue;
              const sc=_ov(t,r0);if(sc>=0.3&&_ovHead(t,r0)>=0.25&&(!cand||sc>cand[1]))cand=[t,sc];}
            if(cand){map[p0]=cand[0];(window.__vtxRekeyed=window.__vtxRekeyed||new Set()).add(p0);}
            else {delete map[p0];(window.__vtxRefused=window.__vtxRefused||new Set()).add(p0);}}
          window.__vtxByCanon=map;window.__vtxDelta=best[0];
        }else window.__vtxDelta=null;
      }catch(e){window.__vtxByCanon=null;}
    }
    const _vt=(window.__vtxByCanon&&window.__vtxByCanon[n])?window.__vtxByCanon[n]:null;
    // GOOD INLINE FORMATTING (owner 2026-08-18): the site text arrives as one flat run —
    // group sentences into ~700-char paragraphs at Greek sentence terminals so the lane
    // reads as prose paragraphs, not a wall or arbitrary chunk cuts.
    const _paras=t=>{const out=[];let cur="";
      t.split(/(?<=[.;·!?])\s+/).forEach(sn=>{
        if(cur&&_tlen(cur)+_tlen(sn)>700){out.push(cur);cur=sn;}
        else cur=cur?cur+" "+sn:sn;});
      if(cur)out.push(cur);return out;};
    // THE TRANSCRIPTION, FULLY, AS IS (owner 2026-09-23): a page whose body carries Greek of its own (>= 200 letters, both columns of
    // the opening) is shown as it stands; the vtx lane, the plate zone and the raw pageview fill only a page that has none.
    const _bgOwn=(((_bodyPage[n]||"")+" "+(_bodyPage[(n%2===1)?n+1:n-1]||"")).match(/[\u0370-\u03ff\u1f00-\u1fff]/g)||[]).length;
    if(_bgOwn>=200){}
    else if(_vt&&(!_zoneReplace||!_zn||(_ov(_vt,_zn)>=0.3&&_vt.length>=_zn.length*0.45))){_carveGr(_vt,_colLa);_colLa._zoned=true;(window.__vtxApplied=window.__vtxApplied||new Set()).add(n);}
    else if(_zn&&_zoneReplace){
      // zone = page-keying authority; the BODY's text wins when it covers the same page
      // (complete, Greek-dominant, agreeing) — canon/vision text is cleaner than zone OCR
      // A PAGE PRINTS ONCE (owner 2026-09-17 'just get it right page by page'): the zone is the PAGE's Greek (keyed by its odd column)
      // while the body keys COLUMNS -- pg-3288 page 1583 carries its Greek under milestone 1584, page 1587 under 1587 and 1588. Judged
      // column by column the zone 'covered more' and was carved under the odd column, and the body then printed the same Greek again
      // under the even one. The page's two body columns together are the page's own text: when they cover the zone the body wins,
      // each column showing only its own paragraphs; only a page whose body does not cover the zone takes the zone.
      const bt=_bodyPage[n]||"",_mateN=(n%2===1)?n+1:n-1,bu=(bt+" "+(_bodyPage[_mateN]||"")).trim();
      const bg=(bu.match(/[\u0370-\u03ff\u1f00-\u1fff]/g)||[]).length;
      const bl=(bu.match(/[A-Za-z]/g)||[]).length;
      // THE TRANSCRIPTION, FULLY, AS IS (owner 2026-09-23 'WE WANT TO DEFAULT TO DISPLAYING THE TRANSCRIPTION FULLY AS IS'): a page
      // whose body carries Greek of its own (>= 200 letters) shows that text; the plate's OCR zone fills only a page that has none.
      if(bg>=200||(bu.length>=_zn.length*0.85&&bg>bl&&_ov(bu,_zn)>=0.2)){if(bt.trim()){_carveGr(bt,_colLa);_colLa._zoned=true;}}
      else{_carveGr(_zn,_colLa);_colLa._zoned=true;}}
    else if(typeof pgpvFill!=="undefined"&&typeof pgpvFill[n]==="string"&&pgpvFill[n].length>40)_carveGr(pgpvFill[n],_colLa);};
  // DIALOGUE-TURN heads (Cyril's dialogi, pg-1737 class): the canon encodes each speaker
  // turn ('Α— …' / 'Β— Καὶ μάλα') as <head> — the family site renders them as TEXT. A
  // single-letter speaker tag + dash is prose, not structure: keep it in the lane as a
  // paragraph and OUT of the Contents.
  const _isTurn=t=>/^[Α-ΩA-B]\s*[—–-]\s/.test(t);
  // A HEAD THAT LEADS A PAGE WHOSE TEXT WAS CARVED AHEAD OF THE WALK (owner ticket 2026-10-19, pg-2880 col. 95, Greek view: the work's own
  // title stood in the middle of the opening, after a first paragraph that then printed again beneath it). The canon opening's Greek
  // and English are carved into the lane when the page opens (addPb), so the head arrives with the page's text already waiting; flushing
  // first put the text above its own title, and the flush dropped the lane's zoned mark, so the walk's <p> then added the text a second
  // time. Where the English opens with a head for each head the walk meets, the Greek head now joins the lane ahead of the waiting
  // text (the aligner pairs the heads: title with title) and nothing is flushed. Every other page keeps the flush. _pageText is false
  // until a <p> of the page has been walked; _heads marks the lane's own leading heads so the carve leaves them whole.
  let _pageText=false,_pageHeads=0,_pageRun=null;
  // a printed rubric: a short run of capitals (the aligner's own test for a head the two lanes can pair)
  const _rubric=t=>{const c=String(t||"").replace(/\s+/g," ").trim(),la=c.replace(/[^A-Za-z]/g,""),gr=c.replace(/[^\u0370-\u03FF\u1F00-\u1FFF]/g,"");
    return c.length>=6&&c.length<=160&&((la.length>=5&&la===la.toUpperCase()&&!gr)||(gr.length>=6&&gr===gr.toUpperCase()));};
  // the heads that lead this page in the TEI, from `el` on (milestones, page breaks and notes between them do not end the run)
  const _leadRun=el=>{const out=[];for(let e=el;e;e=e.nextElementSibling){const n=e.localName;if(n==="head")out.push(e.textContent.replace(/\s+/g," ").trim());else if(n!=="milestone"&&n!=="note"&&n!=="pb")break;}return out;};
  const addHead=(t,depth,el)=>{
    const lead=_colEn.slice(0,_pageHeads+1),run=el&&!_pageHeads?_leadRun(el):null;
    if(run)_pageRun=run;
    const inj=!!(t&&!_isTurn(t)&&el&&_colLa._zoned&&!_pageText&&pages.length&&_pageRun&&_pageRun.length&&_pageRun.every(_rubric)
      &&lead.length===_pageHeads+1&&_colEn.filter(x=>typeof x==="string"&&x.charCodeAt(0)===1).length===_pageRun.length
      &&lead.every(x=>typeof x==="string"&&x.charCodeAt(0)===1)&&_colLa.some(x=>/[\u0370-\u03ff\u1f00-\u1fff]/.test(String(x))));
    // THE LATIN VIEW'S TITLE FACES THE ENGLISH TITLE (reader ticket #37, pg-3834, Latin view): the witness walk meets the Latin
    // version's printed title after the page has opened with its English waiting, the English's own title first. Flushing there set
    // the whole English column above an empty Latin lane and the whole Latin below an empty English one, so a reader of the English
    // met the Latin in the middle of the homily. When the Latin lane holds nothing of the page yet and the English's next entry is a
    // head, the Latin title joins the lane unflushed; the flush pairs it with the English title (the aligner's rubric split) and the
    // paragraphs that follow face each other.
    const injW=!inj&&!!(t&&!_isTurn(t)&&(src==="la"||src==="ocr")&&pages.length&&_colLa.length===_pageHeads
      &&/^[^a-z]{6,90}$/.test(t)&&t.replace(/[^A-Z]/g,"").length>=5
      &&typeof _colEn[_pageHeads]==="string"&&_colEn[_pageHeads].charCodeAt(0)===1);
    if(!inj&&!injW)flushCol();
    if(depth0===null)depth0=depth;
    if(!t)return;
    if(_isTurn(t)){_colLa.push(t);return;}
    struct.push({title:t.slice(0,140),page:pages.length?pages[pages.length-1]:1,depth:Math.min(Math.max(depth-depth0+1,1),5)});
    if(inj||injW){_colLa.splice(_pageHeads,0,t);(_colLa._heads=_colLa._heads||new Set()).add(t);_pageHeads++;return;}
    const h=laD.createElement("head");h.textContent=t;laB.appendChild(h);
    const h2=enD.createElement("head");h2.textContent=t;enB.appendChild(h2);};
  const hasSecondary=!!doc.querySelector('div[type="secondary"]');
  const hasDipl=!!doc.querySelector('div[type="diplomatic"]');
  // BACKFILLED BODY BEATS THE WITNESS FLOOR (owner 2026-09-04 pg-1891): the zone
  // backfill gives the body full column coverage — and a Latin-heavy backfill flips the
  // script census to 'ocr', which switched the build to a diplomatic witness covering a
  // FRACTION of the columns (every other page rendered English-only). When the body
  // carries clearly more column anchors than the chosen witness, the body is the source.
  const _witColsN=(sel)=>[...doc.querySelectorAll(`div[type="${sel}"] pb, div[type="${sel}"] milestone`)].length;
  const _bodyColsN=[...doc.querySelectorAll("body pb, body milestone")].filter(x=>!(x.closest&&x.closest('div[type="translation"],div[type="secondary"],div[type="diplomatic"],div[type="witness"],div[type="edition"]'))).length;
  const _witRicher=(sel)=>_bodyColsN<=_witColsN(sel)*1.2;
  if((src==="la"&&hasSecondary&&_witRicher("secondary"))||(src==="ocr"&&hasDipl&&_witRicher("diplomatic"))){
    const walk2=(node,depth)=>{for(const ch of node.children){
      const ln=ch.localName;
      if(ln==="milestone"&&ch.getAttribute("unit")==="column")addPb(+ch.getAttribute("n"));
      else if(ln==="pb")addPb(+ch.getAttribute("n"));
      else if(ln==="head")addHead(ch.textContent.replace(/\s+/g," ").trim(),depth);
      else if(ln==="p"){const t=ch.textContent.replace(/\s+/g," ").trim();
        if(t)_carveGr(t,_colLa);}
      else if(ln==="div")walk2(ch,depth+1);}};
    // SECONDARY-LANE GAPS (owner 2026-09-15 pg-343 col. 1048 'latin view … substantially smaller'): the site fill placed a Latin-only
    // opening in the body (vision-scan division) while the secondary witness starts later or skips it — the Latin view showed nothing
    // for that opening. Body openings whose text is Latin and whose numbers no secondary <pb>/<milestone> carries are walked in column
    // order with the witness: each becomes one page (both printed columns), so the Latin view covers what the Greek·Latin view covers.
    const _secN=new Set([...doc.querySelectorAll('div[type="secondary"] pb, div[type="secondary"] milestone[unit="column"]')].map(x=>+x.getAttribute("n")).filter(Boolean));
    const _gapOpen=[];
    if(src==="la"){const _cur={n:0,ps:[]};
      const _flush=()=>{if(_cur.n&&!_secN.has(_cur.n)&&!_secN.has(_cur.n+1)){const t=_cur.ps.join(" ");const la=(t.match(/[A-Za-z]/g)||[]).length,gr=(t.match(/[\u0370-\u03ff\u1f00-\u1fff]/g)||[]).length;
        if(la>=100&&la>=gr*6)_gapOpen.push({n:_cur.n,ps:_cur.ps.slice()});}_cur.n=0;_cur.ps=[];};
      (function bw(node){for(const ch of node.children){const ln=ch.localName,ty=ch.getAttribute?ch.getAttribute("type"):null;
        if(ln==="div"&&!window.FRMigneNavigation.isReadingDivision(ty))continue;
        if(ln==="pb"){_flush();_cur.n=+ch.getAttribute("n")||0;}
        else if(ln==="p"&&_cur.n){const t=ch.textContent.replace(/\s+/g," ").trim();if(t)_cur.ps.push(t);}
        else if(ln==="div")bw(ch);}})(doc.querySelector("body")||doc.documentElement);_flush();
      _gapOpen.sort((a,b)=>a.n-b.n);}
    let _gi=0;const _emitGaps=(before)=>{while(_gi<_gapOpen.length&&(before==null||_gapOpen[_gi].n<before)){const g=_gapOpen[_gi++];addPb(g.n);g.ps.forEach(t=>_carveGr(t,_colLa));}};
    const walk2g=(node,depth)=>{for(const ch of node.children){
      const ln=ch.localName;
      if((ln==="milestone"&&ch.getAttribute("unit")==="column")||ln==="pb"){const nn=+ch.getAttribute("n");if(nn)_emitGaps(nn);addPb(nn);}
      else if(ln==="head")addHead(ch.textContent.replace(/\s+/g," ").trim(),depth);
      else if(ln==="p"){const t=ch.textContent.replace(/\s+/g," ").trim();
        if(t)_carveGr(t,_colLa);}
      else if(ln==="div")walk2g(ch,depth+1);}};
    // the witness repeats as ONE DIV PER COLUMN BLOCK — walk them all, in document order (gap openings interleaved by column number)
    [...doc.querySelectorAll(src==="la"?'div[type="secondary"]':'div[type="diplomatic"]')].forEach(d2=>(src==="la"?walk2g:walk2)(d2,0));
    if(src==="la")_emitGaps(null);
    // ORPHAN OPENINGS IN THE WITNESS VIEWS (owner 2026-09-23 "we want all the pages catalogued and linked"): the whole-page
    // transcription (ocr) and the rich-Latin view walk their witness lane only, so an English-keyed page the lane does not carry
    // (pg-1692 col. 1487) opened with an empty source column. Such a page reads its plate: both printed columns in the page
    // transcription, the Latin column first in the Latin view. The fill applies in flushCol, to a page with no text of its own.
    try{
      const _shown=new Set(pages),_frontW=n=>typeof _pgFrontLabels==="object"&&_pgFrontLabels&&_pgFrontLabels[n];
      const _needW=[...new Set(Object.keys(enByCol).map(Number).filter(Boolean).map(n=>n%2?n:n-1))].filter(p=>!_shown.has(p)&&!_shown.has(p+1)&&[...(enByCol[p]||[]),...(enByCol[p+1]||[])].join(" ").replace(/\u000E[^\u000E\u000F]*\u000F/g,"").length>=120&&!_frontW(p));
      if(_needW.length){
        const pvW5=[...doc.querySelectorAll("witness")].find(w=>w.getAttribute("xml:id")==="pageview");
        const pvUrl5=pvW5?((pvW5.textContent.match(/https?:\/\/\S+/)||[])[0]||null):null;
        if(pvUrl5){window.__pgpvCache=window.__pgpvCache||{};
          window.__pgpvCache[pvUrl5]=window.__pgpvCache[pvUrl5]||fetch(pvUrl5+(pvUrl5.includes("?")?"&":"?")+"v="+encodeURIComponent(window.__FR_VER||"pg-source-20260914")).then(r=>r.ok?r.text():null).catch(()=>null);
          const x5=await window.__pgpvCache[pvUrl5];
          if(x5){const pv5=new DOMParser().parseFromString(x5,"application/xml");_pvFill=_pvFill||{};
            for(const n of _needW){const sf5=pv5.querySelector('surface[n="'+n+'"]');if(!sf5)continue;
              const zt5=ty=>[...sf5.querySelectorAll("zone")].filter(z=>(z.getAttribute("type")||"").includes(ty)).map(z=>z.textContent.replace(/\s+/g," ").trim()).join(" ").trim();
              const g5=_healGrc(zt5("ColGreek").replace(/^\d+\s+[^\u0370-\u03ff]{0,120}?(?=[\u0370-\u03ff])/,"").replace(/\s+\d+\s*$/,"")),l5=zt5("ColLatin").replace(/\bDigitized\s+by\s+Google\b/gi," ").trim();
              const gl5=(g5.match(/[\u0370-\u03ff\u1f00-\u1fff]/g)||[]).length,ll5=(l5.match(/[A-Za-z]/g)||[]).length,o5=[];
              if(src!=="la"&&gl5>=40)o5.push(g5);
              if(ll5>=200)_chunkText(l5,700).forEach(t=>o5.push(t));
              if(src==="la"&&!o5.length&&gl5>=40)o5.push(g5);
              if(o5.length)_pvFill[n]=o5;}}}}
    }catch(e){window.__pvFillErr2=String(e&&e.stack||e).slice(0,300);}
  }else{
    const body=doc.querySelector("body");
    const walk=(node,depth)=>{for(const ch of node.children){
      const ln=ch.localName,ty=ch.getAttribute?ch.getAttribute("type"):null;
      if(ln==="div"&&!window.FRMigneNavigation.isReadingDivision(ty))continue;
      if(ln==="pb")addPb(+ch.getAttribute("n"));
      else if(ln==="milestone"&&ch.getAttribute("unit")==="column")addPb(+ch.getAttribute("n"));
      else if(ln==="head")addHead(ch.textContent.replace(/\s+/g," ").trim(),depth,ch);
      else if(ln==="p"){_pageText=true;if(!_colLa._zoned&&!_pageZoned){
        // THE TRANSCRIPTION KNOWS ITS PARAGRAPHS (owner 2026-09-03 pg-1445 'so please
        // figure it out'): vision-era canon <p>s carry real \n\n breaks — the homily head
        // (ΟΜΙΛΙΑ Β΄.), the lemma and each paragraph arrive pre-segmented; flattening the
        // whitespace re-fused the homily boundary into a wall. A band marker
        // (== COL 25 (BOTTOM) ==) is a splice seam, not text; a critical-apparatus block
        // (ᵃ Morel…) is not reading text — the scan and the source lane carry it.
        String(ch.textContent).split(/\n\s*\n+/).forEach(bk=>{
          const t=bk.replace(/\s+/g," ").trim();
          if(!t)return;
          if(/^=+\s*COL\b.{0,30}=+$/i.test(t))return;
          if(/^[ᵃᵇᶜᵈᵉᶠ]/.test(t)||(t.length<700&&(t.match(/[A-Za-z]/g)||[]).length>8&&/(Alius|Morel|Savil|deest|Duo mss|Erasm|in solo|codd\.)/.test(t)))return;
          _carveGr(t,_colLa);});
      }}
      else if(ln==="div")walk(ch,depth+1);}};
    // MIGNE'S FACING LATIN (owner 2026-08-27 'account for both greek and latin'): most PG
    // canons never carried the secondary Latin witness, but the volume pageview transcribes
    // it per opening — MainText_ColLatin zones keyed by the opening's odd column. ?src=la
    // builds the source lane from those zones, paired with the span-union English, so the
    // reader offers Greek | Latin like the print does. Falls back to the Greek walk (and an
    // honest lane label) when the volume carries no Latin zones.
    let _latBuilt=false;
    const _pgVisionLa=new Set([...doc.querySelectorAll('p[resp="#pg-latin-vision-1001"]')].map(p=>+p.getAttribute("n")).filter(Boolean));   // columns read clean from the scan (10-01)
    window.__pgLatFallback=false;
    if(src==="grcla"||(src==="la"&&(!hasSecondary||!_witRicher("secondary")))){
      // grcla = the pageview parallel BY DEFINITION; src=la uses it whenever the secondary
      // witness is thin (owner 2026-09-04 pg-1844: a single Sirmond excerpt div made
      // hasSecondary true, the parallel path was skipped, and "Greek · Latin" showed no
      // Latin at all while the volume pageview carries ColLatin on every surface)   // grcla = the MIGNE PARALLEL: Greek with its Latin under-voice, per opening (owner 2026-08-28 'how greek + latin interact with migne')
      const pvW3=[...doc.querySelectorAll("witness")].find(w=>w.getAttribute("xml:id")==="pageview");
      const pvUrl3=_pvR2(pvW3?((pvW3.textContent.match(/https?:\/\/\S+/)||[])[0]||null):null);
      if(pvUrl3)try{
        window.__pgpvCache=window.__pgpvCache||{};
        window.__pgpvCache[pvUrl3]=window.__pgpvCache[pvUrl3]||fetch(pvUrl3+(pvUrl3.includes("?")?"&":"?")+"v="+encodeURIComponent((window.__FR_VER||"pg-source")+"-20260922-finish")).then(r=>r.ok?r.text():null).catch(()=>null);
        const pvXml3=await window.__pgpvCache[pvUrl3];
        if(pvXml3){
          const pv3=new DOMParser().parseFromString(pvXml3,"application/xml");
          // this work's column window — its own pbs, else its EN columns (NEVER the whole volume)
          const cols3=[];
          (function cw(node){for(const ch of node.children){
            const ty3=ch.getAttribute?ch.getAttribute("type"):null;
            if(ch.localName==="div"&&!window.FRMigneNavigation.isReadingDivision(ty3))continue;
            if(ch.localName==="pb"||(ch.localName==="milestone"&&ch.getAttribute("unit")==="column")){const nn=+ch.getAttribute("n");if(nn)cols3.push(nn);}
            else if(ch.localName==="div")cw(ch);}})(doc.querySelector("body")||doc.documentElement);
          cols3.push(...Object.keys(_canonOpenings).map(Number).filter(Boolean));
          if(!cols3.length)cols3.push(...Object.keys(enByCol).map(Number).filter(Boolean));
          if(cols3.length){
            const _mx3=Math.max(...cols3),lo3=Math.min(...cols3)-1,hi3=_mx3%2?_mx3+1:_mx3;
            // ORPHAN OPENINGS (see the Greek-view fill): English openings past the reading lanes' window are this work's pages too
            const _orph3=new Set(Object.keys(enByCol).map(Number).filter(n=>n&&(enByCol[n]||[]).join(" ").replace(/\u000E[^\u000E\u000F]*\u000F/g,"").length>=120).map(n=>n%2?n:n-1).filter(p=>p<lo3||p>hi3));
            const _paras3=t=>{const out=[];let cur="";
              t.split(/(?<=[.;!?])\s+/).forEach(sn=>{
                if(cur&&_tlen(cur)+_tlen(sn)>700){out.push(cur);cur=sn;}
                else cur=cur?cur+" "+sn:sn;});
              if(cur)out.push(cur);return out;};
            const surfs3=[...pv3.querySelectorAll("surface")].map(sf=>({n:+sf.getAttribute("n"),
              lat:[...sf.querySelectorAll("zone")].filter(z=>(z.getAttribute("type")||"").includes("ColLatin"))
                .map(z=>z.textContent.replace(/\s+/g," ").trim()).join(" ").trim(),
              grc:[...sf.querySelectorAll("zone")].filter(z=>(z.getAttribute("type")||"").includes("ColGreek"))
                .map(z=>z.textContent.replace(/\s+/g," ").trim()).join(" ").trim()}))
              .filter(x=>x.n&&(x.lat.length>40||(src==="grcla"&&x.grc.length>40))&&((x.n>=lo3&&x.n<=hi3)||_orph3.has(x.n))&&(!_pgOwned.size||_pgOwned.has(String(x.n)))&&(!Object.keys(_pgFrontLabels).length||_canonOpenings[String(x.n)])).sort((a,b)=>a.n-b.n);
            // The source site's vision text is already in the primary TEI columns.
            // Raw pageview zones are a fallback, never an unconditional replacement.
            /* A CANON OPENING WITH NO PLATE (2026-09-29, PG 159 pg-2752 cols 717-861, PG 158 pg-2733's vision-read pages): the volume pageview
               has no surface for it, so this parallel skipped the page and the English fallback showed it alone; the canon's own columns carry it */
            {const _haveSf3=new Set(surfs3.map(x=>x.n));
             for(const k3 of Object.keys(_canonOpenings)){const n3=+k3;if(!n3||_haveSf3.has(n3))continue;const o3=_canonOpenings[k3]||{};
               if(((o3.la||"").length>40||(src==="grcla"&&(o3.grc||"").length>40))&&((n3>=lo3&&n3<=hi3)||_orph3.has(n3))&&(!_pgOwned.size||_pgOwned.has(String(n3))))surfs3.push({n:n3,lat:"",grc:""});}
             surfs3.sort((a,b)=>a.n-b.n);}
            /* THE PAGE A REBUILT WORK SHARES (owner 2026-10-07 "do the shared pages"): a work the PG rebuild assembled (header name
               xml:id="pg-shelf-read") that opens or closes mid-page holds only ITS part of that first or last page, while the plate's zone is
               the whole printed page -- the short tests below read the part as a short column and swapped in the old transcription (both
               works' text, old OCR) on 656 pages (PG 86 col. 1145: pg-2953 opens at quarter D, under the end of the work before it). On such
               a work's first and last opening its own text holds and the zone lends nothing. */
            const _shelfRead3=[...doc.querySelectorAll("name")].some(nm=>nm.getAttribute("xml:id")==="pg-shelf-read");
            const _cOpen3=Object.keys(_canonOpenings).map(Number).filter(Boolean);
            const _edge3=_shelfRead3&&_cOpen3.length?new Set([Math.min(..._cOpen3),Math.max(..._cOpen3)]):new Set();
            for(const sf of surfs3){const canon=_canonOpenings[String(sf.n)]||{};
              const _edge=_edge3.has(sf.n)&&!!(canon.grc||canon.la);
              if(_pgFrontLabels[sf.n]){sf.lat=canon.la||"";sf.grc=canon.grc||"";}
              const _pvLat=_pgFrontLabels[sf.n]?"":sf.lat,_pvGrc=_pgFrontLabels[sf.n]?"":sf.grc;
              // A PAGE WITH NO CANON OPENING (2026-09-21, pg-2466 col. 725): after a page-true re-key the reading division carries nothing
              // for this plate while the English does and the volume pageview prints its Greek — an undefined opening used to throw
              // out of this loop and the page showed English alone. An empty opening lets the plate's own zones carry the page.
              // COMPLETE PER PAGE (owner 2026-09-17 'just make sure the latin and greek is shown completely per page'): the canon
              // sometimes carries a FRAGMENT of a column -- pg-3288 page 1583 keeps 820 of the 2,936 Latin letters the plate prints
              // (the rest never came over). A canon lane that covers less than 70% of the page's zone for its script yields to the
              // zone: the whole column, scan-true, carved into paragraphs. Its Latin zone must agree with the canon's Latin first.
              const _gL=t=>(String(t||"").match(/[\u0370-\u03ff\u1f00-\u1fff]/g)||[]).length,_lL=t=>(String(t||"").match(/[A-Za-z]/g)||[]).length;
              // FOOTNOTES ARE THE PAGE'S OWN TEXT (owner 2026-09-23, pg-105 col. 329): the site's clean column is shorter than the plate's
              // zone exactly because Migne's footnotes live in <note>s -- counted here so a complete column is never displaced by the OCR blob.
              const _nT=(canon?.notes||[]).join(" ");
              const _noZoneGrc=_shelfRead3&&_gL(canon.grc)<40;   /* a rebuilt page with no Greek of its own: see A REBUILT PAGE WITH NO GREEK below */
              const _grcShort=!_edge&&!_noZoneGrc&&!!(canon?.grc)&&_gL(_pvGrc)>=200&&(_gL(canon.grc)+_gL(_nT))<0.7*_gL(_pvGrc);
              // A COLUMN READ CLEAN FROM ITS SCAN (owner 2026-10-01 'do the latin cleanup': resp #pg-latin-vision-1001) passed its own
              // completeness gate against this very zone -- column + its footnotes -- before it was written; the zone also holds the footnotes,
              // the running head and the OCR's noise, so the clean column is never 'short' and the plate's OCR yields to it.
              const _laVision=_pgVisionLa.has(sf.n)||_pgVisionLa.has(sf.n+1);
              const _laShort=!_edge&&!_laVision&&!!(canon?.la)&&_lL(_pvLat)>=200&&(_lL(canon.la)+_lL(_nT))<0.7*_lL(_pvLat);
              if(canon?.grc&&!_grcShort)sf.grc=canon.grcRich||canon.grc;if(canon?.la&&!_laShort)sf.lat=canon.laRich||canon.la;
              if(_edge){sf.grc=canon.grcRich||canon.grc||"";sf.lat=canon.laRich||canon.la||"";}   /* the zone's other columns are the other work's */
              if(canon){sf.grcParas=canon.grcParas||[];sf.laParas=canon.laParas||[];sf.colParas=canon.colParas||[];   // an EMPTY opening ({}) must still reach the zone-lane rules below
              if(_grcShort){sf.grcParas=[];sf.colParas=sf.colParas.filter(c=>c.lang!=="grc");}
              if(_laShort){const _shL=t=>{const w=String(t||"").toLowerCase().replace(/[^a-z\s]/g," ").split(/\s+/).filter(x=>x.length>=3);const o=new Set();for(let i=0;i+4<=w.length;i++)o.add(w.slice(i,i+4).join(" "));return o;};
                const _A2=_shL(_pvLat),_B2=_shL(canon.la);let _c2=0;_A2.forEach(x=>{if(_B2.has(x))_c2++;});
                if(_B2.size<10||_c2/Math.max(1,Math.min(_A2.size,_B2.size))>=0.15){let lp=[];try{lp=_paras3(_pvLat);}catch(e){}if(!lp.length)lp=[_pvLat];
                  const lcol=(canon.colParas||[]).find(c=>c.lang==="la");sf.laParas=lp;sf.colParas=[...sf.colParas.filter(c=>c.lang!=="la"),{n:String(lcol?lcol.n:sf.n),lang:"la",paras:lp}];sf._pvLatin=true;}
                else sf.lat=canon.laRich||canon.la;}
              // NO GREEK COLUMN (owner 2026-09-15, PG 78 col. 61 'Isidori doctrina'): when the canon carries BOTH printed columns of the
              // opening as Latin and no Greek, the opening has no Greek column — the pageview's ColGreek zone there is the apparatus (the
              // footnote quotations from Isidore's letters), not a lane. Latin direction only; the Greek-only mirror is unverified.
              const _pc=_printedColumns[String(sf.n)]||{},_laCols=(_pc.la||[]).map(Number);
              if(!canon.grc||_grcShort){
                // PAGEVIEW GREEK IS A LANE (owner 2026-09-17, pg-3288 col. 1589 'the greek latin view doesnt have the greek', 'no greek should be
                // discarded'): the canon's reading lane had no Greek for the opening, the volume pageview had 2,293 letters of it, and every
                // alignment basis reads paras.grc/colParas — never the string — so the Latin paired with the English and the Greek vanished.
                // Carve the zone into paragraphs and give it the opening's non-Latin column. Two Latin columns that are one text keyed twice
                // (a secondary lane under the odd column, the reading lane under the even) count as ONE Latin column.
                const _zg=(sf.grc.match(/[\u0370-\u03ff\u1f00-\u1fff]/g)||[]).length,_zl=(sf.grc.match(/[A-Za-z]/g)||[]).length;
                const _laTexts=(canon.colParas||[]).filter(c=>c.lang==="la").map(c=>(c.paras||[]).join(" "));
                const _dupLa=_laTexts.length>=2&&(()=>{const T=s=>new Set(s.toLowerCase().match(/[a-z]{4,}/g)||[]);const A=T(_laTexts[0]),B=T(_laTexts[1]);let i=0;A.forEach(w=>{if(B.has(w))i++;});return i/Math.max(1,Math.min(A.size,B.size))>=0.6;})();
                // ... and only for apparatus-SIZED Greek (owner 2026-09-17, PG 28 page 1605: the canon carries both columns as Latin --
                // the Monitum and De ratione Paschae fill the lower page -- but the plate's upper left column is 916 letters of Greek, the
                // end of the De Trinitate opusculum, with its Latin facing. A Greek zone of column size (>= 600 letters and >= a quarter
                // of the page's Latin) is a lane the canon never carried, not footnote quotations.
                const _laLettersPage=(String(canon.la||"").match(/[A-Za-z]/g)||[]).length;
                const _apparatusSized=_zg<600||_zg<0.25*_laLettersPage;
                const _bothLa=_laCols.includes(sf.n)&&_laCols.includes(sf.n+1)&&!_dupLa&&_apparatusSized;
                // NO GREEK COLUMN (owner 2026-09-15, PG 78 col. 61 'Isidori doctrina'): both printed columns Latin and distinct → the zone is the
                // apparatus (footnote quotations), not a lane. That exception alone still blanks the zone.
                // SURFACE IDENTITY: the surface's own Latin zone must agree with the canon's Latin for the opening before its Greek zone is
                // trusted as the opening's Greek (PG 106 surface 1331 carries another page's text under this number: its zones are somebody
                // else's columns). No canon Latin, or no zone Latin, is no witness against it.
                const _sh=t=>{const w=String(t||"").toLowerCase().replace(/[^a-z\s]/g," ").split(/\s+/).filter(x=>x.length>=3);const o=new Set();for(let i=0;i+4<=w.length;i++)o.add(w.slice(i,i+4).join(" "));return o;};
                const _A=_sh(_pvLat),_B=_sh(canon.la||"");let _c=0;_A.forEach(x=>{if(_B.has(x))_c++;});
                const _pvAgrees=!_B.size||_A.size<10||_c/Math.min(_A.size,_B.size)>=0.15;
                /* A REBUILT PAGE WITH NO GREEK (owner 2026-10-07, yes to the 89 pages): a work the PG rebuild read from the scan carries every column
                   the scan prints; where its page has no Greek, the plate's ColGreek zone is another page's text (PG 12 col. 1321, a Latin page,
                   showed Greek on the Cherubim; PG 30 col. 1171, an index, another page's variant readings) -- the zone lends no Greek there. */
                if(_noZoneGrc)sf.grc="";
                else if(_bothLa)sf.grc="";
                else if(_zg>=40&&_zg>_zl&&_pvAgrees){const gp=[];try{_carveGr(_healGrc(sf.grc),gp);}catch(e){}if(!gp.length)gp.push(_healGrc(sf.grc));
                  const gcol=_laCols.includes(sf.n)?sf.n+1:sf.n;sf.grcParas=gp;sf.colParas=[{n:String(gcol),lang:"grc",paras:gp},...(sf.colParas||[]).filter(c=>+c.n!==gcol)];sf._pvGreek=true;}
              }}}
            window.__grclaDbg={surfs:surfs3.length,pv:!!pvXml3,cols:cols3.length};
            if(surfs3.length){
              _latBuilt=true;
              surfs3.forEach(sf=>{
                flushCol();
                if(!seen.has(sf.n)){seen.add(sf.n);pages.push(sf.n);
                  for(const [D,B] of [[laD,laB],[enD,enB]]){const pb=D.createElement("pb");pb.setAttribute("n",String(sf.n));B.appendChild(pb);}}
                // sentinel the printed heads FIRST — the runhead strip below must never eat
                // an EPISTOLA marker (measured on pgpv 032: 'S. BASILII MAGNI EPISTOLA II.')
                let lt=_mk(sf.lat.replace(/^\d[\d:. ]*\s+/,""));
                // leading page furniture peels in layers on boundary pages (pg-557 427:
                // runhead + '(cod.' apparatus fragments before the text proper) — up to 3 passes
                for(let _st=0;_st<3;_st++){const _b4=lt;
                  lt=lt.replace(/^[A-Z\u00c6\u0152][A-Z\u00c6\u0152\d .,'\u2019:-]{5,60}?\s(?=\u0002|\(|[A-Z\u00c6\u0152]?[a-z\u00e6\u0153])/,"");
                  lt=lt.replace(/^(?:\(cod\.?[^)]{0,16}\)?\.?\s*){1,4}/,"");
                  if(lt===_b4)break;}
                // Migne margin letters, incl. A B pairs -- but never a WORD: Old French "E" ("and") opens sentence after sentence of
                // the Colbertinus formula (owner 2026-09-17, pg-3288 page 1591: "E nequedent ne sunt treis Deus" lost its E). A capital E
                // that begins the text or follows sentence punctuation is a word; a margin letter sits mid-sentence.
                lt=lt.replace(/(^|[.!?;:\u00bb]\s+)E(?=\s+[a-z\u00e6\u0153])/g,"$1\uE000");
                lt=lt.replace(/\s[A-E](?=\s+[a-z\u00e6\u0153])/g,"").replace(/\s[A-E](?=\s+[a-z\u00e6\u0153])/g,"");
                lt=lt.replace(/\uE000/g,"E");
                _colLa=[];_colLa._prune=false;
                _colEn=[];
                for(let k3=sf.n;k3<sf.n+2;k3++){if(enByCol[k3]&&enByCol[k3].length){_colEn.push(...enByCol[k3]);(window.__enUsed=window.__enUsed||new Set()).add(k3);}}
                if(src==="grcla"){
                  const _enMarked=_colEn.map(e=>typeof e==="string"&&e.charCodeAt(0)===1?"\u0002"+e.slice(2)+"\u0003":e);
                  const _enParas=[...(enParasByCol[sf.n]||[]),...(enParasByCol[sf.n+1]||[])].map(e=>e.charCodeAt(0)===1?"\u0002"+e.slice(2)+"\u0003":e);
                  const _byCol=(sf.colParas||[]).map(c=>({n:c.n,lang:c.lang,paras:c.lang==="grc"?(c.paras||[]).map(_healGrc):(c.paras||[]),en:(enParasByCol[+c.n]||[]).map(e=>e.charCodeAt(0)===1?"\u0002"+e.slice(2)+"\u0003":e)}));
                  // PAGEVIEW LATIN IS A LANE (owner 2026-09-22, pg-1924 page 27 'something deeply wrong with this interface'): a page with no
                  // canon opening at all -- Fabricius' Notitia, Latin only -- reached the aligner as a bare string, and every basis reads
                  // paragraph lists, so the printed-paragraphs basis set the English beside an empty Latin lane. With neither Greek nor Latin
                  // paragraphs, the page's own zone Latin is carved into paragraphs, as the zone Greek already is (PAGEVIEW GREEK IS A LANE).
                  const _laP=((sf.laParas||[]).length||(sf.grcParas||[]).length)?(sf.laParas||[]):_paras3(lt);
                  // A SECOND VERSION APART (owner 2026-10-11, "fix origen to be better"): Migne prints the old Latin version of a page
                  // (VETUS INTERPRETATIO in Origen's Matthew, BILLII INTERPRETATIO in Irenaeus) as a block under both columns. Its
                  // paragraphs swelled the Latin count, no pairing basis held, and the page fell to the printed-paragraphs basis, which
                  // puts the WHOLE Latin -- the version too -- under the first Greek paragraph (PG 13 col. 1269). When the block runs from
                  // its label to the page's end in both the Latin and the English, it is cut off before the page is aligned and follows
                  // the aligned rows as its own Latin | English rows.
                  const _vHd=t=>{const m=/^\s*\u0002([^\u0003]+)\u0003/.exec(String(t||""));return m?m[1].replace(/\u0007[\s\S]*$/,"").replace(/\s+/g," ").trim().toLowerCase():null;};
                  const _vAt=list=>(list||[]).findIndex(t=>{const h=_vHd(t);return !!h&&frVersHead(h);});
                  const _vTail=(list,i)=>i>=0&&!list.slice(i+1).some(t=>{const h=_vHd(t);return h!==null&&!frVersHead(h)&&!/^(?:caput|cap\.|chapter)\s+[ivxlc\d]+\.?$/.test(h);});   // the version's own chapter heads (CAPUT II.) stay in it
                  const _vCut=str=>{const re=/\u0002([^\u0003]+)\u0003/g;let m;while((m=re.exec(str))){if(frVersHead(m[1].replace(/\u0007[\s\S]*$/,"").replace(/\s+/g," ").trim().toLowerCase()))return m.index;}return -1;};
                  const _vLa=_vAt(_laP),_vEn=_vAt(_enParas),_enAll=_enMarked.join(" "),_vLt=_vCut(lt),_vEt=_vCut(_enAll);
                  // ...and where the block is not one run to the page's end (PG 13: the version keeps its own section numbers '58.',
                  // a new tome opens mid-page between two blocks, a main-text head runs into the label in one folded paragraph), each
                  // lane's paragraphs are parted: a paragraph led by the label opens the version, a paragraph led by any other head
                  // (CAPUT / CHAPTER / a bare section number excepted) returns to the page's own text.
                  const _vLead=t=>{const o=[],x=String(t||""),re=/\s*\u0002([^\u0003]+)\u0003/y;let m;while((m=re.exec(x)))o.push({h:m[1].replace(/\u0007[\s\S]*$/,"").replace(/\s+/g," ").trim().toLowerCase(),raw:m[1],at:m.index});return o;};
                  // A VERSION'S OWN HEADS keep it open: its chapter heads (CAPUT II.) and bare section numbers; and in Gregory's poems (PG 37-38,
                  // owner 2026-10-11 "fix all of these") each poem's title in the metrical version -- printed with its translator ('(Billio
                  // interprete.)', '(Eodem interprete.)'), numbered as a poem the page's own text titled before the version began ('LXXVII.
                  // ALIUD.' after 'LXXVII. Aliud *.'), or standing right after the label
                  const _vNum=h=>{const m=/^([ivxlc]+|\d+)\.\s/.exec(h);return m?m[1]:null;};
                  const _vOwn=(x,nums)=>/^(?:caput|cap\.|chapter)\s+[ivxlc\d]+\.?$/.test(x.h)||/^\d+\.?$/.test(x.h)
                    ||/\binterprete\b|\btranslat(?:ed|or)\b/i.test(x.raw||"")||(!!_vNum(x.h)&&nums.has(_vNum(x.h)));
                  const _isH=t=>!String(t||"").replace(/\u0002[^\u0003]*\u0003/g,"").trim();
                  // each lane parted into the page's own text (main) and its version blocks, each block with the place it opened in main
                  const _vPart=list=>{const main=[],vers=[],blocks=[],nums=new Set();let inV=false,seen=false,fresh=false,cur=null;
                    const toV=t=>{if(!inV||!cur){cur={at:main.length,items:[]};blocks.push(cur);}cur.items.push(t);vers.push(t);inV=seen=true;fresh=_isH(t);};
                    for(const t0 of list||[]){const t=String(t0||"").trim();if(!t)continue;const L=_vLead(t),vi=L.findIndex(x=>frVersHead(x.h));
                      if(!seen)(vi<0?L:L.slice(0,vi)).forEach(x=>{const n=_vNum(x.h);if(n)nums.add(n);});
                      if(vi>0&&L.slice(0,vi).every(x=>!frVersHead(x.h))){main.push(t.slice(0,L[vi].at).trim());inV=false;toV(t.slice(L[vi].at).trim());continue;}
                      if(vi===0){toV(t);continue;}
                      if(inV&&L.length&&!fresh&&!_vOwn(L[0],nums))inV=false;
                      if(inV)toV(t);else{main.push(t);fresh=false;}}
                    return {main:main.filter(Boolean),vers,seen,blocks};};
                  const _PL=_vPart(_laP),_PE=_vPart(_enParas);
                  const _vSplit=_PL.seen&&_PE.seen&&_PL.main.length>0&&_PE.main.length>0&&_PL.vers.length>0&&_PE.vers.length>0;
                  const _vSimple=_vSplit&&_vLa>0&&_vEn>0&&_vLt>0&&_vEt>0&&_vTail(_laP,_vLa)&&_vTail(_enParas,_vEn);   // one block to the page's end: cut the strings at the label
                  // THE VERSION IS NEVER GREEK: the copy of its label the assembler set in the Greek column -- at its foot (PG 13 col. 1009), or
                  // mid-page before the next chapter (PG 2 col. 775, where the next chapter's Greek then opened inside the version) -- goes,
                  // and so do heads after the Greek's last words that the version itself carries (PG 5 col. 717: CAPUT XII., CAPUT XIII.)
                  const _hN=h=>String(h).replace(/\u0007[\s\S]*$/,"").replace(/\s+/g," ").trim().toLowerCase();
                  const _vHs=new Set([..._PL.vers,..._PE.vers].flatMap(t=>[...String(t).matchAll(/\u0002([^\u0003]+)\u0003/g)].map(m=>_hN(m[1]))));
                  const _vNoLab=t=>String(t||"").replace(/\s*\u0002([^\u0003]+)\u0003/g,(m,h)=>frVersHead(_hN(h))?"":m).trim();
                  const _vNoTail=t=>{let x=_vNoLab(t);for(;;){const m=/\s*\u0002([^\u0003]+)\u0003\s*$/.exec(x);if(!m||!_vHs.has(_hN(m[1])))break;x=x.slice(0,m.index);}return x.trim();};
                  let _gP=(sf.grcParas||[]).map(_healGrc);
                  if(_vSplit){_gP=_gP.map(_vNoLab);while(_gP.length&&!(_gP[_gP.length-1]=_vNoTail(_gP[_gP.length-1])))_gP.pop();_gP=_gP.filter(Boolean);}
                  const aligned=_vSplit
                    ?window.FRPgParallel.alignOpening(_vNoTail(_healGrc(sf.grc)),_vSimple?lt.slice(0,_vLt):_PL.main.join(" "),_vSimple?_enAll.slice(0,_vEt):_PE.main.join(" "),{grc:_gP,la:_PL.main,en:_PE.main,byCol:_byCol})
                    :window.FRPgParallel.alignOpening(_healGrc(sf.grc),lt,_enAll,{grc:(sf.grcParas||[]).map(_healGrc),la:_laP,en:_enParas,byCol:_byCol});
                  /* LONG UNPAIRED PLATES (report #37, owner 10-29 "fix 37"): when an opening has no pairing basis and Greek, Latin and English are each
                     2,000+ characters, all three are cut into the same number of sentence-bounded pieces (about 1,600 characters) and paired in order */
                  if(aligned.basis==="printed-opening"){const _wl=x=>_tlen(String(x||"").replace(/[\u0002\u0003]/g,"")),_ks=(t,k)=>{const s=_splitSents(String(t||""));if(s.length<k)return null;const tot=s.reduce((a,x)=>a+_tlen(x),0),per=tot/k,out=[];let cur="",acc=0;for(const sn of s){cur=cur?cur+" "+sn:sn;acc+=_tlen(sn);if(acc>=per*(out.length+1)&&out.length<k-1){out.push(cur);cur="";}}if(cur)out.push(cur);while(out.length<k)out.push("");return out;};const _R2=[];for(const r of aligned.rows){const lg=_wl(r.grc),ll=_wl(r.la),le=_wl(r.en);if(lg>=2000&&ll>=2000&&le>=2000){const k=Math.ceil(Math.max(lg,ll,le)/1600),G=_ks(r.grc,k),L=_ks(r.la,k),E=_ks(r.en,k);if(G&&L&&E){for(let i=0;i<k;i++)_R2.push({grc:G[i],la:L[i],en:E[i]});continue;}}_R2.push(r);}if(_R2.length>aligned.rows.length){aligned.rows=_R2;aligned.basis="printed-opening-wallsplit";}}
                  if(_vSplit&&aligned.basis!=="column-paragraphs"){   // the column basis pairs whole columns, the block included
                    const _fold=list=>{const o=[];let pend="";for(const t of list){const v=String(t||"").trim();if(!v)continue;if(/^\u0002[^\u0003]*\u0003$/.test(v)){pend+=v+" ";continue;}o.push((pend+v).trim());pend="";}if(pend.trim())o.push(pend.trim());return o;};
                    // WHERE THE PAGE PRINTS IT (owner 2026-10-11, "fix all of these"): a version printed mid-page -- the page's own text resumes
                    // after it (PG 2 col. 775 EPISTOLAE PARS SECUNDA; PG 5 cols. 661, 717 the next letter) -- or twice (PG 5 col. 1255) stands
                    // after as many of the page's own paragraphs as the page prints before it, when the rows pair those paragraphs one for
                    // one; otherwise after them all, as before
                    const _fh=window.FRPgParallel.foldHeads,_nP=list=>_fh?_fh(list).filter(t=>!_isH(t)).length:-1;
                    const BL=_PL.blocks,BE=_PE.blocks,same=BL.length>0&&BL.length===BE.length;
                    const nL=_nP(_PL.main),nE=_nP(_PE.main),nG=_nP(_gP);
                    const pos=same?BL.map((b,i)=>{const x=_nP(_PL.main.slice(0,b.at)),y=_nP(_PE.main.slice(0,BE[i].at));return x===y?x:-1;}):[];
                    const okPos=same&&pos.every(x=>x>=0)&&nL>=0&&nL===nE&&aligned.rows.length===nL&&(aligned.basis==="paragraphs"||(aligned.basis==="printed-paragraphs"&&(nG===nL||nG===0)));
                    // ...or, where the rows do not pair one for one (a flow page), before the row that opens with the head the page prints
                    // right after the version (PG 5 col. 717: AD POLYCARPUM., whose copy opens the Greek of the next letter)
                    let anc=[];
                    // (a head ending the page reaches the Latin list with the next page, never this one: the English, which keeps it, says
                    // the page's own text goes on after the version, and the version then stands after as many paragraphs as precede it)
                    if(same&&!okPos){let lo=0;anc=BL.map((b,i)=>{const nx=_PL.main[b.at],ne=_PE.main[BE[i].at];
                      if(nx===undefined&&ne===undefined)return aligned.rows.length;
                      const hs=[...(nx!==undefined?_vLead(nx):[]),...(ne!==undefined?_vLead(ne):[])].map(x=>x.h);
                      if(hs.length)for(let r=lo;r<aligned.rows.length;r++){const R=aligned.rows[r];if([R.grc,R.la,R.en].some(t=>_vLead(t||"").some(x=>hs.includes(x.h)))){lo=r;return r;}}
                      if(pos[i]>=lo&&pos[i]<aligned.rows.length){lo=pos[i];return pos[i];}
                      return -1;});
                      if(anc.some(x=>x<0))anc=[];}
                    const placed=okPos||anc.length>0;
                    const blocks=same?BL.map((b,i)=>({la:b.items,en:BE[i].items,at:okPos?pos[i]:(anc.length?anc[i]:-1)})):[{la:_PL.vers,en:_PE.vers,at:-1}];
                    const rowsOf=b=>{const vl=_fold(b.la),ve=_fold(b.en);return vl.length===ve.length?vl.map((t,i)=>({grc:"",la:t,en:ve[i]})):[{grc:"",la:vl.join(" "),en:ve.join(" ")}];};
                    let nrows=0,mid=0;
                    if(placed)for(let k=blocks.length-1;k>=0;k--){const rs=rowsOf(blocks[k]),at=Math.min(blocks[k].at,aligned.rows.length);if(at<aligned.rows.length)mid++;aligned.rows.splice(at,0,...rs);nrows+=rs.length;}
                    else blocks.forEach(b=>{const rs=rowsOf(b);aligned.rows.push(...rs);nrows+=rs.length;});
                    const VA=(window.__versApart=window.__versApart||{pages:0,rows:0,parted:0,mid:0});VA.pages++;VA.rows+=nrows;if(!_vSimple)VA.parted=(VA.parted||0)+1;if(mid)VA.mid=(VA.mid||0)+1;}
                  // Keep printed headings visible in their own lane, without guessing
                  // their counterparts. Their opening remains a usable outline target.
                  const marked=aligned.rows.map(r=>r.en).join(" ");
                  const heads=[...marked.matchAll(/\u0002([^\u0003]+)\u0003/g)];
                  const sourceHeads=heads.length?heads:[...sf.grc.matchAll(/\u0002([^\u0003]+)\u0003/g)];
                  for(const h of sourceHeads){if(!struct.some(x=>x.page===sf.n&&x.title===h[1].split("\u0007")[0].slice(0,140)))struct.push({title:h[1].split("\u0007")[0].slice(0,140),page:sf.n,depth:2});}
                  // a row with no Greek is the Latin itself (a Latin-only opening), not an under-voice beneath nothing
                  _colLa=aligned.rows.map(r=>r.grc?(r.grc+(r.la?"\u0006"+r.la:"")):(r.la||""));_colLa._aligned=true;_colLa._flow=aligned.basis==="printed-paragraphs";_colEn=aligned.rows.map(r=>r.en);
                }else lt.split(/(?<=[.!?])\s+(?=[A-Z\u00c6\u0152]{2,}(?:\s+[A-Z\u00c6\u0152]{2,}\.?)+)/)
                  .forEach(seg2=>_paras3(seg2).forEach(t2=>_colLa.push(t2)));
              });
              flushCol();
            }
          }
        }
      }catch(e){window.__grclaErr=String(e&&e.stack||e).slice(0,300);}
      window.__pgLatFallback=!_latBuilt;
    }
    // BOUNDARY HEAL: the recovered opening column(s) lead the reading order, before the
    // canon's own first pb — the work now begins where it begins on the plate
    if(!_latBuilt&&pggap&&!_pgOwned.size){Object.keys(pggap).map(Number).filter(Boolean).sort((a,b)=>a-b).forEach(n=>{
      const t=String(pggap[n]||"");if(t.length<60)return;
      addPb(n);
      // the sidecar is CURATED (prev-work tail already cut, vision-cleaned) — it wins
      // over the raw zone the addPb machinery may have pushed for this column
      _colLa.length=0;_colLa._zoned=true;_carveGr(t,_colLa);});}
    // MARKERLESS CANON + sidecar EN (owner 2026-08-18 'want en to read well'): open the
    // page BEFORE the walk so source and translation pair on one folio — otherwise the
    // walked text flushes ahead of the synthesized pb and the lanes render as two walls.
    // SECONDARY-ONLY CANON (owner 2026-08-18: index/anthology docs whose whole body is one
    // witness div rendered BLANK — the walk skips witness divs): when no reading content
    // exists outside witness divs, the largest witness div IS the document — walk it.
    // A PAGE WITH NO SOURCE TEXT (see flushCol): the reading lanes' pages that carry no text while their English does. The volume
    // pageview is fetched only when one of them needs a zone (the Greek and Latin views already fetch it for every page).
    // 09-23: the Latin view too (owner "all the pages catalogued and linked"): a work whose rich facing-Latin lane keeps the Latin view
    // off the pageview path appended its ORPHAN OPENINGS (English-keyed pages, e.g. pg-1692 col. 1487) with an empty source lane
    if((src==="grc"||src==="la"||src==="ocr")&&!_latBuilt&&body)try{
      const _ptx={},_plist=[];let _pc=null;
      (function tw(node){for(const ch of node.children){const ty=ch.getAttribute?ch.getAttribute("type"):null;
        if(ch.localName==="div"){if(window.FRMigneNavigation.isReadingDivision(ty))tw(ch);continue;}
        if(ch.localName==="pb"){const nn=+ch.getAttribute("n");if(nn){_pc=nn;if(!(nn in _ptx)){_ptx[nn]=0;_plist.push(nn);}}}
        else if((ch.localName==="p"||ch.localName==="head")&&_pc)_ptx[_pc]+=(ch.textContent.match(/[A-Za-z\u0370-\u03ff\u1f00-\u1fff]/g)||[]).length;}})(body);
      const _front=n=>typeof _pgFrontLabels==="object"&&_pgFrontLabels&&_pgFrontLabels[n];
      const _need=_plist.filter(n=>_ptx[n]<40&&[...(enByCol[n]||[]),...(enByCol[n+1]||[])].join(" ").replace(/\u000E[^\u000E\u000F]*\u000F/g,"").length>=120&&!_front(n));
      // ORPHAN OPENINGS (owner 2026-09-22 "exceeds patrologia-graeca site"; pg-2175 cols 695–1461 read as English beside an empty lane):
      // an opening whose English exists but whose reading lanes carry no page marker is appended after the walk; its plate fills it too.
      _need.push(...[...new Set(Object.keys(enByCol).map(Number).filter(Boolean).map(n=>n%2?n:n-1))].filter(p=>!(p in _ptx)&&!((p+1) in _ptx)&&[...(enByCol[p]||[]),...(enByCol[p+1]||[])].join(" ").replace(/\u000E[^\u000E\u000F]*\u000F/g,"").length>=120&&!_front(p)));
      if(_need.length){
        _pvFill={};const _zw=[];
        for(const n of _need){const op=_canonOpenings[String(n)];
          if(src==="la"){if(op&&(op.laParas||[]).length)_pvFill[n]=op.laParas.slice();else _zw.push(n);continue;}
          if(src==="ocr"){_zw.push(n);continue;}                 // the page transcription reads the plate itself
          if(op&&(op.grcParas||[]).length)_pvFill[n]=op.grcParas.slice();else _zw.push(n);}
        const pvW4=[...doc.querySelectorAll("witness")].find(w=>w.getAttribute("xml:id")==="pageview");
        const pvUrl4=pvW4?((pvW4.textContent.match(/https?:\/\/\S+/)||[])[0]||null):null;
        let pv4=null;
        if(_zw.length&&pvUrl4){window.__pgpvCache=window.__pgpvCache||{};
          window.__pgpvCache[pvUrl4]=window.__pgpvCache[pvUrl4]||fetch(pvUrl4+(pvUrl4.includes("?")?"&":"?")+"v="+encodeURIComponent(window.__FR_VER||"pg-source-20260914")).then(r=>r.ok?r.text():null).catch(()=>null);
          const x4=await window.__pgpvCache[pvUrl4];if(x4)pv4=new DOMParser().parseFromString(x4,"application/xml");}
        // the zone lane's own furniture strip: the printed column number, the running title, '(cod.' crumbs, Migne's margin letters
        const _zLat=t=>{t=String(t).replace(/^\d[\d:. ]*\s+/,"");
          for(let _st=0;_st<3;_st++){const _b4=t;
            t=t.replace(/^[A-Z\u00c6\u0152][A-Z\u00c6\u0152\d .,'\u2019:-]{5,60}?\s(?=\(|[A-Z\u00c6\u0152]?[a-z\u00e6\u0153])/,"");
            t=t.replace(/^(?:\(cod\.?[^)]{0,16}\)?\.?\s*){1,4}/,"");if(t===_b4)break;}
          t=t.replace(/(^|[.!?;:\u00bb]\s+)E(?=\s+[a-z\u00e6\u0153])/g,"$1\uE000").replace(/\s[A-E](?=\s+[a-z\u00e6\u0153])/g,"").replace(/\s[A-E](?=\s+[a-z\u00e6\u0153])/g,"").replace(/\uE000/g,"E");
          return t.replace(/\bDigitized\s+by\s+Google\b/gi," ").replace(/\s+/g," ").trim();};
        for(const n of _zw){const op=_canonOpenings[String(n)],sf4=pv4?pv4.querySelector('surface[n="'+n+'"]'):null;
          const zt=ty=>sf4?[...sf4.querySelectorAll("zone")].filter(z=>(z.getAttribute("type")||"").includes(ty)).map(z=>z.textContent.replace(/\s+/g," ").trim()).join(" ").trim():"";
          const g4=_healGrc(zt("ColGreek").replace(/^\d+\s+[^\u0370-\u03ff]{0,120}?(?=[\u0370-\u03ff])/,"").replace(/\s+\d+\s*$/,"")),l4=_zLat(zt("ColLatin"));
          const gl=(g4.match(/[\u0370-\u03ff\u1f00-\u1fff]/g)||[]).length,ll=(l4.match(/[A-Za-z]/g)||[]).length;
          if(src==="ocr"){const o4=[];if(gl>=40)o4.push(g4);if(ll>=200)_chunkText(l4,700).forEach(t=>o4.push(t));if(o4.length)_pvFill[n]=o4;continue;}
          if(src==="la"){                                   // the Latin view reads the plate's Latin first
            if(ll>=200)_pvFill[n]=_chunkText(l4,700);
            else if(gl>=40)_pvFill[n]=[g4];
            continue;}
          if(gl>=600&&gl>=0.25*ll)_pvFill[n]=[g4];
          else if(op&&(op.laParas||[]).length){_pvFill[n]=op.laParas.slice();(window.__pgFillLa=window.__pgFillLa||new Set()).add(n);}
          else if(ll>=200){_pvFill[n]=_chunkText(l4,700);(window.__pgFillLa=window.__pgFillLa||new Set()).add(n);}
          else if(gl>=40)_pvFill[n]=[g4];}
      }
    }catch(e){window.__pvFillErr=String(e&&e.stack||e).slice(0,300);}
    let wroot=body;
    if(body){
      const rd=[...body.children].some(ch=>!(ch.localName==="div"&&["translation","secondary","diplomatic"].includes(ch.getAttribute("type")||"")));
      if(!rd){let best=null;
        for(const ch of body.children){const L=(ch.textContent||"").length;if(!best||L>best[0])best=[L,ch];}
        if(best)wroot=best[1];}
    }
    if(wroot&&!wroot.querySelector("pb,milestone")&&!pages.length){
      const ks=Object.keys(enByCol).map(Number).filter(Boolean);
      addPb(ks.length?Math.min(...ks):1);}
    if(wroot&&!_latBuilt)walk(wroot,0);
  }
  flushCol();
  // BODY-vs-SCAN arbitration (pg-658 class): where the body's Greek disagrees with the
  // zone of ITS OWN page, the zone (scan-true) replaces it — the English + facsimile
  // already agree with the zone, so this restores three-lane alignment.
  if(_pgZone&&src==="grc"&&_zoneReplace){
    // pages built from the SITE vtx (body-verified) are FINAL — the zones never overrule them
    const zsh=t=>{t=(t||"").replace(/[^\u0370-\u03ff\u1f00-\u1fff]/g,"");const o=new Set();
      for(let i=0;i+12<=t.length;i+=3)o.add(t.slice(i,i+12));return o;};
    const kids=[...laB.childNodes];let pgN2=null,buf2=[],els=[];
    const arb=()=>{if(pgN2==null||!els.length||_pgFrontLabels[pgN2])return;if(window.__vtxApplied&&window.__vtxApplied.has(pgN2))return;
      const zn3=_pgZone[pgN2];if(!zn3||zn3.length<200)return;
      if((buf2.join(" ").match(/[\u0370-\u03ff\u1f00-\u1fff]/g)||[]).length>=200)return;   // the transcription, as is (owner 2026-09-23)
      const A=zsh(buf2.join(" ")),Z2=zsh(zn3);
      if(!A.size)return;
      let c=0;A.forEach(x=>{if(Z2.has(x))c++;});
      if(c/Math.min(A.size,Z2.size)<0.15){
        const ref=els[els.length-1].nextSibling;
        els.forEach(e2=>e2.remove());
        _chunkText(zn3,900).forEach(t2=>{const e2=laD.createElement("p");e2.textContent=_tidy(t2);
          laB.insertBefore(e2,ref||null);});
      }};
    kids.forEach(k=>{if(k.localName==="pb"){arb();pgN2=+k.getAttribute("n");buf2=[];els=[];}
      else if(k.localName==="p"&&pgN2!=null){buf2.push(k.textContent||"");els.push(k);}});
    arb();
  }
  // columns whose English exists but whose source lane never page-broke: append them in
  // column order so no translation is silently dropped (pg-658 lost 43 of 63 columns).
  // ORPHAN OPENINGS (owner 2026-09-22): an orphan column opens its PAGE -- the odd column of the opening, unless that column is already
  // a page -- and the page takes both columns' English (one opening, one page; before, cols 801 and 802 became two English-only folios).
  [...new Set(Object.keys(enByCol).map(Number).filter(n=>!seen.has(n)&&!(window.__enUsed&&window.__enUsed.has(n))).map(n=>n%2===0&&!seen.has(n-1)?n-1:n))].sort((a,b)=>a-b).forEach(n=>{
    if(n%2===1&&window.__pgPbNext[n]===undefined&&!seen.has(n+1))window.__pgPbNext[n]=n+2;addPb(n);});
  flushCol();
  // COMPLETE PER PAGE in the Greek view (owner 2026-09-17 "just make sure the latin and greek is shown completely per page"; census
  // 2026-09-22: 8,558 printed pages whose only work carries under 30% of its plate's text -- pg-2466 col. 175 holds 769 letters of a
  // 1,192-letter Greek column). The Greek . Latin view's rule, in the Greek view, after the walk (when every page is known): a page
  // whose Greek carries under 70% of its own plate's Greek zone reads that zone. Only a page that is its whole opening -- a work that
  // makes the even column a page of its own (pg-293 keys its Greek there) would print the zone twice -- never front matter or a page
  // the site's columns built, and only a page with English beside it.
  if(_pgZone&&src==="grc"){
    const _gr=t=>(String(t||"").match(/[\u0370-\u03ff\u1f00-\u1fff]/g)||[]).length,_pset=new Set(pages),_enL={};
    {let c0=null;for(const k of [...enB.childNodes]){if(k.localName==="pb")c0=+k.getAttribute("n");
      else if(k.localName==="p"&&c0!=null)_enL[c0]=(_enL[c0]||0)+(k.textContent||"").trim().length;}}
    let pn=null,pbN=null,els=[];
    const _pt={},_pl=[];{let c1=null;for(const k of [...laB.childNodes]){if(k.localName==="pb"){c1=+k.getAttribute("n");if(!(c1 in _pt)){_pt[c1]="";_pl.push(c1);}}
      else if(k.localName==="p"&&c1!=null)_pt[c1]+=" "+(k.textContent||"");}}
    const _caps=t=>{const L=String(t).replace(/[^\u0370-\u03ff\u1f00-\u1fff]/g,"");return L&&L===L.toUpperCase();};
    const _capsTail=t=>{const w=String(t).split(/\s+/);let k=w.length;while(k>0&&_caps(w[k-1]))k--;   // a running title closing the zone
      return w.slice(k).join("").replace(/[^\u0370-\u03ff\u1f00-\u1fff]/g,"").length>=12?w.slice(0,k).join(" "):String(t);};
    // the column foot's apparatus the OCR folded into the Greek zone (pg-2466 col. 175 ends 'ευστοχήσειε. εὑρεῖν. Β περισταίη. ἐκείνου.'):
    // what follows the last sentence of 40+ Greek letters is dropped from what the zone adds when it is two or more fragments (a lone
    // short closing sentence stays)
    const _appTail=t=>{const fr=String(t).split(/(?<=[.\u00b7;\u0387])\s+/);let j=fr.length-1;
      while(j>=0&&_gr(fr[j])<40)j--;return j>=0&&fr.length-1-j>=2?fr.slice(0,j+1).join(" "):String(t);};
    const _capsHead=t=>{const w=String(t).split(/\s+/);let k=0;while(k<w.length&&_caps(w[k]))k++;
      return w.slice(0,k).join("").replace(/[^\u0370-\u03ff\u1f00-\u1fff]/g,"").length>=12?w.slice(k).join(" "):String(t);};
    const done=()=>{
      if(pn==null||pn%2!==1||_pset.has(pn+1))return;
      if((typeof _pgFrontLabels==="object"&&_pgFrontLabels&&_pgFrontLabels[pn])||(window.__vtxApplied&&window.__vtxApplied.has(pn)))return;
      const zg=String(_pgZone[pn]||""),gz=_gr(zg);if(gz<600||(_enL[pn]||0)<120)return;
      // COMPLETE, NOT OVERRIDE (owner 2026-09-23, evening): a page with text of its own is never REPLACED by the zone (the replace branch
      // below is barred when the page holds >= 200 Greek letters), but what the plate prints BEFORE its first words and AFTER its last
      // still joins the page -- 3,738 rebuilt pages carry a site column thinner than 60% of their plate.
      const _ownG=_gr(els.map(e=>e.textContent||"").join(" "));
      const gc=els.reduce((n,e)=>n+_gr(e.textContent),0);if(gc>=0.7*gz)return;
      // MERGE, don't replace: the canon's own paragraphs stay (the zone OCR can clip a column's first line -- pg-2466 col. 175 keeps
      // 'Ὁ δὲ Μονομαχάτος…'); the plate adds what lies BEFORE the canon's first words and AFTER its last, located on accent-free
      // Greek letters. A canon the zone cannot place is replaced only when it is a scrap (< 30% of the zone).
      const _nz=t=>{const o=[],m=[],s0=String(t||"");for(let i=0;i<s0.length;i++){
          const c=s0[i].normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\u03c2/g,"\u03c3");
          for(const ch of c)if(ch>="\u03b1"&&ch<="\u03c9"){o.push(ch);m.push(i);}}return [o.join(""),m];};
      const ct=els.map(e=>e.textContent||"").join(" "),[cz]=_nz(ct),[zz,zm]=_nz(zg);
      const hd=cz.slice(0,40),tl=cz.slice(-40),hi=hd.length>=30?zz.indexOf(hd):-1,ti=tl.length>=30?zz.lastIndexOf(tl):-1;
      const mkP=t=>{const e=laD.createElement("p");e.textContent=_tidy(t);return e;};
      if((hi>=0||ti>=0)&&!(hi>=0&&ti>=0&&ti<hi)){   // each end on its own: a zone that clipped the column's first line still places the canon's last words
        let pre=hi>0?_capsHead(zg.slice(0,zm[hi]).trim()):"",end=ti>=0?ti+tl.length-1:-1,suf=end>=0&&end+1<zz.length?_appTail(_capsTail(zg.slice(zm[end]+1).trim())):"";
        // a page break set a paragraph early or late is not missing text: what the zone adds must not open the next page or close the previous
        const _ix=_pl.indexOf(pn),_nxT=_ix>=0&&_ix+1<_pl.length?_nz(_pt[_pl[_ix+1]])[0]:"",_pvT=_ix>0?_nz(_pt[_pl[_ix-1]])[0]:"";
        const sufH=_nz(suf)[0].slice(0,40),preT=_nz(pre)[0].slice(-40);
        if(sufH.length>=30&&_nxT.includes(sufH))suf="";
        if(preT.length>=30&&_pvT.includes(preT))pre="";
        if(_gr(pre)+_gr(suf)<100)return;
        const first=els.length?els[0]:(pbN?pbN.nextSibling:null),after=els.length?els[els.length-1].nextSibling:(pbN?pbN.nextSibling:null);
        if(_gr(pre)>=40)_chunkText(pre,900).forEach(t=>laB.insertBefore(mkP(t),first||null));
        if(_gr(suf)>=40)_chunkText(suf,900).forEach(t=>laB.insertBefore(mkP(t),after||null));
      }else if(gc<0.3*gz&&_zoneReplace&&_ownG<200){   // replacing is the zone-arbitration's call: pure-Greek bodies keep their text (owner 2026-08-18, pg-3223's dirty vol-34 zones); never a page with its own Greek (2026-09-23)
        const ref=els.length?els[els.length-1].nextSibling:(pbN?pbN.nextSibling:null);
        els.forEach(e=>e.remove());_chunkText(zg,900).forEach(t=>laB.insertBefore(mkP(t),ref||null));
      }else return;
      window.__pgZoneComplete=(window.__pgZoneComplete||0)+1;};
    [...laB.childNodes].forEach(k=>{if(k.localName==="pb"){done();pn=+k.getAttribute("n");pbN=k;els=[];}
      else if(k.localName==="p"&&pn!=null)els.push(k);});
    done();
  }
  // FACS-CARRIER PRUNE (owner 2026-08-18 'vtx/en/facs should track by design'): Migne
  // canons emit <pb> for the PAGE (facs carrier) and key the Greek to the column
  // <milestone> right after it — the pb's own column is the facing LATIN column. A pb
  // whose folio would be empty in BOTH lanes is page furniture, not a content page:
  // drop it and hand its facs to the next real page (pg-1837: 285 empty folios).
  {const prune=(B)=>{const out=[];let curPb=null,has=false;
     for(const k of [...B.childNodes]){
       if(k.localName==="pb"){if(curPb!==null)out.push([curPb,has]);curPb=k;has=false;}
       else if(k.localName==="p"&&(k.textContent||"").trim().length>0)has=true;}
     if(curPb!==null)out.push([curPb,has]);return out;};
   const laHas={} ,enHas={};
   prune(laB).forEach(([pb,h])=>{laHas[+pb.getAttribute("n")]=h;});
   prune(enB).forEach(([pb,h])=>{enHas[+pb.getAttribute("n")]=h;});
   const dead=pages.filter(n=>!laHas[n]&&!enHas[n]);
   if(dead.length&&dead.length<pages.length*0.7){
     const deadSet=new Set(dead);
     for(const B of [laB,enB]){
       [...B.childNodes].forEach(k=>{if(k.localName==="pb"&&deadSet.has(+k.getAttribute("n")))B.removeChild(k);});}
     for(let i=0;i<pages.length;i++){
       if(!deadSet.has(pages[i]))continue;
       const nx2=pages.slice(i+1).find(n=>!deadSet.has(n));
       if(nx2!==undefined&&facs[pages[i]]&&!facs[nx2])facs[nx2]=facs[pages[i]];}
     for(let i=pages.length-1;i>=0;i--)if(deadSet.has(pages[i]))pages.splice(i,1);
   }}
  // OPENING MERGE (owner 2026-08-27 pg-3084 'trouble to sync col with english'): Migne's
  // pb carries the facing-LATIN column and the Greek rides the milestone AFTER it — the
  // opening's EN lands on the pb folio and its Greek on the next, reading as two
  // half-empty pages. When adjacent folios are STRICTLY complementary (one-sided,
  // opposite ways), fuse them into the first — pure structure, no text touched.
  {const _has=(B)=>{const m={};let cur=null,h=false;
     for(const k of [...B.childNodes]){
       if(k.localName==="pb"){if(cur!==null)m[cur]=m[cur]||h;cur=+k.getAttribute("n");h=false;}
       else if((k.localName==="p"||k.localName==="head")&&(k.textContent||"").replace(/\u00A0/g,"").trim().length>0)h=true;}
     if(cur!==null)m[cur]=m[cur]||h;return m;};
   const laH=_has(laB),enH=_has(enB);
   for(let i=0;i<pages.length-1;i++){
     const a=pages[i],b2=pages[i+1];
     if(b2!==a+1)continue;
     const comp=(laH[a]&&!enH[a]&&!laH[b2]&&enH[b2])||(!laH[a]&&enH[a]&&laH[b2]&&!enH[b2]);
     if(!comp)continue;
     for(const B of [laB,enB])
       [...B.childNodes].forEach(k=>{if(k.localName==="pb"&&+k.getAttribute("n")===b2)B.removeChild(k);});
     if(!facs[a]&&facs[b2])facs[a]=facs[b2];
     pages.splice(i+1,1);
     // RE-PAIR the fused folio: its cells were built as one-sided placeholders per half —
     // gather both lanes' real texts and align them side by side again
     const _coll=(B)=>{const ts=[];let on=false;
       for(const k of [...B.childNodes]){
         if(k.localName==="pb"){on=(+k.getAttribute("n")===a);continue;}
         if(on&&k.localName==="p"){const t=(k.textContent||"").replace(/\u00A0/g,"").trim();
           if(t)ts.push(k.textContent);k.remove();}}
       return ts;};
     const _laT=_coll(laB),_enT=_coll(enB);
     const _ref=(B)=>{let on=false;
       for(const k of [...B.childNodes]){
         if(k.localName==="pb"){if(on)return k;if(+k.getAttribute("n")===a)on=true;}}
       return null;};
     const _rl=_ref(laB),_re=_ref(enB);
     _alignPair(_laT,_enT).forEach(([l2,e2])=>{
       const p1=laD.createElement("p");p1.textContent=l2||"\u00A0";laB.insertBefore(p1,_rl);
       const p2=enD.createElement("p");p2.textContent=e2||"\u00A0";enB.insertBefore(p2,_re);});
   }}
  if(!pages.length)pages.push(1);
  // PG OUTLINE IN ENGLISH (owner 2026-08-31 pg-584 "the toc in greek..."): the in-body
  // outline mixes the Greek TEI heads (Λόγος ζ Φορεῖον ἐποίησεν…) with the translation's
  // printed heads (HOMILY VII), unpaired and case-ragged. Pair them BY NUMERAL — Greek
  // letter-numeral ↔ roman numeral — into one English-first entry, keep the Greek incipit
  // (it is the verse being expounded), synthesize the English label for divisions the
  // printed translation left unheaded, and translate the common Greek division words.
  (function(){
    const GNUM={"α":1,"β":2,"γ":3,"δ":4,"ε":5,"ϛ":6,"στ":6,"ς":6,"ζ":7,"η":8,"θ":9,"ι":10,
      "ια":11,"ιβ":12,"ιγ":13,"ιδ":14,"ιε":15,"ιϛ":16,"ις":16,"ιζ":17,"ιη":18,"ιθ":19,"κ":20,
      "κα":21,"κβ":22,"κγ":23,"κδ":24,"κε":25,"κϛ":26,"κς":26,"κζ":27,"κη":28,"κθ":29,"λ":30};
    const RNUM=t=>{const m=String(t).match(/\b([IVXL]+)\b/);if(!m)return 0;
      const V={I:1,V:5,X:10,L:50};let n=0;const r=m[1];
      for(let i=0;i<r.length;i++){const c=V[r[i]],d=V[r[i+1]]||0;n+=c<d?-c:c;}return n;};
    const GDIV={"Λόγος":"Discourse","Ὁμιλία":"Homily","Ομιλία":"Homily","Πρόλογος":"Prologue",
      "Προοίμιον":"Proem","Ἐπίλογος":"Epilogue","Κεφάλαιον":"Chapter","Ἐπιστολή":"Epistle",
      "Βίβλος":"Book","Βιβλίον":"Book","Θεωρία":"Contemplation","Προθεωρία":"Introduction"};
    const tidy=t=>String(t||"").replace(/^[\s\-–—·•]+/,"").replace(/[,;·]?\s*(\.{3}|…)\s*$/,"").replace(/\s+/g," ").trim();
    const caseEn=t=>{const s=tidy(t).replace(/\.+$/,"");
      if(!/[A-Z]/.test(s)||s.replace(/[^A-Za-z]/g,"").length<4)return s;
      const up=s.replace(/[^A-Za-z]/g,"");if(up!==up.toUpperCase())return s;
      // ALL-CAPS printed head → title case, roman numerals kept
      return s.toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase())
        .replace(/\b(?:i|ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii|xiii|xiv|xv|xvi|xvii|xviii|xix|xx)\b/gi,m=>m.toUpperCase());};
    const isGr=t=>/[Ͱ-Ͽἀ-῿]/.test(t);
    // classify + number every entry
    const info=struct.map(e=>{
      const t=tidy(e.title);let kind=null,num=0,rest=t;
      if(isGr(t)){
        const m=t.match(/^([Ͱ-Ͽἀ-῿]+)\s+([Ͱ-Ͽἀ-῿]{1,2})[΄'ʹ.]?\s*(.*)$/);
        if(m&&GDIV[m[1]]&&GNUM[m[2].toLowerCase()]!==undefined){kind=GDIV[m[1]];num=GNUM[m[2].toLowerCase()];rest=m[3]||"";}
        else{const w=t.match(/^([Ͱ-Ͽἀ-῿]+)\s*(.*)$/);
          if(w&&GDIV[w[1]]){kind=GDIV[w[1]];rest=w[2]||"";}}
        return {e,gr:true,kind,num,rest,t};
      }
      const m=t.match(/^(HOMILY|ORATION|DISCOURSE|SERMON|EPISTLE|LETTER|BOOK|CHAPTER)\b/i);
      return {e,gr:false,kind:m?caseEn(m[1]):null,num:RNUM(t),rest:"",t:caseEn(t)};
    });
    // the printed translation's dominant division word (Homily for pg-584) wins over the
    // generic Λόγος→Discourse mapping, so paired and unpaired entries agree
    const enKinds=info.filter(x=>!x.gr&&x.kind&&x.num).map(x=>x.kind);
    const domEn=enKinds.sort((a,b)=>enKinds.filter(k=>k===b).length-enKinds.filter(k=>k===a).length)[0]||null;
    const out=[];const used=new Set();
    info.forEach((x,i)=>{
      if(used.has(i))return;
      if(x.gr&&x.num){
        // find the EN printed head with the same numeral within ±6 pages
        const j=info.findIndex((y,k)=>!used.has(k)&&k!==i&&!y.gr&&y.num===x.num&&Math.abs((y.e.page||0)-(x.e.page||0))<=6);
        const kind=(j>=0?info[j].kind:null)||domEn||x.kind||"Discourse";
        if(j>=0)used.add(j);
        out.push({title:(kind+" "+x.num+(x.rest?" · "+x.rest:"")).slice(0,140),
          page:j>=0?Math.min(x.e.page||1,info[j].e.page||1):(x.e.page||1),depth:x.e.depth||1});
        return;}
      if(x.gr&&x.kind){
        // an UNNUMBERED Greek division (pg-584's sixth Λόγος prints no numeral) still pairs
        // with an adjacent numbered printed head — absorb it so the run stays "Homily 6".
        // Sermon-type divisions ONLY: a Πρόλογος must never be swallowed by "Homily I".
        const j=/^(Discourse|Homily|Oration|Sermon)$/.test(x.kind)?info.findIndex((y,k)=>!used.has(k)&&k!==i&&!y.gr&&y.num&&y.kind&&Math.abs((y.e.page||0)-(x.e.page||0))<=6):-1;
        if(j>=0){used.add(j);out.push({title:(info[j].kind+" "+info[j].num+(x.rest?" · "+x.rest:"")).slice(0,140),
          page:Math.min(x.e.page||1,info[j].e.page||1),depth:x.e.depth||1});return;}
        out.push({title:(x.kind+(x.rest?" · "+x.rest:"")).slice(0,140),page:x.e.page||1,depth:x.e.depth||1});return;}
      if(!x.gr&&x.num&&x.kind){
        // EN head whose Greek twin follows later — absorb it now so it doesn't duplicate
        const j=info.findIndex((y,k)=>!used.has(k)&&k!==i&&y.gr&&y.num===x.num&&Math.abs((y.e.page||0)-(x.e.page||0))<=6);
        if(j>=0){used.add(j);out.push({title:(x.kind+" "+x.num+(info[j].rest?" · "+info[j].rest:"")).slice(0,140),
          page:Math.min(x.e.page||1,info[j].e.page||1),depth:info[j].e.depth||x.e.depth||1});return;}
        // standalone printed head: same arabic style as its paired siblings (Homily VI → Homily 6)
        const m2=x.t.match(/^(\w+)\s+[IVXL]+\.?\s*(.*)$/);
        out.push({title:(m2?(x.kind+" "+x.num+(m2[2]?" · "+m2[2]:"")):x.t).slice(0,140),page:x.e.page||1,depth:x.e.depth||1});return;}
      out.push({title:(x.gr?tidy(x.t):x.t).slice(0,140),page:x.e.page||1,depth:x.e.depth||1});
    });
    if(out.length){struct.length=0;out.forEach(e=>struct.push(e));}   // struct is const — mutate, never reassign
  })();
  // TOC quality (owner 2026-08-17 'make sure the tocs are good'): the family voltoc,
  // sliced to this work's columns, beats sparse in-body heads — use it when it exists.
  let structure=struct;
  if(toc&&toc.length>1){
    const d0=Math.min(...toc.map(e=>e.lvl||0));
    /* 12-26: the parallel view keys its pages by the left-hand column, so a chapter that starts in the right-hand one (594) belongs to the
       opening 593; without this the running head and the lit row stayed at the chapter before (4,442 rows in 492 works) */
    const _pp=new Set(pages.map(Number)),_open=c=>(c&&!_pp.has(+c)&&_pp.has(c-1))?c-1:c;
    structure=toc.map(e=>({title:String(e.t).slice(0,140),page:(src==="la"&&e.c)?(e.c%2?e.c:e.c-1):_open(e.c),depth:Math.min(Math.max((e.lvl||0)-d0+1,1),5)}));
  }
  const pv=[...doc.querySelectorAll("witness")].find(w=>w.getAttribute("xml:id")==="pageview");
  window.__PGPV_URL=pv?((pv.textContent.match(/https?:\/\/\S+/)||[])[0]||null):null;
  // FACS BACKFILL (owner 2026-08-17 'does it match where the work is on the facsimile'):
  // milestone-derived pages carry no facs — the pageview's surface map knows every
  // opening's image (verified identical where both exist: 318/318). Fill the gaps.
  if(pages.some(n=>!facs[n])){
    try{
      const _sc2=await pgZoneSidecar(id);
      if(_sc2&&_sc2.facs&&Object.keys(_sc2.facs).length){
        const sm={};for(const k in _sc2.facs)sm[+k]=_sc2.facs[k];
        pages.forEach(n=>{if(!facs[n])facs[n]=sm[n%2===1?n:n-1]||sm[n]||null;});
      }
      /* 09-26 (owner: "col. 781 — scan unavailable … and all things like it"): a sidecar that knows SOME openings used to stop the
         search; an opening it lacks then fell to the pattern guess below, which 404s. The volume pageview is consulted for every
         opening still without a plate. */
      if(pages.some(n=>!facs[n])&&window.__PGPV_URL){
        window.__pgpvCache=window.__pgpvCache||{};
        window.__pgpvCache[window.__PGPV_URL]=window.__pgpvCache[window.__PGPV_URL]||fetch(window.__PGPV_URL).then(r=>r.ok?r.text():null).catch(()=>null);
        const pvXml=await window.__pgpvCache[window.__PGPV_URL];
        if(pvXml){
          const sm={};
          for(const mm of pvXml.matchAll(/<surface[^>]*n="(\d+)"[^>]*facs="([^"]+)"/g))sm[+mm[1]]=mm[2];
          pages.forEach(n=>{if(!facs[n])facs[n]=sm[n%2===1?n:n-1]||sm[n]||null;});
        }
      }
    }catch(e){}
  }
  // LAST-RESORT DERIVATION (owner 2026-08-26 pg-250 'scan unavailable' at col 837): every
  // PG scan lives as mg{vol}_{oddcol}.jpg in ONE directory per work — a column the canon,
  // zone sidecar and pageview all miss (the pggap opening-column class: the work opens at
  // 837 but the first canon pb is 839) gets its URL rewritten from any known neighbour.
  // A wrong guess 404s into the reader's graceful "scan unavailable", no worse than today.
  if(pages.some(n=>!facs[n])){
    const kv=Object.values(facs).find(u=>/_(\d{3,5})\.(jpg|jpeg|png|webp)(\?|$)/i.test(u||""));
    if(kv){const mm=kv.match(/_(\d{3,5})\.(jpg|jpeg|png|webp)/i);const pad=mm[1].length;
      pages.forEach(n=>{if(!facs[n]){const t=(n%2===1?n:n-1);
        facs[n]=kv.replace(/_(\d{3,5})\.(jpg|jpeg|png|webp)/i,"_"+String(t).padStart(pad,"0")+".$2");}});}
  }
  wireVolTravel("PG",vol,+id,"pg","pgvol");
  // ?src=ocr (the whole page transcription, both columns as printed) stays a quiet power URL;
  // the Latin witness gets a REAL pill (owner 2026-08-18 'the whole vtx is important')
  // ALL MIGNE VIEWS VISIBLE FROM T=0 (owner 2026-09-04 'i want all the options available
  // at the beginning in a pg volume'): every PG volume has a pageview, so the source
  // views are pills up front — Greek | Latin | Greek·Latin — each an in-place switch,
  // the active one highlighted. The old single cycle-pill appeared only after an
  // interaction (gated on a lazily-set __PGPV_URL) and named just one next view.
  setTimeout(()=>{const mp=document.getElementById("m-par");
    if(!mp)return;
    mp.textContent=src==="ocr"?"Page transcription":(src==="grcla"&&!window.__pgLatFallback)?(window.__pgLatinOnly?"Latin":"Greek \u00b7 Latin"):(src==="la"&&!window.__pgLatFallback)?"Latin (Migne)":"Greek";
    const mkPill=(pid,ps,label,title)=>{
      let b=document.getElementById(pid);
      if(!b){b=document.createElement("button");b.id=pid;mp.after(b);}
      b.textContent=label;b.title=title;
      b.classList.toggle("srcon",src===ps);
      b.setAttribute("aria-pressed",src===ps?"true":"false");
      b.onclick=()=>{if(src===ps){if(mp.getAttribute("aria-pressed")==="false")mp.click();return;}
        if(window.__switchSrc)window.__switchSrc(ps);
        else{const u=new URL(location.href);u.searchParams.set("src",ps);location.href=u.toString();}};
      return b;};
    // insert in reverse so document order reads: [Greek] [Latin] [Greek·Latin]
    mkPill("m-wit2","grcla","Greek \u00b7 Latin","The Migne parallel: Greek with its Latin beneath, per opening — as the printed page lays them");
    mkPill("m-wit","la","Latin","Migne's facing Latin column — the other half of the printed page");
    mkPill("m-wit0","grc","Greek","The Greek reading text");
    let choices=document.getElementById('reader-witnesses');
    if(!choices){choices=document.createElement('div');choices.id='reader-witnesses';choices.className='reader-witnesses';choices.innerHTML='<span>Source</span><div role="group" aria-label="Source language"></div>';mp.closest('header').appendChild(choices);}
    for(const id of ['m-wit0','m-wit','m-wit2'])choices.querySelector('div').appendChild(document.getElementById(id));
    if(typeof DATA!=='undefined'&&DATA)syncReaderHeader(cur||DATA.pages[0]?.n);
  },800);
  try{const am=await window.__pgAuth;if(am&&am[id])author=am[id];}catch(e){}   // English byline (owner 2026-08-17)
  window.__SRCNAME=src==="grcla"?(window.__pgLatFallback?"Greek":(window.__pgLatinOnly?"Latin":"Greek \u00b7 Latin")):src==="la"?(window.__pgLatFallback?"Greek":"Latin"):src==="ocr"?"Source":"Greek";
  // polytonic face for the Greek reading lane (lazily; Cardo covers Greek+Latin so mixed
  // apparatus pages stay coherent)
  try{
    if(src!=="la"){document.getElementById("app").classList.add("grcwork");
      if(!document.getElementById("grcFont")){const l=document.createElement("link");
        l.id="grcFont";l.rel="stylesheet";
        l.href="https://fonts.googleapis.com/css2?family=Cardo:ital,wght@0,400;0,700;1,400&display=swap";
        document.head.appendChild(l);}}
  }catch(e){}
  frTurnElements(laD);frTurnElements(enD);
  window.__pldCanonDocs={la:laD,en:enD};
  const _aula=author;author=await _auEn(author);
  // TWO PLATES PER OPENING (owner 2026-09-25, PG 51): Migne prints some openings twice, a Greek page and a Latin page with the same
  // column numbers. The canon keys the other plate's lane to the page with ana="#second-plate" (or "#latin-plate" on the site's own Latin) facs="<its scan>"; such an opening
  // shows BOTH scans, stacked (the segment-stack path the PO strips use), the pageview's plate first.
  const _second={};
  try{for(const el of doc.querySelectorAll('p[ana$="-plate"][facs],note[ana$="-plate"][facs]')){   /* the parsed canon (laD is the synthesized Latin lane, which carries no ana/facs) */ const c=+(el.getAttribute("n")||0);const u=el.getAttribute("facs");if(!u)continue;
    const k=c?(c%2===1?c:c-1):null;if(k&&!_second[k])_second[k]=u;}}catch(e){}
  return {slug:ws,title,title_en:title,author:author||author_gr,author_la:_aula&&_aula!==author?_aula:undefined,volume:vol?("PG "+vol):"",
    pg_columns:_printedColumns,pg_source:src,pg_page_labels:_pgFrontLabels,
    tradition:"Greek Fathers",has_pages:true,has_tei:true,tei_v:0,en_only:false,
    n_pages:pages.length,structure:structure,base:null,spine_nav:structure.length>1,
    pages:pages.map(n=>{const pgo={n,la:"",en:"",img:facs[n]||null,thumb:facs[n]||null};const k=n%2===1?n:n-1;const s2=_second[k]||_second[n];
      if(s2&&facs[n]&&s2!==facs[n])pgo.imgs=[facs[n],s2];return pgo;})};
}
// ── PO CANON (2026-08-17): Eastern Fathers hydrate from tei/po/{id}.xml — page-keyed
// sibling triples: the original script, the fascicle's printed translation, our English.
// The facsimile arrives as ordered page SEGMENTS (v1/pofacs sidecar) and stacks in the
// scan pane. ?src= swaps the source column between original and printed translation.
async function loadPoCanon(ws){
  const id=ws.slice(3);
  const [xml,facsMap,povtx,poen,pofx2]=await Promise.all([
    ((window.__frEarly&&window.__frEarly.canon)?window.__frEarly.canon.catch(()=>fetch(BLOB+"/v1/tei/po/"+id+".xml").then(r=>{if(!r.ok)throw new Error("canon "+r.status);return r.text();})):fetch(BLOB+"/v1/tei/po/"+id+".xml").then(r=>{if(!r.ok)throw new Error("canon "+r.status);return r.text();})),
    fetch(BLOB+"/v1/pofacs/"+id+".json").then(r=>r.ok?r.json():null).catch(()=>null),
    // the PO site's own original-script text, page-keyed — harvested for thin-lane works
    fetch(BLOB+"/v1/povtx/"+id+".json").then(r=>r.ok?r.json():null).catch(()=>null),
    // EN top-up sidecar (2026-08-17): page-keyed translations for the handful of works
    // whose canon (and the PO site) carry no English
    fetch(BLOB+"/v1/poen/"+id+".json").then(r=>r.ok?r.json():null).catch(()=>null),
    // page-cut sidecar (2026-08-28): printed page -> one clean image of the original text,
    // cut at the render's own orange page chips — family-PO reads like every other shelf
    fetch(BLOB+"/v1/pofacs2/"+id+".json").then(r=>r.ok?r.json():null).catch(()=>null)]);
  // the SITE sidecars are reading surfaces too — heal them like the canon.
  // FIX 2026-08-28 (owner: "ReferenceError: vtx is not defined" on po-285): this block was
  // copied from loadPgCanon and kept ITS variable names — `vtx`/`pggap` do not exist here
  // (PO reads povtx/poen), and `_healGrc` is scoped inside loadPgCanon. Both threw before
  // the first paint, so EVERY Patrologia Orientalis work failed to load. Own the helper,
  // heal the right sidecars.
  const _healGrcPo=s=>String(s)
    .replace(/([\u0370-\u03FF\u1F00-\u1FFF])-\s?(?=[\u0370-\u03FF\u1F00-\u1FFF])/g,"$1")
    .replace(/\u00A1/g,"i").replace(/[{}]/g,"");
  const _healDeep=o=>{if(!o)return o;for(const k in o){const v=o[k];
    if(typeof v==="string")o[k]=_healGrcPo(v);
    else if(v&&typeof v==="object")_healDeep(v);}return o;};
  _healDeep(povtx);_healDeep(poen);
  // OCR LINE-NOISE SCRUB (owner 2026-09-01, po-319 p424 "(11081) \u0723( 06110["): the
  // original-script OCR interleaves digit/bracket junk with the real text — in a lane whose
  // script is non-Latin, an ASCII-digit-heavy token is never language. Drop tokens that are
  // >=60% digits/brackets with no script letters; peel orphan ASCII brackets off script
  // tokens; collapse the leftover separators. Display-only (the sidecar is untouched).
  {const SCRIPT=/[\u0590-\u08FF\u1200-\u137F\u10A0-\u10FF\u0530-\u058F\u2C80-\u2CFF\u0370-\u03FF\u1F00-\u1FFF]/;
   const scrub=t=>{
     if(!SCRIPT.test(t))return t;
     const toks=t.split(/[ \t]+/).map(w=>{
       const scr=(w.match(new RegExp(SCRIPT.source,"g"))||[]).length;
       const junk=(w.match(/[0-9()\[\]{}|~^`]/g)||[]).length;
       if(!scr&&junk>=2&&junk>=w.length*0.5)return null;           // "(11081)" "06110[" ".111"
       if(!scr&&/^[0-9.,;:()\[\]|—–-]+$/.test(w)&&w.length>=2)return null;
       if(scr)w=w.replace(/^[()\[\]{}|]+|[()\[\]{}|]+$/g,x=>x.length<w.length?"":x);   // "\u0723(" → "\u0723"
       return w||null;
     }).filter(Boolean);
     return toks.join(" ").replace(/(?:\s*--\s*)+/g," ").replace(/\s{2,}/g," ").replace(/^[\s.,;:—–-]+/,"");
   };
   const deent=t=>t.replace(/&#x27;|&#039;|&apos;/g,"'").replace(/&quot;/g,'"')
     .replace(/&#xe9;/gi,"é").replace(/&amp;(?=[a-z#])/g,"&");
   const scrubDeep=o=>{if(!o)return;for(const k in o){
     if(typeof o[k]==="string")o[k]=deent(scrub(o[k]));
     else if(o[k]&&typeof o[k]==="object")scrubDeep(o[k]);}};
   scrubDeep(povtx);scrubDeep(poen);}
  const doc=new DOMParser().parseFromString(xml,"application/xml");
  if(doc.querySelector("parsererror"))throw new Error("canon parse");
  // CANON TEXT HEAL (owner 2026-08-27 screenshots): line-break hyphens kept inside Greek
  // words (ὕαπι-ζόμενοι) — Greek never hyphenates internally, join them; plus the
  // Migne-OCR garble chars ({ } ¡) that are never legitimate in the canon.
  try{const w=doc.createTreeWalker(doc.documentElement,NodeFilter.SHOW_TEXT);let nd;
    const GR="[\u0370-\u03FF\u1F00-\u1FFF]";
    const reG=new RegExp("("+GR+")-\\s?(?="+GR+")","g");
    while((nd=w.nextNode())){const t=nd.nodeValue;
      if(!t||t.length<3)continue;
      let s2=t.replace(reG,"$1").replace(/\u00A1/g,"i").replace(/[{}]/g,"")
        // double-escaped entities leak as literals (owner 2026-09-01, po-170 "d&#x27;un")
        .replace(/&#x27;|&#039;|&apos;/g,"'").replace(/&quot;/g,'"')
        .replace(/&#xe9;/gi,"\u00E9").replace(/&amp;(?=[a-z#])/g,"&");
      if(s2!==t)nd.nodeValue=s2;}}catch(e){}
  const gt=sel=>{const e=doc.querySelector(sel);return e?e.textContent.replace(/\s+/g," ").trim():"";};
  const title=gt("titleStmt > title")||("PO "+id);
  let _pola=gt("titleStmt > author")||"";
  if(!_pola||/^anonym/i.test(_pola)){
    try{window.__poMeta=window.__poMeta||fetch(BLOB+"/v1/po_meta.json").then(r=>r.ok?r.json():{}).catch(()=>({}));
      const pm=await window.__poMeta;if(pm[id]&&pm[id].a)_pola=pm[id].a;}catch(e){}
  }
  const author=await _auEn(_pola);
  const tome=(()=>{const e=[...doc.querySelectorAll("idno")].find(x=>x.getAttribute("type")==="PO-tome");return e?e.textContent.trim():"";})();
  const src=(new URLSearchParams(location.search).get("src"))||"orig";
  const mk=()=>{const d=document.implementation.createDocument(null,"TEI",null);
    const tx=d.createElement("text");d.documentElement.appendChild(tx);return [d,tx];};
  const [laD,laB]=mk(),[enD,enB]=mk();
  const seen=new Set();const pages=[];const struct=[];let depth0=null;let origLang=null;
  const addPb=n=>{if(!n||seen.has(n))return;seen.add(n);pages.push(n);
    for(const [D,B] of [[laD,laB],[enD,enB]]){const pb=D.createElement("pb");pb.setAttribute("n",String(n));B.appendChild(pb);}};
  const walk=(node,depth)=>{for(const ch of node.children){
    const ln=ch.localName;
    if(ln==="pb"){addPb(+ch.getAttribute("n"));
      // AN EMPTY PAGE SAYS WHY (owner 2026-10-03 "transcription matches the scans"): the PO rows are sections, keyed to the page
      // where they begin; a page a section runs over, or the facing page of a source|translation pair, carries no row of its own.
      // The TEI tags such a <pb rend="cont" corresp="#po1-p437"/> (rend="blank" when no row of the edition covers it);
      // both lanes get one short note so the page is not a silent blank.
      const rd=ch.getAttribute("rend")||"";
      if(rd==="cont"||rd==="blank"){const cr=(ch.getAttribute("corresp")||"").match(/-p(\d+)\s*$/);
        const note=rd==="blank"?"[No text transcribed for this page.]":("[Continued from p. "+(cr?cr[1]:"?")+" \u2014 the section that begins there runs over this page.]");
        for(const [D,B] of [[laD,laB],[enD,enB]]){const e=D.createElement("p");e.textContent=note;B.appendChild(e);}}}
    else if(ln==="head"){const t=ch.textContent.replace(/\s+/g," ").trim();
      if(depth0===null)depth0=depth;
      if(t){struct.push({title:t.slice(0,140),page:pages.length?pages[pages.length-1]:1,depth:Math.min(Math.max(depth-depth0+1,1),5)});
        const h=laD.createElement("head");h.textContent=t;laB.appendChild(h);
        const h2=enD.createElement("head");h2.textContent=t;enB.appendChild(h2);}}
    else if(ln==="p"){
      const t=ch.textContent.replace(/\s+/g," ").trim();if(!t)continue;
      const lang=ch.getAttribute("xml:lang")||"";
      const printed=(ch.getAttribute("rend")||"")==="printed-translation";
      if(lang==="en"&&!printed){const e=enD.createElement("p");e.textContent=t;enB.appendChild(e);}
      else if(printed){if(src==="pr"){const e=laD.createElement("p");e.textContent=t;laB.appendChild(e);}}
      else{if(!origLang&&lang)origLang=lang;
        if(src!=="pr"){const e=laD.createElement("p");e.textContent=t;laB.appendChild(e);}}}
    else if(ln==="div")walk(ch,depth+1);}};
  const body=doc.querySelector("body");if(body)walk(body,0);
  // UNTRANSCRIBED ORIGINALS (owner 2026-08-17 screenshots — a vast empty left lane): many
  // PO fascicles never transcribed the eastern script (the scan carries it). When the
  // original lane is near-empty, the printed translation becomes the source column.
  let usedFallback=false;
  if(src!=="pr"){
    // PER-PAGE fallback (Reader Map #4): a thin page borrows the printed translation
    // for THAT page only — genuinely-transcribed pages keep their original script.
    const laCount=laB.querySelectorAll("p").length,enCount=enB.querySelectorAll("p").length;
    // printed translation per page — the last-resort fill for pages the site lacks too
    const prByPage0={};{let cp=null;
      const wpr=(node)=>{for(const ch of node.children){
        if(ch.localName==="pb")cp=+ch.getAttribute("n")||cp;
        else if(ch.localName==="p"&&(ch.getAttribute("rend")||"")==="printed-translation"&&cp){
          const t=ch.textContent.replace(/\s+/g," ").trim();
          if(t)(prByPage0[cp]=prByPage0[cp]||[]).push(t);}
        else if(ch.localName==="div")wpr(ch);}};
      if(body)wpr(body);}
    if(laCount<Math.max(3,enCount*0.1)){
      if(povtx&&Object.keys(povtx).length>3){
        // the site HAS the original text (owner spot-check 2026-08-17, po-249 Syriac):
        // rebuild the source lane from it, page-keyed — no French substitution needed
        while(laB.firstChild)laB.removeChild(laB.firstChild);
        seen.clear();pages.length=0;
        const walkPb=(node)=>{for(const ch of node.children){
          if(ch.localName==="pb"){const n=+ch.getAttribute("n");if(n&&!seen.has(n)){seen.add(n);pages.push(n);
            const pb=laD.createElement("pb");pb.setAttribute("n",String(n));laB.appendChild(pb);
            const vt=povtx[String(n)];
            if(vt&&vt.length>60)_chunkText(vt,900).forEach(t2=>{const e2=laD.createElement("p");e2.textContent=t2;laB.appendChild(e2);});
            else if(prByPage0[n])prByPage0[n].forEach(t2=>{const e2=laD.createElement("p");e2.textContent=t2;laB.appendChild(e2);});}}
          else if(ch.localName==="head"){const t=ch.textContent.replace(/\s+/g," ").trim();
            if(t){const h=laD.createElement("head");h.textContent=t;laB.appendChild(h);}}
          else if(ch.localName==="div")walkPb(ch);}};
        if(body)walkPb(body);
        // direction comes from the harvested script itself, not a syr default —
        // Coptic/Ge'ez/Armenian/Georgian PO fascicles are LTR
        if(!origLang){const smp=Object.values(povtx).slice(0,4).join("").slice(0,2000);
          if(/[܀-ݏ]/.test(smp))origLang="syr";
          else if(/[؀-ۿ]/.test(smp))origLang="ara";
          else if(/[֐-׿]/.test(smp))origLang="heb";}
      }else{
      usedFallback=true;   // whole work untranscribed AND site has nothing — printed translation
      while(laB.firstChild)laB.removeChild(laB.firstChild);
      seen.clear();pages.length=0;
      const walkPr=(node)=>{for(const ch of node.children){
        const ln=ch.localName;
        if(ln==="pb"){const n=+ch.getAttribute("n");if(n&&!seen.has(n)){seen.add(n);pages.push(n);
          const pb=laD.createElement("pb");pb.setAttribute("n",String(n));laB.appendChild(pb);}}
        else if(ln==="head"){const t=ch.textContent.replace(/\s+/g," ").trim();
          if(t){const h=laD.createElement("head");h.textContent=t;laB.appendChild(h);}}
        else if(ln==="p"&&(ch.getAttribute("rend")||"")==="printed-translation"){
          const t=ch.textContent.replace(/\s+/g," ").trim();
          if(t){const e=laD.createElement("p");e.textContent=t;laB.appendChild(e);}}
        else if(ln==="div")walkPr(ch);}};
      if(body)walkPr(body);
      }
    }else{
      // page-level: splice originals (or printed translation) into thin pages
      const prByPage=prByPage0;
      // census the la sidecar per page; thin pages get the printed translation appended
      const kids=[...laB.childNodes];let pgN=null,buf=[];const thinFill=[];
      const flush=()=>{if(pgN==null)return;
        const chars=buf.join("").length;
        const vtHas=povtx&&povtx[String(pgN)]&&povtx[String(pgN)].length>60;
        if(chars<120&&(vtHas||(prByPage[pgN]&&prByPage[pgN].join("").length>200)))thinFill.push(pgN);
        buf=[];};
      kids.forEach(k=>{if(k.localName==="pb"){flush();pgN=+k.getAttribute("n");}
        else if(k.localName==="p")buf.push(k.textContent||"");});
      flush();
      thinFill.forEach(n2=>{
        const pbEl=[...laB.querySelectorAll("pb")].find(x=>+x.getAttribute("n")===n2);
        if(!pbEl)return;
        let ref=pbEl.nextSibling;
        // site original text beats the printed-translation substitute for a thin page
        const vt=povtx&&povtx[String(n2)];
        const fill=(vt&&vt.length>60)?_chunkText(vt,900):prByPage[n2];
        fill.forEach(t=>{const e=laD.createElement("p");e.textContent=t;
          laB.insertBefore(e,ref);});
      });
    }
  }
  // EN top-up: pages whose English lane is thin take the sidecar translation
  if(poen){
    const kids=[...enB.childNodes];let pgN=null,buf=[];const enThin=[];
    // THE SIDECAR IS KEYED BY THE PO SITE'S OWN PAGES (2026-10-06): once the canon's rows were re-keyed to the page where they
    // begin in the facsimile, a page the canon leaves thin may be one whose English the canon now prints on a neighbouring
    // page — filling it from the sidecar printed that English twice (1,225 pages across PO; po-151 p. 498 repeated the hymn
    // of p. 496). A page is topped up only when the sidecar's English is not already somewhere in the canon's English lane.
    const _lt=t=>String(t||"").replace(/&(?:#x?[0-9a-f]+|[a-z]+);/gi," ").toLowerCase().replace(/[^\p{L}]+/gu,"");   // the sidecar keeps some HTML entities
    const enAll=_lt(enB.textContent);
    const eflush=()=>{if(pgN==null)return;
      const vt=poen[String(pgN)];
      // thin is RELATIVE to the sidecar (po-216: 664 chars of 'p.0' machine junk vs 150K real)
      if(vt&&vt.length>60&&buf.join("").length<Math.max(120,vt.length*0.05)){
        const k=_lt(vt).slice(0,60);
        if(!(k.length>=30&&enAll.includes(k)))enThin.push(pgN);}
      buf=[];};
    kids.forEach(k=>{if(k.localName==="pb"){eflush();pgN=+k.getAttribute("n");}
      else if(k.localName==="p")buf.push(k.textContent||"");});
    eflush();
    enThin.forEach(n2=>{
      const pbEl=[...enB.querySelectorAll("pb")].find(x=>+x.getAttribute("n")===n2);
      if(!pbEl)return;
      let ref=pbEl.nextSibling;
      while(ref&&ref.localName==="p"){const junk=ref;ref=ref.nextSibling;enB.removeChild(junk);}
      String(poen[String(n2)]).split(/\n\s*\n+/).forEach(t=>{t=t.replace(/^#+\s*/,"").trim();
        if(t){const e=enD.createElement("p");e.textContent=t;enB.insertBefore(e,ref);}});
    });
  }
  if(!pages.length)pages.push(1);
  // SOURCE SCRIPT, NAMED AND FACED (owner 2026-09-01 eastern audit): census the assembled
  // source lane itself — every byline read "Latin + English" whatever the script — then
  // name the lane, set RTL where the script runs right-to-left, and load the right Noto face.
  {
    const smp=(laB.textContent||"").slice(0,4000)+Object.values(povtx||{}).slice(0,3).join("").slice(0,2000);
    const CEN=[[/[\u0700-\u074F]/,"syr","Syriac","Noto+Sans+Syriac",1],
      [/[\u0600-\u06FF]/,"ara","Arabic","Noto+Naskh+Arabic",1],
      [/[\u0590-\u05FF]/,"heb","Hebrew","Noto+Serif+Hebrew",1],
      [/[\u2C80-\u2CFF\u03E2-\u03EF]/,"cop","Coptic","Noto+Sans+Coptic",0],
      [/[\u1200-\u137F]/,"gez","Ge\u02bfez","Noto+Serif+Ethiopic",0],
      [/[\u0530-\u058F]/,"hye","Armenian","Noto+Serif+Armenian",0],
      [/[\u10A0-\u10FF]/,"kat","Georgian","Noto+Serif+Georgian",0],
      [/[\u0400-\u04FF]/,"chu","Slavonic","Noto+Serif",0],
      [/[\u0370-\u03FF\u1F00-\u1FFF]/,"grc","Greek","Cardo:ital,wght@0,400;0,700;1,400",0]];
    let best=null,bestN=0;
    for(const [rx,code,name,fam,rtl] of CEN){
      const n2=(smp.match(new RegExp(rx.source,"g"))||[]).length;
      if(n2>bestN&&n2>40){best=[code,name,fam,rtl];bestN=n2;}
    }
    if(best&&!usedFallback&&src!=="pr"){
      const [code,name,fam,rtl]=best;
      origLang=origLang||code;
      window.__SRCNAME=name;
      if(rtl)document.documentElement.classList.add("po-rtl");
      document.documentElement.classList.add("po-src");
      if(!document.getElementById("poFont")){const l=document.createElement("link");
        l.id="poFont";l.rel="stylesheet";
        l.href="https://fonts.googleapis.com/css2?family="+fam+"&display=swap";document.head.appendChild(l);}
    } else if(usedFallback||src==="pr"){window.__SRCNAME="Printed tr.";}
  }
  wireVolTravel("PO Tome",tome,+id,"po","povol");
  // source picker removed (owner 2026-08-17); ?src=pr remains a quiet power URL
  setTimeout(()=>{const mp=document.getElementById("m-par");
    if(mp)mp.textContent=(src==="pr"||usedFallback)?"Printed tr.":"Original";},800);
  window.__pldCanonDocs={la:laD,en:enD};
  // pofacs sidecar: {full: oneStripURL} or {base,nseg,pad} + marks[{n,top}] — the printed
  // fascicle is ONE continuous scan; a page = the segment slices covering its fraction.
  // PAGE-BY-PAGE like the family PO site (owner 2026-08-17 'this is critical — the OCR
  // on the original lane can not be accurate'): the scan is the authority, so each page
  // turn must land the pane on the EXACT printed page: segments + a seek fraction.
  let pageData=()=>null;
  const hasF=!!(facsMap&&(facsMap.full||facsMap.base))||!!(pofx2&&pofx2.pages);
  if(hasF){
    const marks=facsMap.marks||[];
    // PO marks come in PAIRS — one scan is an OPENING carrying two printed page numbers at
    // nearly the same height — and a few early marks are mis-measured slivers. So a page's
    // band runs to the next DISTINCT mark, floored at three quarters of the median leaf so a
    // bad measurement can never render a 180px sliver instead of a leaf (owner 2026-08-28).
    // a leaf's height is the marked span divided by the number of OPENINGS (two printed
    // pages per scan) — taking a median over distinct marks instead lands on the tiny
    // intra-pair gaps and yields a 100px sliver.
    const _tp=marks.map(m=>m.top);
    const _lo=Math.min(..._tp),_hi=Math.max(..._tp);
    const _leaf=marks.length>3?((_hi-_lo)/Math.max(1,marks.length/2)):0.02;
    const _minH=_leaf*0.92;
    const rng={};marks.forEach((m,i)=>{
      let nx=1;for(let k=i+1;k<marks.length;k++){if(marks[k].top>m.top+1e-6){nx=marks[k].top;break;}}
      rng[m.n]=[m.top,Math.min(1,Math.max(nx,m.top+_minH))];});
    if(facsMap.full){pageData=n=>{const r=rng[n];
      return {imgs:[facsMap.full],seek:r?r[0]:0};};}
    else{
      // EXACT boundaries (owner 2026-08-17 'verify that the fraction thing is correct'
      // — it was NOT: segments have unequal heights; uniform math landed p.496 on
      // p.483). hts = measured pixel heights of every segment, baked into the sidecar;
      // cumulative fractions replace the uniform assumption. Uniform stays as fallback.
      const H=facsMap.hts&&facsMap.hts.length===facsMap.nseg?facsMap.hts:null;
      const tot=H?H.reduce((a,x)=>a+x,0):facsMap.nseg;
      const cum=[0];for(let k=0;k<facsMap.nseg;k++)cum.push(cum[k]+(H?H[k]:1));
      const fOf=k=>cum[k]/tot;   // fraction of the strip where segment k begins
      pageData=n=>{const r=rng[n];if(!r)return null;
        let a=0;while(a<facsMap.nseg-1&&fOf(a+1)<=r[0])a++;
        let b=a;while(b<facsMap.nseg-1&&fOf(b+1)<r[1])b++;
        const out=[];for(let k=a;k<=b;k++)out.push(facsMap.base+String(k).padStart(facsMap.pad||2,"0")+".jpg");
        const span=fOf(b+1)-fOf(a);
        // band = where this printed page begins and ends INSIDE the returned stack, so the
        // pane can show that page alone instead of the whole strip (owner 2026-08-28)
        const b0=span>0?Math.max(0,Math.min(1,(r[0]-fOf(a))/span)):0;
        const b1=span>0?Math.max(0,Math.min(1,(r[1]-fOf(a))/span)):1;
        return {imgs:out,seek:b0,band:(b1>b0+0.004)?[b0,b1]:null};};
    }
  }
  // the cut page wins; a page the cutter could not certify keeps the strip band
  if(pofx2&&pofx2.pages){
    const stripPD=pageData;
    pageData=n=>{const f=pofx2.pages[String(n)];
      return f?{imgs:[BLOB+"/"+pofx2.base+f]}:stripPD(n);};
  }
  return {slug:ws,title,title_en:title,author,author_la:_pola!==author?_pola:undefined,volume:tome?("PO Tome "+tome):"",
    tradition:"Eastern Fathers",has_pages:hasF,has_tei:true,tei_v:0,en_only:false,
    n_pages:pages.length,structure:struct,base:null,spine_nav:struct.length>1,
    pages:pages.map(n=>{const pd=pageData(n);
      return {n,la:"",en:"",img:pd?pd.imgs[0]:null,thumb:pd?pd.imgs[0]:null,
        imgs:pd?pd.imgs:undefined,fseek:pd?pd.seek:undefined,
        fband:pd?pd.band:undefined};})};   // band = this page's own slice of the strip
}
// ── EEBO CANON (owner 2026-08-18 'EEBO should fully integrate into the regular tfr
// reader'): eebo-{id} hydrates from the same eebo/{id}.json.gz the standalone reader used
// — division tree with pb spans — into the standard lanes, so every organ (outline, search,
// Related, notes, Ask, print) applies. Modern English (eebo_modern) IS the reading text
// where the campaign covered it (owner 2026-08-17).
async function loadEeboCanon(ws){
  const id=ws.slice(5);
  const gunz=async r=>{const buf=await r.arrayBuffer();
    try{const ds=new DecompressionStream("gzip");
      return await new Response(new Blob([buf]).stream().pipeThrough(ds)).text();}
    catch(e){return new TextDecoder().decode(buf);}};
  const [d,mod]=await Promise.all([
    fetch(BLOB+"/eebo/"+encodeURIComponent(id)+".json.gz").then(async r=>{if(!r.ok)throw new Error("eebo "+r.status);return JSON.parse(await gunz(r));}),
    fetch(BLOB+"/eebo_modern/"+encodeURIComponent(id)+".json.gz").then(async r=>r.ok?JSON.parse(await gunz(r)):null).catch(()=>null)]);
  const M=(mod&&mod.m)||null;
  /* NOTES THAT ARE THE BOOK (2026-10-31, owner: "poole annotations have them all in the margin which makes it impossible to read"):
     Poole's Annotations upon the Holy Bible are set in this text as notes on the verses, the verses being the scaffold: his two
     volumes hold 2.8 and 5.3 times more words in their notes than in their running text, every other EEBO commentary 0.31 or less.
     As margin glosses the commentary stood in a narrow clipped column beside a bare Bible. A book whose notes outweigh its running
     text sets each note under the paragraph it belongs to, full width, lettered a, b, c ..., the letter left where the note stood. */
  const NOTES_BELOW=(()=>{let nt=0,all=0;const rx=/<span class="note">([\s\S]*?)<\/span>/g;
    (function walk(ns){(ns||[]).forEach(nd=>{const h=String(nd.html||"");all+=h.replace(/<[^>]+>/g,"").length;rx.lastIndex=0;let m;
      while((m=rx.exec(h)))nt+=m[1].replace(/<[^>]+>/g,"").length;walk(nd.kids);});})(d.toc);
    return nt>0&&nt>all-nt;})();
  // _belowOn: only while emitPara fills a paragraph
  let _below=[],_belowOn=false;const _mark=k=>k<26?String.fromCharCode(97+k):String(k+1);
  const mk=()=>{const D2=document.implementation.createDocument(null,"TEI",null);
    const tx=D2.createElement("text");D2.documentElement.appendChild(tx);return [D2,tx];};
  const [laD,laB]=mk(),[enD,enB]=mk();
  const seen=new Set(),pages=[],struct=[];
  const sourceOutline=[],sourceLabelNodes=new Map();
  let _sourceRegion="body",_sourcePath="";
  const sourceBlock=e=>{e.setAttribute("data-source-region",_sourceRegion);e.setAttribute("data-source-path",_sourcePath);return e;};
  // EVERY PRINTED PAGE IS A PAGE (2026-10-25, owner: books whose paginations restart ran together). A repeated page number
  // used to be dropped and its text piled into the last page kept: Gouge on Hebrews held parts 2-4 (two thirds of the text)
  // under three numbers; Trapp, Owen, Baxter's Paraphrase and the Westminster Annotations likewise. Now the first page printed
  // with a number keeps the bare number as its id, so every existing link still means what it did, and the k-th repeat of a
  // number (k from 1) is the page 100000*k+n, labelled with its printed number (page_labels, pageSay). The same number on two
  // marks in a row (a page's two columns, a leaf marked twice) stays one page. The Scripture pane (commentary-pane.js:
  // eeboBook, page, readerPage) counts the occurrences by this same rule and links to these ids.
  const EEBO_REPEAT_BASE=100000,pageLabels={},_occ=new Map();let _lastPrinted=null;
  const addPb=n=>{if(!n)return;
    if(typeof n!=="number"){if(seen.has(n))return;seen.add(n);pages.push(n);_lastPrinted=null;
      const pbS=enD.createElement("pb");pbS.setAttribute("n",String(n));enB.appendChild(pbS);
      const pbS2=laD.createElement("pb");pbS2.setAttribute("n",String(n));laB.appendChild(pbS2);return;}
    if(n===_lastPrinted)return;_lastPrinted=n;
    const k=_occ.get(n)||0;_occ.set(n,k+1);const id=k?EEBO_REPEAT_BASE*k+n:n;
    if(seen.has(id))return;seen.add(id);pages.push(id);if(k)pageLabels[id]={n:String(n),k:k+1};
    const pb=enD.createElement("pb");pb.setAttribute("n",String(id));if(k)pb.setAttribute("label",String(n));enB.appendChild(pb);
    const pb2=laD.createElement("pb");pb2.setAttribute("n",String(id));laB.appendChild(pb2);};
  // inline fidelity (owner 2026-08-18 'EEBO v1 flattens italics'): printed emphasis
  // survives as markdown markers — inl() renders them in the reading lane
  const md=h=>String(h)
    .replace(/<\/?(?:i|em)\b[^>]*>/g,"*").replace(/<\/?(?:b|strong)\b[^>]*>/g,"**")
    .replace(/<[^>]+>/g," ").replace(/\s+/g," ").replace(/\*\s+\*/g,"").trim();
  // HEADING DETECTION (owner 2026-08-20 "toc inline doesn't work"): many EEBO canon files
  // carry no `label` nodes — their divisions are ordinary short paragraphs the renderer
  // later promotes (teiHeadFix). Record those shapes as structure at load time, so the
  // inline Contents exists for these works too. Conservative: short, numbered/capitalised,
  // no terminal prose punctuation.
  const HEADRX=/^(?:\*{0,2})(THESIS|THES|CHAP(?:TER)?|SECT(?:ION)?|DISP(?:UTATION)?|QUEST(?:ION)?|ARTICLE|ARG(?:UMENT)?|BOOK|PART|APPENDIX|PREFACE|CONCLUSION|EXPLICATION|OBJECT(?:ION)?|ANSW(?:ER)?)\b/i;
  const isHead=s=>{const x=String(s).replace(/[*]/g,"").trim();
    if(!x||x.length>90)return false;
    if(/[.;:,]\s*\S{12,}$/.test(x))return false;              // a sentence, not a head
    if(HEADRX.test(x))return true;
    const L=(x.match(/[A-Z]/g)||[]).length, l=(x.match(/[a-z]/g)||[]).length;
    return x.length<=60 && L>=4 && l<=L/3;                     // a caps display line
  };
  let _lastHead="", _lastP=null;   // _lastP: the paragraph a mid-sentence page mark continues into
  const emit=t=>{t=md(t);
    if(/^\s*[⟨(]\s*\d+\s+page[s]?\s+duplicate\s*[⟩)]\s*$/i.test(t)){
      const e=enD.createElement("note");e.setAttribute("place","margin");
      e.textContent=t.replace(/[⟨⟩()]/g,"").trim();enB.appendChild(e);_lastP=null;return;}
    // a division's label is often reprinted as the first words of its own first paragraph;
    // the reader then shows it twice (owner 2026-08-20). Strip the echo, keep the prose.
    if(_lastHead){
      const norm=s=>String(s).replace(/[*\s]+/g," ").replace(/[^\w\s]/g,"").trim().toLowerCase();
      const h=norm(_lastHead), b=norm(t);
      if(h.length>8&&b.startsWith(h)){
        const cut=t.toLowerCase().indexOf(_lastHead.replace(/[*]/g,"").trim().toLowerCase().slice(0,12));
        if(cut>=0){const after=t.slice(cut+_lastHead.replace(/[*]/g,"").trim().length).replace(/^[\s.:,—-]+/,"");
          if(after.length>20)t=after;}
      }
      _lastHead="";
    }
    if(t&&t.replace(/[*\s]/g,"")){
      // FLOW ACROSS THE PAGE MARK (owner 2026-08-20, Dyke's sermon: "crownes Faith" |
      // "therewith," — "this should be combined but it's split"). EEBO sets a <pb> wherever
      // the folio turns, which is usually MID-SENTENCE; splitting a <p> at every one broke
      // the prose on every page of every work. The page is still recorded on the spine —
      // only the paragraph stays whole, and only when the printed text plainly continues.
      const prev=_lastP?_lastP.textContent:"";
      if(_lastP&&!isHead(t)&&prev&&
         !/[.!?…:;)\]"'’”»]\s*$/.test(prev)&&                 // the last page did not finish a sentence
         /^[a-zà-öø-ÿ0-9,;:)\]"'’”»(]/.test(t.replace(/^[*]+/,""))){   // …and this one resumes in the middle
        _lastP.textContent=/[-‑]$/.test(prev)
          ? prev.replace(/[-‑]\s*$/,"")+t.replace(/^\s+/,"")   // a word broken by the folio
          : prev.replace(/\s+$/,"")+" "+t.replace(/^\s+/,"");
        return;
      }
      const e=enD.createElement("p");e.textContent=t;enB.appendChild(e);_lastP=e;
      if(isHead(t))struct.push({title:t.replace(/[*]/g,"").trim().slice(0,140),
        page:pages.length?pages[pages.length-1]:1,depth:1});
    }};
  // BLOCK-AWARE EMISSION (owner 2026-09-08, Baxter eebo-34087 "reads as one long body" next to the
  // Michigan TCP view): the canon html keeps TCP's <p> paragraphs, its <b> heads and its
  // <span class="note"> margin notes, but emit() was fed one FOLIO chunk at a time and md() strips
  // every tag — so a division rendered as one paragraph per page with the margin notes spliced
  // into the running prose. Walk the blocks instead: each <p> is a paragraph (kept whole across a
  // folio turn; the pb lands after it, as the old flow-merge did), a standalone <b> is a head, a
  // margin note becomes <note place="margin"> at its text position (the reader's .mnote gloss),
  // and a restored word keeps <hi rend="gapfill …"> so the lane can mark it.
  const PBRX=/<span class="pb" data-n="(\d+)"><\/span>/g;
  const md2=h=>String(h).replace(/<\/?(?:i|em)\b[^>]*>/g,"*").replace(/<\/?(?:b|strong)\b[^>]*>/g,"**").replace(/<[^>]+>/g," ").replace(/\s+/g," ");
  const normT=x=>String(x).replace(/[*\s]+/g," ").replace(/[^\w\s]/g,"").trim().toLowerCase();
  let _curDepth=1,_labelHead=null;
  const fillInline=(el,html)=>{               // nesting-aware: a margin note may itself hold a restored word
    const OPEN=/<span class="(note|gapfill[^"]*)"[^>]*>/g;
    const txt=x=>{const t=md2(x);if(t.replace(/[*\s]/g,""))el.appendChild(enD.createTextNode(t));else if(t)el.appendChild(enD.createTextNode(" "));};
    let last=0,m;
    while((m=OPEN.exec(html))){
      // find the matching </span> (spans nest: note ⊃ gapfill)
      let depth=1,i=OPEN.lastIndex;const T=/<\/?span\b[^>]*>/g;T.lastIndex=i;let k,close=-1,closeEnd=-1;
      while((k=T.exec(html))){if(k[0][1]==="/"){depth--;if(!depth){close=k.index;closeEnd=T.lastIndex;break;}}else depth++;}
      if(close<0)break;
      if(m.index>last)txt(html.slice(last,m.index));
      const inner=html.slice(i,close);
      // NOTES_BELOW: the note under its paragraph, its letter here, against the word before it
      if(m[1]==="note"&&NOTES_BELOW&&_belowOn){const t=md(inner);if(t){
          const lc=el.lastChild;if(lc&&lc.nodeType===3){lc.nodeValue=lc.nodeValue.replace(/\s+$/,"");if(!lc.nodeValue)el.removeChild(lc);}
          const pv=el.lastChild;if(pv&&pv.nodeType===1&&pv.localName==="hi"&&pv.getAttribute("rend")==="sup")el.appendChild(enD.createTextNode("\u2009"));
          const mk=_mark(_below.length),s=enD.createElement("hi");s.setAttribute("rend","sup");s.textContent=mk;el.appendChild(s);_below.push([mk,t]);
          if(!/^[\s,.;:!?)\]]/.test(html.slice(closeEnd,closeEnd+1)))el.appendChild(enD.createTextNode(" "));}}
      else if(m[1]==="note"){const t=md(inner);if(t){
          const lc=el.lastChild;if(lc&&lc.nodeType===3&&!/\s$/.test(lc.nodeValue))el.appendChild(enD.createTextNode(" "));   // the print glues "and<note>": keep the words apart
          const n=enD.createElement("note");n.setAttribute("place","margin");n.textContent=t;el.appendChild(n);
          if(!/^\s/.test(html.slice(closeEnd,closeEnd+1)))el.appendChild(enD.createTextNode(" "));}}
      else{const t=md(inner);if(t){const h=enD.createElement("hi");h.setAttribute("rend",m[1]);h.textContent=t;el.appendChild(h);}}
      last=closeEnd;OPEN.lastIndex=closeEnd;}
    if(last<html.length)txt(html.slice(last));
  };
  const emitPara=(inner,asHead,noStruct)=>{
    const plain=md(inner);
    if(!plain||!plain.replace(/[*\s]/g,""))return;
    if(/^\s*[⟨(]\s*\d+\s+page[s]?\s+duplicate\s*[⟩)]\s*$/i.test(plain)){
      const e=enD.createElement("note");e.setAttribute("place","margin");
      e.textContent=plain.replace(/[⟨⟩()]/g,"").trim();enB.appendChild(e);_lastP=null;return;}
    if(_lastHead&&!asHead){                    // label echoed as the first words of the first paragraph
      const h=normT(_lastHead), b=normT(plain);
      if(h.length>8&&b.startsWith(h)){
        const lab=_lastHead.replace(/[*]/g,"").trim();const cut=plain.toLowerCase().indexOf(lab.toLowerCase().slice(0,12));
        if(cut>=0){const after=plain.slice(cut+lab.length).replace(/^[\s.:,—-]+/,"");
          if(after.length>20){const e=sourceBlock(enD.createElement("p"));e.textContent=after;enB.appendChild(e);_lastP=e;_lastHead="";return;}}}
      _lastHead="";}
    const e=sourceBlock(enD.createElement(asHead?"head":"p"));_below=[];_belowOn=true;fillInline(e,inner);_belowOn=false;enB.appendChild(e);
    // NOTES_BELOW: the paragraph's notes, each its own paragraph under it, in the order they stand in it
    for(const [mk,t] of _below){const n=sourceBlock(enD.createElement("p"));n.setAttribute("rend","annot");const s=enD.createElement("hi");s.setAttribute("rend","sup");s.textContent=mk;n.appendChild(s);n.appendChild(enD.createTextNode(" "+t));enB.appendChild(n);}
    _below=[];
    if(asHead){_lastHead=plain;_lastP=null;
      const t=plain.replace(/[*]/g,"").trim();
      if(!noStruct&&t.length>=4&&t.length<=140)struct.push({title:t.slice(0,140),page:pages.length?pages[pages.length-1]:1,depth:Math.min(_curDepth+1,5)});}
    else{_lastP=e;
      if(isHead(plain))struct.push({title:plain.replace(/[*]/g,"").trim().slice(0,140),page:pages.length?pages[pages.length-1]:1,depth:1});}
  };
  const flatBlockTokens=html=>{
    const rx=/<p\b[^>]*>([\s\S]*?)<\/p>|<b>([\s\S]*?)<\/b>|<span class="pb" data-n="(\d+)"><\/span>/g;
    const toks=[];let last=0,m;
    const push=(t,h)=>{if(t==="txt"&&toks.length&&toks[toks.length-1].t==="txt")toks[toks.length-1].h+=h;else toks.push({t,h});};
    while((m=rx.exec(html))){
      if(m.index>last)push("txt",html.slice(last,m.index));
      if(m[3]!=null)push("pb",m[3]);else if(m[1]!=null)push("p",m[1]);else push("b",m[2]);
      last=rx.lastIndex;}
    if(last<html.length)push("txt",html.slice(last));
    // a <b> outside any <p> is a printed head — unless it is bold running text inside a bare run
    for(let k=0;k<toks.length;k++){
      if(toks[k].t!=="b")continue;
      const plain=md(toks[k].h),prev=toks[k-1],next=toks[k+1];
      const okPrev=!prev||prev.t!=="txt"||!prev.h.replace(/<[^>]+>/g,"").trim()||/[.:;!?\]\)»”]\s*$/.test(md(prev.h));
      const okNext=!next||next.t!=="txt"||!next.h.replace(/<[^>]+>/g,"").trim()||/^\s*(?:[A-Z§¶\d(\[*"“‘']|$)/.test(md2(next.h));
      if(plain.length>160||!okPrev||!okNext){toks[k]={t:"txt",h:"**"+toks[k].h+"**"};
        if(k>0&&toks[k-1].t==="txt"){toks[k-1].h+=toks[k].h;toks.splice(k,1);k--;}
        if(k+1<toks.length&&toks[k+1].t==="txt"){toks[k].h+=toks[k+1].h;toks.splice(k+1,1);}}
    }
    return toks;
  };
  const emitFlatBlocks=html=>{
    const toks=flatBlockTokens(html);
    const pbIn=h=>{PBRX.lastIndex=0;let k;while((k=PBRX.exec(h)))addPb(+k[1]);};
    toks.forEach(tk=>{
      if(tk.t==="pb")addPb(+tk.h);
      else if(tk.t==="p"){emitPara(tk.h.replace(PBRX," "),false);pbIn(tk.h);}
      else if(tk.t==="b"){
        const plain=md(tk.h);
        const echo=_lastHead&&plain&&(normT(_lastHead).startsWith(normT(plain).slice(0,60))||normT(plain).startsWith(normT(_lastHead).slice(0,60)));
        if(!echo)emitPara(tk.h.replace(PBRX," "),true);
        else if(_labelHead&&plain.replace(/[*]/g,"").trim().length>_labelHead.textContent.length+8){   // label was truncated: the printed head is the fuller text
          const lh=_lastHead,sourceEntry=sourceLabelNodes.get(_labelHead);_labelHead.remove();emitPara(tk.h.replace(PBRX," "),true,true);
          if(sourceEntry){sourceLabelNodes.delete(_labelHead);enB.lastChild.__frSourcePrimaryPath=sourceEntry.path;sourceLabelNodes.set(enB.lastChild,sourceEntry);}_lastHead=lh;}
        else{const rx=/<span class="note">([\s\S]*?)<\/span>/g;let k;               // short echo: skip the text, keep its margin notes
          while((k=rx.exec(tk.h))){const t=md(k[1]);if(t){const n=enD.createElement("note");n.setAttribute("place","margin");n.textContent=t;enB.appendChild(n);}}}
        _labelHead=null;pbIn(tk.h);}
      else{const plain=md(tk.h);if(plain.replace(/[*\s]/g,""))emitPara(tk.h.replace(PBRX," "),false);pbIn(tk.h);}
    });
  };
  // The public EEBO HTML has real nested lists. Keep their item boundaries;
  // the old flat emitter treated every run between heads/page marks as prose.
  const sourceHTML=html=>String(html).replace(/&amp;/g,"&"); // undo serialization escaping before the existing inline-text emitter
  const emitSourceList=root=>{
    const stack=[];
    const container=()=>{let parent=enB;for(const frame of stack){
      if(!frame.out){frame.out=sourceBlock(enD.createElement(frame.tag));
        if(frame.tag==="list"){frame.out.setAttribute("type","eebo-list");frame.out.setAttribute("rend",frame.ordered?"ordered":"unordered");}
        if(frame.continued&&frame.tag==="item")frame.out.setAttribute("part","M");
        parent.appendChild(frame.out);}
      parent=frame.out;}return parent;};
    const boundary=value=>{const before=pages.length;addPb(/^\d+$/.test(value)?Number(value):value);
      if(pages.length!==before)stack.forEach(frame=>{if(frame.out)frame.continued=true;frame.out=null;});};
    const htmlOf=node=>node.nodeType===3?String(node.nodeValue||"").replace(/</g,"&lt;").replace(/>/g,"&gt;"):sourceHTML(node.outerHTML||"");
    const walk=node=>{
      const tag=(node.localName||"").toLowerCase();
      if(tag==="ul"||tag==="ol"||tag==="li"){
        stack.push({tag:tag==="li"?"item":"list",ordered:tag==="ol",out:null,continued:false});
        Array.from(node.childNodes).forEach(walk);stack.pop();return;
      }
      if(tag==="span"&&node.classList.contains("pb")){boundary(node.getAttribute("data-n")||"");return;}
      if(tag==="p"){
        const html=sourceHTML(node.innerHTML),plain=md(html.replace(PBRX," "));
        if(plain){const p=sourceBlock(enD.createElement("p"));fillInline(p,html.replace(PBRX," "));container().appendChild(p);}
        // Match existing paragraph paging: a turn inside a paragraph follows
        // the whole paragraph, without moving or inventing any page marker.
        PBRX.lastIndex=0;let hit;while((hit=PBRX.exec(html)))boundary(hit[1]);return;
      }
      if(tag==="b"&&stack.at(-1)?.tag==="list"){
        const head=sourceBlock(enD.createElement("head"));fillInline(head,sourceHTML(node.innerHTML));if(head.textContent.trim())container().appendChild(head);return;
      }
      // Inline wrappers may contain a nested list or a page marker. Descend
      // around those boundaries; ordinary emphasis/notes retain fillInline.
      if(node.nodeType===1&&node.querySelector('ul,ol,span.pb')){Array.from(node.childNodes).forEach(walk);return;}
      const html=htmlOf(node);if(node.nodeType===3&&!String(node.nodeValue||"").trim()){
        if(stack.at(-1)?.tag==="item")fillInline(container(),html);return;
      }
      if(!md(html).replace(/[*\s]/g,""))return;
      fillInline(container(),html);
    };
    walk(root);_lastP=null;_lastHead="";_labelHead=null;
  };
  const emitBlocks=html=>{
    if(!/<(?:ul|ol)\b/i.test(html)){emitFlatBlocks(html);return;}
    // Preserve the existing navigation outline independently of the new list
    // representation. This uses the same token/heading rules, without emitting
    // duplicate text or changing the source page sequence.
    const outline=[],known=new Set(seen),outlineStart=struct.length;let at=pages.at(-1)||1,lastHead=_lastHead;
    const advance=value=>{const n=Number(value);if(n&&!known.has(n)){known.add(n);at=n;}};
    for(const token of flatBlockTokens(html)){
      if(token.t==="pb"){advance(token.h);continue;}
      let plain=md(token.h.replace(PBRX," "));
      if(token.t==="b"){
        const echo=lastHead&&plain&&(normT(lastHead).startsWith(normT(plain).slice(0,60))||normT(plain).startsWith(normT(lastHead).slice(0,60)));
        if(!echo&&plain){lastHead=plain;const title=plain.replace(/[*]/g,"").trim();if(title.length>=4&&title.length<=140)outline.push({title,page:at,depth:Math.min(_curDepth+1,5)});}
      }else if(plain.replace(/[*\s]/g,"")){
        let echoed=false;
        if(lastHead&&normT(lastHead).length>8&&normT(plain).startsWith(normT(lastHead))){const label=lastHead.replace(/[*]/g,"").trim(),cut=plain.toLowerCase().indexOf(label.toLowerCase().slice(0,12));if(cut>=0&&plain.slice(cut+label.length).replace(/^[\s.:,—-]+/,"").length>20)echoed=true;}
        lastHead="";if(!echoed&&isHead(plain))outline.push({title:plain.replace(/[*]/g,"").trim().slice(0,140),page:at,depth:1});
      }
      PBRX.lastIndex=0;let hit;while((hit=PBRX.exec(token.h)))advance(hit[1]);
    }
    // HTML parsers close a <p> before its nested list. Keep the converter's
    // established paragraph-turn convention before parsing that legacy shape:
    // page markers inside the original paragraph still follow its entire text.
    const listHTML=html.replace(/<p\b(?![^>]*\/>)[^>]*>([\s\S]*?)<\/p>/g,(whole,inner)=>{
      if(!/<(?:ul|ol)\b/i.test(inner))return whole;
      const marks=inner.match(PBRX)||[];return whole.replace(PBRX," ")+marks.join("");});
    const template=document.createElement("template");template.innerHTML=listHTML;let run="";
    const flush=()=>{if(run){emitFlatBlocks(sourceHTML(run));run="";}};
    const walk=node=>{const tag=(node.localName||"").toLowerCase();
      if(tag==="ul"||tag==="ol"){flush();emitSourceList(node);}
      else if(node.nodeType===1&&node.querySelector("ul,ol")){flush();Array.from(node.childNodes).forEach(walk);}
      else run+=node.nodeType===3?String(node.nodeValue||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"):node.outerHTML||"";};
    Array.from(template.content.childNodes).forEach(walk);flush();struct.splice(outlineStart,struct.length-outlineStart,...outline);
  };
  (function walk(nodes,base,depth,region="body"){(nodes||[]).forEach((nd,i)=>{
    const path=base===""?String(i):base+"."+i;_curDepth=(nd.depth||depth);
    const regionLabel=String(nd.label||"").replace(/_/g," ").trim();
    _sourceRegion=/^(?:table of contents|contents)$/i.test(regionLabel)?"contents":/^front matter$/i.test(regionLabel)?"frontmatter":region;_sourcePath=path;
    const sourceLabel=String(nd.label||""),displayLabel=window.FRSourceOutline?.cleanLabel(sourceLabel,nd.html,document)||sourceLabel;
    const sourceEntry={path,parentPath:base||null,depth:path.split(".").length,label:sourceLabel,region:_sourceRegion,beforeFirstPage:pages.length===0,
      ...(displayLabel!==sourceLabel?{displayLabel}:{})};sourceOutline.push(sourceEntry);
    if(nd.label){const t=String(nd.label).replace(/\s+/g," ").trim();
      if(t){struct.push({title:t.slice(0,140),page:pages.length?pages[pages.length-1]:1,depth:Math.min((nd.depth||depth)+1,5)});
        const h=sourceBlock(enD.createElement("head"));h.textContent=t;h.__frSourcePrimaryPath=path;enB.appendChild(h);sourceLabelNodes.set(h,sourceEntry);_lastHead=t;_lastP=null;_labelHead=h;}}
    if(nd.html){
      // THE MODERN LANE IS THE SAME DOCUMENT, RESPELLED (2026-08-20). eebo_modern rewrites
      // the division's TEXT NODES only, so it still carries the pb marks and the printed
      // italics — it must go through the ordinary split/emit path, or its markup renders as
      // visible tags. Only a tagless modern payload needs the old proportional re-paging.
      const _mv=(M&&M[path]!=null)?String(M[path]):null;
      const _mHtml=(_mv!==null&&/<[a-z!\/]/i.test(_mv));
      const parts=String(_mHtml?_mv:nd.html).split(/<span class="pb" data-n="(\d+)"><\/span>/);
      if(_mv!==null&&!_mHtml){
        // PROPORTIONAL PAGING (owner 2026-08-18): the modern text replaces the whole
        // division — assign its paragraphs to the division's pages by the ORIGINAL
        // text's cumulative fraction per page, so the spine stays honest
        const segs=[];               // [{n, chars}] original mass per page
        if(parts[0].replace(/<[^>]+>/g,"").trim())segs.push({n:null,chars:parts[0].length});
        for(let k=1;k<parts.length;k+=2)segs.push({n:+parts[k],chars:(parts[k+1]||"").length});
        const tot=Math.max(1,segs.reduce((s,x)=>s+x.chars,0));
        const paras=String(M[path]).split(/\n\s*\n+/).map(t=>t.trim()).filter(Boolean);
        const ptot=Math.max(1,paras.reduce((s,t)=>s+t.length,0));
        let si=0,acc=0,pacc=0;
        if(segs.length&&segs[0].n!=null)addPb(segs[0].n);
        paras.forEach(t=>{
          // advance the page pointer when the paragraph's cumulative fraction passes the segment's
          while(si+1<segs.length&&(pacc/ptot)>=(acc+segs[si].chars)/tot){
            acc+=segs[si].chars;si++;
            if(segs[si].n!=null)addPb(segs[si].n);}
          pacc+=t.length;
          const e=sourceBlock(enD.createElement("p"));e.textContent=t;enB.appendChild(e);});
        for(let k=si+1;k<segs.length;k++)if(segs[k].n!=null)addPb(segs[k].n);
      }else{
        emitBlocks(String(_mHtml?_mv:nd.html));   // 2026-09-08: blocks, not folio chunks (see emitBlocks)
      }
    }
    if(nd.kids&&nd.kids.length)walk(nd.kids,path,(nd.depth||depth)+1,_sourceRegion);
  });})(d.toc||[],"",0);
  if(!pages.length)pages.push(1);
  // The actual retained node-label element supplies its target. Raw printed
  // page numbers and duplicate auxiliary headings never choose this location.
  let sourcePage=null;
  for(const node of enB.childNodes){
    if(node.localName==="pb"){sourcePage=String(node.getAttribute("n"));continue;}
    const entry=sourceLabelNodes.get(node);if(!entry)continue;
    entry.primaryTarget={text:node.textContent,origin:"primary",...(sourcePage!==null?{page:sourcePage,key:window.FRSourceOutline?.targetKey(sourcePage,node.textContent,"primary")||""}:!seen.size?{unpaged:true}:{})};
  }
  const meta=d.meta||{};
  window.__pldCanonDocs={la:laD,en:enD};
  // STRUCTURE FALLBACK (owner 2026-08-20 "toc inline doesn't work"): many EEBO canon files
  // carry no `label` nodes — their divisions are <h*> inside the html blocks, so `struct`
  // came out empty and the inline Contents never rendered (the sidebar still had heads,
  // because buildNav walks the DOM). Synthesise the outline from the emitted heads.
  if(!struct.length){
    let cur=pages[0]||1;
    [...enB.childNodes].forEach(n=>{
      if(n.nodeType!==1)return;
      if(n.localName==="pb"){const v=parseInt(n.getAttribute("n"),10);if(v)cur=v;return;}
      if(n.localName==="head"){
        const tx=(n.textContent||"").replace(/\s+/g," ").trim();
        if(tx&&tx.length<=140)struct.push({title:tx,page:cur,depth:1});
      }});
  }
  return {slug:ws,title:meta.title||("EEBO "+id),title_en:meta.title||"",author:meta.author||"",
    volume:String(meta.year||meta.date||""),tradition:meta.tradition||"English Divines",
    has_pages:false,has_tei:true,tei_v:0,en_only:true,nav_source_version:"eebo-path-v1",eebo_source_outline:sourceOutline,
    n_pages:pages.length,structure:struct,base:null,spine_nav:struct.length>1,page_labels:pageLabels,
    pages:pages.map(n=>(pageLabels[n]?{n,la:"",en:"",label:pageLabels[n].n}:{n,la:"",en:""}))};
}
// PRETTY SLUGS (owner 2026-08-20 "make the eebo slugs match the author title"): the id
// space stays eebo-N — 563k vectors, every mined citation and saved link are keyed to it —
// but v1/slug-aliases.json maps author-title → slug, so /read?w=samuel-rutherford-lex-rex
// resolves to eebo-266. Unknown ids fall through untouched.
async function resolveAlias(ws){
  if(!ws || /^(eebo|pld|pg|po|aq)-\d/.test(ws)) return ws;
  try{
    const m = await (window.__aliasP = window.__aliasP ||
      fetch(BLOB+"/v1/slug-aliases.json").then(r=>r.ok?r.json():{}).catch(()=>({})));
    return m[ws] || ws;
  }catch(e){ return ws; }
}
async function loadWork(ws){
  if(!BLOB)return await jfetch("https://mo-tfr-ask-dev.mo-podcast-feed.workers.dev/v1/work?ws="+encodeURIComponent(ws),1);
  // ── PL CANON MODE (2026-08-17): pld-{id} works hydrate straight from the family canon
  // on this same Blob store — tei/pld/{id}.xml (structure, columns, la∥en pairs) +
  // v1/pldtoc/{id}.json (English deep-TOC labels). No copied text anywhere: the canon is
  // the single source, and family-site corrections reach TFR automatically.
  const _canon=/^pld-\d+$/.test(ws)?loadPldCanon:/^pg-\d+$/.test(ws)?loadPgCanon:/^po-\d+$/.test(ws)?loadPoCanon:/^eebo-/.test(ws)?loadEeboCanon:null;
  if(_canon){
    const D=await _canon(ws);
    // the English display-title overlay applies to canon works too (it used to live only
    // on the classic path below the early returns — Latin h1 on every canon work)
    try{if(!_EN_TITLES)_EN_TITLES=await jfetch(BLOB+"/v1/titles_en.json"+(window.__FR_VER?("?v="+window.__FR_VER):""),1);}catch(e){_EN_TITLES=_EN_TITLES||{};}
    D.title_en=(_EN_TITLES&&_EN_TITLES[ws])||D.title_en||"";
    // THE CATALOGUE'S AUTHOR (10-23, Ian: "for migne we name pelagius but clicking we get to uncertain author"): the TEI header
    // carries Migne's attribution (pld-2269: "Auctor incertus (Hieronymus Stridonensis?)"), while the library, the lexicon, the
    // Scripture rails and the rooms name the catalogue's person (Pelagius). v1/reader-authors.json (The Faith Received,
    // runs/acct20/pelagius_1023/reader_authors.py) names him for every PL, PG and PO work where the two differ: [name, bio key]
    // where his life is filed otherwise.
    if(/^(pld|pg|po)-\d+$/.test(ws)){try{
      const ra=await ((window.__frEarly&&window.__frEarly.auCat)||jfetch(BLOB+"/v1/reader-authors.json"+(window.__FR_VER?("?v="+window.__FR_VER):""),1));
      const o=ra&&ra.a&&ra.a[ws];
      if(o){const [n,b]=Array.isArray(o)?o:[o,null];if(n){D.author=n;D.author_la=b||undefined;}}
    }catch(e){}}
    return D;
  }
  const base=BLOB+"/v1/works/"+encodeURIComponent(ws);
  const V=window.__FR_VER?("?v="+window.__FR_VER):"";   // bust the 1-yr browser cache on mutable JSON
  // the <body>-top early-fetch already has these on the wire; fall back to a fresh jfetch on any miss
  const _early=(window.__frEarly&&window.__frEarly.ws===ws)?window.__frEarly:null;
  const meta=await (_early&&_early.meta?_early.meta.catch(()=>jfetch(base+"/meta.json"+V,2)):jfetch(base+"/meta.json"+V,2));
  window.FRColumns.land(meta.cols,ws);   // a work cited by its printed columns: the address is read by them from here on
  // Source-verified edition labels are shared display metadata, not corpus rewrites.
  try{
    const label=window.__FR_EDITION_VOLUMES__?.[ws];if(label)meta.volume=label;
  }catch(_){}
  meta.base=base+"/";   // TEI PATH (2026-08-10): same base the shards use, exposed for the TEI sidecar fetch
  // SOURCE LANGUAGE (owner 2026-08-27 "label the non-Latin works"): meta.src_lang stamps the 122
  // works whose source lane is not Latin (lang census + LLM verify, runs/lang_final.json). The
  // lane toggle, headings and About copy all read __SRCNAME instead of assuming Latin.
  {const LGN={de:"German",fr:"French",el:"Greek",it:"Italian",es:"Spanish",nl:"Dutch",cy:"Welsh",en:"Original",mul:"Source"};
   // Grotius, Cocceius and Petavius are stamped "el" upstream because they quote Greek (ticket #13); a Latin title on the record means the source lane is Latin.
   if(/^(el|grc)$/i.test(meta.src_lang||"")&&!/^pg-/.test(ws)&&meta.title_la&&meta.title_la!==meta.title&&!/[Ͱ-Ͽἀ-῿]/.test(meta.title_la))meta.src_lang="la";
   if(meta.pld_source_view?.sourceName)window.__SRCNAME=meta.pld_source_view.sourceName;else if(meta.src_lang&&LGN[meta.src_lang])window.__SRCNAME=LGN[meta.src_lang];else if(!/^pg-/.test(ws))window.__SRCNAME="Latin";
   try{const SN=window.__SRCNAME,mp=document.getElementById("m-par");
     if(mp&&SN&&SN!=="Latin"){mp.textContent=SN;mp.title=SN+" source text — a toggle; read it beside the English, or alone with the scan";}
     const me=document.getElementById("m-en");
     if(me&&SN&&SN!=="Latin")me.title="English translation — a toggle; combine freely with the "+SN+" source";
   }catch(e){}}
  // titles overlay is CHROME (masthead label), never content — don't serialize it into the
  // first-text path; patch the title in whenever it lands.
  meta.title_en=(_EN_TITLES&&_EN_TITLES[ws])||"";
  if(!_EN_TITLES){
    ((window.__frEarly&&window.__frEarly.titles)||jfetch(BLOB+"/v1/titles_en.json"+V,1))
      .then(t=>{_EN_TITLES=t||{};const te=_EN_TITLES[ws];
        if(te){meta.title_en=te;try{const wt=document.getElementById("wt");
          if(wt&&wt.textContent&&wt.textContent!==te&&!/[A-Za-z]/.test(meta.title||"")===false){}
          if(window.DATA===meta&&wt)wt.textContent=te;}catch(e){}}})
      .catch(()=>{_EN_TITLES={};});
  }
  // single works: take ONLY pages from work.json — meta.json is the canonical metadata and
  // carries the FINALIZED img_base/has_pages; Object.assign(meta,work.json) used to clobber
  // them back to the stale pre-finalize values, hiding the facsimile on all single works (fix 2026-06-13).
  if(meta.single){
    const d=await ((meta.single==="work.json"&&_early&&_early.work)
      ?_early.work.catch(()=>jfetch(base+"/"+meta.single+V,2))
      :jfetch(base+"/"+meta.single+V,2));
    meta.pages=d.pages||d.pages;}
  else if(meta.shards&&meta.shards.length){
    // PROGRESSIVE load: paint from the target's shard immediately; the rest streams in the
    // background and triggers one quiet rebuild. A 15-shard Hollaz was ~4MB gz before first
    // paint under the old whole-book Promise.all (audit 2026-07-12) — now ~1/15th.
    const tgt=frReaderBlockReference(location.hash)?.page
           ||new URLSearchParams(location.search).get("p")
           ||(()=>{try{const lr=JSON.parse(lsGet("fr_lastread")||"{}");return frResumePage(lr[ws]);}catch(e){return null;}})();
    let ti=0;
    if(tgt){const k=meta.shards.findIndex(s=>+tgt>=s.from&&+tgt<=s.to);if(k>=0)ti=k;}
    const first=[...new Set([ti,0])];                       // target shard + the spine start
    const parts=new Array(meta.shards.length);
    const ld=$("#reading").querySelector(".loading");let got=0;
    const fetchShard=async i=>{
      const sp=(i===0&&_early&&_early.shard0)?_early.shard0.catch(()=>jfetch(base+"/"+meta.shards[0].file+V,2)):jfetch(base+"/"+meta.shards[i].file+V,2);
      parts[i]=(await sp).pages;
      got++;if(ld)ld.textContent="Loading the text… ("+got+" of "+meta.shards.length+")";};
    await Promise.all(first.map(fetchShard));
    meta.pages=[].concat.apply([],parts.filter(Boolean));
    const rest=meta.shards.map((s,i)=>i).filter(i=>!first.includes(i));
    if(rest.length){let _lr=null;meta.__loadRest=()=>{_lr=_lr||(async()=>{   // memoized: pager + boot may both call
      await Promise.all(rest.map(fetchShard));
      meta.pages=[].concat.apply([],parts);
      // late-streamed pages need their facsimile URLs too — the initial img_base pass only saw
      // the entry shards ("scan unavailable" on every page outside them, UX review 2026-07-13)
      if(meta.img_base)meta.pages.forEach(p=>{if(!p.img){p.img=meta.img_base+p.n+".webp";p.thumb=p.img;}});
      delete meta.__loadRest;})();return _lr;};}
  }
  // facsimile URLs come from img_base (set per work once its scans are migrated to Blob); absent → text-only
  // no separate thumbnail objects were rendered (full-pages-only to save space) — the filmstrip
  // reuses the full page image, lazy-loaded only when the sidebar is opened and scrolled.
  // TEI-ONLY EXPORTS (scholarios/calvin class, 2026-08-18): no shards, no single — pages
  // stay empty here and are synthesized from the TEI's own <pb>s in loadTEI() before build().
  if(!meta.pages)meta.pages=[];
  if(meta.img_base){meta.pages.forEach(p=>{p.img=meta.img_base+p.n+".webp";p.thumb=meta.img_base+p.n+".webp";});}
  else meta.has_pages=false;
  return meta;
}
(async()=>{const _qp=new URLSearchParams(location.search);let ws=(window.frIS||function(x){return x;})(_qp.get("ws"))||(window.frIS||function(x){return x;})(_qp.get("w"))||window.__FR_SLUG__||null;   // let: the alias resolver rewrites it (2026-08-20)   // ?w=<title-slug> canonical; ?ws=<path> legacy; /read/<slug> shells bake __FR_SLUG__
  if(window.MOFaithCatalogue && !window.MOFaithCatalogue.publicWork(ws)){
    document.querySelector('#app')?.classList.add('nosb','fr-work-unavailable');
    document.querySelector('#h1').textContent='Volume unavailable';
    document.querySelector('#reading').innerHTML='<div class="loading">This volume is not available in the public library. <a href="/the-faith-received/all-works/?collection=all">Return to the library</a></div>';
    document.querySelector('nav.frthumb')?.remove();return;
  }
  // owner affordances: review mode shows a slim exit banner; the public reader injects a
  // discreet ✎ masthead button ONLY once /api/me confirms the owner (nothing rendered otherwise).
  // In Blob mode there is no /api/me — owner detection arrives with the Firebase sign-in (Phase 4); skip the call.
  if(REVIEW){
    const bn=document.createElement("div");bn.className="rvbanner";
    bn.innerHTML='✎&ensp;<b>Review mode</b>&nbsp;— edits write to the corpus'
      +'<a class="rv-exit" href="'+(ws?"/the-faith-received/read/?w="+encodeURIComponent(ws):"/")+'">⏎ Exit to reading</a>';
    const mn=document.querySelector(".main");mn.insertBefore(bn,mn.firstChild);
  } else if(CLOUD_REVIEW){
    // deployed review page: a clear banner over the live reader. Owner signs in (stivenpeter@gmail.com)
    // → the masthead ✎/✓/⚑/⟳ controls light up (Blob-authoritative edit/redo). State driven by Firebase auth.
    const mn=document.querySelector(".main");
    const bn=document.createElement("div");bn.className="rvbanner";bn.id="cloudRv";mn.insertBefore(bn,mn.firstChild);
    const exit='<a class="rv-exit" href="'+(ws?"/the-faith-received/read/?w="+encodeURIComponent(ws):"/")+'">⏎ Exit to reading</a>';
    window.__frRvSet=function(state,email){
      document.body.classList.toggle("cloud-review",state==="owner");
      if(state==="owner"){
        const nf=window.__frNsCount?window.__frNsCount():0;
        bn.innerHTML='✎&ensp;<b>Review mode — active</b><span class="rv-tip">Double-click any paragraph to edit · ✓ OK / ⚑ Needs / ⟳ redo (model picker) in the masthead</span>'
          +(nf?'<button class="rv-act" id="rvNext">⚑ '+nf+' flagged · next →</button>':'')+exit;
        const nx=document.getElementById("rvNext");if(nx)nx.onclick=()=>{if(window.__frNsNext)window.__frNsNext();};
      }else if(state==="wrong"){
        bn.innerHTML='✎&ensp;<b>Review mode</b><span class="rv-tip">Signed in as '+esc(email||"")+' — not the owner account.</span><button class="rv-act" id="rvSign">Switch account</button>'+exit;
      }else{
        bn.innerHTML='✎&ensp;<b>Review mode</b><span class="rv-tip">Sign in with the owner account to edit this corpus.</span><button class="rv-act" id="rvSign">Sign in</button>'+exit;
      }
      const sg=document.getElementById("rvSign");if(sg)sg.onclick=()=>{if(window.__frSignIn)window.__frSignIn();else{const b=$("#frSync");if(b)b.click();}};
    };
    window.__frRvSet(window.__frRvState||"out");
  } else if(ws&&!BLOB){
    fetch("https://mo-tfr-ask-dev.mo-podcast-feed.workers.dev/v1/me").then(r=>r.json()).then(m=>{if(m&&m.owner){
      const b=document.createElement("a");b.id="ownerEdit";b.href="/the-faith-received/review/?ws="+encodeURIComponent(ws);
      b.title="Owner review / QA for this work";b.textContent="✎ Review";
      const ph=document.querySelector(".ph");if(ph)ph.appendChild(b);
    }}).catch(()=>{});
  }
  if(!ws){$("#reading").innerHTML='<div class="loading">No work specified. <a href="/the-faith-received/all-works/?collection=all">Return to the library.</a></div>';return;}
  try{ws=await resolveAlias(ws);DATA=await loadWork(ws);
  // TEI-only exports (scholarios/calvin class 2026-08-18) arrive with ZERO pages here —
  // loadTEI() synthesizes the folio skeleton from the sidecar's <pb>s, so only bail
  // pre-TEI when the work has no sidecar to synthesize from.
  if((!DATA.pages||!DATA.pages.length)&&!DATA.has_tei){$("#reading").innerHTML='<div class="loading">No text found for this work.</div>';return;}
  // TEI PATH (2026-08-10): CORRECTED 2026-08-17 (reader-rehaul P0) — has_tei is live in
  // production today (confirmed on luther-wa-schriften-1 and the rest of the Luther-WA
  // publish), so this is real-traffic code, not a dormant path. TEI activates automatically
  // whenever the work declares a sidecar; ?tei=0 remains an escape hatch back to classic
  // rendering, ?tei=1 is now redundant with the default but kept for explicit opt-in links.
  const _teiWanted=(()=>{const q=new URLSearchParams(location.search).get("tei");
      if(q==="0")return false;                       // escape hatch
      if(q==="1")return !!DATA.has_tei;
      return !!DATA.has_tei; // TEI IS THE STANDARD wherever it exists (owner 2026-08-13: smooth reading)
    })();
  // FIRST PAINT BEFORE THE TEI (owner 2026-08-31 "loading much faster"): awaiting the
  // whole-book two-lane TEI held the blank screen ~20s+ on phone bandwidth for a big
  // volume. When shard pages EXIST, paint them now and hydrate the TEI behind — build()
  // re-runs when it lands, restoring the reader to the same folio. TEI-only works
  // (scholarios class: zero pages until the sidecar synthesizes them) still await.
  if(_teiWanted&&(!DATA.pages||!DATA.pages.length))await loadTEI();
  else if(_teiWanted){
    window.__teiHydrating=loadTEI().then(()=>{
      try{
        const position=captureReaderPosition(true);
        build();
        restoreReaderPosition(position);
        requestAnimationFrame(()=>setTimeout(window.__frLoadTools,60));
      }catch(e){}
      window.__teiHydrating=null;
    }).catch(()=>{window.__teiHydrating=null;});
  }
  if(!DATA.pages||!DATA.pages.length){$("#reading").innerHTML='<div class="loading">No text found for this work.</div>';return;}
  build();requestAnimationFrame(()=>setTimeout(window.__frLoadTools,60));initSearch();
  // ── SEAMLESS SOURCE-LANE SWITCH (owner 2026-09-04 'switching and having both
  // seamless, minimal load time, its a big bug'): the Greek/Latin/parallel pill used to
  // set location.href — a FULL reload, re-downloading a multi-MB TEI per click. Now the
  // lane rebuilds in place: the TEI and pageview ride session caches, the URL updates via
  // replaceState, and the reader stays on the same folio.
  window.__switchSrc=async ns=>{
    if(window.__frSourceChanging)return;
    window.__frSourceChanging=true;
    const sourceBusy=busy=>{const group=document.getElementById('reader-witnesses');if(group){group.setAttribute('aria-busy',String(busy));group.querySelectorAll('button').forEach(b=>b.disabled=busy);}};
    sourceBusy(true);
    try{
      const u=new URL(location.href);u.searchParams.set("src",ns);history.replaceState(null,"",u);
      window.__srcOverride=ns;
      const keep=cur;
      const rd=$("#reading");if(rd)rd.style.opacity=".45";
      DATA=await loadWork(ws);
      await loadTEI();   // re-segment the fresh lane docs — build() renders TEI_PAGES, not DATA
      build();
      if(rd)rd.style.opacity="";
      // the user chose a source view — make sure the source lane is actually showing
      {const mp2=document.getElementById("m-par");
       if(mp2&&mp2.getAttribute("aria-pressed")==="false")mp2.click();}
      if(keep){window.__folioLock=Date.now()+1600;
        try{jump(keep);}catch(e){}
        setTimeout(()=>{try{window.__jumpSettle&&window.__jumpSettle(keep);}catch(e){}},700);}
    }catch(e){location.reload();}
    finally{window.__frSourceChanging=false;sourceBusy(false);}
  };
  // Cold arrival and same-document source choices share one cancellable navigation owner.
  const arrive=()=>{
    if(window.__readerChoice||window.__frUserScrolled||window.__readerNavigationSuspended)return false;
    const url=new URL(location.href);if(!url.hash&&window.__frInitialReference)url.searchParams.set('p',window.FRColumns.own(window.__frInitialReference));
    return window.__frNavigateReaderAnchor(url.href);
  };
  window.__frHashLand=()=>location.hash.length>1?arrive():false;
  window.__frBlockLand=()=>frReaderBlockReference(location.hash)?arrive():false;
  if(!window.__readerChoice&&!window.__frUserScrolled&&(location.hash.length>1||new URLSearchParams(location.search).has('section')||window.__frInitialReference)){
    app.classList.add('prelanding');setTimeout(()=>app.classList.remove('prelanding'),2500);arrive();}
  // stage-2 of the progressive shard load: stream the remaining shards, then one quiet rebuild
  // that restores the reading position (build() is re-entrant; the grip re-attaches after it).
  if(DATA.__loadRest){DATA.__loadRest().then(()=>{const position=captureReaderPosition(true),keep=(window.__frTgt&&!window.__frUserScrolled)?window.__frTgt:cur;delete DATA.__loadRest;build();
    {const pt=$("#pgTotal");if(pt){const _pd=pgDenom();pt.textContent="/ "+_pd.txt;pt.title=_pd.tip;}}   // drop the "+" loading cue now the volume is complete
    if(window.__mkGrip)window.__mkGrip();
    // one scrollIntoView is NOT enough after the full rebuild: build() streams folios in chunks,
    // so the target row may not EXIST yet on the first tick (a bare `if(!t)return` left every
    // outside-shard deep link stranded at the pre-rebuild offset — Olearius ?p=1118 sat at ~102),
    // and once it exists, content-visibility placeholders above it re-measure as rendering catches
    // up, dragging the viewport off-target. Retry through both phases; measure the delta against
    // the scroll CONTAINER's top, not the viewport (the masthead offset never converges to 0).
    if(position&&(position.choice||window.__frUserScrolled)){restoreReaderPosition(position);}
    else if(window.__frHashLand&&window.__frHashLand()){/* heading deep link wins over the folio target */}
    else if(window.__frBlockLand&&window.__frBlockLand()){/* citation-door #b target re-lands after the rebuild */}
    else if(position){restoreReaderPosition(position);}
    else if(keep){let n=0,st=0,cj=0;const fix=()=>{if(++n>40||window.__frUserScrolled||st>=3||cj>=5)return;
      const t=$("#reading").querySelector(`.folio[data-page="${keep}"]`);
      if(t){const base=($("#scroll")||document.body).getBoundingClientRect().top;
        const off=Math.abs(t.getBoundingClientRect().top-base);
        if(off>(cj?120:80)){t.scrollIntoView({block:"start"});cj++;st=0;}else st++;}
      setTimeout(fix,180);};fix();}
  }).catch(()=>{});}
  if(REVIEW)await initReview();else{initReaderTools();
    // first-run orientation (2026-07-21): one quiet line for new readers — what the lane buttons,
    // Contents drawer, and search do. Dismissible; stops appearing after 3 visits regardless.
    try{const seen=+((lsGet("fr_coach_v1"))||0);
      if(seen>=0&&seen<3){lsSet("fr_coach_v1",String(seen+1));
        const c=document.createElement("div");c.className="coach";
        c.innerHTML='Welcome — read in <b>English</b>, <b>Latin</b>, or both, and open the original <b>Scan</b>, from the buttons above · <b>☰&hairsp;Contents</b> holds the work’s outline · <b>⌕</b>&hairsp;(⌘K) searches this work, the whole library, and asks questions with citations.<button class="coach-x" aria-label="Dismiss">✕</button>';
        c.querySelector(".coach-x").onclick=()=>{try{lsSet("fr_coach_v1","9");}catch(e){}c.remove();};
        c.style.marginTop=((document.querySelector(".ph")||{}).offsetHeight||56)+"px";   // clear the fixed masthead — the scroll content's first strip runs under it
        const sc0=$("#scroll");if(sc0)sc0.insertBefore(c,sc0.firstChild);}}catch(e){}
    // default layout: English only. The reader's last explicit lane combination (fr_lanes) wins on
    // return visits; pre-lanes visitors fall back to their old preset (fr_mode).
    let restored=false;
    // PREVIEW = ENGLISH (corpus owner 2026-09-25 "for preview mode make it english only by default"): a mini reader embedded by
    // the Scripture desk asks ?lanes=en — one English column whatever the visitor last chose here, and the choice is not saved
    // (applyLanes skips fr_lanes2 while __frLanesFromURL). Latin and the scan stay one tap away inside the preview.
    if(new URLSearchParams(location.search).get("peek")==="1")document.documentElement.classList.add("peek");   // PEEK (corpus owner 2026-09-26): framed as a preview
    if(new URLSearchParams(location.search).get("lanes")==="en"){window.__frLanesFromURL=true;Object.assign(LN,{en:true,la:false,fx:false});applyLanes();restored=true;}
    else try{const sl=JSON.parse(lsGet("fr_lanes2")||"null");
      if(sl&&typeof sl.en==="boolean"){Object.assign(LN,{en:!!sl.en,la:!!sl.la,fx:!!sl.fx});applyLanes();restored=true;}}catch(e){}
    // on phones the facsimile is a 100vw fixed overlay — a Scan lane restored from a previous
    // session must not cover the text on arrival ("facsimile first loads", 2026-07-12); the
    // reader re-opens it from the thumb bar when wanted.
    if(matchMedia("(max-width:880px)").matches&&LN.fx){LN.fx=false;applyLanes();}
    if(!restored){const saved=lsGet("fr_mode");
      if(saved==="en"||saved==="par"||saved==="study")mode(saved);   // pre-lanes visitors keep their explicit preset
      // true first visit: ONE reading column (owner 2026-09-05 "single column first" — the book
      // measure and reading stamina come before the apparatus; supersedes the 2026-08-17/26
      // parallel-first ruling). Latin and the scan are one gesture away and, once chosen,
      // fr_lanes2 remembers the reader's own combination on every return.
      else{Object.assign(LN,{en:true,la:false,fx:false});applyLanes();}}}
    if(window.__frApplyOwner)window.__frApplyOwner();}   // owner signed in BEFORE the text loaded → wire review controls now
  catch(err){$("#reading").innerHTML='<div class="loading">Failed to load: '+esc(String(err))+' — <a href="/the-faith-received/all-works/?collection=all">return to the library</a></div>';}})();
