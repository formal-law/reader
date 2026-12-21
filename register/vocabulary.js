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
  for(const key of ['nominal','relative','counted']){
    const pattern=entry[key];
    if(!pattern)continue;
    const bindSubject=text=>compilePattern(text,fields,pattern.columns??entry.columns,pattern.slot);
    const text=bindSubject(pattern.text);
    result[key]=text&&text.implicit!==undefined?{
      slot:text.implicit+1,text,definite:pattern.definite&&bindSubject(pattern.definite)
    }:null;
  }
  return result;
}

export function vocabulary(doc,dict,{spell,defaults}){
  const lookup=new Map(),words=new Map(),labels=new Map(),seen=new Map();
  const frame=r=>own(dict.frames,signature(r));
  for(const r of [...doc.inputs,...doc.relations]){
    lookup.set(r.name,r);
    const raw=own(frame(r)?.words,r.name);
    const choice=raw?bind(raw,r.roles):defaults?.(r);
    if(choice)words.set(r.name,{...choice,source:raw?(raw.source??'vocabulary'):'grammar'});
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
