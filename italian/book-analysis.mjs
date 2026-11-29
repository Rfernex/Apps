import {norm,analyzeItalian} from './core.mjs';

// Function words make noisy flashcards and contribute little to a subject-
// specific reading list. Compare apostrophe variants in one normalized form.
const BOOK_GRAMMAR_WORDS = new Set(`
a ad al allo all alla alle ai agli agli all' all'anno all'acqua all'am all'
anche ancora che chi ci cio cioe come con cui da dal dallo dall dalla dalle dai
dagli dall' de del dello dell della delle dei degli dell' di e ed fra fra il lo
l' la i gli le in nel nello nell nella nelle nei negli nell' io tu lui lei noi
voi loro mi ti si ci vi ne non no o od per piu poi quando quanto quanta quanti
quante quale quali quali quale quale cosa se senza sopra sotto su sul sullo sulla
sulle sui sugli sull' tra un uno una un' il è era ero eri erano siamo sono sei
ha hanno ho hai abbiamo avete che questo questa questi queste quello quella quelli
quelle cui dove chi quale quali chiunque qualcuno nessuno nulla niente tutto tutta
tutti tutte ogni qualche alcuni alcune altro altra altri altre stesso stessa stessi
stesse
`.trim().split(/\s+/).map(x=>norm(x).replace(/[’']/g,'')));

export function isBookGrammarWord(value){
  const key=norm(value).replace(/[’']/g,'');
  return !key||BOOK_GRAMMAR_WORDS.has(key);
}

// PDF line wrapping can split a complete word as "riform-" / "a". Rejoin
// only explicit end-of-line hyphenation before a lowercase continuation.
export function reconstructBookText(lines){
  return lines.map(line=>String(line.text||'')).join('\n')
    .replace(/([\p{L}])[-\u00ad][ \t]*\n[ \t]*(?=\p{Ll})/gu,'$1');
}

const cap=/[\p{Lu}][\p{Ll}]+(?:['’][\p{Lu}]?[\p{Ll}]+)?/gu;
const particles=new Set(['di','de','del','della','dello','dei','degli','delle','da','dal','dalla','delle','la','le','il','lo','al']);
const sentenceStarters=new Set(`il la lo i gli le un uno una l'questo questa questi queste quello quella quelli quelle che chi come quando dove quanto non nessuno niente nulla tutto tutta tutti tutte molti molte molto molta pochi poche poco poca alcuni alcune ogni ma e poi quindi inoltre tuttavia durante dopo prima mentre se per da di in ad alla alle agli ai sono era erano è ha hanno ho abbiamo hanno aveva avevano può possono deve devono viene vengono nacque avvenne iniziò terminò descrive racconta secondo si chiamava si trova si dice` .split(/\s+/).map(x=>x.toLocaleLowerCase('it')));
const likelyNameContext=/\b(re|regina|imperatore|imperatrice|papa|cardinale|generale|conte|contessa|duca|duchessa|repubblica|regno|impero|riforma|trattato|battaglia|assedio|rivoluzione|congresso|comune|dinastia|città|regione|provincia|isola|fiume|monti|guerra)\s+$/iu;

// Conservative review candidates: proper-case items occurring inside a
// sentence or after a historical descriptor/preposition. Sentence-initial
// capitals are ignored, and nothing is automatically written to History.
export function extractBookHistoryCandidates(lines){
  const found=new Map();
  for(const line of lines){
    const text=String(line.text||'');
    const matches=[...text.matchAll(cap)];
    for(let i=0;i<matches.length;i++){
      const first=matches[i],prefix=text.slice(0,first.index),before=prefix.trimEnd();
      const sentenceStart=!before||/[.!?…:]\s*$/.test(prefix);
      const next=matches[i+1],nextGap=next?text.slice(first.index+first[0].length,next.index).trim().toLocaleLowerCase('it'):'';
      const multiword=!!next&&(!nextGap||particles.has(nextGap));
      const eligible=!sentenceStart||(!sentenceStarters.has(first[0].toLocaleLowerCase('it'))&&(likelyNameContext.test(before)||multiword||first[0].length>3));
      if(!eligible)continue;
      let end=first.index+first[0].length,name=first[0],last=i;
      while(last+1<matches.length&&last< i+3){
        const next=matches[last+1],gap=text.slice(end,next.index),cleanGap=gap.trim().toLocaleLowerCase('it');
        if(!/^\s+$/.test(gap)&&!(particles.has(cleanGap)&&/^\s+[\p{L}’']+\s+$/u.test(gap)))break;
        if(cleanGap&&!particles.has(cleanGap))break;
        name=text.slice(first.index,next.index+next[0].length).trim();end=next.index+next[0].length;last++;
      }
      name=name.replace(/[.,;:]+$/,'').trim();
      if(name.length<3||name.split(/\s+/).length>4)continue;
      // Require either a multiword proper name or a likely place/person marker
      // for one-word candidates, reducing sentence-case false positives.
      if(name===first[0]&&!likelyNameContext.test(before)&&!/(?:^|\s)(?:a|ad|da|dal|dalla|di|in|nel|sul|verso|contro|secondo)$/iu.test(before))continue;
      const key=norm(name);if(!key)continue;
      const sentence=text.slice(Math.max(0,text.lastIndexOf('.',first.index)+1),Math.min(text.length,(()=>{const p=text.slice(end);const n=p.search(/[.!?]/);return n<0?text.length:end+n+1;})())).trim();
      const item=found.get(key)||{name,context:sentence.slice(0,320),page:line.page||null,count:0,note:'',sourceTitle:'',sourceUrl:'',category:'Person / place / historical topic',selected:false};
      item.count++;found.set(key,item);
      if(last>i)i=last;
    }
    for(const match of text.matchAll(/\b(?:[4-9]\d{2}|1\d{3})\b/g)){
      const name=match[0],key=name,sentenceStart=Math.max(0,text.lastIndexOf('.',match.index)+1),tail=text.slice(match.index),end=tail.search(/[.!?]/),context=text.slice(sentenceStart,end<0?text.length:match.index+end+1).trim();
      const item=found.get(key)||{name,context:context.slice(0,320),page:line.page||null,count:0,note:'',sourceTitle:'',sourceUrl:'',category:'Historical term or data',selected:false};
      item.count++;found.set(key,item);
    }
  }
  return [...found.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'it'));
}

export function buildBookCandidates({lines,cards,index,dictionary,analyze,includeHistory=true}){
  const text=reconstructBookText(lines);
  if(text.length>2_000_000)throw new Error('Please split chapters longer than 2 million characters.');
  const history=includeHistory?extractBookHistoryCandidates(lines):[],historyWords=new Set(history.flatMap(h=>[h.name,...h.name.split(/\s+/)]).map(norm));
  const sourceCounts=new Map(),sourceForms=new Map(),lowercase=new Set(),capitalized=new Set();
  for(const m of text.matchAll(/[\p{L}]+(?:[’'][\p{L}]+)?/gu)){
    const k=norm(m[0]);sourceCounts.set(k,(sourceCounts.get(k)||0)+1);sourceForms.set(k,m[0]);
    if(/^\p{Lu}/u.test(m[0]))capitalized.add(k);else lowercase.add(k);
  }
  // Look up each complete source token once, rather than repeatedly scanning
  // the full book with a regular expression for every occurrence.
  const result=analyze([...sourceForms.values()].join(' '),cards,index),counts=new Map(),sentences=text.match(/[^.!?\n]+[.!?]?/g)||[text];
  // Index source context once. Searching every sentence and source line for
  // every unique word made large chapters quadratic and could freeze a phone.
  const contextByToken=new Map(),pageByToken=new Map(),wordPattern=/[\p{L}]+(?:[’'][\p{L}]+)?/gu;
  for(const line of lines){
    for(const match of String(line.text||'').matchAll(wordPattern)){
      const key=norm(match[0]);if(!pageByToken.has(key))pageByToken.set(key,line.page||null);
    }
  }
  for(const sentence of sentences){
    for(const match of sentence.matchAll(wordPattern)){
      const key=norm(match[0]);if(!contextByToken.has(key))contextByToken.set(key,sentence.trim().slice(0,240));
    }
  }
  const analyzed=new Set();
  for(const part of result.parts){
    const token=norm(part.token),lemma=norm(part.lemma);
    if(analyzed.has(token))continue;analyzed.add(token);
    const wholeSourceWord=sourceCounts.has(token);
    if(!wholeSourceWord||(!includeHistory&&capitalized.has(token)&&!lowercase.has(token))||historyWords.has(token)||historyWords.has(lemma)||part.known||!part.lemma||isBookGrammarWord(part.lemma)||!/^\p{L}{3,}(?:[’'][\p{L}]{2,})?$/u.test(part.lemma))continue;
    const entry=counts.get(lemma)||{it:part.lemma,gloss:part.meaning||dictionary[part.lemma]?.definitions?.[0]||'',pos:/verb/i.test(part.role)?'verb':/noun/i.test(part.role)?'noun':/adjective/i.test(part.role)?'adjective':'other',count:0,token:part.token};
    entry.count+=sourceCounts.get(token)||1;counts.set(lemma,entry);
  }
  const existing=new Set(cards.map(c=>norm(c.it)));
  const words=[...counts.values()].filter(d=>!existing.has(norm(d.it))).sort((a,b)=>b.count-a.count||a.it.localeCompare(b.it,'it')).slice(0,4000).map(d=>{
    const token=norm(d.token);
    return {...d,glossLanguage:'en',originalGloss:d.gloss,originalGlossLanguage:'en',context:contextByToken.get(token)||'',page:pageByToken.get(token)||null,selected:d.count>1,machine:false};
  });
  return {words,history};
}

export async function analyzeBookOffThread(data,signal){
 if(typeof Worker==='function'&&globalThis.location?.protocol!=='file:')return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./book-worker.mjs',import.meta.url),{type:'module'});
  const close=()=>{worker.terminate();signal?.removeEventListener('abort',abort);};
  const abort=()=>{close();reject(Error('Import cancelled.'));};
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted){abort();return;}
  worker.onmessage=e=>{close();e.data.error?reject(Error(e.data.error)):resolve(e.data.result);};
  worker.onerror=()=>{close();reject(Error('Book analysis failed. Try a smaller PDF or TXT file.'));};worker.postMessage(data);
 });
 // Small batches keep direct-file previews responsive too.
 const words=new Map();
 for(let i=0;i<data.lines.length;i+=150){
  if(signal?.aborted)throw Error('Import cancelled.');
  const result=buildBookCandidates({...data,analyze:analyzeItalian,lines:data.lines.slice(i,i+150),includeHistory:false});
  for(const word of result.words){const old=words.get(word.it);if(old){old.count+=word.count;old.selected=old.count>1;}else words.set(word.it,word);}
  await new Promise(resolve=>setTimeout(resolve,0));
 }
 return{words:[...words.values()].sort((a,b)=>b.count-a.count).slice(0,4000),history:[]};
}
