import {analyzeItalian} from './core.mjs';
import {buildBookCandidates} from './book-analysis.mjs';
self.onmessage=({data})=>{try{self.postMessage({result:buildBookCandidates({...data,includeHistory:false,analyze:analyzeItalian})});}catch(e){self.postMessage({error:e.message});}};
