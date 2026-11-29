export const CATEGORIES=['Italian history','Naval history','Japanese history','Policy','Economic history','General history','Other'];
const makeId=()=>globalThis.crypto?.randomUUID?.()||`book-${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function classify(title='',tags=[],itemType=''){
  const s=(title+' '+tags.join(' ')+' '+itemType).toLowerCase();
  if(/naval|maritime|fleet|ship|sea power|war at sea|amiral|navire/.test(s))return'Naval history';
  if(/japan|japanese|nippon|meiji|edo|tokugawa/.test(s))return'Japanese history';
  if(/italy|italian|italia|italiano|risorgimento|rome|romain|italie/.test(s))return'Italian history';
  if(/economic|economy|economics|commerce|bank|inflation|industrial|trade|finance|gdp/.test(s))return'Economic history';
  if(/policy|political science|public affairs|governance|diplomacy|government/.test(s))return'Policy';
  if(/history|historical|historia|histoire/.test(s))return'General history';
  return'Other';
}

function parseCreators(x){
  if(Array.isArray(x))return x.map(c=>[c.firstName||c.given,c.lastName||c.family].filter(Boolean).join(' ')||c.name||c.literal||'').filter(Boolean).join(', ');
  return String(x||'');
}

export function normalizeZoteroItem(raw,id=makeId){
  if(typeof id!=='function')id=makeId;
  const x=raw?.data||raw;
  if(!x||!x.title||['attachment','note','annotation'].includes(x.itemType))return null;
  const title=String(x.pdfTitle||x.title).trim();if(!title)return null;
  const paths=(x.collectionPaths||[]).filter(v=>typeof v==='string'&&v.trim());
  const categories=[...new Set(paths.length?paths:x.categories?.length?x.categories:x.category?[x.category]:[])];
  const rawTags=x.tags||x.keyword||[],tags=(Array.isArray(rawTags)?rawTags:[rawTags]).map(t=>typeof t==='string'?t:t.tag||'').filter(Boolean);
  const date=x.date||x.issued?.['date-parts']?.[0]?.[0]||'';
  return{id:id(),zoteroKey:x.key||raw.key||x.id||'',title,authors:parseCreators(x.creators||x.author),year:String(date).match(/\d{4}/)?.[0]||'',category:categories[0]||classify(title,tags,x.itemType||x.type),categories:categories.length?categories:[classify(title,tags,x.itemType||x.type)],collectionPaths:paths,titleSource:x.titleSource||'Zotero',zoteroTitle:x.zoteroTitle||x.title,detectedChapters:x.detectedChapters||[],attachments:x.attachments||[],chapterDetection:x.chapterDetection||'',status:'To Read',currentChapter:'',totalChapters:'',addedAt:new Date().toISOString(),updatedAt:new Date().toISOString(),lastRead:'',goal:'',itemType:x.itemType||x.type||'',publication:x.publicationTitle||x['container-title']||x.conferenceName||'',tags};
}

export function seedBooks(existing=[],snapshot=[],snapshotLoaded=false){
  if(snapshotLoaded||existing.length)return{books:existing,snapshotLoaded:true};
  return{books:snapshot.map(raw=>normalizeZoteroItem(raw)).filter(Boolean),snapshotLoaded:true};
}

export function makeSummary(text){
  const normalized=String(text||'').replace(/\u00ad/g,'').replace(/[\u2010-\u2015]/g,'-').replace(/\s+/g,' ').trim();
  if(normalized.length<140)return normalized;
  const sentences=typeof Intl.Segmenter==='function'
    ?[...new Intl.Segmenter(undefined,{granularity:'sentence'}).segment(normalized)].map(x=>x.segment)
    :(normalized.match(/[^.!?]+[.!?]+|[^.!?]+$/g)||[normalized]);
  const clean=sentences.map((s,i)=>({s:s.trim(),i})).filter(x=>x.s.length>60&&x.s.length<650&&!/^\d+\s*$/.test(x.s));
  if(!clean.length)return sentences.map(s=>s.trim()).filter(Boolean).slice(0,4).join(' ');
  const words=normalized.toLowerCase().match(/[\p{L}]{3,}/gu)||[],freq=new Map();
  for(const w of words)freq.set(w,(freq.get(w)||0)+1);
  const ranked=clean.map(x=>{const ws=x.s.toLowerCase().match(/[\p{L}]{3,}/gu)||[];const score=ws.reduce((a,w)=>a+Math.log1p(freq.get(w)||0),0)/Math.max(1,ws.length)+Math.max(0,1-x.i/Math.max(clean.length,1))*.35;return{...x,score};}).sort((a,b)=>b.score-a.score).slice(0,4).sort((a,b)=>a.i-b.i);
  return ranked.map(x=>x.s).join(' ');
}

export function collectionPaths(payload){
  const byItem=new Map();
  function walk(collections,parent=''){
    for(const c of collections||[]){
      const path=[parent,c.name||c.collectionName].filter(Boolean).join(' / ');
      for(const item of c.items||[]){const key=String(item.key||item.id||item);byItem.set(key,[...(byItem.get(key)||[]),path]);}
      walk(c.collections||c.children?.filter(x=>x.type==='collection')||[],path);
      for(const child of c.children||[])if(child.type==='item'){const key=String(child.id||child.key);byItem.set(key,[...(byItem.get(key)||[]),path]);}
    }
  }
  walk(payload?.collections);return byItem;
}
export function normalizeZoteroExport(payload){
  const items=Array.isArray(payload)?payload:payload?.items;
  if(!Array.isArray(items))throw Error('Choose a Zotero JSON or CSL JSON export.');
  const paths=collectionPaths(payload);
  return items.map(raw=>{
    const x=raw?.data||raw,key=String(x.key||x.id||x.itemID||'');
    return normalizeZoteroItem({...x,collectionPaths:x.collectionPaths||paths.get(key)||[]});
  }).filter(Boolean);
}
export function mergeBooks(existing,incoming,{addNew=true}={}){
  const books=existing.map(b=>({...b}));let added=0,updated=0;
  for(const item of incoming){
    const match=books.find(b=>item.zoteroKey&&b.zoteroKey===item.zoteroKey)||books.find(b=>b.title.toLowerCase()===item.title.toLowerCase()&&b.authors.toLowerCase()===item.authors.toLowerCase());
    if(!match){if(addNew){books.push(item);added++;}continue;}
    const keep={};
    for(const k of ['id','status','currentChapter','totalChapters','addedAt','updatedAt','lastRead','goal','readChapters','document','outline','titleEdited','categoryEdited','detailsEdited'])if(match[k]!==undefined)keep[k]=match[k];
    if(match.titleEdited||match.detailsEdited?.title)keep.title=match.title;
    if(match.detailsEdited?.authors)keep.authors=match.authors;
    if(match.detailsEdited?.year)keep.year=match.year;
    if(match.categoryEdited||match.detailsEdited?.category){keep.category=match.category;keep.categories=match.categories;}
    // Prefer a locally inspected full book over the bundled metadata.
    if(match.document&&match.titleSource?.startsWith('PDF')){keep.title=match.title;keep.titleSource=match.titleSource;}
    Object.assign(match,item,keep);updated++;
  }
  return{books,added,updated};
}
export function choosePdfTitle({metadata='',cover='',fallback='',filename=''}){
  const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
  const valid=s=>s.length>=8&&s.length<500&&!/^(untitled|document|microsoft|adobe|acrobat|book\s*\d*|title$|nber working paper series$|world bank document|doi:|https?:|[a-z]:[\\/])|\.(ind[db]|docx?|tex)$|\d+\.\.\d+$/i.test(s)&&!/^\d+$/.test(s);
  const meta=clean(metadata),page=clean(cover),old=clean(fallback);
  if(valid(old)&&valid(meta)&&old.toLowerCase().startsWith(meta.toLowerCase())&&old.length>meta.length+6)return{title:old,titleSource:'Zotero (fuller than PDF metadata)'};
  if(valid(meta)&&meta.split(' ').length>=3&&(!valid(page)||meta.length>=page.length*.65))return{title:meta,titleSource:'PDF metadata'};
  if(valid(page))return{title:page,titleSource:'PDF title page'};
  if(valid(meta)&&meta.length>=old.length)return{title:meta,titleSource:'PDF metadata'};
  return{title:old||clean(filename.replace(/\.pdf$/i,'').replace(/_/g,' ')),titleSource:old?'Zotero':'Filename'};
}
export function chapterProgress(book){
  const outline=book.outline?.length?book.outline:book.detectedChapters||[];
  if(outline.length){const done=outline.filter(c=>book.readChapters?.[c.id]).length;return{done,total:outline.length,percent:Math.round(done/outline.length*100)};}
  return{done:0,total:0,percent:0};
}
