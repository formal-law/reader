// A lexical entry describes one declared predicate with one ordered list
// of sorts. Terms live in a separate index from symbols. In particular a
// short label is never a target for lookup. Every use carries its source.
import {compilePattern} from './atom.js';

export const signature=r=>r.roles.map(([,sort])=>sort).join(',');
const own=(table,key)=>Object.hasOwn(table??{},key)?table[key]:undefined;

// Compile references against the current declaration. An editorial
// mismatch disables the affected construction even when a differently
// ordered list of fields would still be well typed.
function bind(entry,fields){
  const result={...entry};
  for(const key of ['pattern','negativePattern']){
    if(entry[key])result[key]=compilePattern(entry[key],fields,entry.columns);
  }
  for(const key of ['nominal','relative','negativeRelative','counted']){
    const pattern=entry[key];
    if(!pattern)continue;
    const bindSubject=text=>compilePattern(text,fields,pattern.columns??entry.columns,pattern.slot);
    const text=bindSubject(pattern.text);
    result[key]=text&&text.implicit!==undefined?{
      slot:text.implicit+1,text,definite:pattern.definite&&bindSubject(pattern.definite),head:pattern.head
    }:null;
  }
  return result;
}

export function vocabulary(doc,dict,{spell,types}){
  const lookup=new Map(),words=new Map(),labels=new Map(),seen=new Map();
  const frame=r=>own(dict.frames,signature(r));
  for(const r of [...doc.inputs,...doc.relations]){
    lookup.set(r.name,r);
    const raw=own(frame(r)?.words,r.name);
    const allowed=raw?.requiresCategory===undefined||types.category(r.name)===raw.requiresCategory;
    const choice=raw&&allowed&&bind(raw,r.roles);
    if(choice)words.set(r.name,{...choice,source:raw.source??'vocabulary'});
    const short=dict.namespace?r.name.replace(dict.namespace,''):r.name;
    const label=choice?.label||spell(short||r.name);
    labels.set(r.name,label);
    seen.set(label,(seen.get(label)||0)+1);
  }
  for(const [key,label] of labels)if(seen.get(label)>1&&!words.get(key)?.label)labels.set(key,spell(key));
  const term=k=>labels.get(k)||spell(k);
  function wording(id,construction){
    const entry=words.get(id);
    if(construction)return {kind:construction,source:entry?.source??'grammar'};
    if(entry?.label)return {kind:'label',source:entry.source};
    if(term(id)!==spell(id))return {kind:'abbreviation',source:dict.namespaceSource??'vocabulary'};
    return {kind:'identifier',source:'structure'};
  }
  return {term,frame,word:k=>words.get(k),wording,lookup:k=>lookup.get(k)};
}

// Vocabulary sources are layered by the host. A new sense replaces the
// entire earlier one. Inheriting its verb or subject by accident could
// give a book-specific noun the argument order of an unrelated use.
export function composeVocabulary(...layers){
  const frames={},sorts={},nouns={},values={};
  const options={};
  for(const [source,layer] of layers){
    const {frames:groups,sorts:aliases,nouns:lexemes,values:names,...rest}=layer;
    Object.assign(options,rest);
    if(rest.namespace)options.namespaceSource=source;
    Object.assign(sorts,aliases);
    Object.assign(nouns,lexemes);
    for(const [sort,entries] of Object.entries(names??{})){
      const scoped={...own(values,sort)};
      for(const [id,entry] of Object.entries(entries))scoped[id]={...entry,source};
      values[sort]=scoped;
    }
    for(const [signature,entry] of Object.entries(groups??{})){
      const base=own(frames,signature);
      const words={...base?.words};
      for(const [id,word] of Object.entries(entry.words??{}))words[id]={...word,source};
      frames[signature]={...base,...entry,words};
    }
  }
  return {...options,frames,sorts,nouns,values};
}
