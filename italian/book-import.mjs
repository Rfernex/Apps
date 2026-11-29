import {esc} from './core.mjs';
import {readPDF} from './imports.mjs';

export function openBookImporter({analyze,translate,onCommit,onDone,existing}){
 const dialog=document.querySelector('#settings-dialog'),root=document.querySelector('#settings-body');
 let file=null,lines=[],drafts=[],book='',collectionId=crypto.randomUUID(),language='en',busy=false,translating=false,error='',status='',page=0,alive=true,controller=null;
 const DRAFT_KEY='italiano.book-import-draft.v1';
 try{const saved=JSON.parse(localStorage.getItem(DRAFT_KEY)||'null');if(saved?.drafts?.length){({drafts,book,collectionId,language}=saved);file={name:saved.filename};status='Unfinished import restored. Continue finding missing meanings.';}}catch{}
 function persist(){try{if(drafts.length)localStorage.setItem(DRAFT_KEY,JSON.stringify({drafts,book,collectionId,language,filename:file?.name||book}));}catch{error='Could not save this draft: browser storage is full. Keep this window open until you add your cards.';}}
 const pageSize=35,$=s=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)];
 const close=()=>{persist();alive=false;controller?.abort();dialog.close();};
 dialog.classList.add('import-dialog','book-import-dialog');
 dialog.addEventListener('cancel',()=>{persist();alive=false;controller?.abort();},{once:true});
 dialog.addEventListener('close',()=>{alive=false;controller?.abort();dialog.classList.remove('import-dialog','book-import-dialog');},{once:true});
 function key(value){return String(value||'').normalize('NFKC').toLocaleLowerCase('it').replace(/[’‘]/g,"'").trim();}
 function needsMeaning(d){return !d.gloss.trim()||d.glossLanguage!==language;}
 function validSource(value){try{return new URL(value).protocol==='https:';}catch{return false;}}
 function render(){
  persist();
  const seen=new Set(existing().map(x=>key(x.it)));
  const available=drafts.filter(d=>d.selected&&!seen.has(key(d.it))&&d.gloss.trim()&&d.glossLanguage===language).length;
  const untranslated=drafts.filter(needsMeaning).length;
  const selectedUntranslated=drafts.filter(d=>d.selected&&needsMeaning(d)).length;
  const displayed=drafts.slice(page*pageSize,(page+1)*pageSize);
  root.innerHTML=`<div class="row between"><div><span class="eyebrow">PERSONAL READING</span><h2>Build your book library.</h2></div><button class="btn outline small" id="close-book-import">Close</button></div>
   <p class="small muted">Upload an Italian chapter as a text PDF or TXT file. The book stays on your device. Only individual vocabulary lookups go to the free translation service. Complete words go into a collection for this book. Names are excluded; look them up separately in History of Italy when you need them.</p>
   <div class="book-import-fields"><label>Book or chapter name<input id="book-name" maxlength="100" placeholder="e.g. The Medici · Chapter 1" value="${esc(book)}"></label><label>Card meanings<select id="book-language" ${translating?'disabled':''}><option value="en" ${language==='en'?'selected':''}>English</option><option value="fr" ${language==='fr'?'selected':''}>French</option></select></label></div>
   <label class="import-drop" id="book-drop">${file?esc(file.name):'Drop a text PDF or TXT file here, or tap to choose'}<input type="file" id="book-file" accept=".pdf,.txt,application/pdf,text/plain" ${busy||translating?'disabled':''}><span class="small muted">PDF with selectable text or TXT · up to 20 MB · 500 PDF pages</span></label>
   ${busy?`<p class="feedback" role="status">${esc(status||'Reading your chapter…')}</p>`:''}${error?`<p class="feedback error" role="alert">${esc(error)}</p>`:''}${status&&!busy&&!drafts.length?`<p class="feedback" role="status">${esc(status)}</p>`:''}
   ${drafts.length?`<div class="book-draft-summary"><strong>${drafts.length} vocabulary candidates</strong><span>${available} cards ready · ${untranslated} need a meaning</span><span>${existing().length} existing cards checked; grammar-only words and likely names are excluded</span></div>
    ${selectedUntranslated?`<div class="row between book-translate-row"><p class="small muted">${selectedUntranslated} selected meanings need checking or translation. Check the results against the book context.</p><button class="btn outline small" id="translate-book-words" ${translating||busy?'disabled':''}>${translating?'Looking up…':'Find missing meanings · '+selectedUntranslated}</button></div>`:''}
    ${drafts.length?`<div class="row between" style="margin:14px 0"><span class="small muted">Vocabulary candidates · one-off terms start unchecked for spelling review</span><div class="row"><button class="text-link" id="select-book-all">Select repeated terms</button><button class="text-link" id="select-book-none">Clear selection</button></div></div>
    <div class="book-word-list">${displayed.map((d,i)=>{const n=page*pageSize+i,duplicate=seen.has(key(d.it));return `<article class="book-word-row ${duplicate?'is-known':''}"><label class="book-word-check"><input data-book-selected="${n}" type="checkbox" ${d.selected&&!duplicate?'checked':''} ${duplicate?'disabled':''}><span>${duplicate?'Already have it':`Seen ${d.count}×`}</span></label><div><strong>${esc(d.it)}</strong><small>${esc(d.context||'From your chapter')}${d.page?` · p. ${d.page}`:''}${d.reviewRequired?' · Check this translation':''}${d.count===1?' · Review this one-off spelling':''}</small></div><label class="book-word-gloss"><span>${language==='en'?'English':'French'} meaning</span><input data-book-gloss="${n}" value="${esc(d.gloss)}" placeholder="Add or correct a meaning" maxlength="300"></label></article>`;}).join('')}</div>
    <div class="row between"><button class="btn outline small" id="book-prev" ${page===0?'disabled':''}>Previous</button><span class="small muted">${page*pageSize+1}–${Math.min(drafts.length,(page+1)*pageSize)} of ${drafts.length}</span><button class="btn outline small" id="book-next" ${(page+1)*pageSize>=drafts.length?'disabled':''}>Next</button></div>`:''}
    <div class="import-actions"><span class="small" role="status">${available} cards ready</span><button class="btn" id="save-book-cards" disabled>Add selected items to your library</button></div>${status&&!busy?`<p class="small muted">${esc(status)}</p>`:''}`:''}`;
  $('#close-book-import').onclick=close;
  $('#book-name').oninput=e=>{book=e.target.value;persist();};
  $('#book-language').onchange=e=>{language=e.target.value;for(const d of drafts)if(d.originalGloss&&language===d.originalGlossLanguage){d.gloss=d.originalGloss;d.glossLanguage=language;d.machine=false;}render();};
  $('#book-file').onchange=e=>{if(e.target.files[0])load(e.target.files[0]);};
  const drop=$('#book-drop');drop.ondragover=e=>{e.preventDefault();drop.classList.add('drag-over');};drop.ondragleave=()=>drop.classList.remove('drag-over');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('drag-over');if(!busy&&e.dataTransfer.files[0])load(e.dataTransfer.files[0]);};
  $$('[data-book-selected]').forEach(el=>el.onchange=()=>{drafts[+el.dataset.bookSelected].selected=el.checked;persist();updateCommit();});
  $$('[data-book-gloss]').forEach(el=>el.oninput=()=>{const d=drafts[+el.dataset.bookGloss];d.gloss=el.value;d.glossLanguage=language;if(d.originalGlossLanguage===language)d.originalGloss=el.value;persist();updateCommit();});
  if($('#select-book-all'))$('#select-book-all').onclick=()=>{drafts.forEach(d=>{if(!seen.has(key(d.it))&&d.count>1)d.selected=true;});render();};
  if($('#select-book-none'))$('#select-book-none').onclick=()=>{drafts.forEach(d=>d.selected=false);render();};
  if($('#book-prev'))$('#book-prev').onclick=()=>{page=Math.max(0,page-1);render();};
  if($('#book-next'))$('#book-next').onclick=()=>{page=Math.min(Math.ceil(drafts.length/pageSize)-1,page+1);render();};
  if($('#translate-book-words'))$('#translate-book-words').onclick=fillMeanings;
  if($('#save-book-cards'))$('#save-book-cards').onclick=commit;
  updateCommit();
  function updateCommit(){
   const btn=$('#save-book-cards');if(!btn)return;
   const words=drafts.filter(d=>d.selected&&!seen.has(key(d.it))&&d.gloss.trim()&&d.glossLanguage===language).length;
   btn.disabled=!words||busy||translating;btn.textContent=`Add ${words} vocabulary cards`;
   const note=$('.import-actions [role="status"]');if(note)note.textContent=`${words} cards ready`;

  }
 }
 async function load(next){
  if(busy||translating)return;localStorage.removeItem(DRAFT_KEY);file=next;lines=[];drafts=[];error='';status='';page=0;book=book||file.name.replace(/\.(pdf|txt)$/i,'');
  if(file.size>20*1024*1024){error='Choose a file smaller than 20 MB.';render();return;}
  busy=true;controller=new AbortController();render();
  try{
   if(/\.pdf$/i.test(file.name)||file.type==='application/pdf')lines=await readPDF(file,(n,total)=>{status=`Reading page ${n} of ${total}…`;const p=$('[role="status"]');if(p)p.textContent=status;},controller.signal,500);
   else if(/\.txt$/i.test(file.name)||file.type==='text/plain'){const text=await file.text();if(text.length>2_000_000)throw new Error('Please split text files longer than 2 million characters.');lines=text.split(/\n+/).map((text,i)=>({text,page:0,line:i+1}));if(text.trim().length<30)throw new Error('This text file is empty or too short to analyse.');}
   else throw new Error('Choose a text PDF or TXT file.');
   if(!book.trim())throw new Error('Enter a name for this book or chapter.');
   status='Finding complete vocabulary words…';const progress=$('[role="status"]');if(progress)progress.textContent=status;const result=await analyze(lines,book.trim(),language,controller.signal);if(!alive||controller.signal.aborted)return;drafts=result.words||[];
   if(!drafts.length)status='No complete new vocabulary was found.';
  }catch(e){if(!controller.signal.aborted)error=e.message||'This file could not be read.';}
  finally{busy=false;if(dialog.open&&alive)render();}
 }
 async function fillMeanings(){
  if(translating||busy)return;
  translating=true;error='';let count=0,failed=0,stopped='';
  const target=language,seen=new Set(existing().map(x=>key(x.it))),candidates=drafts.filter(d=>d.selected&&!seen.has(key(d.it))&&needsMeaning(d));
  status=`Looking up ${candidates.length} missing meanings…`;render();
  try{
   for(let i=0;i<candidates.length&&alive;i++){
    const d=candidates[i];if(!d.selected||!needsMeaning(d))continue;
    const source=d.originalGloss||d.gloss||d.it,from=d.originalGloss?d.originalGlossLanguage:d.gloss.trim()?d.glossLanguage:'it';
    for(let attempt=0;attempt<3&&alive;attempt++){
     try{
      const result=await translate(source,from,target);
      if(!alive)break;
      const text=typeof result==='string'?result:result.text;
      if(!text?.trim())throw new Error('Empty translation.');
      // Do not overwrite a meaning edited while its request was in flight.
      if(needsMeaning(d)){d.gloss=text;d.reviewRequired=!!result.reviewRequired;d.glossLanguage=target;d.machine=true;count++;}
      persist();break;
     }catch(e){
      if(/quota|daily|allowance|limit|429|offline/i.test(e.message)){stopped=e.message;break;}
      if(attempt===2){failed++;break;}
      status=`Retrying “${d.it}” (${attempt+1}/2)…`;if(alive)render();
      await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)));
     }
    }
    if(stopped)break;
    status=`Checked ${i+1} of ${candidates.length} · ${count} meanings found${failed?` · ${failed} to retry`:''}`;
    if(alive)render();await new Promise(resolve=>setTimeout(resolve,350));
   }
  }finally{
   translating=false;
   status=stopped?`${count} meanings found. ${stopped} Your draft is saved; reopen Import book and resume later.`:`${count} meanings found.${failed?` ${failed} lookups failed; use Find missing meanings to retry them.`:''} Your draft is saved. Check meanings against the chapter context.`;
   if(alive){persist();if(dialog.open)render();}
  }
 }
 function commit(){
  if(!book.trim()){error='Enter a name for this book or chapter.';render();return;}
  const seen=new Set(existing().map(x=>key(x.it)));
  const entries=drafts.filter(d=>d.selected&&!seen.has(key(d.it))&&d.gloss.trim()&&d.glossLanguage===language).map(d=>({id:crypto.randomUUID(),it:d.it,en:language==='en'?d.gloss:'',fr:language==='fr'?d.gloss:'',kind:'word',pos:d.pos||'other',level:'Book vocabulary',collection:book.trim(),collectionId,bookContext:d.context,context:d.context,machine:!!d.machine,sources:[{file:file.name,...(d.page?{page:d.page}:{})}]}));
  if(!entries.length){error='Select at least one vocabulary card with a meaning.';render();return;}
  try{if(onCommit(entries,[],book.trim())===false){error='The browser could not save these cards. Export a backup and free some storage.';render();return;}onDone(entries.length,0,book.trim(),collectionId);const added=new Set(entries.map(d=>key(d.it)));drafts=drafts.filter(d=>!added.has(key(d.it)));if(!drafts.length)localStorage.removeItem(DRAFT_KEY);close();}catch(e){error=e.message||'The cards could not be saved.';render();}

 }
 render();if(!dialog.open)dialog.showModal();
}
