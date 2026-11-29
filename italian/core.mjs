// Pure learning and language helpers shared by the app and its tests.
export const DAY = 86400000;
export const norm = s => String(s ?? '').normalize('NFKC').toLocaleLowerCase('it').replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export function dayDistance(a,b) { return Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/DAY); }
export function dailyLesson(lessons,start,today=localDay()) { return lessons[Math.max(0,dayDistance(start,today)) % lessons.length]; }
export function streak(days,today=localDay()) {
  let d=today, n=0;
  if (!days[d]?.active) { const t=new Date(d+'T12:00:00'); t.setDate(t.getDate()-1); d=localDay(t); }
  while(days[d]?.active) { n++; const t=new Date(d+'T12:00:00'); t.setDate(t.getDate()-1); d=localDay(t); }
  return n;
}
export function schedule(previous,grade,now=Date.now()) {
  const old=previous || {interval:0,reps:0,lapses:0};
  const interval=grade==='again'?7:grade==='hard'?Math.max(1,Math.round((old.interval||1)*1.2)):Math.min(180,old.interval?Math.round(old.interval*2.4):1);
  return {...old,manuallyLearned:false,beforeManual:null,firstStudied:old.firstStudied || (!previous?now:null),lastGrade:grade,interval,reps:old.reps+1,lapses:old.lapses+(grade==='again'?1:0),due:now+(interval?interval*DAY:60000),last:now};
}
export function vocabularyProgress(cards,reviews) {
 const counts={learned:0,unseen:0,learning:0};
 for(const card of cards.filter(c=>c.kind==='word')){
  const r=reviews[card.id];
  if(!r)counts.unseen++;
  else if(['good','hard'].includes(r.lastGrade))counts.learned++;
  else counts.learning++;
 }
 return {...counts,total:counts.learned+counts.unseen+counts.learning};
}
export function reviewQueue(cards,progress,now=Date.now(),limit=12,kind='review',random=Math.random) {
  // Failed cards from older versions also respect the new one-week cooldown.
  const queue=cards.filter(c=>{
    const r=progress[c.id];
    if(kind==='learn')return !r;
    return r && Math.max(r.due||0,r.interval===0&&r.last?r.last+7*DAY:0)<=now;
  });
  // Sample the entire eligible pool, not merely shuffle the first twelve cards.
  for(let i=queue.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[queue[i],queue[j]]=[queue[j],queue[i]];}
  return queue.slice(0,limit);
}
export function normalizeAnswer(s) { return norm(s).replace(/[.,!?;:]/g,'').replace(/\s+/g,' '); }
export function utf8Bytes(s) { return new TextEncoder().encode(s).length; }
export function validTranslation(data) {
  if (Number(data.responseStatus)!==200 || data.quotaFinished || !data.responseData?.translatedText) throw new Error(data.responseDetails || 'The free translation service is unavailable or its daily allowance is exhausted. Try again later.');
  const text=data.responseData.translatedText;
  if (/MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID LANGUAGE PAIR/i.test(text)) throw new Error('The translation service reached a limit. Try a shorter sentence or return tomorrow.');
  return text;
}
export const PERSONS={'s1':'io','s2':'tu','s3':'lui / lei','p1':'noi','p2':'voi','p3':'loro'};
export const GROUPS={
 'indicative/present':'Presente','indicative/imperfect':'Imperfetto','indicative/pasthistoric':'Passato remoto','indicative/future':'Futuro semplice','conditional/present':'Condizionale presente','subjunctive/present':'Congiuntivo presente','subjunctive/imperfect':'Congiuntivo imperfetto','imperative':'Imperativo',
 'indicative/perfect':'Passato prossimo','indicative/pluperfect':'Trapassato prossimo','indicative/anterior':'Trapassato remoto','indicative/futureperfect':'Futuro anteriore','conditional/past':'Condizionale passato','subjunctive/past':'Congiuntivo passato','subjunctive/pluperfect':'Congiuntivo trapassato','imperative/negative':'Imperativo negativo','infinitive':'Infinito presente','infinitive/past':'Infinito passato','gerund':'Gerundio presente','gerund/past':'Gerundio passato','presentparticiple':'Participio presente','pastparticiple':'Participio passato'
};
const COMPOUNDS=[['indicative/perfect','indicative/present'],['indicative/pluperfect','indicative/imperfect'],['indicative/anterior','indicative/pasthistoric'],['indicative/futureperfect','indicative/future'],['conditional/past','conditional/present'],['subjunctive/past','subjunctive/present'],['subjunctive/pluperfect','subjunctive/imperfect']];
export function definedVerbForm(value){
 if(typeof value!=='string')return false;
 const decoded=value.replace(/&#(?:x([0-9a-f]+)|(\d+));/gi,(_,hex,dec)=>{const code=parseInt(hex||dec,hex?16:10);return code<=0x10ffff?String.fromCodePoint(code):'';}).replace(/&(?:mdash|ndash|nbsp);/gi,' ');
 return /\p{L}/u.test(decoded)&&!/^\s*(?:undefined|null|n\/a)\s*$/i.test(decoded);
}
export function conjugate(entry,dictionary,gender='m') {
 const tables=Object.fromEntries(Object.entries(entry.tables).map(([key,rows])=>[key,rows.filter(row=>definedVerbForm(row?.[1])).map(row=>[...row])]).filter(([,rows])=>rows.length));
 const auxiliary=tables.auxiliaryverb?.[0]?.[1]||'', participle=tables.pastparticiple?.[0]?.[1];
 const omittedForms=Object.entries(entry.tables).some(([key,rows])=>rows.length!==(tables[key]?.length||0));
 const auxes=['avere','essere'].filter(a=>auxiliary.includes(a));
 const reflexive=/rsi$/.test(entry.word);
 const agree=(part,person)=>part.endsWith('o')?part.slice(0,-1)+(person.startsWith('p')?(gender==='f'?'e':'i'):(gender==='f'?'a':'o')):part;
 const clitics={s1:'mi',s2:'ti',s3:'si',p1:'ci',p2:'vi',p3:'si'};
 if(participle && participle!=='—' && !participle.startsWith('(')) for(const [target,base] of COMPOUNDS) {
  const rows=[];
  const available=new Set((tables[base]||[]).map(([person])=>person.slice(0,2)));
  for(const aux of auxes) for(const [person,form] of dictionary[aux]?.tables[base]||[]) {
   if(!available.has(person.slice(0,2))||!definedVerbForm(form))continue;
   const key=person.slice(0,2), pp=aux==='essere'?agree(participle,key):participle;
   rows.push([person,`${reflexive?(clitics[key]+' '):''}${form} ${pp}${auxes.length>1?` (${aux})`:''}`]);
  }
  if(rows.length) tables[target]=rows;
 }
 if (participle && participle!=='—' && !participle.startsWith('(')) {
  tables['infinitive/past']=auxes.map(aux=>['',`${aux}${reflexive?'si':''} ${aux==='essere'?agree(participle,'s1'):participle}`.replace('esseresi','essersi')]);
  tables['gerund/past']=auxes.map(aux=>['',`${aux==='essere'?'essendo':'avendo'}${reflexive?'si':''} ${aux==='essere'?agree(participle,'s1'):participle}`]);
 }
 if(tables.imperative) tables['imperative/negative']=tables.imperative.map(([person,form])=>[person,form==='—'?'—':person==='s2'?`non ${reflexive?'ti '+entry.word.slice(0,-2)+'e':entry.word}`:`non ${form}`]);
 return {tables,auxiliary,omittedForms,compoundNote:auxes.length>1?'This verb allows both auxiliaries depending on meaning or use. Choose using the sentence context.':auxes.includes('essere')?'Forms agree with the selected subject gender and number.':'With preceding direct-object pronouns, past-participle agreement may also be needed.'};
}
export function verbIndex(dictionary) {
 const index=new Map();
 for(const entry of Object.values(dictionary)) for(const [group,rows] of Object.entries(entry.tables)) {
  if(group==='auxiliaryverb') continue;
  for(const [person,value] of rows) {
   if(!/^[\p{L}’' -]+$/u.test(value) || value==='—') continue;
   const key=norm(value), item={lemma:entry.word,group,person};
   if(!index.has(key)) index.set(key,[]);
   if(!index.get(key).some(x=>x.lemma===item.lemma&&x.group===group&&x.person===person)) index.get(key).push(item);
  }
 }
 return index;
}
export const FUNCTION_WORDS={
 io:['I','subject pronoun'],tu:['you','subject pronoun'],lui:['he','subject pronoun'],lei:['she / formal you','subject pronoun'],noi:['we','subject pronoun'],voi:['you (plural)','subject pronoun'],loro:['they / their','pronoun or possessive'],
 il:['the','article'],lo:['the / him / it','article or object pronoun'],la:['the / her / it','article or object pronoun'],i:['the (plural)','article'],gli:['the / to him','article or pronoun'],le:['the / to her / them','article or pronoun'],un:['a','article'],uno:['one / a','number or article'],una:['a / one','article or number'],
 di:['of / from','preposition'],a:['to / at','preposition'],da:['from / by','preposition'],in:['in / to','preposition'],con:['with','preposition'],su:['on / about','preposition'],per:['for / through','preposition'],tra:['between / in','preposition'],fra:['between / in','preposition'],
 al:['to / at the','contracted preposition'],alla:['to / at the','contracted preposition'],alle:['to / at the','contracted preposition'],del:['of the / some','contracted preposition or partitive'],della:['of the / some','contracted preposition or partitive'],dei:['of the / some','contracted preposition or partitive'],delle:['of the / some','contracted preposition or partitive'],nel:['in the','contracted preposition'],nella:['in the','contracted preposition'],sul:['on the','contracted preposition'],dalla:['from the','contracted preposition'],
 non:['not','negation'],mai:['ever / never','adverb'],più:['more / anymore','adverb'],già:['already','adverb'],ancora:['still / yet / again','adverb'],e:['and','connector'],ma:['but','connector'],perché:['why / because','connector'],che:['that / which / what','connector or pronoun'],se:['if / whether','connector'],quando:['when','connector'],mentre:['while','connector'],quindi:['therefore','connector'],anche:['also / too','adverb'],molto:['very / much','adverb or adjective'],
 mi:['me / to me / myself','object or reflexive pronoun'],ti:['you / to you / yourself','object or reflexive pronoun'],si:['oneself / impersonal si','pronoun'],ci:['us / ourselves / there','pronoun or adverb'],vi:['you / yourselves / there','pronoun or adverb'],ne:['of it / of them / from there','pronoun'],"l'":['the / it','elided article or pronoun'],"c'":['there','elided ci'],"dell'":['of the / some','contracted preposition'],"all'":['to the','contracted preposition'],"un'":['a (feminine)','elided article']
};
export const EXTRA_RULES=[
 {id:'rule-prepositions',title:'Prepositions and contractions',body:'Italian prepositions link a noun or infinitive to the rest of the sentence. Di, a, da, in and su combine with definite articles: di + il = del; a + la = alla; in + il = nel. Meanings depend on context; a city normally uses a, a country in.',examples:[{it:'Vado a Roma; sono in Italia.',en:'I am going to Rome; I am in Italy.'}],source:{file:'italian_a1_b1_exercise_workbook.pdf',page:2}},
 {id:'rule-objects',title:'Object and reflexive pronouns',body:'Unstressed object pronouns normally precede a finite verb: lo vedo, ti chiamo. Mi, ti, si, ci and vi can also be reflexive when the subject and object refer to the same person. Their exact role needs sentence context.',examples:[{it:'Ti chiamo domani.',en:'I will call you tomorrow.'}],source:{file:'italian_a1_b1_exercise_workbook.pdf',page:2}},
 {id:'rule-progressive',title:'Stare + gerundio',body:'Stare + gerund describes an action in progress: sto parlando, stavo leggendo. The gerund itself does not change for person; stare carries the person and tense. Italian often also uses a simple present where English uses a progressive.',examples:[{it:'Sto studiando italiano.',en:'I am studying Italian.'}],source:{file:'italian_a1_b1_exercise_workbook.pdf',page:3}},
 {id:'rule-cine',title:'Ci and ne',body:'Ci can stand for a place: ci vado (I go there). Ne can replace di + a noun, especially a quantity: ne ho tre (I have three of them). Both have other uses, so inspect the whole sentence.',examples:[{it:'Quanti libri hai? Ne ho tre.',en:'How many books do you have? I have three.'}],source:{file:'italian_a1_b1_exercise_workbook.pdf',page:3}},
 {id:'rule-trapassato',title:'An event before another past event',body:'The trapassato prossimo uses imperfect avere or essere + past participle. It describes something already completed before another past moment. With essere the participle agrees with the subject.',examples:[{it:'Quando sono arrivato, il film era già cominciato.',en:'When I arrived, the film had already started.'}],source:{file:'italian_a1_b1_exercise_workbook.pdf',page:3}}
];
EXTRA_RULES.push(
 {id:'rule-partitives',title:'Partitives: an unspecified amount',body:'Del, dello, della, dei, degli and delle can mean some or any. These same forms can also mean of the: sentence context determines the reading. Un po’ di is another way to express an unspecified quantity.',examples:[{it:'Vorrei del pane e dell’acqua.',en:'I would like some bread and some water.'}],source:{file:'italian_a1_b1_exercise_workbook.pdf',page:3}},
 {id:'rule-combined',title:'Combined object pronouns',body:'When two unstressed pronouns combine, mi, ti, ci, vi and si become me, te, ce, ve and se before lo, la, li, le or ne. Gli and le combine as glielo, gliela, glieli, gliele or gliene. The indirect object comes before the direct object.',examples:[{it:'Me lo mandi? Glielo do.',en:'Will you send it to me? I give it to him/her.'}],source:{file:'italian_a1_b1_exercise_workbook.pdf',page:3}},
 {id:'rule-hypothetical',title:'Hypothetical sentences',body:'For an unlikely or imaginary present situation, use se + imperfect subjunctive, then present conditional. For an unreal past, use se + past perfect subjunctive, then past conditional. Se can introduce other kinds of clauses too; check the verb forms.',examples:[{it:'Se avessi tempo, studierei di più.',en:'If I had time, I would study more.'}],source:{file:'italian_a1_b1_exercise_workbook.pdf',page:4}},
 {id:'rule-purpose',title:'Purpose with affinché',body:'Affinché introduces a purpose clause with the subjunctive. When the subject is the same in both clauses, per + infinitive is often simpler. Perché can also express purpose in the right context, as well as cause.',examples:[{it:'Ho prenotato presto affinché tutti possano partecipare.',en:'I booked early so that everyone can take part.'}],source:{file:'italian_a1_b1_exercise_workbook.pdf',page:4}},
 {id:'rule-concession',title:'Concession with nonostante',body:'Nonostante expresses a contrast with an obstacle or expectation: despite or although. Before a full clause, it normally takes the subjunctive. It can also introduce a noun phrase without a verb.',examples:[{it:'Nonostante fosse stanco, ha finito il lavoro.',en:'Although he was tired, he finished the work.'}],source:{file:'italian_a1_b1_exercise_workbook.pdf',page:4}},
 {id:'rule-relative',title:'Relative clauses with cui',body:'Cui can follow a preposition in a relative clause: la persona con cui lavoro. For possession, il cui / la cui / i cui / le cui agrees with the thing possessed, not its owner.',examples:[{it:'Ho letto l’articolo il cui autore lavora a Milano.',en:'I read the article whose author works in Milan.'}],source:{file:'italian_a1_b1_exercise_workbook.pdf',page:4}},
 {id:'rule-passive',title:'The passive voice',body:'The passive presents the subject as receiving an action. Use essere + past participle, agreeing the participle with the subject. A compound passive may contain two participles: è stato finanziato. A form of essere plus participle can also be an ordinary active compound tense or a description, so context is essential.',examples:[{it:'Il progetto è stato finanziato dall’università.',en:'The project was funded by the university.'}],source:{file:'italian_a1_b1_exercise_workbook.pdf',page:3}}
);
export function analyzeItalian(text,cards,index) {
 const lookup=new Map(cards.filter(c=>c.kind!=='sentence').map(c=>[norm(c.it),c]));
 const tokens=(text.match(/[\p{L}]+(?:[’'][\p{L}]+)?/gu)||[]).flatMap(w=>{
  const m=w.match(/^(l|c|dell|all|dall|nell|sull|un)[’'](.+)$/i); return m?[m[1]+"'",m[2]]:[w];
 });
 const parts=tokens.map(token=>{
  const key=norm(token), fn=FUNCTION_WORDS[key], found=lookup.get(key), verbs=index.get(key)||[];
  const preferred=verbs.find(v=>lookup.has(v.lemma))||verbs[0];
  if(fn) return {token,lemma:key,meaning:fn[0],role:fn[1],known:!!found,verbs};
  if(found) return {token,lemma:found.it,meaning:found.en||found.fr,role:found.pos,known:true,verbs};
  if(preferred) {const base=lookup.get(preferred.lemma); return {token,lemma:preferred.lemma,meaning:base?.en||'',role:`verb · ${GROUPS[preferred.group]||preferred.group}${preferred.person?' · '+(PERSONS[preferred.person.slice(0,2)]||''):''}`,known:!!base,verbs};}
  // A possible nominal plural, never presented as a certain morphological parse.
  const candidates=key.endsWith('i')?[key.slice(0,-1)+'o',key.slice(0,-1)+'e']:key.endsWith('e')?[key.slice(0,-1)+'a']:[];
  const candidate=candidates.map(k=>lookup.get(k)).find(c=>c&&['noun','adjective'].includes(c.pos));
  if(candidate) return {token,lemma:candidate.it,meaning:candidate.en,role:`possible plural · ${candidate.pos}`,known:true,verbs:[]};
  return {token,lemma:key,meaning:'',role:'not identified locally',known:false,verbs:[]};
 });
 const keys=new Set(tokens.map(norm)), rules=new Set(), groupSet=new Set(parts.flatMap(p=>p.verbs.map(v=>v.group)));
 if(keys.has('non')) rules.add('lesson-13');
 if(['perché','ma','quindi','mentre','e'].some(k=>keys.has(k))) rules.add('lesson-12');
 if(parts.some(p=>p.role.includes('preposition'))) rules.add('rule-prepositions');
 if(['mi','ti','si','vi'].some(k=>keys.has(k))) rules.add('rule-objects');
 if(['ci','ne'].some(k=>keys.has(k))) rules.add('rule-cine');
 if(['questo','questa','questi','queste','quello','quella','quei','quegli','quelle'].some(k=>keys.has(k))) rules.add('lesson-32');
 if(['mio','mia','miei','mie','tuo','tua','suo','sua','nostro','vostro'].some(k=>keys.has(k))) rules.add('lesson-28');
 const hasPP=groupSet.has('pastparticiple');
 const aux=parts.flatMap(p=>p.verbs).filter(v=>['essere','avere'].includes(v.lemma));
 if(hasPP && aux.some(v=>v.group==='indicative/present')) rules.add('lesson-5');
 if(hasPP && aux.some(v=>v.group==='indicative/imperfect')) rules.add('rule-trapassato');
 if(groupSet.has('indicative/imperfect')) rules.add('lesson-6');
 if(groupSet.has('indicative/future')) rules.add('lesson-7');
 if(groupSet.has('conditional/present')) rules.add('lesson-8');
 if(groupSet.has('subjunctive/present')&&keys.has('che')) rules.add('lesson-9');
 if(groupSet.has('gerund')&&parts.some(p=>p.verbs.some(v=>v.lemma==='stare'))) rules.add('rule-progressive');
 if(groupSet.has('indicative/present')) rules.add('lesson-4');
 if(['del','della','dello','dei','degli','delle',"dell'"].some(k=>keys.has(k))) rules.add('rule-partitives');
 if(['glielo','gliela','glieli','gliele','gliene'].some(k=>keys.has(k))||/\b(me|te|ce|ve|se) (lo|la|li|le|ne)\b/i.test(norm(text))) rules.add('rule-combined');
 if(keys.has('se')&&groupSet.has('subjunctive/imperfect')) rules.add('rule-hypothetical');
 if(keys.has('affinché')) rules.add('rule-purpose');
 if(keys.has('nonostante')||keys.has('benché')) rules.add('rule-concession');
 if(keys.has('cui')) rules.add('rule-relative');
 if(/\b(stat[oaie])\b/.test(norm(text))&&parts.filter(p=>p.verbs.some(v=>v.group==='pastparticiple')).length>=2) rules.add('rule-passive');
 if(!rules.size) rules.add('lesson-11');
 const unique=new Map(); for(const p of parts) if(!p.known&&!unique.has(norm(p.lemma))) unique.set(norm(p.lemma),p);
 return {parts,rules:[...rules],newWords:[...unique.values()],hasExplicitSubject:parts.some(p=>p.role==='subject pronoun'),hasVerb:parts.some(p=>p.verbs.some(v=>v.person))};
}
export function emptyState(today=localDay()) { return {version:1,start:today,xp:0,days:{},reviews:{},completed:{},hiddenBookletIds:[],customCards:[],discovered:[],importedLessons:[],historyEntries:[],translations:[],drafts:{},goal:10}; }
const object = x => x && typeof x==='object'&&!Array.isArray(x);
export function validateState(s) {
 if(!object(s)||s.version!==1||(!/^\d{4}-\d{2}-\d{2}$/.test(s.start)||Number.isNaN(Date.parse(s.start+'T12:00:00Z')))||!Number.isFinite(s.xp)||s.xp<0) throw new Error('This is not a valid Italiano backup.');
 for(const key of ['days','reviews','completed','drafts']) if(!object(s[key])) throw new Error('The backup is missing '+key+'.');
 if(s.cardThemes!==undefined&&(!object(s.cardThemes)||!Object.values(s.cardThemes).every(t=>typeof t==='string'&&t.length<100)))throw new Error('Invalid card themes.');
 if(s.importedLessons===undefined)s.importedLessons=[];
 if(s.historyEntries===undefined)s.historyEntries=[];
 if(s.hiddenBookletIds===undefined)s.hiddenBookletIds=[];
 if(!Array.isArray(s.hiddenBookletIds)||s.hiddenBookletIds.length>2000||!s.hiddenBookletIds.every(id=>typeof id==='string'&&/^lesson-\d+[a-z]?$/.test(id))||new Set(s.hiddenBookletIds).size!==s.hiddenBookletIds.length)throw new Error('Invalid removed booklet entries.');
 for(const key of ['customCards','discovered','importedLessons','historyEntries','translations']) if(!Array.isArray(s[key])||s[key].length>20000) throw new Error('Invalid backup list: '+key);
 if(!Object.values(s.completed).every(v=>typeof v==='string')||!Object.values(s.drafts).every(v=>typeof v==='string')) throw new Error('Invalid lesson progress.');
 if(!Number.isFinite(s.goal)||s.goal<1||s.goal>120) throw new Error('Invalid daily goal.');
 for(const c of s.customCards) if(!object(c)||typeof c.id!=='string'||typeof c.it!=='string'||!c.it||!(typeof c.en==='string'||typeof c.fr==='string')||c.it.length>2000) throw new Error('Invalid learning card in backup.');
 for(const h of s.historyEntries){
  if(!object(h)||typeof h.id!=='string'||typeof h.name!=='string'||!h.name.trim()||typeof h.category!=='string'||typeof h.note!=='string'||!h.note.trim()||typeof h.sourceTitle!=='string'||typeof h.sourceUrl!=='string'||h.sourceUrl.length>2000)throw new Error('Invalid History of Italy entry.');
  let url;try{url=new URL(h.sourceUrl);}catch{throw new Error('History entries need a valid source link.');}
  if(url.protocol!=='https:')throw new Error('History entries need a secure HTTPS source link.');
  if(h.sources!==undefined&&(!Array.isArray(h.sources)||h.sources.length>20||!h.sources.every(source=>{try{return typeof source.title==='string'&&new URL(source.url).protocol==='https:';}catch{return false;}})))throw new Error('Invalid scholarly source link.');
 }
 for(const [k,v] of Object.entries(s.reviews)) if(!object(v)||!['due','interval','reps','lapses','last'].every(p=>Number.isFinite(v[p])&&v[p]>=0)) throw new Error('Invalid review schedule.');
 for(const v of Object.values(s.days)) if(!object(v)||!Number.isFinite(v.seconds)||v.seconds<0||!Array.isArray(v.awards)||!v.awards.every(x=>typeof x==='string')) throw new Error('Invalid study history.');
 for(const c of [...s.discovered,...s.importedLessons]) if(!object(c)||typeof c.id!=='string'||typeof c.title!=='string'||typeof c.body!=='string'||!Array.isArray(c.examples)||!c.examples.every(e=>typeof e.it==='string'&&typeof e.en==='string')) throw new Error('Invalid grammar lesson.');
 for(const l of [...s.discovered,...s.importedLessons]) {
  if(l.quiz&&(!object(l.quiz)||typeof l.quiz.question!=='string'||!Array.isArray(l.quiz.choices)||!l.quiz.choices.every(c=>typeof c==='string')||!Number.isInteger(l.quiz.answer)||l.quiz.answer<0||l.quiz.answer>=l.quiz.choices.length)) throw new Error('Invalid lesson quiz.');
  for(const key of ['sections','practice','references'])if(l[key]!==undefined&&(!Array.isArray(l[key])||!l[key].every(v=>object(v)&&Object.values(v).every(x=>typeof x==='string'))))throw new Error('Invalid lesson content.');
 }
 for(const t of s.translations) if(!object(t)||!['text','result','from','to','it'].every(k=>typeof t[k]==='string')||!['fr|it','it|fr','en|it','it|en'].includes(t.from+'|'+t.to)) throw new Error('Invalid translation history.');
 for(const t of s.translations) if(t.alternatives!==undefined&&(!Array.isArray(t.alternatives)||!t.alternatives.every(a=>typeof a==='string'))) throw new Error('Invalid translation alternatives.');
 return s;
}
