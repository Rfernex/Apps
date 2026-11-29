import {choosePdfTitle,makeSummary} from './core.mjs';
const tidy=s=>String(s||'').replace(/\s+/g,' ').trim();
const meta=/^(?:(?:book |front|back|half |dedication |title |copyright )?(?:cover|title|copyright|dedication|page)|(?:table of )?contents|indice|sommario|notes on contributors|about the |acknowledg|list of |illustrations|contributors|abbreviations|bibliography|references|index|figures|tables|credits|picture credits|map list|preface|foreword|publisher|maps|map:|praise|series |terms,|notation:|preliminary notes|a note)/i;
const numbered=/^(?:(?:chapter|capitolo|chapitre|cap\.)\s+\S+|\d{1,2}(?!\d|\.\d)[ .:–—-]+\D)/i;
const usefulTitle=t=>/[\p{L}]{2,}/u.test(t)&&!meta.test(t)&&!/^untitled|^(?:snag|scan)[ -]?\d|^s\d+$|\.(jpg|png|tif|tex)$/i.test(t);
export function boundaries(entries,pageCount,method='PDF bookmarks'){
 const raw=entries.map(x=>({...x,title:tidy(x.title).replace(/\0/g,'').replace(/<[^>]+>/g,'').replace(/^\d+\.\d+_pp_[\divx]+_[\divx]+_/i,'').replace(/_/g,' ')}));
 let blocked=null;
 const ordered=raw.filter(x=>{const level=x.level||0;if(blocked!==null&&level<=blocked)blocked=null;if(/^(chapter abstracts|bibliography|references|index|notes$)/i.test(x.title)){blocked=level;return false;}return blocked===null&&usefulTitle(x.title)&&Number.isInteger(x.startPage)&&x.startPage>0&&x.startPage<=pageCount;}).sort((a,b)=>a.startPage-b.startPage||(a.level||0)-(b.level||0));
 let candidates=ordered;
 if(method==='PDF bookmarks'){
  const explicit=ordered.filter(x=>!/^chapter abstracts/i.test(x.title)&&/^(chapter|capitolo|chapitre)\s+(?:\d+|[IVXLCDM]+|[a-z]+)(?:[ .:–—-]|$)/i.test(x.title)),numberedItems=ordered.filter(x=>numbered.test(x.title)&&!/^chapter abstracts/i.test(x.title));
  if(explicit.length>=2)candidates=explicit;else if(numberedItems.length>=2)candidates=numberedItems;
  else{const nonparts=ordered.filter(x=>! /^(part|book)\s|^[IVXLCDM]+\s/i.test(x.title)),levels=[...new Set(nonparts.map(x=>x.level||0))].sort((a,b)=>a-b);candidates=[];for(const level of levels){const same=nonparts.filter(x=>(x.level||0)===level);if(same.length>=3){candidates=same;break;}}}
 }
 const seen=new Set();candidates=candidates.filter(c=>{if(seen.has(c.startPage))return false;seen.add(c.startPage);return true;});
 const last=candidates.at(-1),back=raw.filter(x=>/^(chapter abstracts|bibliography|references|index|notes$)/i.test(x.title)&&x.startPage>last?.startPage&&(x.level||0)<=(last.level||0)).sort((a,b)=>a.startPage-b.startPage)[0]?.startPage||pageCount+1;
 return candidates.map((x,i)=>({id:`pdf-${x.startPage}`,title:x.title,startPage:x.startPage,endPage:(candidates[i+1]?.startPage||back)-1,method,needsReview:method!=='PDF bookmarks'}));
}
export function pdfLines(items){
 const lines=[];
 for(const item of items){if(!item.str?.trim())continue;const y=Math.round(item.transform?.[5]||0),size=Math.abs(item.height||item.transform?.[3]||10),last=lines.at(-1);
  if(last&&Math.abs(last.y-y)<3){last.text+=' '+item.str;last.size=Math.max(last.size,size);}else lines.push({text:item.str,y,size});
 }return lines.map(x=>({...x,text:tidy(x.text)}));
}
export function headingCandidates(pages){
 const median=xs=>{const sorted=[...xs].sort((a,b)=>a-b);return sorted[Math.floor(sorted.length/2)]||12;},body=median(pages.flatMap(p=>p.lines.filter(l=>l.text.length>40).map(l=>l.size))),matches=[];
 for(const {number,lines,height=800} of pages){
  if(lines.slice(0,12).some(l=>/^(?:table of )?contents$/i.test(l.text)))continue;
  for(let i=0;i<lines.length;i++){
   const line=lines[i];let title=line.text;
   if(line.y<height*.3||line.y>height*.955)continue;
   const pure=/^(?:(?:chapter|capitolo|chapitre)\s+)?(?:\d{1,2}|[IVXLCDM]+|ONE|TWO|THREE|FOUR|FIVE|SIX|SEVEN|EIGHT|NINE|TEN|ELEVEN|TWELVE)$/i.test(title),explicit=/^(CHAPTER|CAPITOLO|CHAPITRE)\s/.test(title);
   if(!((line.size>=body*1.24&&(pure||numbered.test(title)))||(explicit&&pure)))continue;
   if(pure){const following=[];for(const next of lines.slice(i+1,i+5)){const words=next.text.split(/\s+/),caps=words.filter(w=>/^\p{Lu}/u.test(w)).length/words.length;if(next.y>line.y||line.y-next.y>140||next.text.length>100||(next.size<body*1.13&&caps<.55))break;following.push(next.text);if(following.join(' ').length>100)break;}if(!following.length)continue;title+=' '+following.join(' ');}
   if(title.length>175||!usefulTitle(title)||/\.{3}|chapter\s+\d+[),]|\b(that|therefore|discussed|shown|mentioned)\b/i.test(title))continue;
   matches.push({title,startPage:number,level:0});
  }
 }
 const counts=new Map();for(const c of matches)counts.set(c.title,(counts.get(c.title)||0)+1);
 return matches.filter(c=>counts.get(c.title)<=2);
}
export function contentsCandidates(pages,labels=[]){
 const entries=[];
 for(const page of pages.slice(0,40)){
  if(!page.lines.slice(0,12).some(l=>/^(contents|table of contents|indice|sommario)$/i.test(l.text)))continue;
  for(const l of page.lines){const m=l.text.match(/^(.{4,160}?)\s*(?:\.{2,}|\s)\s*(\d{1,4})$/);if(!m)continue;const title=m[1].replace(/\.+$/,'').trim(),printed=m[2];if(!numbered.test(title)||!usefulTitle(title))continue;
   let index=labels.indexOf(printed);if(index<0)index=pages.findIndex(p=>p.number>page.number&&p.lines.slice(0,12).some(x=>tidy(x.text).toLowerCase()===title.toLowerCase()));
   if(index>=page.number)entries.push({title,startPage:index+1,level:0});
  }
 }return entries;
}
async function pdfDocument(file){
  const pdfjs=await import('../italian/vendor/pdf.mjs');pdfjs.GlobalWorkerOptions.workerSrc=new URL('../italian/vendor/pdf.worker.mjs',import.meta.url).href;
  return pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
}
const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
export async function inspectPdf(file,{fallback='',onProgress=()=>{},signal}={}){
  const doc=await pdfDocument(file);
  try{
    const metadata=await doc.getMetadata().catch(()=>({})),entries=[];
    async function walk(nodes,level=0){for(const n of nodes||[]){let dest=n.dest;if(typeof dest==='string')dest=await doc.getDestination(dest);if(Array.isArray(dest)){let p=dest[0];try{p=Number.isInteger(p)?p:await doc.getPageIndex(p);entries.push({title:n.title,startPage:p+1,level});}catch{}}await walk(n.items,level+1);}}
    await walk(await doc.getOutline());let outline=boundaries(entries,doc.numPages),pages=[],cover='';
    const limit=outline.length?Math.min(6,doc.numPages):doc.numPages;
    for(let n=1;n<=limit;n++){
      if(signal?.aborted)throw Error('Book inspection cancelled.');
      onProgress(`Inspecting PDF page ${n} of ${limit}…`);
      const page=await doc.getPage(n),content=await page.getTextContent(),lines=pdfLines(content.items),height=page.view[3]-page.view[1];
      pages.push({number:n,lines:lines.slice(0,70),height});
      if(n<=6&&!cover){const useful=lines.filter(l=>l.text.length>3&&!/copyright|all rights|press|publisher|isbn|www\.|https?:|working paper series/i.test(l.text));const max=Math.max(0,...useful.map(l=>l.size));const titleLines=useful.filter(l=>l.size>=max*.83&&l.size>=14).slice(0,5);if(titleLines.length)cover=titleLines.map(l=>l.text).join(' ');}
      page.cleanup();if(n%4===0)await pause();
    }
    if(!outline.length){outline=boundaries(contentsCandidates(pages,await doc.getPageLabels()||[]),doc.numPages,'Printed contents');if(outline.length<2)outline=boundaries(headingCandidates(pages),doc.numPages,'Detected headings');}
    return{...choosePdfTitle({metadata:metadata.info?.Title,cover,fallback,filename:file.name}),outline,pageCount:doc.numPages,type:'pdf',detection:outline.length?outline[0].method:'No reliable chapter boundaries found'};
  }finally{await doc.destroy();}
}
export async function summarizePdf(file,chapter,onProgress=()=>{},includeText=false){
  const doc=await pdfDocument(file);
  try{
    if(!Number.isInteger(chapter.startPage)||chapter.startPage<1||chapter.endPage<chapter.startPage||chapter.endPage>doc.numPages)throw Error('Check the chapter boundaries against this PDF.');
    const excerpts=[],preview=[],sourcePages=[];
    for(let n=chapter.startPage;n<=chapter.endPage;n++){
      onProgress(`Reading chapter page ${n} of ${chapter.endPage}…`);const p=await doc.getPage(n),content=await p.getTextContent(),text=pdfLines(content.items).map(x=>x.text).join(' ').replace(/([\p{L}])-\s+(?=\p{Ll})/gu,'$1');
      if(text.trim().length>40){sourcePages.push(`[PDF p. ${n}] ${text}`);if(!includeText){const summary=makeSummary(text);excerpts.push({page:n,text:summary});}if(preview.length<2)preview.push({page:n,text:text.slice(0,2400)});}
      p.cleanup();await pause();
    }
    if(includeText){if(!sourcePages.length)throw Error('This chapter has no readable text layer. A scanned book needs an OCR text layer before an AI recap can be made.');return{summary:'',evidence:[],preview,pageRange:`${chapter.startPage}–${chapter.endPage}`,sourceText:sourcePages.join('\n\n'),method:'Extracted locally with PDF page references'};}
    if(!excerpts.length)throw Error('This chapter has no readable text layer. A scanned book needs an OCR text layer before an on-device recap can be made.');
    const selected=makeSummary(excerpts.map(x=>x.text).join(' '));
    const sentences=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter(undefined,{granularity:'sentence'}).segment(selected)].map(x=>x.segment.trim()):selected.split(/(?<=[.!?])\s+/);
    const evidence=sentences.filter(Boolean).map(text=>({text,page:excerpts.find(p=>p.text.includes(text))?.page||chapter.startPage}));
    return{summary:evidence.map(e=>`${e.text} [p. ${e.page}]`).join('\n\n'),evidence,preview,pageRange:`${chapter.startPage}–${chapter.endPage}`,...(includeText?{sourceText:sourcePages.join('\n\n')}:{}),method:'Extractive: selected source sentences, with PDF page references'};
  }finally{await doc.destroy();}
}

// A book file is retained in IndexedDB, separate from the small progress backup.
let database;
async function db(){if(database)return database;database=await new Promise((resolve,reject)=>{const r=indexedDB.open('reading-room-files',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('Book storage is unavailable in this browser.'));});return database;}
export async function fileStore(action,id,value){const database=await db();return new Promise((resolve,reject)=>{const tx=database.transaction('files',action==='get'?'readonly':'readwrite'),store=tx.objectStore('files'),r=action==='get'?store.get(id):action==='put'?store.put(value,id):store.delete(id);let result;r.onsuccess=()=>result=r.result;tx.oncomplete=()=>resolve(result);tx.onerror=tx.onabort=()=>reject(Error('Could not save the full book. Browser storage may be full.'));});}
export async function fingerprint(file){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.slice(0,65536).arrayBuffer()))).map(v=>v.toString(16).padStart(2,'0')).join('');}
function zipEntries(bytes){const v=new DataView(bytes.buffer),out=[];let end=bytes.length-22;for(;end>=Math.max(0,bytes.length-65558);end--)if(v.getUint32(end,true)===0x06054b50)break;if(end<0)throw Error('Invalid EPUB archive.');let p=v.getUint32(end+16,true);for(let i=0;i<v.getUint16(end+10,true);i++){if(v.getUint32(p,true)!==0x02014b50)throw Error('Invalid EPUB directory.');const n=v.getUint16(p+28,true),e=v.getUint16(p+30,true),c=v.getUint16(p+32,true);out.push({name:new TextDecoder().decode(bytes.slice(p+46,p+46+n)),method:v.getUint16(p+10,true),size:v.getUint32(p+20,true),uncompressed:v.getUint32(p+24,true),offset:v.getUint32(p+42,true)});p+=46+n+e+c;}return out;}
function zipPath(base,href){const parts=base.split('/').filter(Boolean);for(const x of href.split('#')[0].split('/')){if(x==='..')parts.pop();else if(x&&x!=='.')parts.push(decodeURIComponent(x));}return parts.join('/');}
async function openEpub(file){
 const bytes=new Uint8Array(await file.arrayBuffer()),entries=zipEntries(bytes);
 async function read(name){const e=entries.find(x=>x.name===name);if(!e)throw Error('EPUB resource is missing: '+name);if(e.uncompressed>30*1024*1024)throw Error('EPUB section is too large to process safely.');const v=new DataView(bytes.buffer),start=e.offset+30+v.getUint16(e.offset+26,true)+v.getUint16(e.offset+28,true),data=bytes.slice(start,start+e.size);if(e.method===0)return new TextDecoder().decode(data);if(e.method!==8)throw Error('Unsupported EPUB compression.');return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();}
 const xml=s=>new DOMParser().parseFromString(s,'application/xml'),all=(d,name)=>[...d.getElementsByTagNameNS('*',name)];
 const container=xml(await read('META-INF/container.xml')),pkg=all(container,'rootfile')[0]?.getAttribute('full-path');if(!pkg)throw Error('Missing EPUB package.');const opf=xml(await read(pkg)),base=pkg.slice(0,pkg.lastIndexOf('/')+1),manifest=new Map(all(opf,'item').map(x=>[x.getAttribute('id'),{path:zipPath(base,x.getAttribute('href')),props:x.getAttribute('properties')||'',type:x.getAttribute('media-type')}])) ,spine=all(opf,'itemref').filter(x=>x.getAttribute('linear')!=='no').map(x=>manifest.get(x.getAttribute('idref'))?.path).filter(Boolean);
 return{read,spine,manifest,title:all(opf,'title')[0]?.textContent||'',xml,all};
}
export async function inspectEpub(file,{onProgress=()=>{}}={}){
 const book=await openEpub(file),nav=[...book.manifest.values()].find(x=>x.props.split(' ').includes('nav')),ncx=[...book.manifest.values()].find(x=>x.type==='application/x-dtbncx+xml');let outline=[];
 if(nav){const doc=new DOMParser().parseFromString(await book.read(nav.path),'text/html');const toc=[...doc.querySelectorAll('nav')].find(n=>n.getAttribute('epub:type')==='toc'||n.getAttribute('role')==='doc-toc')||doc.querySelector('nav');outline=[...(toc?.querySelectorAll('a[href]')||[])].map(a=>({title:tidy(a.textContent),href:a.getAttribute('href'),base:nav.path.slice(0,nav.path.lastIndexOf('/')+1)}));}
 else if(ncx){const doc=book.xml(await book.read(ncx.path));outline=book.all(doc,'navPoint').map(n=>({title:tidy(book.all(n,'text')[0]?.textContent),href:book.all(n,'content')[0]?.getAttribute('src')||'',base:ncx.path.slice(0,ncx.path.lastIndexOf('/')+1)}));}
 outline=outline.map(c=>({...c,path:zipPath(c.base,c.href),fragment:decodeURIComponent(c.href.split('#')[1]||'')})).filter(c=>book.spine.includes(c.path));
 if(!outline.length)for(let i=0;i<book.spine.length;i++){onProgress(`Inspecting EPUB section ${i+1} of ${book.spine.length}…`);const doc=new DOMParser().parseFromString(await book.read(book.spine[i]),'text/html');const title=tidy(doc.querySelector('h1,h2,h3')?.textContent)||`Section ${i+1}`;if(!meta.test(title))outline.push({title,path:book.spine[i],fragment:''});await pause();}
 return{title:book.title||file.name.replace(/\.epub$/i,''),titleSource:'EPUB title',type:'epub',outline:epubChapters(outline,nav||ncx?'EPUB contents':'EPUB headings'),detection:nav||ncx?'EPUB contents':'EPUB headings'};
}
export function epubChapters(raw,method='EPUB contents'){
 const seen=new Set();const entries=raw.filter(c=>{const key=c.path+'#'+c.fragment;if(seen.has(key))return false;seen.add(key);return true;});
 const useful=entries.filter(c=>usefulTitle(c.title)&&!/^\d+\.\d+|^(?:part|book)\s+[IVX\d]+/i.test(c.title));
 const explicit=useful.filter(c=>/^(?:chapter|capitolo|chapitre)\s+/i.test(c.title)&&!/^chapter abstracts/i.test(c.title)),nums=useful.filter(c=>numbered.test(c.title));
 const chosen=explicit.length>=2?explicit:nums.length>=2?nums:useful;
 return chosen.map((c,i)=>{const next=chosen[i+1]||entries.slice(entries.indexOf(c)+1).find(n=>meta.test(n.title));return{id:`epub-${entries.indexOf(c)}`,title:c.title,path:c.path,fragment:c.fragment||'',endPath:next?.path||'',endFragment:next?.fragment||'',method,needsReview:method!=='EPUB contents'};});
}

export async function summarizeEpub(file,chapter,onProgress=()=>{},includeText=false){
 const book=await openEpub(file),start=book.spine.indexOf(chapter.path),end=chapter.endPath?book.spine.indexOf(chapter.endPath):book.spine.length;if(start<0||end<start)throw Error('This EPUB does not match the saved chapters.');const parts=[];
 for(let i=start;i<=Math.min(end,book.spine.length-1);i++){
  if(i===end&&!chapter.endFragment)break;
  onProgress(`Reading EPUB section ${i+1}…`);const doc=new DOMParser().parseFromString(await book.read(book.spine[i]),'text/html');doc.querySelectorAll('script,style,nav').forEach(n=>n.remove());const range=doc.createRange();range.selectNodeContents(doc.body);
  if(i===start&&chapter.fragment){const node=doc.getElementById(chapter.fragment);if(!node)throw Error('Chapter anchor was not found. Reattach this EPUB to rebuild its chapters.');range.setStartBefore(node);}
  if(i===end&&chapter.endFragment){const node=doc.getElementById(chapter.endFragment);if(!node)throw Error('Next chapter anchor was not found.');range.setEndBefore(node);}
  parts.push({location:`[EPUB section ${i-start+1}${chapter.title?` · ${chapter.title}`:''}]`,text:tidy(range.toString())});await pause();
 }
 const text=parts.map(x=>x.text).join(' ');if(text.length<40)throw Error('No readable chapter text was found.');const sourceText=parts.map(x=>`${x.location} ${x.text}`).join('\n\n');return{summary:includeText?'':makeSummary(text),evidence:[],preview:[{text:text.slice(0,2400)}],...(includeText?{sourceText}:{}),method:includeText?'Extracted locally with EPUB section references':'Extractive: sentences from the selected EPUB chapter'};
}
export const inspectBook=(file,opts)=>/\.epub$/i.test(file.name)?inspectEpub(file,opts):inspectPdf(file,opts);
export const summarizeBook=(file,chapter,progress)=>/\.epub$/i.test(file.name)?summarizeEpub(file,chapter,progress):summarizePdf(file,chapter,progress);
export const extractBookChapter=(file,chapter,progress)=>/\.epub$/i.test(file.name)?summarizeEpub(file,chapter,progress,true):summarizePdf(file,chapter,progress,true);
