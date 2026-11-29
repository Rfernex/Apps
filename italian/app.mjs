import {mountNews} from './news.mjs?v=2';
import {THEMES,cardTheme} from './themes.mjs';
import {DAY,norm,esc,localDay,dayDistance,dailyLesson,streak,schedule,vocabularyProgress,reviewQueue,normalizeAnswer,utf8Bytes,validTranslation,PERSONS,GROUPS,conjugate,verbIndex,analyzeItalian,EXTRA_RULES,emptyState,validateState} from './core.mjs';
import {openImporter} from './import-ui.mjs';
import {openBookImporter} from './book-import.mjs';
import {analyzeBookOffThread} from './book-analysis.mjs';
import {mountLiteratureBrowser} from '../shared/literature-ui.mjs?v=5';
import {englishLemma,frenchLemma,englishForm,lookupFrenchLemma,fetchFrenchParadigm,frenchForm} from './verb-meanings.mjs?v=history-reading-aids-36';
import {hasLanguageKey,prepareFeedback,correctItalian,explainTranslation} from './language-coach.mjs?v=writing-coach-9';
const $=(s,root=document)=>root.querySelector(s), $$=(s,root=document)=>[...root.querySelectorAll(s)];
const KEY='italiano-learning-v1';
let state,storageFailed=false,loadError=false;
try {const raw=localStorage.getItem(KEY); state=raw?validateState(JSON.parse(raw)):emptyState();} catch {state=emptyState();loadError=true;}
let vocabulary,lessons,sentences,exercises,dictionary,allVerbs,index,references,supplements,route='',session=null,verbRequest=0,translationBusy=false;
const FRONT_LANG_KEY='italiano-card-front-languages';
let cardFrontLanguages={flip:'it',quiz:'it',type:'en'};
try{const saved=JSON.parse(localStorage.getItem(FRONT_LANG_KEY)||'{}');for(const m of ['flip','quiz','type'])if(['it','en','fr'].includes(saved[m]))cardFrontLanguages[m]=saved[m];}catch{}
const VERB_FORM_CACHE_KEY='italiano-verb-form-translations-v2',VERB_MEANING_KEY='italiano-verb-base-meanings-v1',VERB_LANG_KEY='italiano-verb-translation-language';
let verbFormTranslations={},verbTranslationLanguage=localStorage.getItem(VERB_LANG_KEY)==='fr'?'fr':'en',verbFormsBusy=false,verbFormStatus='Choose a table’s “Translate forms” button to see what each conjugation means.';
try{verbFormTranslations=JSON.parse(localStorage.getItem(VERB_FORM_CACHE_KEY)||'{}');if(!verbFormTranslations||typeof verbFormTranslations!=='object'||Array.isArray(verbFormTranslations))verbFormTranslations={};}catch{}
let verbMeanings={};try{verbMeanings=JSON.parse(localStorage.getItem(VERB_MEANING_KEY)||'{}');if(!verbMeanings||typeof verbMeanings!=='object'||Array.isArray(verbMeanings))verbMeanings={};}catch{}
const frenchParadigms=new Map();
const verbBase=(word,entry,language)=>verbMeanings[word]?.[language]||(language==='fr'?frenchLemma(word):englishLemma(word,entry.definitions));
const formKey=(word,language,base,gender,table,person)=>[language,word,base,gender,table,person].join('|');
const WORD_TYPES=[['verb','Verbs'],['noun','Nouns'],['adjective','Adjectives'],['other','Connectors & other'],['phrase','Phrases']];
let filters={history:'all',themes:[...THEMES],search:'',kind:'word',day:'all',wordTypes:WORD_TYPES.map(([v])=>v),collection:'all',limit:60},mode='flip',sessionKind='review',randomizePractice=localStorage.getItem('italiano-random-card-order')==='true',verbMode='essential',verbGender='m',currentVerb='essere',currentLesson=null,lessonAnswer=null,grammarTab='course',currentTranslation=null,translationMessage='',historyEditing=null,historySearch='';
const ICONS={today:'M3 11 12 3l9 8M5 10v11h5v-6h4v6h5V10',cards:'M7 3h12v15H7zM4 6v15h12',verbs:'M4 5h16M8 5v14M4 19h8M15 11l3 8 3-8',grammar:'M3 4c4-1 6 0 9 2 3-2 5-3 9-2v15c-4-1-6 0-9 2-3-2-5-3-9-2zM12 6v15',translate:'M3 5h11M8 3v2M5 8c1 4 4 7 8 8M12 5c-1 6-4 10-9 12M14 21l4-11 4 11M15.5 17h5',coach:'M4 20h16M6 16l1-4L17 2l4 4-10 10-5 1zM14 5l4 4',progress:'M4 20h17M7 16v-5M12 16V6M17 16V3'};
ICONS.history='M5 8.4C5 5 7.6 2.6 11.3 2.6c3.7 0 6.2 2.6 6.2 5.8v1.1l2 1.5c.4.3.3.9-.1 1.1l-1.9.9v1.4c0 1.5-1.1 2.7-2.8 3l-.5 1.4c2.5.4 4.3 1.3 5.5 3H4.4c.9-1.6 2.3-2.6 4.7-3l-.6-2.1C6.2 14.7 5 11.7 5 8.4ZM4 22h16v1H4z';
ICONS.news='M4 3h16v18H4zM7 7h10M7 11h4v4H7zM14 11h3M14 15h3M7 18h10';
const navNames={today:'Today',cards:'Cards',verbs:'Verbs',grammar:'Grammar',translate:'Translate',coach:'Write & learn',history:'History of Italy',news:'News',progress:'Progress'};
$('#navigation').innerHTML=Object.entries(navNames).map(([key,name])=>`<a class="nav-link" href="#${key}" data-nav="${key}" aria-label="${name}"><svg viewBox="0 0 24 24" aria-hidden="true"${key==='history'?' class="history-nav-icon"':''}><path d="${ICONS[key]}"/></svg><span>${key==='history'?'History':key==='coach'?'Write':name}</span></a>`).join('');
function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('visible'),4300);}
function save(){if(loadError)return false;try{localStorage.setItem(KEY,JSON.stringify(state));storageFailed=false;return true;}catch{storageFailed=true;toast('Storage is full or unavailable. Export a backup from Progress to keep this session.');return false;}}
function day(){const key=localDay();if(!state.days[key])state.days[key]={seconds:0,awards:[],active:false};return state.days[key];}
function award(key,xp){const d=day();if(!d.awards.includes(key)){d.awards.push(key);d.active=true;state.xp+=xp;save();updateStats();return true;}return false;}
const allCards=()=>[...vocabulary,...sentences,...state.customCards];
const visibleBooklet=()=>lessons.filter(l=>!state.hiddenBookletIds.includes(l.id));
const visibleReferences=()=>references.filter(l=>!state.hiddenBookletIds.includes(l.id)).sort((a,b)=>parseInt(a.chapter)-parseInt(b.chapter));
const librarySupplements=()=>[...(supplements||[]).filter(l=>l.alwaysAvailable&&!state.discovered.some(d=>d.id===l.id)),...state.discovered];
const allLessons=()=>[...visibleBooklet(),...librarySupplements(),...state.importedLessons];
function upgradeLibrary(s){if(supplements)s.discovered=s.discovered.map(old=>{const current=supplements.find(l=>l.id===old.id);return current?{...structuredClone(current),discoverySentence:old.discoverySentence||''}:old;});return s;}
const completedLessons=()=>allLessons().filter(l=>state.completed[l.id]).length;
const sourceText=s=>s?`${s.file||'Personal material'}${s.page?' · p. '+s.page+(s.endPage&&s.endPage!==s.page?'–'+s.endPage:''):s.row?' · row '+s.row:''}`:'Personal learning library';
const speakButton=(text)=>`<button class="speak" data-speak="${esc(text)}" aria-label="Listen to ${esc(text)}" title="Listen in Italian">♪</button>`;
const meaning=c=>c.en||c.fr||'';
const meaningLang=c=>c.en?'English':'French';
const LANGUAGE_NAMES={it:'Italian',en:'English',fr:'French'};
const answerLanguage=front=>front==='it'?'en':'it';
function practiceCandidates(cards,practiceMode,front){const target=answerLanguage(front);return cards.filter(c=>typeof c[front]==='string'&&c[front].trim()&&(practiceMode==='flip'||(typeof c[target]==='string'&&c[target].trim())));}
function revealedMeanings(card,front){return ['it','en','fr'].filter(lang=>lang!==front&&typeof card[lang]==='string'&&card[lang].trim()).map(lang=>`<div class="translation-line"><span class="eyebrow">${LANGUAGE_NAMES[lang].toUpperCase()}</span><strong>${esc(card[lang])}</strong></div>`).join('');}
const heading=(eyebrow,title,description,extra='')=>`<div class="heading"><div><span class="eyebrow">${eyebrow}</span><h1>${title}</h1><p>${description}</p></div>${extra}</div>`;
function updateStats(){
 $('#xp-top').textContent=`${state.xp} XP`;$('#streak-top').textContent=`${streak(state.days)} day streak`;
 const el=$('#goal-minutes');if(el)el.textContent=Math.floor(day().seconds/60);
 const ring=$('.goal-ring');if(ring)ring.style.setProperty('--progress',Math.min(100,day().seconds/(state.goal*60)*100)+'%');
 const status=$('#connection');status.textContent=navigator.onLine?'Your personal learning space':'Offline · keep learning';
}
function navigate(){
 const hash=location.hash.slice(1)||'today';route=hash.split('/')[0];if(!navNames[route])route='today';
 $$('.nav-link').forEach(el=>{el.classList.toggle('active',el.dataset.nav===route);if(el.dataset.nav===route)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});
 $('#breadcrumb').textContent=`IL TUO PERCORSO / ${navNames[route].toUpperCase()}`;
 if(route==='grammar'&&hash.includes('/')){currentLesson=decodeURIComponent(hash.split('/')[1]);lessonAnswer=null;}
 else if(route==='grammar')currentLesson=null;
 if(route==='cards'&&hash==='cards/practice'&&(!session||session.index>=session.queue.length))startSession(false);
 render();window.scrollTo({top:0,behavior:'instant'});
}
let disposeNews=null;
function render(){disposeNews?.();disposeNews=null;({today:renderToday,cards:renderCards,verbs:renderVerbs,grammar:renderGrammar,translate:renderTranslate,coach:renderCoach,history:renderHistory,news:renderNews,progress:renderProgress}[route]||renderToday)();updateStats();bindSpeech();}
function bindSpeech(){/* Delegated globally so new results also work. */}
function renderToday(){
 const today=allLessons().length?dailyLesson(allLessons(),state.start):null,due=allCards().filter(c=>state.reviews[c.id]?.due<=Date.now()).length;
 const lessonDone=!!(today&&state.completed[today.id]),learnerDay=Math.max(1,dayDistance(state.start,localDay())+1);
 $('#main').innerHTML=`<div class="row between" style="margin-bottom:21px"><span class="eyebrow no-margin">${new Intl.DateTimeFormat('en',{weekday:'long',day:'numeric',month:'long'}).format(new Date())}</span><span class="pill">DAY ${learnerDay} OF YOUR JOURNEY</span></div>
 <section class="hero"><div class="hero-main"><span class="eyebrow">BENTORNATO · WELCOME BACK</span><h1>Un piccolo passo,<br><em>ogni giorno.</em></h1><p>A little step, every day. Make room for a few new words and a little more confidence.</p><button class="btn cream" id="start-today">Let’s practise <span aria-hidden="true">↗</span></button><svg class="hero-sprig" viewBox="0 0 160 250" fill="none" aria-hidden="true"><path d="M80 255Q45 140 115 10" stroke="#e4d899" stroke-width="2"/><path d="M78 224Q7 196 27 154Q73 161 78 224M78 224Q139 213 146 162Q98 174 78 224M78 169Q23 128 47 99Q84 123 78 169M80 154Q150 133 147 94Q96 103 80 154M96 103Q50 62 73 37Q105 62 96 103M99 91Q155 65 141 28Q112 42 99 91M112 43Q93 13 117 2Q130 24 112 43" fill="#cfdb9c"/></svg></div>
 <div class="goal-card"><span class="eyebrow">A MOMENT FOR ITALIAN</span><div class="goal-ring" style="--progress:${Math.min(100,day().seconds/(state.goal*60)*100)}%"><div><strong id="goal-minutes">${Math.floor(day().seconds/60)}</strong><small>OF ${state.goal} MINUTES</small></div></div><div><h3>Your daily study goal</h3><p>Time counts while you’re here and active.<br>A few focused minutes go a long way.</p></div></div></section>
 <div class="section-head"><h2>Your daily rhythm</h2><small>THREE SMALL STEPS</small></div>
 <section class="grid-3"><article class="panel path-card"><span class="stamp">Aa</span><h3>Words that stay with you</h3><p>${due?`${due} cards are ready for another look.`:'Meet new words from your course.'} A short round of twelve.</p><a class="text-link" href="#cards/practice">Practise vocabulary ↗</a></article><article class="panel path-card"><span class="stamp">01</span><h3>${today?esc(today.title):'Your lesson library is clear'}</h3><p>${today?lessonDone?'You’ve completed today’s lesson. Revisit it anytime.':'Today’s small grammar lesson, with an example and a quick check.':'Restore a removed lesson whenever you want to study it again.'}</p><a class="text-link" href="${today?`#grammar/${today.id}`:'#grammar'}">${today?lessonDone?'Revisit':'Open':'Browse'} ${today?'today’s lesson':'the library'} ↗</a></article><article class="panel path-card"><span class="stamp">“ ”</span><h3>Say something new</h3><p>Translate a thought. Discover the words and patterns that make it work.</p><a class="text-link" href="#translate">Explore a sentence ↗</a></article></section>
 <section class="wide-note"><div><span class="eyebrow">IN YOUR POCKET</span><strong>“Un passo alla volta.”</strong><p>One step at a time. Your course, now part of your day.</p></div>${speakButton('Un passo alla volta.')}</section>
 <div class="section-head"><h2>Your learning library</h2><a class="text-link" href="#progress">See your progress ↗</a></div><div class="row muted small"><span>${vocabulary.length.toLocaleString()} words</span><span>·</span><span>${visibleBooklet().length} booklet lessons</span><span>·</span><span>${exercises.length} workbook exercises</span><span>·</span><span>Works offline</span></div>`;
 $('#start-today').onclick=()=>{sessionKind='review';startSession(false);location.hash='cards/practice';};
}
function filteredCards(){return (filters.kind==='personal'?[...state.customCards].reverse():allCards()).filter(c=>(filters.history!=='learned'||!!state.reviews[c.id])&&(filters.kind==='all'||filters.kind==='personal'||c.kind===filters.kind)&&filters.themes.includes(cardTheme(c,state.cardThemes))&&(filters.day==='all'||String(c.day)===filters.day)&&filters.wordTypes.includes(WORD_TYPES.some(([v])=>v===c.pos)?c.pos:'other')&&(filters.collection==='all'||c.collectionId===filters.collection)&&(!filters.search||norm(`${c.it} ${meaning(c)}`).includes(norm(filters.search))));}
function renderCards(){
 if(session&&location.hash==='#cards/practice'){renderStudy();return;}
 const cards=filteredCards(),wordProgress=vocabularyProgress(allCards(),state.reviews);
 const books=[...new Map(state.customCards.filter(c=>c.collection&&c.collectionId).map(c=>[c.collectionId,c.collection])).entries()];
 const selectedBook=books.find(([id])=>id===filters.collection);
 const selectedBookCards=selectedBook?state.customCards.filter(c=>c.collectionId===selectedBook[0]):[];
 const selectedBookHistory=selectedBook?state.historyEntries.filter(h=>h.collection===selectedBook[1]&&h.bookSource):[];
 $('#main').innerHTML=heading('LE PAROLE','Make the words yours.','Little discoveries. Lasting memories.',`<button class="btn" id="practice-cards">${sessionKind==='review'?'Review due cards':'Learn new words'} ↗</button>`)+
 `<section class="panel vocabulary-gauge" aria-label="Vocabulary progress"><div class="row between"><h2>Your vocabulary</h2><span>${wordProgress.total} words · whole library</span></div><div class="vocabulary-meter" role="img" aria-label="${wordProgress.learned} learned, ${wordProgress.learning} still learning, ${wordProgress.unseen} unseen">${[['learned','Learned'],['learning','Still learning'],['unseen','Not seen yet']].map(([key,label])=>`<span class="vocab-${key}" style="width:${wordProgress.total?wordProgress[key]/wordProgress.total*100:0}%" title="${label}: ${wordProgress[key]}"></span>`).join('')}</div><div class="vocabulary-legend">${[['learned','Learned'],['learning','Still learning'],['unseen','Not seen yet']].map(([key,label])=>`<div><i class="vocab-${key}"></i><strong>${wordProgress[key]}</strong> ${label}</div>`).join('')}</div><p class="small muted">Learned = recalled on the latest attempt, not permanent mastery. Still learning = last attempt missed, or older progress without a recorded outcome. Updates after each practice card.</p></section>
 <div class="tabs" aria-label="Session type">${[['review','Review learned cards'],['learn','Learn new words']].map(([k,label])=>`<button data-session-kind="${k}" class="${sessionKind===k?'selected':''}" aria-pressed="${sessionKind===k}">${label}</button>`).join('')}</div><p class="small muted">${sessionKind==='review'?'Only previously practised cards that are due. Missed cards return in one week.':'Only words you have never practised. Completed cards move to scheduled reviews.'} Each session samples the eligible pool at random.</p>
 <div class="row between"><div class="tabs" aria-label="Card type">${[['word','Vocabulary'],['sentence','Useful sentences'],['all','All cards'],['personal','My cards']].map(([k,label])=>`<button data-kind="${k}" class="${filters.kind===k?'selected':''}" aria-pressed="${filters.kind===k}">${label}</button>`).join('')}</div><div class="row"><button class="text-link" id="import-cards">Import CSV / PDF</button><button class="text-link" id="import-book">Read a book</button><button class="text-link" id="add-card">+ Add a card</button></div></div>
 <div class="filters"><label>Learning history<select id="card-history"><option value="all">All cards</option><option value="learned" ${filters.history==='learned'?'selected':''}>Previously studied</option></select></label><label>Find a word<input id="card-search" type="search" placeholder="Italian or translation…" value="${esc(filters.search)}"></label><fieldset class="theme-checklist"><legend>Themes</legend><div class="row"><button type="button" class="text-link" id="themes-all">Select all</button><button type="button" class="text-link" id="themes-none">Clear</button></div><div class="theme-options">${THEMES.map((t,i)=>`<label><input type="checkbox" data-theme-index="${i}" ${filters.themes.includes(t)?'checked':''}>${esc(t)}</label>`).join('')}</div></fieldset><label>Course day<select id="card-day"><option value="all">All 30 days</option>${Array.from({length:30},(_,i)=>`<option value="${i+1}" ${filters.day===String(i+1)?'selected':''}>Day ${i+1}</option>`).join('')}</select></label><fieldset class="theme-checklist"><legend>Word types</legend><div class="row"><button type="button" class="text-link" id="types-all">Select all</button><button type="button" class="text-link" id="types-none">Clear</button></div><div class="theme-options">${WORD_TYPES.map(([v,t])=>`<label><input type="checkbox" data-word-type="${v}" ${filters.wordTypes.includes(v)?'checked':''}>${t}</label>`).join('')}</div></fieldset><label>Book collection<select id="card-collection"><option value="all">All books</option>${books.map(([id,name])=>`<option value="${esc(id)}" ${filters.collection===id?'selected':''}>${esc(name)}</option>`).join('')}</select></label></div>
 ${selectedBook?`<div class="collection-management"><span>${selectedBookCards.length} cards${selectedBookHistory.length?` · ${selectedBookHistory.length} history notes`:''} in <strong>${esc(selectedBook[1])}</strong></span><button class="btn danger small" id="delete-book-collection">Delete book collection</button></div>`:''}
 <div class="row between" style="margin:18px 0 10px;flex-wrap:wrap"><span class="small muted" id="card-count">${cards.length} cards</span><label style="display:flex;align-items:center;gap:8px;margin-left:auto">Show first<select id="practice-front" style="width:auto;padding:7px 10px;margin:0">${[['it','Italian'],['en','English'],['fr','French']].map(([lang,label])=>{const count=practiceCandidates(cards,mode,lang).length;return `<option value="${lang}" ${cardFrontLanguages[mode]===lang?'selected':''} ${count?'':'disabled'}>${label}${count?` · ${count}`:''}</option>`;}).join('')}</select></label></div>
 <div class="row between" style="margin-bottom:15px;flex-wrap:wrap"><div class="tabs" aria-label="Practice mode">${[['flip','Recall'],['quiz','Choose'],['type','Type it']].map(([k,v])=>`<button data-mode="${k}" class="${mode===k?'selected':''}" aria-pressed="${mode===k}">${v}</button>`).join('')}</div><button class="text-link" id="toggle-random-order" aria-pressed="${randomizePractice}" title="${randomizePractice?'Cards will appear in a random order':'Cards will follow their usual review order'}">${randomizePractice?'🔀 Random order':'Random order'}</button></div>
 <div class="card-list" id="card-results">${cardResults(cards)}</div><div class="row" style="justify-content:center;margin-top:22px"><button class="btn outline ${cards.length<=filters.limit?'hidden':''}" id="more-cards">Show more</button></div>`;
 $('#card-history').onchange=e=>{filters.history=e.target.value;filters.limit=60;renderCards();};
 $('#card-search').oninput=e=>{filters.search=e.target.value;filters.limit=60;updateCardResults();};
 const applyThemes=()=>{filters.themes=$$('[data-theme-index]:checked').map(e=>THEMES[Number(e.dataset.themeIndex)]);filters.limit=60;updateCardResults();};
 $$('[data-theme-index]').forEach(e=>e.onchange=applyThemes);
 $('#themes-all').onclick=()=>{$$('[data-theme-index]').forEach(e=>e.checked=true);applyThemes();};
 $('#themes-none').onclick=()=>{$$('[data-theme-index]').forEach(e=>e.checked=false);applyThemes();};
 $('#card-day').onchange=e=>{filters.day=e.target.value;filters.limit=60;updateCardResults();};
 const applyTypes=()=>{filters.wordTypes=$$('[data-word-type]:checked').map(e=>e.dataset.wordType);filters.limit=60;updateCardResults();};
 $$('[data-word-type]').forEach(e=>e.onchange=applyTypes);
 $('#types-all').onclick=()=>{$$('[data-word-type]').forEach(e=>e.checked=true);applyTypes();};
 $('#types-none').onclick=()=>{$$('[data-word-type]').forEach(e=>e.checked=false);applyTypes();};
 $('#card-collection').onchange=e=>{filters.collection=e.target.value;filters.limit=60;renderCards();};
 $$('[data-kind]').forEach(b=>b.onclick=()=>{filters.kind=b.dataset.kind;filters.limit=60;renderCards();});
 $$('[data-session-kind]').forEach(b=>b.onclick=()=>{sessionKind=b.dataset.sessionKind;renderCards();});
 $$('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;renderCards();});
 $('#practice-front').onchange=e=>{cardFrontLanguages[mode]=e.target.value;localStorage.setItem(FRONT_LANG_KEY,JSON.stringify(cardFrontLanguages));renderCards();};
 $('#toggle-random-order').onclick=()=>{randomizePractice=!randomizePractice;localStorage.setItem('italiano-random-card-order',String(randomizePractice));renderCards();};
 $('#practice-cards').onclick=()=>{startSession(true);location.hash='cards/practice';};
 $('#more-cards').onclick=()=>{filters.limit+=60;updateCardResults();};$('#add-card').onclick=addCardDialog;$('#import-cards').onclick=()=>importMaterials('cards');$('#import-book').onclick=importBook;
 if($('#delete-book-collection'))$('#delete-book-collection').onclick=deleteBookCollection;
 bindCardActions();
}
function cardResults(cards){return cards.slice(0,filters.limit).map(c=>`<article class="panel word-card"><span class="pill">${esc(c.pos)}</span>${c.referenceTitle?`<span class="pill">Reference · ${esc(c.referenceTitle)}</span>`:''}<button class="pill" data-card-theme="${esc(c.id)}" title="Change theme">${esc(cardTheme(c,state.cardThemes))}</button>${c.collection?`<span class="pill book-pill">${esc(c.collection)}</span>`:''}${speakButton(c.it)}<h3>${esc(c.it)}</h3><p>${esc(meaning(c))}</p>${c.bookContext?`<p class="book-context">“${esc(c.bookContext)}”</p>`:''}<div class="source">${state.reviews[c.id]?`Studied ${state.reviews[c.id].reps}× · first ${state.reviews[c.id].firstStudied?new Date(state.reviews[c.id].firstStudied).toLocaleDateString():'not recorded (older progress)'} · last ${state.reviews[c.id].last?new Date(state.reviews[c.id].last).toLocaleDateString():'unknown'} · ${state.reviews[c.id].manuallyLearned?'Marked as learned':state.reviews[c.id].lastGrade==='again'?'Needs practice':state.reviews[c.id].lastGrade==='good'?'Recalled correctly':'Learning'} · next ${new Date(state.reviews[c.id].due).toLocaleDateString()}`:c.collection?'Book vocabulary':c.machine?'From translation · check meaning in context':`Day ${c.day||'—'} · ${esc(c.level||'Personal')}`}</div>${c.kind==='word'?`<div class="card-actions"><button class="text-link" data-mark-learned="${esc(c.id)}">${state.reviews[c.id]?.manuallyLearned?'Undo marked as learned':'Mark as learned'}</button></div>`:''}${c.machine?'<span class="pill gold" style="margin-top:10px">Machine-translated</span>':''}${state.customCards.some(x=>x.id===c.id)?`<div class="card-actions"><button class="text-link" data-edit-card="${esc(c.id)}">Edit</button><button class="text-link delete-card" data-delete-card="${esc(c.id)}">Delete card</button></div>`:''}</article>`).join('')||'<div class="empty"><h2>No cards found.</h2><p>Try another word or clear the filters.</p></div>';}
function bindCardActions(){
 $$('[data-mark-learned]').forEach(b=>b.onclick=()=>{
  const id=b.dataset.markLearned,old=state.reviews[id],previous=state.reviews;
  state.reviews={...previous};
  if(old?.manuallyLearned){if(old.beforeManual)state.reviews[id]=old.beforeManual;else delete state.reviews[id];}
  else {const now=Date.now();state.reviews[id]={...(old||{reps:0,lapses:0}),lastGrade:'good',interval:7,due:now+7*DAY,manuallyLearned:true,markedLearnedAt:now,beforeManual:old||null};}
  if(!save()){state.reviews=previous;return;}renderCards();updateStats();
 });
 $$('[data-card-theme]').forEach(button=>button.onclick=()=>{
  const card=allCards().find(c=>c.id===button.dataset.cardTheme);if(!card)return;
  showDialog(`<h2>Choose a theme.</h2><p>${esc(card.it)}</p><p class="small muted">Themes are suggested automatically. Your choice overrides the suggestion.</p><form id="card-theme-form" method="dialog"><label>Theme<select name="theme">${THEMES.map(t=>`<option ${cardTheme(card,state.cardThemes)===t?'selected':''}>${esc(t)}</option>`).join('')}</select></label><button class="btn" style="margin-top:16px">Save theme</button></form>`);
  $('#card-theme-form').onsubmit=e=>{e.preventDefault();const previous=state.cardThemes;state.cardThemes={...previous,[card.id]:new FormData(e.target).get('theme')};if(!save()){state.cardThemes=previous;return;}$('#settings-dialog').close();renderCards();};
 });

 $$('[data-delete-card]').forEach(b=>b.onclick=()=>deleteCard(b.dataset.deleteCard));
}
function deleteCard(id){
 const card=state.customCards.find(c=>c.id===id);if(!card||!confirm(`Delete “${card.it}” from your personal cards?`))return;
 const previous=state,next={...state,customCards:state.customCards.filter(c=>c.id!==id),reviews:{...state.reviews}};delete next.reviews[id];state=next;
 if(!save()){state=previous;return;}renderCards();toast(`Deleted “${card.it}”.`);
}
function deleteBookCollection(){
 const selected=state.customCards.find(c=>c.collectionId===filters.collection);if(!selected)return;
 const cards=state.customCards.filter(c=>c.collectionId===filters.collection),history=state.historyEntries.filter(h=>h.collection===selected.collection&&h.bookSource);
 const detail=`${cards.length} cards${history.length?` and ${history.length} sourced history notes`:''}`;
 if(!confirm(`Delete the “${selected.collection}” book collection and its ${detail}? This cannot be undone.`))return;
 const ids=new Set(cards.map(c=>c.id)),previous=state,next={...state,customCards:state.customCards.filter(c=>!ids.has(c.id)),historyEntries:state.historyEntries.filter(h=>!(h.collection===selected.collection&&h.bookSource)),reviews:{...state.reviews}};
 for(const id of ids)delete next.reviews[id];state=next;
 if(!save()){state=previous;return;}filters.collection='all';renderCards();toast(`Deleted the “${selected.collection}” book collection.`);
}
function updateCardResults(){const c=filteredCards();$('#card-results').innerHTML=cardResults(c);$('#card-count').textContent=`${c.length} cards`;$('#more-cards').classList.toggle('hidden',c.length<=filters.limit);bindCardActions();}
function startSession(useFilters){
 let pool=useFilters?filteredCards():allCards().filter(c=>c.kind==='word');
 const frontLanguage=cardFrontLanguages[mode],targetLanguage=answerLanguage(frontLanguage);
 pool=practiceCandidates(pool,mode,frontLanguage);
 const queue=reviewQueue(pool,state.reviews,Date.now(),12,sessionKind);
 if(!randomizePractice)queue.sort((a,b)=>pool.indexOf(a)-pool.indexOf(b));
 session={queue,index:0,revealed:false,checked:false,answer:null,correct:0,choices:[],mode,frontLanguage,targetLanguage,practiceOnly:false,kind:sessionKind};
 setupChoices();
}
function setupChoices(){if(!session)return;const c=session.queue[session.index];if(!c)return;const correct=c[session.targetLanguage],distractors=allCards().filter(x=>x.id!==c.id&&x[session.targetLanguage]?.trim()&&x[session.targetLanguage]!==correct).map(x=>x[session.targetLanguage]);session.choices=shuffle([correct,...shuffle([...new Set(distractors)]).slice(0,3)]);}
function shuffle(a){const copy=[...a];for(let i=copy.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]];}return copy;}
function renderStudy(){
 const c=session.queue[session.index];
 if(!c){const hasCards=session.queue.length>0;$('#main').innerHTML=`<div class="study-wrap empty"><span class="eyebrow">${hasCards?'BRAVISSIMO':'CARD SELECTION'}</span><h1>${hasCards?'A little more Italian.':(session.kind==='review'?'No reviews due.':'No new words in this selection.')}</h1><p>${hasCards?`You practised ${session.queue.length} cards. ${session.correct} felt familiar. Your next review is scheduled.`:`Try another filter or session type. Reviews never include new words or cards scheduled for later.`}</p><div class="row" style="justify-content:center">${hasCards?'<button class="btn" id="another-round">Another round ↗</button>':''}<a class="btn outline" href="#cards">Back to cards</a></div></div>`;if($('#another-round'))$('#another-round').onclick=()=>{startSession(true);renderStudy();};return;}
 const progress=session.index/session.queue.length*100,typing=session.mode==='type',frontName=LANGUAGE_NAMES[session.frontLanguage],targetName=LANGUAGE_NAMES[session.targetLanguage],expected=c[session.targetLanguage];
 $('#main').innerHTML=`<div class="study-wrap"><div class="row between"><a class="text-link" href="#cards">← Your cards</a><span class="pill">${session.mode==='flip'?'RECALL':session.mode==='quiz'?'CHOOSE THE MEANING':`TYPE THE ${targetName.toUpperCase()}`}</span></div><div class="progress-track"><span style="width:${progress}%"></span></div><div class="study-meta"><span>Card ${session.index+1} of ${session.queue.length}</span><span>${frontName} → ${session.mode==='flip'?'translations':targetName} · ${session.kind==='learn'?'New words only':'Due reviews only'}</span></div>
 <div class="flashcard"><span class="eyebrow">${frontName.toUpperCase()} · ${esc(c.pos)}</span>${speakButton(c.it)}<h2>${esc(c[session.frontLanguage])}</h2>${session.revealed||session.checked?`<div class="answer">${session.mode==='flip'?revealedMeanings(c,session.frontLanguage):`<div class="translation-line"><span class="eyebrow">${targetName.toUpperCase()}</span><strong>${esc(expected)}</strong></div>`}</div>${c.bookContext?`<p class="book-context">“${esc(c.bookContext)}”</p>`:''}`:'<span class="small muted">Take a moment. Try to remember.</span>'}</div>
 ${session.mode==='flip'?`<div class="study-actions">${session.revealed?'<button class="btn danger" data-grade="again">Again · 1 min</button><button class="btn outline" data-grade="hard">Almost · soon</button><button class="btn" data-grade="good">Got it ✓</button>':'<button class="btn" id="reveal-card">Reveal translation</button>'}</div>`:session.mode==='quiz'?`<div class="choices">${session.choices.map((v,i)=>`<button class="choice ${session.checked?(v===expected?'correct':v===session.answer?'wrong':''):''}" data-choice="${i}" ${session.checked?'disabled':''}><span>${i+1}</span>${esc(v)}</button>`).join('')}</div>`:`<form id="type-form" style="margin-top:22px"><label>Your ${targetName} answer<input id="typed-answer" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(session.answer||'')}" ${session.checked?'disabled':''}></label>${!session.checked?'<button class="btn" style="margin-top:12px">Check answer</button>':''}</form>`}
 ${session.checked?`<div class="feedback ${session.wasCorrect?'':'error'}" role="status">${session.wasCorrect?'Esatto! Nicely remembered.':`Not quite. The ${targetName} translation is shown above.`}${typing&&session.targetLanguage==='it'?' Accents count in Italian.':''}</div><button class="btn" id="next-card">Continue →</button>`:''}
 <p class="small muted" style="text-align:center;margin-top:22px">${c.machine?'Saved from an automatic translation. Meanings can depend on context.':esc(sourceText(c.sources?.[0]))}</p></div>`;
 if($('#reveal-card'))$('#reveal-card').onclick=()=>{session.revealed=true;renderStudy();};
 $$('[data-grade]').forEach(b=>b.onclick=()=>gradeCard(b.dataset.grade));
 $$('[data-choice]').forEach(b=>b.onclick=()=>{if(session.checked)return;session.answer=session.choices[+b.dataset.choice];checkAnswer(session.answer===expected);});
 if($('#type-form'))$('#type-form').onsubmit=e=>{e.preventDefault();if(session.checked)return;session.answer=$('#typed-answer').value;checkAnswer(normalizeAnswer(session.answer)===normalizeAnswer(expected));};
 const next=$('#next-card');
 if(next){next.onclick=()=>gradeCard(session.wasCorrect?'good':'again');next.focus({preventScroll:true});}
 else if(typing)$('#typed-answer').focus({preventScroll:true});
 // Keep each physical Enter press to one action, including after a re-render.
 $('.study-wrap').onkeydown=e=>{if(e.key==='Enter'&&e.repeat)e.preventDefault();};
}
function checkAnswer(correct){session.checked=true;session.wasCorrect=correct;renderStudy();}
function gradeCard(grade){const c=session.queue[session.index];if(!c)return;if(!session.practiceOnly){const isNew=!state.reviews[c.id];state.reviews[c.id]=schedule(state.reviews[c.id],grade);award((isNew?'learned:':'reviewed:')+c.id,0);}if(grade!=='again'){session.correct++;award('card:'+c.id,10);}else award('attempt:'+c.id,2);save();session.index++;session.revealed=false;session.checked=false;session.answer=null;setupChoices();renderStudy();updateStats();}
function editCardDialog(id){
 const card=state.customCards.find(c=>c.id===id);if(!card)return;
 const lang=card.en?'en':'fr';
 showDialog(`<h2>Make this card yours.</h2><form id="edit-card-form"><label>Italian<input name="it" required maxlength="2000" value="${esc(card.it)}"></label><label style="margin-top:12px">Meaning in ${lang==='en'?'English':'French'}<input name="gloss" required maxlength="2000" value="${esc(card[lang])}"></label><div class="row" style="margin-top:20px"><button class="btn">Save changes</button><button type="button" class="btn outline" data-close>Cancel</button></div></form>`);
 $('#edit-card-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),it=f.get('it').trim(),gloss=f.get('gloss').trim();if(!it||!gloss)return;if(allCards().some(c=>c.id!==id&&norm(c.it)===norm(it))){toast('That Italian entry is already in the library.');return;}card.it=it;card[lang]=gloss;card.machine=false;save();$('#settings-dialog').close();renderCards();toast('Card updated.');};
}
function importMaterials(type){
 openImporter({type,existing:kind=>kind==='cards'?allCards():[...allLessons(),...references],onCommit:(kind,entries)=>{
  if(loadError)throw new Error('Resolve the saved-progress warning before importing.');
  const previous=state,next={...state,[kind==='cards'?'customCards':'importedLessons']:[...state[kind==='cards'?'customCards':'importedLessons'],...entries]};
  validateState(next);state=next;if(!save()){state=previous;return false;}return true;
 },onDone:(kind,n)=>{if(kind==='cards')filters={...filters,themes:[...THEMES],kind:'personal',search:'',day:'all',wordTypes:WORD_TYPES.map(([v])=>v),limit:60};render();if(kind==='lessons')$('[data-grammar-tab="imported"]')?.click();toast(`${n} ${kind} added to your library.`);}});
}
function importBook(){
 let committedHistoryCount=0;
 openBookImporter({
  existing:()=>allCards(),
  existingHistory:()=>state.historyEntries,
  translate:async(word,from,to)=>{const text=await translate(word,from,to),meta=apiMeta.get(translationKey(word,from,to));return {text,reviewRequired:!!meta?.reviewRequired};},
  analyze:(lines,name,language,signal)=>{
   return analyzeBookOffThread({lines,cards:allCards(),index,dictionary},signal);
  },
  onCommit:(entries,historyEntries,book)=>{
   if(loadError)throw new Error('Resolve the saved-progress warning before importing.');
   const known=new Set(state.historyEntries.map(x=>norm(x.name))),freshHistory=historyEntries.filter(x=>!known.has(norm(x.name)));committedHistoryCount=freshHistory.length;
   const previous=state,next={...state,customCards:[...state.customCards,...entries],historyEntries:[...state.historyEntries,...freshHistory]};validateState(next);state=next;if(!save()){state=previous;return false;}return true;
  },
  onDone:(wordCount,historyCount,name,id)=>{if(wordCount){filters={...filters,themes:[...THEMES],kind:'word',collection:id,search:'',day:'all',wordTypes:WORD_TYPES.map(([v])=>v),limit:60};renderCards();}else if(historyCount){location.hash='history';}else renderCards();toast(`${wordCount} vocabulary cards added from ${name}. Look up historical topics in History of Italy.`);}
 });
}
function addCardDialog(){
 showDialog(`<h2>A word worth keeping.</h2><form id="new-card"><label>Italian<input name="it" required maxlength="200"></label><label style="margin-top:12px">Meaning in English<input name="en" required maxlength="300"></label><label style="margin-top:12px">Type<select name="kind"><option value="word">Vocabulary</option><option value="sentence">Useful sentence</option></select></label><div class="row" style="margin-top:20px"><button class="btn">Save card</button><button type="button" class="btn outline" data-close>Cancel</button></div></form>`);
 $('#new-card').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),it=String(f.get('it')).trim(),en=String(f.get('en')).trim();if(!it||!en)return;if(allCards().some(c=>norm(c.it)===norm(it))){toast('This Italian entry is already in your library.');return;}state.customCards.push({id:crypto.randomUUID(),it,en,kind:f.get('kind'),pos:f.get('kind')==='sentence'?'phrase':'other',sources:[]});save();$('#settings-dialog').close();renderCards();toast('Added to your practice library.');};
}
function renderVerbs(){
 $('#main').innerHTML=heading('I VERBI','Find the right form.','From parlare to the irregulars. A whole verb, in one place.')+
 `<form class="verb-search" id="verb-form"><label class="sr-only" for="verb-input">Italian infinitive</label><input id="verb-input" list="verb-suggestions" placeholder="An infinitive, e.g. andare" value="${esc(currentVerb)}" autocomplete="off" autocapitalize="off"><datalist id="verb-suggestions">${Object.keys(dictionary).slice(0,550).map(v=>`<option value="${esc(v)}">`).join('')}</datalist><button class="btn">Conjugate ↗</button></form><div class="row small muted" style="margin-top:12px">Try ${['essere','avere','andare','fare','capire','svegliarsi'].map(v=>`<button class="text-link" data-verb="${v}">${v}</button>`).join('')}</div><div id="verb-result" style="margin-top:25px"></div>`;
 $('#verb-form').onsubmit=e=>{e.preventDefault();lookupVerb($('#verb-input').value);};$$('[data-verb]').forEach(b=>b.onclick=()=>{$('#verb-input').value=b.dataset.verb;lookupVerb(b.dataset.verb);});
 $('#verb-input').oninput=e=>{const q=norm(e.target.value);$('#verb-suggestions').innerHTML=allVerbs.filter(v=>v.startsWith(q)).slice(0,30).map(v=>`<option value="${esc(v)}">`).join('');};
 lookupVerb(currentVerb);
}
async function lookupVerb(raw){
 const word=norm(raw),previousWord=currentVerb,id=++verbRequest;if(word!==previousWord)verbFormStatus='Choose a table’s “Translate forms” button to see what each conjugation means.';currentVerb=word;
 if(!/^[\p{L}]+$/u.test(word)||!allVerbs.includes(word)){ $('#verb-result').innerHTML='<div class="panel"><h2>Let’s check that infinitive.</h2><p>This verb is not in the local dictionary. Try its infinitive spelling, such as parlare or svegliarsi. The app does not guess unsupported conjugations.</p></div>';return;}
 if(!dictionary[word]){
  $('#verb-result').innerHTML='<p class="muted">Opening the dictionary…</p>';
  try{const res=await fetch(`./data/verbs-${word[0]}.json`);if(!res.ok)throw new Error();Object.assign(dictionary,await res.json());index=verbIndex(dictionary);}catch{if(id===verbRequest&&route==='verbs')$('#verb-result').innerHTML='<div class="panel"><h2>This verb needs a first download.</h2><p>Your course verbs are available offline. Connect once to open this additional verb; its dictionary section will then be cached.</p></div>';return;}
 }
 if(id!==verbRequest||route!=='verbs')return;
 const entry=dictionary[word],result=conjugate(entry,dictionary,verbGender),opposite=conjugate(entry,dictionary,verbGender==='m'?'f':'m'),agrees=result.auxiliary.includes('essere'),male=conjugate(entry,dictionary,'m').tables['indicative/perfect'],female=conjugate(entry,dictionary,'f').tables['indicative/perfect'],essential=['indicative/present','indicative/perfect','indicative/imperfect','indicative/future','conditional/present','imperative'],base=verbBase(word,entry,verbTranslationLanguage);
 $('#verb-result').innerHTML=`<div class="row between"><div><h2 style="font-size:38px;margin-bottom:5px">${esc(word)} ${speakButton(word)}</h2><p class="muted small">${esc(entry.definitions.join(' · '))}</p></div><div class="row"><div class="tabs">${[['essential','Everyday'],['all','All tenses']].map(([k,v])=>`<button data-verb-mode="${k}" class="${verbMode===k?'selected':''}">${v}</button>`).join('')}</div></div></div>
 <div class="row between verb-translation-controls"><label>Translate forms to<select id="verb-translation-language"><option value="en" ${verbTranslationLanguage==='en'?'selected':''}>English</option><option value="fr" ${verbTranslationLanguage==='fr'?'selected':''}>French</option></select></label><label>${verbTranslationLanguage==='fr'?'French infinitive':'English base meaning'}<input id="verb-base-meaning" value="${esc(base)}" placeholder="${verbTranslationLanguage==='fr'?'e.g. parler':'e.g. speak'}" autocomplete="off"></label><button class="btn outline small" id="save-verb-meaning" type="button">Use this meaning</button><span id="verb-form-translation-status" class="small muted" role="status">${esc(verbFormStatus)}</span></div>
 <section class="agreement-box" aria-label="Past-participle agreement"><div class="row between"><div><h3>Who is the subject?</h3><p class="small no-margin">${agrees?'With essere, the past participle agrees with the subject. Simple tenses stay the same.':'This verb uses avere: changing the subject’s gender does not change these forms.'}</p></div><label>Subject gender<select id="verb-gender" aria-label="Subject gender" ${agrees?'':'disabled'}><option value="m" ${verbGender==='m'?'selected':''}>Masculine / mixed plural</option><option value="f" ${verbGender==='f'?'selected':''}>Feminine / all-feminine plural</option></select></label></div>${agrees&&male&&female?`<div class="agreement-examples"><span>Masculine / mixed: <strong>${esc(male.filter(r=>['s1','p1'].includes(r[0])).length?male.filter(r=>['s1','p1'].includes(r[0])).map(r=>r[1]).join(' · '):male.filter(r=>!r[1].includes('(avere)')).slice(0,2).map(r=>r[1]).join(' · '))}</strong></span><span>Feminine: <strong>${esc(female.filter(r=>['s1','p1'].includes(r[0])).length?female.filter(r=>['s1','p1'].includes(r[0])).map(r=>r[1]).join(' · '):female.filter(r=>!r[1].includes('(avere)')).slice(0,2).map(r=>r[1]).join(' · '))}</strong></span></div><p class="small no-margin" style="margin-top:12px" id="agreement-status" role="status">Showing ${verbGender==='f'?'feminine':'masculine / mixed'} agreement. Highlighted forms change with this selection.</p>`:`<p class="small no-margin" style="margin-top:12px">For either subject gender: <strong>${esc(male?.[0]?.[1]||'the same verb form')}</strong>. Agreement with a preceding direct object, as in <em>la lettera, l’ho scritta</em>, is a separate rule.</p>`}</section>
 <div class="row"><span class="pill">Auxiliary: ${esc(result.auxiliary||'not supplied')}</span>${result.tables.pastparticiple?.length?`<span class="pill">Dictionary participle (base form): ${esc(result.tables.pastparticiple[0][1])}</span>`:''}${result.tables.gerund?.length?`<span class="pill">Gerund: ${esc(result.tables.gerund[0][1])}</span>`:''}</div>
 ${result.omittedForms?'<p class="small muted">Only forms defined by the dictionary are shown. Impersonal or defective verbs may have fewer subjects.</p>':''}<div class="verb-grid">${Object.entries(GROUPS).filter(([key])=>(verbMode==='all'||essential.includes(key))&&result.tables[key]?.length).map(([key,title])=>`<article class="panel verb-table"><h3>${title}<button class="translate-forms" data-translate-table="${esc(key)}" ${verbFormsBusy?'disabled':''}>Translate forms</button></h3><table><caption class="sr-only">${title} of ${esc(word)}</caption><tbody>${result.tables[key].map(([person,value],row)=>{const code=person.slice(0,2),cacheKey=formKey(word,verbTranslationLanguage,base,verbGender,key,person),translated=verbFormTranslations[cacheKey];return `<tr><td>${esc(PERSONS[code]||person)}</td><td>${value!==opposite.tables[key]?.[row]?.[1]?`<span class="agreement-form">${esc(value)}</span>`:esc(value)}<small class="form-translation ${translated?'':'hidden'}" data-form-row="${esc(key)}-${row}">${esc(translated||'')}</small></td></tr>`;}).join('')}</tbody></table></article>`).join('')}</div><p class="source-note" style="margin-top:20px">${esc(result.compoundNote)} Compound forms are composed from the dictionary auxiliary and participle. English forms are tense-aware glosses; French forms come from <a href="https://fr.wiktionary.org/wiki/Conjugaison:fran%C3%A7ais" target="_blank" rel="noopener">Wiktionnaire’s conjugation tables</a> (CC BY-SA) for the selected infinitive. These are grammatical equivalents; a whole sentence may need a different translation, especially for the imperfect and subjunctive. ${verbMode==='all'?'Trapassato remoto is mainly literary.':''}<br>Primary forms adapted from <a href="https://en.wiktionary.org/wiki/${encodeURIComponent(word)}" target="_blank" rel="noopener">Wiktionary</a> via Ian Hamlin’s verb-data · CC BY-SA 3.0. Regional and historical alternatives are omitted where identifiable.</p>`;
 $$('[data-verb-mode]').forEach(b=>b.onclick=()=>{verbMode=b.dataset.verbMode;lookupVerb(word);});$('#verb-gender').onchange=e=>{verbGender=e.target.value;lookupVerb(word);};
 $('#verb-translation-language').onchange=e=>{verbTranslationLanguage=e.target.value;localStorage.setItem(VERB_LANG_KEY,verbTranslationLanguage);verbFormStatus='Choose a table’s “Translate forms” button to see what each conjugation means.';lookupVerb(word);};
 $('#save-verb-meaning').onclick=()=>{const meaning=$('#verb-base-meaning').value.trim();if(!meaning||meaning.length>80){verbFormStatus='Enter a base meaning of at most 80 characters.';lookupVerb(word);return;}verbMeanings[word]={...verbMeanings[word],[verbTranslationLanguage]:meaning};try{localStorage.setItem(VERB_MEANING_KEY,JSON.stringify(verbMeanings));}catch{}verbFormStatus=`Using “${meaning}” for ${verbTranslationLanguage==='fr'?'French':'English'} forms.`;lookupVerb(word);};
 $$('[data-translate-table]').forEach(b=>b.onclick=()=>translateConjugationTable(word,b.dataset.translateTable,result.tables[b.dataset.translateTable],verbGender,verbTranslationLanguage,$('#verb-base-meaning').value.trim(),b));
}
async function translateConjugationTable(word,tableKey,rows,gender,language,base,button){
 if(verbFormsBusy)return;verbFormsBusy=true;button.disabled=true;button.textContent='Translating…';
 let complete=0;const updateStatus=text=>{verbFormStatus=text;const status=$('#verb-form-translation-status');if(status)status.textContent=text;};
 updateStatus(`Preparing tense-aware ${LANGUAGE_NAMES[language]} forms…`);
 try{
  if(language==='fr'&&!base)base=await lookupFrenchLemma(word);
  if(!base)throw Error('No reliable base meaning was found. Enter one above, then try again.');
  verbMeanings[word]={...verbMeanings[word],[language]:base};try{localStorage.setItem(VERB_MEANING_KEY,JSON.stringify(verbMeanings));}catch{}
  let paradigm;if(language==='fr'){if(!frenchParadigms.has(base))frenchParadigms.set(base,fetchFrenchParadigm(base));try{paradigm=(await frenchParadigms.get(base)).forms;}catch(error){frenchParadigms.delete(base);throw error;}}
  let missing=0;
  for(const [rowIndex,[person,value]] of rows.entries()){
   if(route!=='verbs'||currentVerb!==word)break;
   if(value==='—')continue;
   const cacheKey=formKey(word,language,base,gender,tableKey,person),translated=verbFormTranslations[cacheKey]||(language==='en'?englishForm(base,tableKey,person,gender):frenchForm(paradigm,tableKey,person,gender));
   if(!translated){missing++;continue;}
   verbFormTranslations[cacheKey]=translated;const row=$(`[data-form-row="${tableKey}-${rowIndex}"]`,button.closest('.verb-table'));if(row){row.textContent=translated;row.classList.remove('hidden');}complete++;
  }
  try{localStorage.setItem(VERB_FORM_CACHE_KEY,JSON.stringify(verbFormTranslations));}catch{}
  updateStatus(missing?`${complete} forms shown. ${missing} have no reliable French table equivalent; they were left blank.`:`${complete} tense-aware ${LANGUAGE_NAMES[language]} forms ready. Check the base meaning above for this verb.`);
 }
 catch(error){updateStatus(`Translation stopped after ${complete} forms: ${error.message}`);}
 finally{verbFormsBusy=false;if(route==='verbs'&&currentVerb===word)lookupVerb(word);else if(button.isConnected){button.disabled=false;button.textContent='Translate forms';}}
}
function renderGrammar(){
 if(currentLesson){renderLesson();return;}
 const active=allLessons(),today=active.length?dailyLesson(active,state.start):null,booklet=visibleBooklet(),referenceList=visibleReferences(),removed=[...lessons,...references].filter(l=>state.hiddenBookletIds.includes(l.id));
 const tabs=[['course',`Booklet · ${booklet.length}`],['discoveries',`Supplements · ${librarySupplements().length}`],['imported',`Imported · ${state.importedLessons.length}`],['workbook',`Exercises · ${exercises.length}`],['references',`References · ${referenceList.length}`],['removed',`Removed · ${removed.length}`]];
 $('#main').innerHTML=heading('LA GRAMMATICA','One small lesson a day.','Substantive booklet lessons, with supplementary lessons kept clearly separate.',`<button class="btn outline" id="import-lessons">Import CSV / PDF</button>`)+
 (today?`<div class="wide-note" style="margin:0 0 25px"><div><span class="eyebrow">TODAY’S LESSON · ${today.level}</span><strong>${esc(today.title)}</strong><p>${state.completed[today.id]?'Completed. The next daily recommendation arrives tomorrow.':'Your daily recommendation changes at local midnight. Explore the library anytime.'}</p></div><a class="btn" href="#grammar/${today.id}">${state.completed[today.id]?'Revisit':'Start'} ↗</a></div>`:'<div class="wide-note" style="margin:0 0 25px"><strong>No active lessons. Restore one from Removed when you are ready.</strong></div>')+
 `<div class="row between"><div class="tabs">${tabs.map(([id,label])=>`<button class="${grammarTab===id?'selected':''}" data-grammar-tab="${id}">${label}</button>`).join('')}</div></div><div id="grammar-list" class="panel" style="margin-top:20px"></div>`;
 const body=grammarTab==='course'?lessonList(booklet,'No active booklet lessons. Restore one from Removed.'):
  grammarTab==='discoveries'?lessonList(librarySupplements()):grammarTab==='imported'?lessonList(state.importedLessons):
  grammarTab==='references'?'<p class="small muted">Booklet vocabulary, practical language and study reference chapters. Read them anytime; they do not count toward daily lessons.</p>'+lessonList(referenceList,'No active references. Restore one from Removed.'):
  grammarTab==='removed'?removedList(removed):workbookList();
 $('#grammar-list').innerHTML=body;
 $$('[data-grammar-tab]').forEach(b=>b.onclick=()=>{grammarTab=b.dataset.grammarTab;renderGrammar();});
 $$('[data-remove-lesson]').forEach(b=>b.onclick=()=>confirmRemoveLesson(b.dataset.removeLesson));
 $$('[data-restore-lesson]').forEach(b=>b.onclick=()=>restoreLesson(b.dataset.restoreLesson));
 if(grammarTab==='workbook')bindWorkbook();
 $('#import-lessons').onclick=()=>importMaterials('lessons');
}
function lessonList(list,emptyMessage='Let a sentence lead the way. New grammar topics and examples found in Translate will appear here.'){
 return list.map((l,i)=>`<div class="lesson-row"><span class="lesson-number">${l.kind==='reference'?esc(String(l.chapter||i+1).padStart(2,'0')):state.completed[l.id]?'✓':String(i+1).padStart(2,'0')}</span><div><h3>${esc(l.title)}</h3><small>${esc(l.level||'Discovered')} · ${esc(sourceText(l.source))}</small></div><div class="lesson-actions"><a class="btn outline small" href="#grammar/${encodeURIComponent(l.id)}">${l.kind==='reference'?'Read reference':state.completed[l.id]?'Review':'Open'}</a>${['course','reference'].includes(l.kind)?`<button class="text-link lesson-remove" data-remove-lesson="${esc(l.id)}" aria-label="Remove ${esc(l.title)}">Remove</button>`:''}</div></div>`).join('')||`<div class="empty"><p>${esc(emptyMessage)}</p></div>`;
}
function removedList(list){
 if(!list.length)return '<div class="empty"><p>No removed chapters. Use Remove on a booklet lesson or reference to hide it here.</p></div>';
 return '<p class="small muted">Removed chapters stay in your browser backup and can be restored at any time.</p>'+list.sort((a,b)=>parseInt(a.chapter)-parseInt(b.chapter)).map(l=>`<div class="lesson-row"><span class="lesson-number">${esc(String(l.chapter).padStart(2,'0'))}</span><div><h3>${esc(l.title)}</h3><small>${l.kind==='reference'?'Reference':'Booklet lesson'} · ${esc(sourceText(l.source))}</small></div><button class="btn outline small" data-restore-lesson="${esc(l.id)}">Restore</button></div>`).join('');
}
function confirmRemoveLesson(id){
 const entry=[...lessons,...references].find(l=>l.id===id);if(!entry||state.hiddenBookletIds.includes(id))return;
 showDialog(`<h2>Remove ${esc(entry.title)}?</h2><p>This hides the chapter from your library and daily lessons on this device. You can restore it from the Removed tab; any completed progress is kept.</p><div class="row"><button class="btn lesson-remove-confirm" id="confirm-remove-lesson">Remove chapter</button><button class="btn outline" data-close>Cancel</button></div>`);
 $('#confirm-remove-lesson').onclick=()=>{const previous=state.hiddenBookletIds;state.hiddenBookletIds=[...previous,id];if(!save()){state.hiddenBookletIds=previous;return;}$('#settings-dialog').close();if(currentLesson){currentLesson=null;location.hash='#grammar';}else renderGrammar();toast('Chapter moved to Removed.');};
}
function restoreLesson(id){
 if(!state.hiddenBookletIds.includes(id))return;
 const previous=state.hiddenBookletIds;state.hiddenBookletIds=previous.filter(x=>x!==id);if(!save()){state.hiddenBookletIds=previous;return;}renderGrammar();toast('Chapter restored to your library.');
}
function renderFullLesson(text,stripChapterNumber=false){
 const lines=String(text||'').replace(/\r/g,'').replace(/\[web:\d+\]/g,'').split('\n');
 const first=lines.findIndex(x=>x.trim());if(stripChapterNumber&&first>=0&&/^\s*\d{1,2}[.)]\s+/.test(lines[first]))lines.splice(first,1);
 const blocks=[];let group=[];for(const line of lines){if(!line.trim()){if(group.length)blocks.push(group),group=[];}else group.push(line);}if(group.length)blocks.push(group);
 const join=xs=>xs.join(' ').replace(/([\p{L}])[-‐]\s+(?=[\p{Ll}])/gu,'$1').replace(/\s+/g,' ').trim();
 const headings=[];
 const renderBlock=rows=>{
  const trimmed=rows.map(x=>x.trim()),marker=/^(?:[•●▪–—]|\d{1,2}[.)])\s*/;
  const cells=trimmed.map(x=>x.split(/\s{2,}|\t+/).map(c=>c.trim()).filter(Boolean));
  const table=trimmed.length>=2&&cells.filter(r=>r.length>=2).length>=Math.ceil(trimmed.length*.7);
  if(table){const data=cells.filter(r=>r.length>=2),hasHeader=/^(?:letter|italian|italiano|person|tense|form|pattern|subject|pronoun|verb|combination)\b/i.test(data[0]?.[0]||'');return `<div class="booklet-table-wrap"><table class="booklet-table">${hasHeader?`<thead><tr>${data[0].map(c=>`<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>`:''}<tbody>${(hasHeader?data.slice(1):data).map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;}
  const bullet=marker.test(trimmed[0])&&rows.every((x,i)=>marker.test(x.trim())||i>0&&/^\s{2,}/.test(x));
  if(bullet){const ordered=/^\d/.test(trimmed[0]);const tag=ordered?'ol':'ul',items=[];for(const x of rows){if(marker.test(x.trim()))items.push(x.trim().replace(marker,''));else if(items.length)items[items.length-1]+=' '+x.trim();}return `<${tag} class="booklet-list">${items.map(x=>`<li>${esc(x)}</li>`).join('')}</${tag}>`;}
  // PDF text extraction often places a standalone heading directly before its
  // paragraph or list. Keep that visual hierarchy instead of flattening it.
  const headingAt=trimmed.findIndex((line,i)=>line.length>2&&line.length<76&&!/[.!?]$/.test(line)&&(!i||trimmed[i-1].length>75)&&i<trimmed.length-1);
  if(headingAt>=0){const title=join([trimmed[headingAt]]),id=`booklet-${headings.length+1}`;headings.push({id,title});const before=headingAt?renderBlock(rows.slice(0,headingAt)):'';return `${before}<h2 id="${id}" class="booklet-subhead">${esc(title.replace(/:$/,''))}</h2>${renderBlock(rows.slice(headingAt+1))}`;}
  const paragraph=join(trimmed),short=paragraph.length<110&&!/[.!?]$/.test(paragraph)&&!/^\d+[.)]/.test(paragraph);
  if(short){const id=`booklet-${headings.length+1}`;headings.push({id,title:paragraph});return `<h2 id="${id}" class="booklet-subhead">${esc(paragraph.replace(/:$/,''))}</h2>`;}
  return `<p class="booklet-paragraph">${esc(paragraph)}</p>`;
 };
 const content=blocks.map(renderBlock).join('');
 const toc=headings.length>=3?`<nav class="booklet-toc" aria-label="In this lesson"><strong>In this lesson</strong><div>${headings.map(h=>`<a href="#${h.id}" onclick="event.preventDefault();document.getElementById('${h.id}')?.scrollIntoView({behavior:'smooth'})">${esc(h.title.replace(/:$/,''))}</a>`).join('')}</div></nav>`:'';
 return `<div class="booklet-reader">${toc}<div class="booklet-sections">${content}</div></div>`;
}
function renderLesson(){
 const lesson=[...allLessons(),...visibleReferences()].find(l=>l.id===currentLesson);if(!lesson){currentLesson=null;renderGrammar();return;}
 const done=!!state.completed[lesson.id],isReference=lesson.kind==='reference',quiz=isReference?null:lesson.quiz;
 const fullText=lesson.bookletText||(lesson.kind==='imported'?lesson.body:'');
 const mainText=fullText?`<div class="booklet-content"><h2 class="booklet-label">${lesson.bookletText?'Full lesson from your booklet':'Full imported lesson'}</h2><p class="booklet-source-note">${lesson.bookletText?'Complete source lesson, with headings, lists and tables arranged for easier reading. Original spellings are preserved.':'Imported lesson text, arranged for easier reading.'}</p>${renderFullLesson(fullText,!!lesson.bookletText)}</div>`:`<p class="explanation">${esc(lesson.body)}</p>`;
 $('#main').innerHTML=`<div class="lesson-body"><a class="text-link" href="#grammar">← Grammar library</a><div class="panel lesson-reading" style="margin-top:18px"><header class="booklet-hero"><span class="eyebrow">${esc(lesson.level||'A PATTERN FROM YOUR TRANSLATIONS')} · ${isReference?'REFERENCE · NOT A LESSON':lesson.kind==='supplement'?'AUTHORED SUPPLEMENT':lesson.kind==='imported'?'YOUR IMPORTED LESSON':'BOOKLET CHAPTER '+lesson.chapter}</span><h1>${esc(lesson.title)}</h1>${lesson.objective?`<p class="feedback"><strong>Learning goal:</strong> ${esc(lesson.objective)}</p>`:''}${fullText?`<div class="booklet-meta"><span>📖 Complete source lesson</span><span>✦ Read at your pace</span></div>`:''}</header>${mainText}${(lesson.sections||[]).map(section=>`<section class="lesson-section"><h3>${esc(section.title)}</h3><p>${esc(section.body)}</p></section>`).join('')}${lesson.examples.length?`<section class="lesson-examples"><h2>Examples to practise aloud</h2>${lesson.examples.map(e=>`<div class="example"><div class="row between"><strong>${esc(e.it)}</strong>${speakButton(e.it)}</div><p>${esc(e.en)}</p></div>`).join('')}</section>`:''}<p class="source-note">${lesson.kind==='course'?'Booklet lesson · ':isReference?'Booklet reference · ':lesson.kind==='supplement'?'Original supplementary lesson · ':'Imported from '}${esc(sourceText(lesson.source))}. ${esc(lesson.originNote||'')}</p>${(lesson.references||[]).filter(r=>/^https:\/\//.test(r.url||'')).map(r=>`<p class="source-note"><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.title)}</a></p>`).join('')}${(lesson.practice||[]).map(task=>`<section class="lesson-practice"><h3>Put it into practice</h3><p>${esc(task.prompt)}</p><details><summary>Model answer and explanation</summary><p>${esc(task.answer)}</p></details></section>`).join('')}
 ${isReference?'<p class="feedback">Reference material — this section does not count as a completed lesson.</p>':quiz?`<hr class="divider"><span class="eyebrow">A QUICK CHECK</span><h3>${esc(quiz.question)}</h3><div class="choices">${quiz.choices.map((c,i)=>`<button class="choice ${lessonAnswer!==null?(i===quiz.answer?'correct':i===lessonAnswer?'wrong':''):''}" data-lesson-choice="${i}" ${lessonAnswer!==null?'disabled':''}><span>${i+1}</span>${esc(c)}</button>`).join('')}</div>${lessonAnswer!==null?`<div class="feedback ${lessonAnswer===quiz.answer?'':'error'}">${lessonAnswer===quiz.answer?'Esatto! You’ve got it.':'The answer is '+esc(quiz.choices[quiz.answer])+'. Review the explanation and give it another try.'}</div>`:''}`:'<p class="small muted">Read the explanation and say the example aloud before marking it complete.</p>'}
 <div class="row">${isReference?'':quiz&&lessonAnswer!==null&&lessonAnswer!==quiz.answer?'<button class="btn outline" id="retry-lesson">Try again</button>':`<button class="btn" id="finish-lesson" ${quiz&&lessonAnswer!==quiz.answer?'disabled':''}>${done?'Lesson complete ✓':'Complete lesson · +30 XP'}</button>`}${['course','reference'].includes(lesson.kind)?'<button class="text-link lesson-remove" id="remove-current-lesson">Remove chapter</button>':''}<a class="text-link" href="#grammar">All lessons →</a></div></div></div>`;
 $$('[data-lesson-choice]').forEach(b=>b.onclick=()=>{lessonAnswer=+b.dataset.lessonChoice;renderLesson();});
 if($('#retry-lesson'))$('#retry-lesson').onclick=()=>{lessonAnswer=null;renderLesson();};
 if($('#finish-lesson'))$('#finish-lesson').onclick=()=>{if(!state.completed[lesson.id]){state.completed[lesson.id]=localDay();award('lesson:'+lesson.id,30);save();toast('Lesson complete. Un piccolo passo!');}renderLesson();};
 if($('#remove-current-lesson'))$('#remove-current-lesson').onclick=()=>confirmRemoveLesson(lesson.id);
}
function workbookList(){return `<p class="small muted">Try each task before revealing the model answer. These are open-ended exercises; compare your work thoughtfully rather than expecting automatic grading.</p>`+exercises.map(e=>`<details><summary>${e.level} · ${esc(e.title)}</summary><p>${esc(e.prompt)}</p><label>Your answer<textarea data-draft="${e.id}" rows="2" placeholder="Try it without notes…">${esc(state.drafts[e.id]||'')}</textarea></label><details><summary>Compare with the model answer</summary><div class="feedback">${esc(e.answer)}</div><span class="source-note">${esc(sourceText(e.source))}</span></details></details>`).join('');}
function bindWorkbook(){$$('[data-draft]').forEach(t=>t.oninput=()=>{state.drafts[t.dataset.draft]=t.value.slice(0,5000);save();});}
let translateDraft={from:'fr',to:'it',text:'',auto:true};
let translationAi=null,translationAiKey='',translationAiBusy=false,translationAiMessage='';
const translationIdentity=t=>[t.from,t.to,t.text,t.result].join('\u241f');
function translationReviewPanel(t){
 const match=translationAiKey===translationIdentity(t),review=match?translationAi:null;
 return `<section class="panel language-ai-panel" aria-label="Detailed language analysis"><div class="row between"><div><span class="eyebrow">ANOTHER LOOK</span><h2>Grammar & next steps</h2></div><span class="pill">AI-ASSISTED</span></div>
 <p class="small muted">The local guide above identifies possible patterns. An available free model can explain this sentence in context and suggest what to practise next; check important points against your booklet.</p>
 ${hasLanguageKey()?`<button class="btn outline" id="explain-translation" ${translationAiBusy?'disabled':''}>${translationAiBusy?'Analysing the sentence…':review?'Refresh detailed explanation':'Explain grammar with AI ↗'}</button>`:`<p class="feedback">To use this explanation, add your OpenRouter key in <a href="../reading/#settings">Reading Room Settings ↗</a>. Italiano uses the same key saved in this browser.</p>`}
 ${translationAiMessage?`<p class="feedback ${review?'':'error'}" role="status">${esc(translationAiMessage)}</p>`:''}
 ${review?`<div class="language-ai-result"><h3>Natural Italian</h3><p class="translator-output">${esc(review.naturalItalian)}</p><p>${esc(review.overview)}</p><h3>How the Italian works</h3><div class="language-point-list">${review.grammar.map(p=>`<article><strong>${esc(p.phrase)}</strong><span class="pill">${esc(p.role)}</span><p>${esc(p.explanation)}</p><small><b>Reusable rule:</b> ${esc(p.technique)}</small></article>`).join('')}</div>${review.vocabulary.length?`<h3>Vocabulary in context</h3><div class="language-point-list">${review.vocabulary.map(v=>`<article><strong>${esc(v.word)}</strong><p>${esc(v.meaning)}</p>${v.usage?`<small>${esc(v.usage)}</small>`:''}</article>`).join('')}</div>`:''}${review.recommendations.length?`<h3>Practise next</h3><ol>${review.recommendations.map(r=>`<li><strong>${esc(r.title)}</strong> — ${esc(r.detail)}</li>`).join('')}</ol>`:''}${review.caveat?`<p class="source-note">Uncertainty: ${esc(review.caveat)}</p>`:''}<p class="source-note">Generated by ${esc(review.model)}. Your sentence was sent to OpenRouter for this request.</p></div>`:''}</section>`;
}
async function runTranslationReview(t){
 if(translationAiBusy)return;
 translationAiBusy=true;translationAiMessage='';translationAiKey=translationIdentity(t);renderBreakdown();
 try{
  const review=await explainTranslation(t.text,t.result,t.from,t.to);
  if(translationAiKey===translationIdentity(t))translationAi=review;
 }catch(error){if(translationAiKey===translationIdentity(t))translationAiMessage=error.message||'The analysis failed. Please try again.';}
 finally{translationAiBusy=false;if(route==='translate')renderBreakdown();}
}
function renderTranslate(){
 $('#main').innerHTML=heading('LE FRASI','Every sentence teaches you.','Translate a thought, then look at how Italian puts it together.')+
 `<div class="panel"><form id="translate-form"><div class="translate-controls"><label>From<select id="translate-from" aria-label="From">${[['fr','French'],['it','Italian'],['en','English']].map(([v,t])=>`<option value="${v}" ${translateDraft.from===v?'selected':''}>${t}</option>`).join('')}</select></label><button type="button" id="swap-languages" aria-label="Swap languages">⇄</button><label>To<select id="translate-to" aria-label="To">${(translateDraft.from==='it'?[['fr','French'],['en','English']]:[['it','Italian']]).map(([v,t])=>`<option value="${v}" ${translateDraft.to===v?'selected':''}>${t}</option>`).join('')}</select></label></div>
 <label class="sr-only" for="translation-text">Sentence to translate</label><textarea id="translation-text" placeholder="Je voudrais un café, s’il vous plaît." maxlength="500">${esc(translateDraft.text)}</textarea><div class="row between small muted" style="margin:7px 0 17px"><span id="byte-count">${utf8Bytes(translateDraft.text)} / 500 bytes</span><span>French ↔ Italian · English ↔ Italian</span></div><div class="row between"><label class="row small" style="font-weight:400"><input id="auto-learn" type="checkbox" ${translateDraft.auto?'checked':''} style="width:auto;margin:0"> Add new words, sentences and grammar to my library</label><button class="btn" id="translate-submit" ${translationBusy?'disabled':''}>${translationBusy?'Translating & learning…':'Translate & explore ↗'}</button></div><p class="source-note" style="margin:16px 0 0">Free translation by <a href="https://mymemory.translated.net/doc/usagelimits.php" target="_blank" rel="noopener">MyMemory</a>. Your text is sent to this service. Anonymous allowance: 5,000 characters/day, shared by translations and new-word lookups. Saved translations work offline.</p></form></div>
 <div id="translation-message" class="${translationMessage?'feedback':''}" role="status">${esc(translationMessage)}</div><div id="translation-result"></div>
 <div class="section-head"><h2>Your recent sentences</h2><span class="small muted">SAVED ON THIS DEVICE</span></div><div class="panel">${state.translations.length?state.translations.slice(0,8).map((t,i)=>`<div class="history-row"><div><strong>${esc(t.it)}</strong><p>${esc(t.from==='it'?t.result:t.text)}</p><span class="source-note">${esc(t.from.toUpperCase())} → ${esc(t.to.toUpperCase())}</span></div><button class="btn outline small" data-history="${i}">Explore</button></div>`).join(''):'<p class="muted no-margin">Your first translated sentence will appear here.</p>'}</div>`;
 $('#translate-from').onchange=e=>{translateDraft.from=e.target.value;translateDraft.to=e.target.value==='it'?'fr':'it';renderTranslate();};
 $('#translate-to').onchange=e=>translateDraft.to=e.target.value;
 $('#translation-text').oninput=e=>{translateDraft.text=e.target.value;$('#byte-count').textContent=`${utf8Bytes(e.target.value)} / 500 bytes`;};
 $('#auto-learn').onchange=e=>translateDraft.auto=e.target.checked;
 $('#swap-languages').onclick=()=>{[translateDraft.from,translateDraft.to]=[translateDraft.to,translateDraft.from];if(currentTranslation)translateDraft.text=currentTranslation.result;renderTranslate();};
 $('#translate-form').onsubmit=e=>{e.preventDefault();runTranslation();};
 $$('[data-history]').forEach(b=>b.onclick=()=>{currentTranslation=state.translations[+b.dataset.history];translationAiMessage='';renderBreakdown();$('#translation-result').scrollIntoView({behavior:'smooth',block:'start'});});
 renderBreakdown();
}
function renderBreakdown(){
 const root=$('#translation-result');if(!root||!currentTranslation)return;
 const t=currentTranslation,analysis=analyzeItalian(t.it,allCards(),index);
 root.innerHTML=`<section class="panel" style="margin-top:20px"><div class="row between"><span class="eyebrow no-margin">${t.to==='it'?'ITALIAN':'TRANSLATION'} · ${t.cached?'SAVED RESULT':'MYMEMORY'}</span>${speakButton(t.it)}</div><p class="translator-output">${esc(t.result)}</p>${t.reviewRequired&&!t.confirmed?`<div class="feedback error"><strong>Possible translations — please compare.</strong><br>The service returned approximate or unverified memory matches, which may be wrong. Nothing from this sentence has been added to your learning cards yet.</div><div class="choices">${(t.alternatives||[t.result]).map((a,i)=>`<button class="choice" data-use-translation="${i}" ${translationBusy?'disabled':''}><span>${i+1}</span>${esc(a)}<small style="margin-left:auto">Use & learn</small></button>`).join('')}</div>`:''}<hr class="divider"><div class="row between"><h2 style="font-size:24px">Inside the Italian sentence</h2><span class="pill">PATTERN-BASED GUIDE</span></div>${t.from==='it'?`<p class="serif" style="font-size:21px;color:var(--ink)">${esc(t.it)}</p>`:''}<p>This is a local dictionary and rule-based reading, not a full grammatical parse. Words can have several roles; listed patterns are possible matches to check in context.</p><div class="token-list">${analysis.parts.map(p=>`<div class="token"><b>${esc(p.token)}</b><small>${esc(p.role)}</small>${p.lemma!==norm(p.token)?`<small>↳ ${esc(p.lemma)}</small>`:''}<p>${esc(p.meaning||'Meaning not yet in your library')}</p></div>`).join('')}</div>
 <h3 class="subheading">How the pieces fit</h3><p>${analysis.hasVerb?'The highlighted verb forms carry person and tense. ':'No finite verb was confidently identified in the local dictionary. '}${analysis.hasExplicitSubject?'An explicit subject pronoun appears in the sentence. ':'Italian can leave the subject unstated; a verb ending often supplies it. '}${analysis.parts.some(p=>p.role.includes('preposition'))?'Prepositions introduce relationships such as place, time or possession. ':''}Word order alone does not reliably identify every subject or object.</p>
 <h3 class="subheading">Patterns to explore</h3>${analysis.rules.map(id=>{const l=allLessons().find(l=>l.id===id)||supplements.find(l=>l.id===id);return l?`<div class="lesson-row"><div class="flex-grow"><h3>${esc(l.title)}</h3><p class="small no-margin">${esc(l.body.split('. ')[0])}.</p></div>${allLessons().some(x=>x.id===id)?`<a class="btn outline small" href="#grammar/${id}">Lesson ↗</a>`:`<button class="btn outline small" data-save-rule="${id}">Add lesson</button>`}</div>`:'';}).join('')}
 ${t.reviewRequired&&!t.confirmed?'<p class="small muted">The Italian analysis below the translation is provisional until you select a result.</p>':analysis.newWords.length?`<div class="feedback">${analysis.newWords.length} word${analysis.newWords.length===1?' is':'s are'} not yet in your vocabulary. ${translationBusy?'Checking their meanings…':'Use “Add remaining words” to look them up within the free allowance.'}</div><button class="btn outline" id="learn-remaining" ${translationBusy?'disabled':''}>Add remaining words</button>`:'<p class="save-note" style="margin-top:20px">✓ Identified vocabulary is in your learning library.</p>'}</section>`;
 root.insertAdjacentHTML('beforeend',translationReviewPanel(t));
 if($('#explain-translation'))$('#explain-translation').onclick=()=>runTranslationReview(t);
 $$('[data-use-translation]').forEach(b=>b.onclick=async()=>{
  if(translationBusy)return;t.result=(t.alternatives||[t.result])[+b.dataset.useTranslation];t.it=t.from==='it'?t.text:t.result;t.confirmed=true;save();translationBusy=true;renderTranslate();
  try{translationMessage=await learnTranslation(t);}catch(e){translationMessage=e.message;}finally{translationBusy=false;if(route==='translate')renderTranslate();}
 });
 $$('[data-save-rule]').forEach(b=>b.onclick=()=>{saveRule(b.dataset.saveRule,t);save();renderBreakdown();toast('Grammar lesson added.');});
 if($('#learn-remaining'))$('#learn-remaining').onclick=async()=>{if(translationBusy)return;translationBusy=true;renderTranslate();try{const result=await learnTranslation(t);translationMessage=result;}catch(e){translationMessage=e.message;}finally{translationBusy=false;if(route==='translate')renderTranslate();}};
}
const apiCache=new Map(), apiMeta=new Map();
const translationKey=(text,from,to)=>from+'|'+to+'|'+text;
async function translate(text,from,to){
 if(!text.trim())throw new Error('Write a sentence first.');
 if(utf8Bytes(text)>500)throw new Error('This service accepts up to 500 UTF-8 bytes per request. Split your text into shorter sentences.');
 const key=from+'|'+to+'|'+text;
 const previous=state.translations.find(t=>t.from===from&&t.to===to&&t.text===text);
 if(previous){apiMeta.set(key,{reviewRequired:previous.reviewRequired,alternatives:previous.alternatives||[],confirmed:previous.confirmed});return previous.result;}
 if(apiCache.has(key))return apiCache.get(key);
 if(!navigator.onLine)throw new Error('You’re offline. Open a saved translation below, or reconnect for a new one.');
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),16000);
 try{
  const url=new URL('https://api.mymemory.translated.net/get');url.searchParams.set('q',text);url.searchParams.set('langpair',from+'|'+to);
  const response=await fetch(url,{signal:ctrl.signal,credentials:'omit'});if(!response.ok)throw new Error(`Translation service unavailable (${response.status}). Try again later.`);
  const data=await response.json(),raw=validTranslation(data);
  const result=new DOMParser().parseFromString(raw,'text/html').documentElement.textContent.trim();
  if(!result)throw new Error('The service returned an empty translation.');
  const candidates=(Array.isArray(data.matches)?data.matches:[]).filter(m=>typeof m.translation==='string');
  const best=candidates.find(m=>m.translation===raw)||candidates[0];
  // Fuzzy, low-quality shared memories can be unrelated subtitles. Require a
  // selection before using them as teaching material rather than guessing.
  const reviewRequired=!!best&&(Number(best.match)<.99||Number(best.quality)<70)&&!String(best['created-by']||'').toUpperCase().includes('MT');
  const alternatives=[...new Set([result,...candidates.map(m=>new DOMParser().parseFromString(m.translation,'text/html').documentElement.textContent.trim())])].filter(Boolean).slice(0,5);
  apiMeta.set(key,{reviewRequired,alternatives});
  apiCache.set(key,result);return result;
 }catch(e){if(e.name==='AbortError')throw new Error('The translation service took too long. Your existing progress is safe; try again.');if(e instanceof TypeError)throw new Error('Unable to reach the translation service. Check your connection and try again.');throw e;}finally{clearTimeout(timer);}
}
async function runTranslation(){
 if(translationBusy)return;const draft={...translateDraft,text:translateDraft.text.trim()};translationBusy=true;translationMessage='';renderTranslate();
 try{
  const cached=state.translations.some(t=>t.from===draft.from&&t.to===draft.to&&t.text===draft.text);
  const result=await translate(draft.text,draft.from,draft.to);
  const item={text:draft.text,result,from:draft.from,to:draft.to,it:draft.from==='it'?draft.text:result,date:Date.now(),cached,...(apiMeta.get(translationKey(draft.text,draft.from,draft.to))||{})};currentTranslation=item;translationAi=null;translationAiKey='';translationAiMessage='';
  state.translations=state.translations.filter(t=>!(t.text===item.text&&t.from===item.from&&t.to===item.to));state.translations.unshift(item);state.translations=state.translations.slice(0,100);save();
  if(route==='translate')renderTranslate();
  if(item.reviewRequired&&!item.confirmed)translationMessage='This free-service result is a low-confidence shared-memory match. Compare the alternatives below before adding it to your learning cards.';
  else if(draft.auto)translationMessage=await learnTranslation(item);
  else translationMessage='Translation saved. Automatic additions are off.';
  award('translation:'+norm(item.it),5);
 }catch(e){translationMessage=e.message;}finally{translationBusy=false;if(route==='translate')renderTranslate();}
}
function saveRule(id,t){
 if(lessons.some(l=>l.id===id))return false;
 const rule=supplements.find(r=>r.id===id);if(!rule)return false;
 if(state.discovered.some(r=>r.id===id))return false;
 const entry=structuredClone(rule);entry.discoverySentence=t?.it||'';
 state.discovered.push(entry);return true;
}
async function learnTranslation(t){
 const analysis=analyzeItalian(t.it,allCards(),index);let added=0,topics=0,remaining=0;
 if(!allCards().some(c=>norm(c.it)===norm(t.it))){
  const lang=t.from==='it'?t.to:t.from,gloss=t.from==='it'?t.result:t.text;
  state.customCards.push({id:crypto.randomUUID(),it:t.it,[lang]:gloss,kind:'sentence',pos:'phrase',machine:true,sources:[]});
 }
 for(const rule of analysis.rules)if(saveRule(rule,t))topics++;
 save();
 for(let n=0;n<analysis.newWords.length;n++){
  const part=analysis.newWords[n];if(allCards().some(c=>norm(c.it)===norm(part.lemma)))continue;
  let gloss=part.meaning||dictionary[part.lemma]?.definitions?.[0];
  try{
   if(!gloss){gloss=await translate(part.lemma,'it','en');if(apiMeta.get(translationKey(part.lemma,'it','en'))?.reviewRequired){remaining++;continue;}}
   if(norm(gloss)===norm(part.lemma)){remaining++;continue;}
   state.customCards.push({id:crypto.randomUUID(),it:part.lemma,en:gloss,kind:'word',pos:part.verbs.length?'verb':'other',machine:!part.meaning&&!dictionary[part.lemma],context:t.it,sources:[]});added++;save();
   translationMessage=`Sentence saved · ${added} new words added. Checking word ${n+1} of ${analysis.newWords.length}…`;
   if(route==='translate'){const el=$('#translation-message');if(el){el.className='feedback';el.textContent=translationMessage;}}
  }catch(e){return `Sentence and ${added} new words saved; ${topics} grammar topics added. Remaining words were not added: ${e.message}`;}
 }
 save();return `Sentence saved · ${added} new words added · ${topics} new grammar topics. Existing entries were kept without duplicates.${remaining?' Some words could not be translated reliably; add their meanings manually if needed.':''}`;
}
let coachDraft='',coachSource='',coachGuess=null,coachIntent='',coachResult=null,coachProvisional=null,coachBusy=false,coachMessage='',coachDirect=false;
function renderCoach(){
 const ready=hasLanguageKey();
 $('#main').innerHTML=heading('SCRIVI TU','Write it yourself.','Try an Italian sentence first. Confirm what you meant in English, then study a precise correction.')+
 `<section class="panel coach-intro"><div class="coach-steps"><span class="${coachGuess?'done':''}">1 · Your Italian</span><span class="${coachIntent?'done':''}">2 · Confirm the meaning</span><span class="${coachResult?'done':''}">3 · Learn from the revision</span></div>
 <form id="coach-start"><label for="coach-italian"><strong>Your own Italian sentence</strong></label><textarea id="coach-italian" maxlength="1000" rows="4" placeholder="Scrivi una frase in italiano…">${esc(coachDraft)}</textarea><div class="row between"><span class="small muted">Write freely. No correction is shown until you confirm your meaning.</span><button class="btn" ${coachBusy?'disabled':''}>${coachBusy?'Thinking…':'What do I seem to mean? ↗'}</button></div><button class="text-link coach-direct" type="button" id="coach-skip-meaning" ${coachBusy?'disabled':''}>I know what I meant — enter the English directly</button></form>
 ${ready?'<p class="source-note">Your sentence is sent to OpenRouter’s free model route when you request analysis, as in Reading Room. It prepares feedback in one request, but shows the correction only after you confirm the English meaning. Changing that meaning requires another request. The chosen model appears with the feedback; quality may vary. The free allowance is shared with Reading Room and History. <a href="https://openrouter.ai/activity" target="_blank" rel="noopener">Check OpenRouter activity ↗</a></p>':'<p class="feedback">This coach needs the OpenRouter key already used by Reading Room. <a href="../reading/#settings">Set it up in Reading Room ↗</a>, then return here.</p>'}
 ${coachMessage?`<p class="feedback ${coachResult?'':'error'}" role="status">${esc(coachMessage)}</p>`:''}</section>
 ${coachGuess?`<section class="panel coach-meaning"><span class="eyebrow">BEFORE THE CORRECTION</span><h2>${coachDirect?'What did you mean?':'Is this what you meant?'}</h2>${coachDirect?'':`<p class="coach-english">${esc(coachGuess.english)}</p>${coachGuess.ambiguity?`<p class="feedback">Possible ambiguity: ${esc(coachGuess.ambiguity)}</p>`:''}`}<form id="coach-confirm"><label for="coach-intent"><strong>${coachDirect?'Your intended English meaning':'Confirm or edit the intended English meaning'}</strong></label><textarea id="coach-intent" rows="3" maxlength="1000" placeholder="What you wanted to say in English…">${esc(coachIntent||coachGuess.english)}</textarea><div class="row between"><span class="small muted">Your meaning is the target for the correction.</span><button class="btn" ${coachBusy?'disabled':''}>${coachBusy?'Reviewing the Italian…':'Yes — review my Italian ↗'}</button></div></form></section>`:''}
 ${coachResult?`<section class="panel coach-result"><span class="eyebrow">YOUR CORRECTION</span><div class="coach-compare"><div><h3>Your attempt</h3><p>${esc(coachSource)}</p></div><div><h3>Idiomatic Italian</h3><p>${esc(coachResult.italian)}</p>${speakButton(coachResult.italian)}</div></div><p class="source-note">Meaning in English: ${esc(coachResult.english)}</p><p class="coach-overall">${esc(coachResult.overall)}</p>
 ${coachResult.issues.length?`<h2>What to change, and why</h2><div class="coach-issues">${coachResult.issues.map(item=>`<article><span class="pill">${esc(item.category)}</span><div class="coach-change"><span>${esc(item.original||'Your phrasing')}</span><b aria-hidden="true">→</b><strong>${esc(item.corrected||'Revised phrasing')}</strong></div><p>${esc(item.explanation)}</p><p class="coach-rule"><b>General rule:</b> ${esc(item.rule)}</p></article>`).join('')}</div>`:'<div class="feedback">Your Italian already expresses this meaning well. The version above may reflect style or punctuation rather than an error.</div>'}
 ${coachResult.strengths.length?`<h3>What you did well</h3><ul>${coachResult.strengths.map(item=>`<li>${esc(item)}</li>`).join('')}</ul>`:''}${coachResult.alternatives.length?`<h3>Other natural ways to say it</h3><ul>${coachResult.alternatives.map(item=>`<li>${esc(item)}</li>`).join('')}</ul>`:''}
 <div class="row coach-actions"><button class="btn outline" id="coach-save" ${allCards().some(c=>norm(c.it)===norm(coachResult.italian))?'disabled':''}>${allCards().some(c=>norm(c.it)===norm(coachResult.italian))?'Already in your cards':'Save corrected sentence as a card'}</button><button class="text-link" id="coach-again">Try another sentence</button></div><p class="source-note">AI feedback from ${esc(coachResult.model)}. Check uncertain points against your grammar booklet.</p></section>`:''}`;
 $('#coach-italian').oninput=e=>{coachDraft=e.target.value;if(coachDraft.trim()!==coachSource){coachGuess=null;coachResult=null;coachProvisional=null;coachIntent='';coachDirect=false;$('#main .coach-meaning')?.remove();$('#main .coach-result')?.remove();$$('.coach-steps .done').forEach(step=>step.classList.remove('done'));}};
 $('#coach-start').onsubmit=e=>{e.preventDefault();runCoachMeaning();};
 $('#coach-skip-meaning').onclick=()=>{const sentence=coachDraft.trim();if(sentence.length<3){coachMessage='Write an Italian sentence first.';renderCoach();return;}coachSource=sentence;coachGuess={english:'',ambiguity:''};coachIntent='';coachResult=null;coachProvisional=null;coachMessage='';coachDirect=true;renderCoach();$('#coach-intent').focus();};
 if($('#coach-intent'))$('#coach-intent').oninput=e=>{coachIntent=e.target.value;coachResult=null;$('#main .coach-result')?.remove();};
 if($('#coach-confirm'))$('#coach-confirm').onsubmit=e=>{e.preventDefault();runCoachCorrection();};
 if($('#coach-save'))$('#coach-save').onclick=()=>{
  if(!coachResult||allCards().some(c=>norm(c.it)===norm(coachResult.italian)))return;
  const card={id:crypto.randomUUID(),it:coachResult.italian,en:coachIntent||coachGuess.english,kind:'sentence',pos:'phrase',machine:true,sources:[]};
  state.customCards.push(card);if(!save()){state.customCards.pop();return;}renderCoach();toast('Corrected sentence added to your cards.');
 };
 if($('#coach-again'))$('#coach-again').onclick=()=>{coachDraft='';coachSource='';coachGuess=null;coachIntent='';coachResult=null;coachProvisional=null;coachMessage='';coachDirect=false;renderCoach();$('#coach-italian').focus();};
}
async function runCoachMeaning(){
 if(coachBusy)return;const sentence=coachDraft.trim();if(sentence.length<3){coachMessage='Write an Italian sentence first.';renderCoach();return;}
 coachBusy=true;coachMessage='';coachGuess=null;coachResult=null;coachProvisional=null;coachIntent='';coachDirect=false;coachSource=sentence;renderCoach();
 try{const feedback=await prepareFeedback(sentence);coachGuess=feedback.meaning;coachProvisional=feedback.correction;coachIntent=coachGuess.english;}
 catch(error){coachMessage=error.message||'The meaning check failed. Please try again.';}
 finally{coachBusy=false;if(route==='coach')renderCoach();}
}
async function runCoachCorrection(){
 if(coachBusy||!coachGuess)return;const intent=String($('#coach-intent')?.value||coachIntent).trim();
 if(intent.length<3){coachMessage='Write the English meaning you intended.';renderCoach();return;}
 coachIntent=intent;coachBusy=true;coachMessage='';coachResult=null;renderCoach();
 try{coachResult=coachProvisional&&intent===coachGuess.english?coachProvisional:await correctItalian(coachSource,intent);}
 catch(error){coachMessage=error.message||'The correction failed. Your draft is still here; please try again.';}
 finally{coachBusy=false;if(route==='coach')renderCoach();}
}
// Notes may carry simple markdown-like text (headings, bullet lists) from earlier imports.
function renderText(text){let html='',items=[];const flush=()=>{if(items.length){html+=`<ul>${items.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;items=[];}};const formatted=String(text||'').replace(/(^|\s)(={2,6})\s*([^=\n]{1,100}?)\s*\2(?=\s|$)/gm,(_,space,marks,heading)=>`\n\n## ${heading.trim()}\n\n`).replace(/^\s*\*\*([^*\n]{1,100})\*\*\s*$/gm,'## $1');for(const raw of formatted.split(/\r?\n/)){const line=raw.trim();if(!line){flush();continue;}if(/^[-*]\s/.test(line)){items.push(line.replace(/^[-*]\s/,''));continue;}flush();const heading=line.match(/^#{1,3}\s+(.+)$/);html+=heading?`<h4>${esc(heading[1])}</h4>`:`<p>${esc(line)}</p>`;}flush();return html;}
function renderNews(){
 $('#main').innerHTML='<div id="news-root"></div>';
 disposeNews=mountNews($('#news-root'),{onSaveWord:(word,topic)=>{
  if(allCards().some(c=>norm(c.it)===norm(word.it))){toast('This word is already in your cards.');return;}
  const card={id:crypto.randomUUID(),it:word.it,en:word.en,kind:'word',pos:'other',machine:true,bookContext:word.example,collection:'News · '+topic,collectionId:'news-'+norm(topic),sources:[]};
  state.customCards.push(card);if(!save()){state.customCards.pop();toast('The word could not be saved. Check storage in Progress.');return;}toast('Added to your cards.');
 }});
}
function renderHistory(){
 const entry=historyEditing?state.historyEntries.find(x=>x.id===historyEditing):null;
 const visible=state.historyEntries.filter(x=>!historySearch||norm(`${x.name} ${x.category} ${x.note} ${x.sourceTitle}`).includes(norm(historySearch)));
 $('#main').innerHTML=heading('STORIA D’ITALIA','History of Italy','The scholarship on Italy’s past: find it, weigh it, read it, keep it in Zotero.')+
 `<section class="panel lit-browser" id="literature"></section>
 ${entry?`<section class="panel history-editor"><div class="section-head" style="margin-top:0"><h2>Edit history note</h2></div><form id="history-entry-form"><div class="history-form-grid"><label>Name<input name="name" required maxlength="160" value="${esc(entry?.name||'')}" placeholder="e.g. Matilda of Tuscany"></label><label>Topic type<select name="category">${['Person','Place','Reform or institution','Event or period','Historical term or data'].map(x=>`<option ${entry?.category===x?'selected':''}>${x}</option>`).join('')}</select></label></div><label>Short note from the source<textarea name="note" required maxlength="10000" rows="8" placeholder="A concise, checked fact that helps explain the book passage.">${esc(entry?.note||'')}</textarea></label><div class="history-form-grid"><label>Source title<input name="sourceTitle" required maxlength="200" value="${esc(entry?.sourceTitle||'')}" placeholder="Treccani — Dizionario Biografico"></label><label>Direct source link<input name="sourceUrl" type="url" required maxlength="2000" value="${esc(entry?.sourceUrl||'')}" placeholder="https://…"></label></div><label>Mention in the book (optional)<textarea name="context" maxlength="600" rows="2" placeholder="A short excerpt or page reference for context.">${esc(entry?.context||'')}</textarea></label><div class="row" style="margin-top:16px"><button class="btn">Save changes</button><button class="btn outline" type="button" id="cancel-history-edit">Cancel</button></div></form></section>`:''}
 ${state.historyEntries.length||entry?`<details class="history-notes-archive" ${historySearch||entry?'open':''}><summary><h2>Your history notes <span class="pill">${state.historyEntries.length}</span></h2></summary><label class="history-search">Find a person, place or topic<input id="history-search" type="search" value="${esc(historySearch)}" placeholder="Search your history notes…"></label><div class="history-entry-list">${visible.map(x=>`<article class="panel history-entry"><span class="pill">${esc(x.category)}</span><h3>${esc(x.name)}</h3>${x.chronology?.length?`<details class="history-entry-chronology"><summary>Dated chronology (${x.chronology.length})</summary><ol>${x.chronology.map(e=>`<li><time>${esc(e.date||'')}</time> ${esc(e.name)} ${e.sourceUrl?`<a href="${esc(e.sourceUrl)}" target="_blank" rel="noopener">Source ↗</a>`:''}</li>`).join('')}</ol></details>`:''}<div class="daily-synthesis">${x.summaryKind?`<small class="source-note">${esc(x.summaryKind==='fulltext'?'AI synthesis of open academic text':x.summaryKind==='literature'?'AI synthesis of academic abstracts':'Wikipedia-based overview')}</small>`:''}${renderText(x.note)}</div>${x.context?`<blockquote>“${esc(x.context)}”</blockquote>`:''}<a href="${esc(x.sourceUrl)}" target="_blank" rel="noopener">${esc(x.sourceTitle)} ↗</a>${x.sources?.length?`<details><summary>Scholarly sources (${x.sources.length})</summary><ul class="academic-sources">${x.sources.map(s=>`<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a><small>${esc([s.authors,s.year,s.publisher].filter(Boolean).join(" · "))}</small>${s.excerpt?`<p>${esc(s.excerpt)}</p>`:""}</li>`).join("")}</ul></details>`:""}<div class="row" style="margin-top:12px"><button class="text-link" data-history-edit="${esc(x.id)}">Edit</button><button class="text-link history-delete" data-history-delete="${esc(x.id)}">Delete</button></div></article>`).join('')||`<div class="empty"><h2>${historySearch?'No matching notes yet.':'Your history dictionary starts with a name.'}</h2><p>Keep each entry concise and attach a link you can return to when the book mentions it again.</p></div>`}</div></details>`:''}`;
 mountLiteratureBrowser($('#literature'),{prefix:'italiano',title:'Find what historians have written',intro:'Books, chapters, articles and theses from OpenAlex and Open Library, ranked and grouped, with abstracts, published reviews, free full texts where they legally exist, and one-click export to Zotero.',placeholder:'e.g. Risorgimento, Matilda of Canossa, Venetian Arsenal, brigantaggio',presets:['Risorgimento','Renaissance Florence','Republic of Venice','Medieval Italian communes','Papal States','Kingdom of the Two Sicilies','Italian Fascism','Italian Resistance','Southern Question','Years of Lead','Lombard Kingdom','Italian emigration'],fields:['12','33'],language:'it',collection:'Italian history',tag:'Italiano · History of Italy'});
 if($('#history-entry-form'))$('#history-entry-form').onsubmit=e=>{
  e.preventDefault();const form=new FormData(e.target),name=String(form.get('name')).trim(),category=String(form.get('category')),note=String(form.get('note')).trim(),sourceTitle=String(form.get('sourceTitle')).trim(),sourceUrl=String(form.get('sourceUrl')).trim(),context=String(form.get('context')).trim();
  let url;try{url=new URL(sourceUrl);}catch{toast('Add a direct link to your source.');return;}if(url.protocol!=='https:'){toast('Use a secure HTTPS source link.');return;}
  const duplicate=state.historyEntries.find(x=>x.id!==historyEditing&&norm(x.name)===norm(name));if(duplicate){toast('That name is already in your history dictionary. Edit its existing note instead.');return;}
  const previous=state,next={...state,historyEntries:state.historyEntries.map(x=>x.id===historyEditing?{...x,name,category,note,sourceTitle,sourceUrl,context}:x)};
  try{validateState(next);state=next;if(!save()){state=previous;return;}}catch(err){toast(err.message);return;}historyEditing=null;renderHistory();toast('History note saved with its source.');
 };
 if($('#history-search'))$('#history-search').oninput=e=>{historySearch=e.target.value;renderHistory();const input=$('#history-search');input.focus();input.setSelectionRange(input.value.length,input.value.length);};
 if($('#cancel-history-edit'))$('#cancel-history-edit').onclick=()=>{historyEditing=null;renderHistory();};
 $$('[data-history-edit]').forEach(b=>b.onclick=()=>{historyEditing=b.dataset.historyEdit;renderHistory();$('#history-entry-form').scrollIntoView({behavior:'smooth',block:'center'});});
 $$('[data-history-delete]').forEach(b=>b.onclick=()=>{const item=state.historyEntries.find(x=>x.id===b.dataset.historyDelete);if(!item||!confirm(`Delete the history note for “${item.name}”?`))return;const previous=state;state={...state,historyEntries:state.historyEntries.filter(x=>x.id!==item.id)};if(!save()){state=previous;return;}renderHistory();toast('History note deleted.');});
}
function renderProgress(){
 const seconds=Object.values(state.days).reduce((a,d)=>a+(d.seconds||0),0),learned=Object.values(state.reviews).filter(r=>r.interval>=7&&r.lastGrade==='good').length,reviewed=Object.keys(state.reviews).length,completed=completedLessons(),level=Math.floor(state.xp/250)+1;
 const todayAwards=day().awards;
 const quests=[['Discover five words',todayAwards.filter(k=>k.startsWith('learned:')).length,5,'#cards'],['Review ten cards',todayAwards.filter(k=>k.startsWith('reviewed:')).length,10,'#cards'],['Meet your study goal',Math.floor((day().seconds||0)/60),state.goal,'#cards']];
 const badges=[['First words','Practise your first card',reviewed>0],['Getting into rhythm','Study on three consecutive days',streak(state.days)>=3],['A growing vocabulary','Reach a 7-day interval on 25 cards',learned>=25],['Grammar explorer','Complete five lessons',completed>=5],['A little every day','Accumulate an hour of active study',seconds>=3600],['Sentence collector','Save ten translations',state.translations.length>=10]];
 $('#main').innerHTML=heading('IL TUO PERCORSO','Look how far you’ve come.','Every little session counts.',`<button class="btn outline" id="settings">Settings</button>`)+
 `<div class="stats-grid"><div class="panel stat"><strong>${streak(state.days)}</strong><span>day streak</span></div><div class="panel stat"><strong>${Math.floor(seconds/60)}</strong><span>minutes of active study</span></div><div class="panel stat"><strong>${reviewed}</strong><span>cards practised · ${learned} retained</span></div><div class="panel stat"><strong>${completed}</strong><span>lessons completed</span></div></div>
 <div class="grid-2"><section class="panel"><div class="row between"><span class="eyebrow no-margin">YOUR GROWING CONFIDENCE</span><span class="pill">LEVEL ${level}</span></div><h2 style="margin-top:19px">${level<3?'Curioso':level<6?'Esploratore':level<10?'Conversatore':'Viaggiatore'}</h2><p>${state.xp} XP collected. ${250-state.xp%250} XP to the next level.</p><div class="progress-track"><span style="width:${state.xp%250/250*100}%"></span></div><p class="small no-margin">Earn XP by recalling cards, completing lessons and exploring sentences. Repeating the same action today doesn’t farm extra points.</p></section><section class="panel"><span class="eyebrow">THE LAST SEVEN DAYS</span><div class="week-chart">${Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);const secs=state.days[localDay(d)]?.seconds||0;return `<div class="day-bar"><span>${Math.floor(secs/60)}m</span><i style="--height:${Math.max(4,Math.min(95,secs/(state.goal*60)*95))}px"></i>${d.toLocaleDateString('en',{weekday:'short'})}</div>`;}).join('')}</div></section></div>
 <div class="section-head"><h2>Today’s challenges</h2><small>${quests.filter(q=>q[1]>=q[2]).length} / 3 COMPLETE</small></div><div class="grid-3">${quests.map(([title,value,target,url])=>`<article class="panel"><span class="pill">${value>=target?'✦ Complete':'In progress'}</span><h3>${title}</h3><p>${Math.min(value,target)} / ${target}</p><progress max="${target}" value="${Math.min(value,target)}" aria-label="${title}" style="width:100%"></progress><p class="small">${value>=target?'Well done — your progress is saved.':`<a href="${url}">Go to cards ↗</a>`}</p></article>`).join('')}</div><p class="small muted">Distinct cards count once per day. Reviews respect their scheduled dates; there is no penalty when nothing is due. Challenges reset at local midnight.</p>
 <div class="section-head"><h2>Small milestones</h2><small>${badges.filter(b=>b[2]).length} OF ${badges.length} EARNED</small></div><div class="grid-3">${badges.map(([name,desc,earned])=>`<div class="badge ${earned?'earned':''}"><span style="font-size:22px">${earned?'✦':'◇'}</span><strong>${name}</strong><span>${desc}</span></div>`).join('')}</div>
 <div class="section-head"><h2>Keep your progress safe</h2></div><div class="panel"><p>Progress lives in this browser. To move between your phone and computer, export a backup and import it on the other device. This app does not automatically sync.</p><div class="row"><button class="btn" id="export-backup">Export backup ↓</button><label class="btn outline" for="import-backup">Import backup ↑</label><input type="file" id="import-backup" accept="application/json,.json" class="sr-only"></div>${storageFailed?'<p class="danger-note">Browser storage is unavailable. Export now to keep this session.</p>':''}</div>
 <details class="panel" style="margin-top:20px"><summary>Sources, privacy & offline use</summary><p>Your two vocabulary PDFs, course booklet and workbook supply the learning material. Meanings are primarily in English. Course summaries are edited adaptations, with source pages on every lesson.</p><p>Conjugations: <a href="https://github.com/ian-hamlin/verb-data" target="_blank" rel="noopener">Ian Hamlin’s verb-data</a>, sourced from Wiktionary under <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a>. Primary forms were selected and compound tenses are composed locally. The adapted data retains that license.</p><p>New translations and unknown-word lookups go to <a href="https://mymemory.translated.net/doc/spec.php" target="_blank" rel="noopener">MyMemory</a>. Grammar analysis runs on your device. There are no analytics or API keys.</p><p>Once the offline status says “Ready offline,” cards, lessons and core verbs work without a connection. Additional verb sections are cached when opened. Pronunciation uses your device’s available Italian speech voice, which may need a connection.</p><p>On iPhone, open in Safari and choose Share → Add to Home Screen. On Android, use your browser’s Install app option.</p></details>`;
 $('#settings').onclick=settingsDialog;$('#export-backup').onclick=exportBackup;$('#import-backup').onchange=importBackup;
}
function exportBackup(){flushTime();download(`italiano-backup-${localDay()}.json`,JSON.stringify(state,null,2));}
function download(filename,text){const url=URL.createObjectURL(new Blob([text],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function importBackup(e){
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{
  if(file.size>10000000)throw new Error('This backup is too large (maximum 10 MB).');
  const next=validateState(JSON.parse(await file.text()));
  showDialog(`<h2>Restore this progress?</h2><p>This backup contains ${next.xp} XP, ${Object.keys(next.reviews).length} reviewed cards and ${next.customCards.length} personal cards.</p><p>It replaces the progress on this device. Export your current progress first if you need to keep it.</p><div class="row"><button class="btn outline" id="export-before">Export current</button><button class="btn" id="confirm-import">Restore backup</button><button class="text-link" data-close>Cancel</button></div>`);
  $('#export-before').onclick=exportBackup;$('#confirm-import').onclick=()=>{state=upgradeLibrary(next);loadError=false;session=null;currentTranslation=null;save();$('#settings-dialog').close();render();toast('Backup restored. Bentornato!');};
 }catch(err){toast('Could not import: '+err.message);}
}
function showDialog(html){$('#settings-body').innerHTML=html;$$('[data-close]',$('#settings-dialog')).forEach(b=>b.onclick=()=>$('#settings-dialog').close());if(!$('#settings-dialog').open)$('#settings-dialog').showModal();}
function settingsDialog(){showDialog(`<h2>Your daily rhythm.</h2><p class="muted small">Keep your target small enough to come back tomorrow.</p><form id="goal-form"><label>Daily goal<select name="goal">${[5,10,15,20,30,45,60].map(n=>`<option value="${n}" ${state.goal===n?'selected':''}>${n} minutes</option>`).join('')}</select></label><p class="small muted" style="margin-top:16px">The timer counts visible, focused study time and pauses after two minutes without interaction. Use the page as you read to keep the session active.</p><button class="btn">Save goal</button> <button type="button" class="btn outline" data-close>Close</button></form>`);$('#goal-form').onsubmit=e=>{e.preventDefault();state.goal=+new FormData(e.target).get('goal');save();$('#settings-dialog').close();render();toast('Daily goal updated.');};}
let lastInteraction=Date.now(),lastTick=Date.now(),lastSaved=Date.now(),pendingSeconds=0,timerDay=localDay();
function flushTime(){if(!pendingSeconds)return;day().seconds+=pendingSeconds;pendingSeconds=0;save();}
for(const type of ['pointerdown','keydown','scroll','touchstart'])window.addEventListener(type,()=>{lastInteraction=Date.now();},{passive:true});
function tick(){const now=Date.now(),elapsed=(now-lastTick)/1000;lastTick=now;if(timerDay!==localDay()){flushTime();timerDay=localDay();if(route==='today')renderToday();}
 if(!document.hidden&&document.hasFocus()&&now-lastInteraction<120000&&elapsed<10&&!loadError){pendingSeconds+=elapsed;}
 if(now-lastSaved>=10000){flushTime();lastSaved=now;updateStats();}
}
document.addEventListener('visibilitychange',()=>{flushTime();lastTick=Date.now();if(!document.hidden){lastInteraction=Date.now();if(route==='today')renderToday();}});
window.addEventListener('pagehide',flushTime);window.addEventListener('blur',()=>{flushTime();lastTick=Date.now();});window.addEventListener('focus',()=>{lastInteraction=lastTick=Date.now();});
window.addEventListener('storage',e=>{if(e.key===KEY&&e.newValue){try{state=upgradeLibrary(validateState(JSON.parse(e.newValue)));updateStats();}catch{toast('Progress changed in another tab but could not be read. Export a backup before closing.');}}});
function italianVoice(){return speechSynthesis.getVoices().filter(v=>String(v.lang||'').replace('_','-').toLowerCase().startsWith('it-')||String(v.lang||'').toLowerCase()==='it').sort((a,b)=>Number(/^it[-_]it$/i.test(b.lang))-Number(/^it[-_]it$/i.test(a.lang)))[0]||null;}
function waitForItalianVoice(){const found=italianVoice();if(found)return Promise.resolve(found);return new Promise(resolve=>{let settled=false;const finish=()=>{if(settled)return;const voice=italianVoice();if(!voice&&Date.now()<deadline)return;settled=true;clearTimeout(timer);speechSynthesis.removeEventListener?.('voiceschanged',finish);resolve(voice);};const deadline=Date.now()+1200,timer=setTimeout(finish,1250);speechSynthesis.addEventListener?.('voiceschanged',finish);speechSynthesis.getVoices();});}
document.addEventListener('click',async e=>{const edit=e.target.closest('[data-edit-card]');if(edit){editCardDialog(edit.dataset.editCard);return;}const b=e.target.closest('[data-speak]');if(!b)return;if(!('speechSynthesis'in window)){toast('Speech playback is unavailable in this browser.');return;}speechSynthesis.cancel();const voice=await waitForItalianVoice();if(!voice){toast('This browser has no Italian speech voice available. Enable an Italian voice in its speech or system settings.');return;}const utterance=new SpeechSynthesisUtterance(b.dataset.speak);utterance.voice=voice;utterance.lang='it-IT';utterance.rate=.85;utterance.onerror=()=>toast('Italian audio is unavailable. Check your device’s speech settings.');speechSynthesis.speak(utterance);});
window.addEventListener('hashchange',navigate);window.addEventListener('online',updateStats);window.addEventListener('offline',updateStats);
async function init(){
 try{
  const results=await Promise.all(['vocabulary','lessons','sentences','exercises','verbs-core','verb-index','references','supplements'].map(async file=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);try{const freshLibrary=file==='lessons'||file==='references'||file==='vocabulary',url=`./data/${file}.json${freshLibrary?(file==='vocabulary'?'?v=reference-cards-1':'?v=booklet-58-1'):''}`;const r=await fetch(url,{signal:controller.signal,cache:freshLibrary?'no-store':'default'});if(!r.ok)throw new Error('Could not load '+file);return await r.json();}finally{clearTimeout(timer);}}));
  [vocabulary,lessons,sentences,exercises,dictionary,allVerbs,references,supplements]=results;state.discovered=state.discovered.map(old=>{const current=supplements.find(l=>l.id===old.id);return current?{...structuredClone(current),discoverySentence:old.discoverySentence||''}:old;});index=verbIndex(dictionary);navigate();setInterval(tick,1000);
  if(loadError)showDialog(`<h2>Your saved progress needs attention.</h2><p>The existing browser data could not be read. It has not been overwritten. Export it before starting a fresh profile.</p><div class="row"><button class="btn outline" id="rescue-storage">Download original data</button><button class="btn" id="new-profile">Start fresh</button></div>`);
  if($('#rescue-storage'))$('#rescue-storage').onclick=()=>download('italiano-original-data.json',localStorage.getItem(KEY)||'{}');
  if($('#new-profile'))$('#new-profile').onclick=()=>{loadError=false;save();$('#settings-dialog').close();};
 }catch(error){console.error('Italiano startup failed',error);$('#main').innerHTML=`<div class="empty"><h1>Let’s try that again.</h1><p>The learning library did not finish loading: ${esc(error.message||'Unknown error')}.</p><button class="btn" id="retry-load">Retry</button></div>`;$('#retry-load').onclick=init;}
}
function setupServiceWorker(){
 if(!('serviceWorker'in navigator)){$('#offline-status').textContent='Offline installation requires a supported browser';return;}
 const ready=()=>{$('#offline-status').textContent='Ready offline · personal progress stays here';};
 navigator.serviceWorker.addEventListener('controllerchange',ready,{once:true});
 navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(reg=>{
  if(reg.active)ready();else{const worker=reg.installing||reg.waiting;worker?.addEventListener('statechange',()=>{if(worker.state==='activated')ready();if(worker.state==='redundant')$('#offline-status').textContent='Offline setup failed · retry with a connection';});}
  reg.update().catch(()=>{});
 }).catch(()=>{$('#offline-status').textContent='Offline setup unavailable in this browser';});
}
setupServiceWorker();
init();
