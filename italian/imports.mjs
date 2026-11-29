import {norm} from './core.mjs';
const header=s=>norm(s).normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]/g,'');
export const META_TITLE=/^(?:contents|table of contents|sommaire|how to use|introduction|italian at a glance|the italian verb system|put it all together|consolidated practice|learn beyond|recommended outside|a sustainable study|four.week study|study plan|listening habits|pronunciation and listening notes|answer key|corrig[eé]|answers)\b/i;
const lessonKey=s=>norm(s).replace(/^(?:(?:lesson|leçon|chapter|lezione)\s+)?\d+[.):]?\s*/, '');
export const FIELDS={cards:{it:['italian','italiano','italien','it','front','recto','word','vocabulary'],en:['english','englishtranslation','en','meaning','translation','back','verso','definition'],fr:['french','francais','francaisetraduction','fr','traduction'],pos:['pos','partofspeech','wordtype','nature'],kind:['type','kind'],level:['level','niveau']},lessons:{title:['title','titre','lesson','lecon','chapter'],body:['body','content','text','texte','explanation','explication','contenu','lessontext'],example_it:['exampleit','exampleitalian','exempleitalien','italianexample'],example_en:['exampleen','exampleenglish','exampletranslation','traductionexemple'],level:['level','niveau']}};
export function parseCSV(text,delimiter){
 text=text.replace(/^\uFEFF/,'');
 if(!delimiter){const first=text.split(/\r?\n/)[0];delimiter=[',',';','\t'].sort((a,b)=>outsideCount(first,b)-outsideCount(first,a))[0];}
 const rows=[];let row=[],field='',quoted=false,afterQuote=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'&&text[i+1]==='"'){field+='"';i++;}else if(c==='"'){quoted=false;afterQuote=true;}else field+=c;continue;}
  if(c==='"'&&!field.trim()&&!afterQuote){quoted=true;field='';}
  else if(c===delimiter){row.push(field.trim());field='';afterQuote=false;}
  else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field.trim());if(row.some(x=>x))rows.push(row);row=[];field='';afterQuote=false;}
  else if(afterQuote&&c.trim())throw new Error('Unexpected text after a quoted CSV field. Check the quote marks.');
  else field+=c;
 }
 if(quoted)throw new Error('A quoted CSV field was not closed.');
 row.push(field.trim());if(row.some(x=>x))rows.push(row);
 if(rows.length>5001)throw new Error('Please split this CSV into files of 5,000 rows or fewer.');
 return {rows,delimiter};
}
function outsideCount(text,char){let n=0,q=false;for(let i=0;i<text.length;i++){if(text[i]==='"')q=!q;else if(!q&&text[i]===char)n++;}return n;}
export function mapColumns(rows,type){const first=rows[0]||[],fields=FIELDS[type],map={};for(const [field,aliases] of Object.entries(fields))map[field]=first.findIndex(s=>aliases.includes(header(s)));const hasHeader=Object.values(map).some(n=>n>=0);if(!hasHeader){const required=type==='cards'?['it','en']:['title','body'];required.forEach((f,i)=>map[f]=i);}return {map,hasHeader};}
export function csvDrafts(rows,type,map,hasHeader,filename){return rows.slice(hasHeader?1:0).map((row,i)=>{
 const read=k=>map[k]>=0?(row[map[k]]||''):'';
 const common={level:read('level'),source:{file:filename,row:i+(hasHeader?2:1)},selected:true};
 if(type==='cards')return {...common,it:read('it'),en:read('en'),fr:read('fr'),pos:read('pos')||'other',kind:['sentence','phrase'].includes(read('kind'))?'sentence':'word'};
 const title=read('title');return {...common,title,body:read('body'),examples:read('example_it')?[{it:read('example_it'),en:read('example_en')}]:[],selected:!META_TITLE.test(lessonKey(title))};
});}
export function pdfLines(items,page){
 const lines=[];
 for(const item of items.filter(i=>typeof i.str==='string'&&i.str.trim())){
  const y=item.transform[5],x=item.transform[4];let line=lines.find(l=>Math.abs(l.y-y)<2.5);
  if(!line){line={y,page,items:[],size:0};lines.push(line);}line.items.push({text:item.str,x,width:item.width||0});line.size=Math.max(line.size,Math.abs(item.transform[3])||item.height||10);
 }
 return lines.sort((a,b)=>b.y-a.y).map(l=>{l.items.sort((a,b)=>a.x-b.x);let cells=[],cell='',end=-Infinity;for(const t of l.items){if(cell&&t.x-end>18){cells.push(cell);cell='';}cell+=(cell?' ':'')+t.text;end=t.x+t.width;}if(cell)cells.push(cell);return {text:cells.join('\t'),cells,size:l.size,page};});
}
export async function readPDF(file,onProgress=()=>{},signal,maxPages=150){
 const pdfjs=await import('./vendor/pdf.mjs');pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.mjs',import.meta.url).href;
 const task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,useSystemFonts:true});
 const cancel=()=>task.destroy();signal?.addEventListener('abort',cancel,{once:true});
 let pdf;
 try{
  pdf=await task.promise;if(pdf.numPages>maxPages)throw new Error(`Please split PDFs longer than ${maxPages} pages before importing.`);
  const lines=[];for(let n=1;n<=pdf.numPages;n++){if(signal?.aborted)throw new Error('Import cancelled.');onProgress(n,pdf.numPages);const p=await pdf.getPage(n),text=await p.getTextContent();lines.push(...pdfLines(text.items,n));p.cleanup();}
  if(lines.reduce((n,l)=>n+l.text.length,0)<40)throw new Error('This PDF has no readable text layer. Run OCR first, or use the CSV template; scanned images cannot be extracted here.');
  return lines;
 }catch(e){if(e.name==='PasswordException')throw new Error('This PDF is password-protected. Upload an unlocked copy.');throw e;}finally{signal?.removeEventListener('abort',cancel);await task.destroy();}
}
export function pdfCardDrafts(lines,filename,language='en'){
 const drafts=[];let section='other';
 const tabular=lines.some(l=>l.cells.length>=2&&/italian|italien|italiano/i.test(l.cells[0])&&/english|french|fran|translation|traduction|anglais/i.test(l.cells[1]));
 for(const line of lines){
  const text=line.text.trim();
  if(/^(Verbs|Nouns|Adjectives|Other|Connectors)/i.test(text)){section=/^Verbs/i.test(text)?'verb':/^Nouns/i.test(text)?'noun':/^Adjectives/i.test(text)?'adjective':'other';continue;}
  if(/^(Page\s+\d|Day\s+\d|#|Italian\s+English|Italian\s+French|English translation|Your answer|Suggested answers)/i.test(text)||/^\d+$/.test(text))continue;
  let cells=line.cells.filter(c=>c.trim());if(/^\d+[.)]?$/.test(cells[0]||''))cells=cells.slice(1);
  let pair=cells.length===2?cells:null;
  if(!pair&&tabular)continue;
  if(!pair){const parts=text.replace(/^[•\d]+[.)]?\s*/,'').split(/\s+[–—=]\s+|\s+-\s+/);if(parts.length===2)pair=parts;}
  if(!pair||!pair[0].trim()||!pair[1].trim())continue;
  if(/^(Italian|English|French|Italiano|Italian vocabulary|Grammar|Person|Infinitive|Verb)$/i.test(pair[0].trim())||/^(Italian Vocabulary|Italian A[12]|Page \d)/i.test(pair[0].trim())||/^Page \d/i.test(pair[1].trim()))continue;
  const it=pair[0].replace(/^(?:[•]\s*|\d+[.)]?\s+)/, '').trim(),gloss=pair[1].trim();if(it.length>500||gloss.length>1000)continue;
  drafts.push({it,[language]:gloss,pos:section,kind:/[.!?]$/.test(it)?'sentence':'word',source:{file:filename,page:line.page},selected:true});
 }
 return drafts;
}
export function pdfLessonDrafts(lines,filename){
 // Remove recurring running headers/footers, then infer chapter boundaries from
 // typography or explicit lesson/chapter labels. Everything remains editable.
 const counts=new Map();for(const l of lines){const k=norm(l.text);if(!counts.has(k))counts.set(k,new Set());counts.get(k).add(l.page);}
 const content=lines.filter(l=>!/^\s*(?:Page\s*)?\d+\s*$/i.test(l.text)&&!((counts.get(norm(l.text))?.size||0)>2));
 const sizes=content.flatMap(l=>Array(Math.min(50,l.text.length)).fill(Math.round(l.size)));sizes.sort((a,b)=>a-b);const bodySize=sizes[Math.floor(sizes.length/2)]||10;
 const chapterHeads=content.map((l,i)=>/^\s*\d{1,2}[.)]\s+\S/.test(l.text)&&l.size>=bodySize*1.18?i:-1).filter(i=>i>=0);
 const isHeading=l=>l.text.length<130&&(/^(?:lesson|leçon|lezione|chapter|capitolo|unit[àé]?)\s+\d+\b/i.test(l.text)||l.size>=bodySize*1.24);
 // Numbered booklet chapters are the lesson boundaries. Keep all the smaller
 // subheadings, examples and tables inside each chapter instead of splitting
 // them into short, incomplete pseudo-lessons.
 const heads=chapterHeads.length?chapterHeads:content.map((l,i)=>isHeading(l)?i:-1).filter(i=>i>=0);
 const starts=heads.length?heads:[0],drafts=[];
 for(let k=0;k<starts.length;k++){
  const chunk=content.slice(starts[k],starts[k+1]??content.length);if(!chunk.length)continue;
  const title=chunk[0].text.replace(/\t/g,' ').replace(/^\s*\d{1,2}[.)]\s*/,'').trim();const body=(heads.length?chunk.slice(1):chunk).map(l=>l.text.replace(/\t/g,'   ')).join('\n').trim();
  if(body.length<40)continue;
  drafts.push({title:heads.length?title:filename.replace(/\.pdf$/i,''),body,examples:[],source:{file:filename,page:chunk[0].page,endPage:chunk.at(-1).page},selected:!META_TITLE.test(title),level:''});
 }
 return drafts;
}
export function assessDrafts(drafts,type,existing){
 const seen=new Set(existing.map(x=>type==='cards'?norm(x.it):lessonKey(x.title)));
 return drafts.map((d,i)=>{
  const key=type==='cards'?norm(d.it):lessonKey(d.title);let error='';
  if(type==='cards'){if(!key||!(d.en?.trim()||d.fr?.trim()))error='Italian and a translation are required.';else if(d.it.length>2000||(d.en||d.fr||'').length>5000)error='This card is too long.';}
  else if(!key||!d.body||d.body.trim().length<40)error='A title and at least 40 characters of lesson content are required.';
  else if(META_TITLE.test(key))error='This is introductory or study-advice material, not a lesson.';
  else if(d.title.length>200||d.body.length>60000)error='Split this lesson into shorter sections (60,000 characters maximum).';
  const duplicate=!!key&&seen.has(key);if(!error&&d.selected&&!duplicate)seen.add(key);
  return {draft:d,index:i,error,duplicate,eligible:!error&&!duplicate&&!!d.selected};
 });
}
export function materialize(drafts,type){return drafts.map(d=>type==='cards'?{id:crypto.randomUUID(),it:d.it.trim(),en:d.en?.trim()||'',fr:d.fr?.trim()||'',pos:d.pos||'other',kind:d.kind||'word',level:d.level||'Imported',sources:[d.source]}:{id:'import-'+crypto.randomUUID(),title:d.title.trim(),body:d.body.trim(),examples:d.examples||[],level:d.level||'Imported',source:d.source,kind:'imported'});}
