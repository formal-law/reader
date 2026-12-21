// A lexical entry describes one declared predicate with one ordered list
// of sorts. Terms live in a separate index from symbols. In particular a
// short label is never a target for lookup. Every use carries its source.
import {compilePattern} from './atom.js';

export const signature=r=>r.roles.map(([,sort])=>sort).join(',');
const own=(table,key)=>Object.hasOwn(table??{},key)?table[key]:undefined;

// Keep an unambiguous way to read each name. Reserve the original
// spellings too. Otherwise restoring A_x after a collision on x could
// cause a second collision with a shortened B_A_x.
function distinctNames(names,spell,propose,priority=()=>0,qualify){
  const occupied=new Map(),labels=new Map();
  const reserve=(text,id,rank)=>{
    const key=text.normalize('NFC').trim().replace(/\s+/gu,' ');
    const best=occupied.get(key);
    if(!best||rank>best.rank)occupied.set(key,{id,rank});
    else if(rank===best.rank&&best.id!==id)best.id=null;
    return key;
  };
  for(const id of names){
    const raw=spell(id), candidate=propose(id)||raw;
    const preferred=reserve(candidate,id,priority(id));
    const original=reserve(raw,id,3);
    labels.set(id,{raw,candidate,preferred,original});
    reserve(id,id,4);
  }
  if(qualify)for(const [id,label] of labels){
    if(label.raw===label.candidate||occupied.get(label.preferred).id===id)continue;
    const text=qualify(id,label.candidate);
    if(text)label.qualified={text,key:reserve(text,id,-1)};
  }
  return id=>{
    const label=labels.get(id);
    if(!label)return spell(id);
    if(occupied.get(label.preferred).id===id)return label.candidate;
    if(label.qualified&&occupied.get(label.qualified.key).id===id)return label.qualified.text;
    return occupied.get(label.original).id===id?label.raw:id;
  };
}

// An explicit namespace can list literal prefixes, including the
// separator. Never infer one from how often a substring occurs.
function shortName(id,namespace){
  if(!namespace)return id;
  if(!Array.isArray(namespace))return id.replace(namespace,'')||id;
  const matches=namespace.filter(p=>p&&id.startsWith(p));
  return matches.length===1?id.slice(matches[0].length)||id:id;
}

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
      slot:text.implicit+1,text,definite:pattern.definite&&bindSubject(pattern.definite),
      head:pattern.head,quantity:pattern.quantity
    }:null;
  }
  return result;
}

export function vocabulary(doc,dict,{spell,types}){
  const lookup=new Map(),words=new Map();
  const frame=r=>own(dict.frames,signature(r));
  for(const r of [...doc.inputs,...doc.relations]){
    lookup.set(r.name,r);
    const raw=own(frame(r)?.words,r.name);
    const allowed=raw?.requiresCategory===undefined||types.category(r.name)===raw.requiresCategory;
    const choice=raw&&allowed&&bind(raw,r.roles);
    if(choice)words.set(r.name,{...choice,source:raw.source??'vocabulary'});
  }
  const symbols=new Set(lookup.keys()),sorts=new Set(Object.keys(dict.sorts??{}));
  const fields=rows=>{for(const [,sort] of rows??[])sorts.add(sort)};
  for(const rows of [doc.types?.sorts,doc.types?.domains])
    for(const [id] of rows??[])sorts.add(id);
  function visit(x){
    if(!Array.isArray(x))return;
    const [op,a,b]=x;
    if(op==='call'&&typeof a==='string'&&Array.isArray(b))symbols.add(a);
    if(op==='size'&&typeof a==='string')sorts.add(a);
    if(['some','every','count','measured'].includes(op)&&typeof b==='string')sorts.add(b);
    if(op==='sum'&&Array.isArray(a)&&Array.isArray(b))fields(a.concat([b]));
    for(const part of x)if(Array.isArray(part))visit(part);
  }
  for(const row of lookup.values()){
    fields(row.roles);
    visit(row.coverage);
    for(const clause of row.clauses??[]){
      fields(clause.witnesses);
      visit(clause.body);
    }
  }
  for(const test of doc.assumptions??[])visit(test);
  // A reviewed term has first choice among aliases. Otherwise one
  // defined term may keep its short form ahead of input predicates.
  // Ties keep their distinguishing spelling.
  const sections=new Set((doc.sections??[]).map(s=>s.id)),references=new Map();
  const qualify=(id,text)=>{
    const clauses=lookup.get(id)?.clauses;
    const section=clauses?.[0]?.sections?.[0];
    if(!section||!sections.has(section)||!clauses.every(c=>
      c.sections?.length===1&&c.sections[0]===section))return;
    const name=dict.qualify(text,section);
    references.set(id,{name,section});
    return name;
  };
  const term=distinctNames(symbols,spell,k=>lookup.has(k)?
    words.get(k)?.label||spell(shortName(k,dict.namespace)):spell(k),
    k=>words.get(k)?.label?2:lookup.get(k)?.clauses?1:0,dict.qualify&&qualify);
  const sortName=distinctNames(sorts,spell,k=>own(dict.sorts,k));
  // A complete statement about one implicit context, such as a case.
  // Another caller may have a conventional term for the same predicate.
  // Such a choice must retain the base wording and the caller's identity.
  function statement(id,caller){
    const entry=words.get(id);
    const row=entry?.statement;
    if(!row||lookup.get(id)?.roles.length!==1)return null;
    const alternate=caller===undefined?undefined:own(row.under,caller);
    const [positive,negative]=alternate??row.base;
    return {positive,negative,source:entry.source,
      ...(alternate?{caller,base:row.base}:{})};
  }
  function contexts(id){
    if(!statement(id))return [];
    return Object.keys(words.get(id).statement.under).map(caller=>statement(id,caller));
  }
  function wording(id,construction){
    const entry=words.get(id);
    if(construction)return {kind:construction,source:entry?.source??'grammar'};
    if(entry?.label&&entry.label===term(id))return {kind:'label',source:entry.source};
    const ref=references.get(id);
    if(ref&&ref.name===term(id))return {kind:'qualified',section:ref.section,
      source:entry?.label?entry.source:dict.namespaceSource??'vocabulary'};
    if(term(id)!==spell(id))return {kind:'abbreviation',source:dict.namespaceSource??'vocabulary'};
    return {kind:'identifier',source:'structure'};
  }
  return {term,sortName,frame,statement,contexts,word:k=>words.get(k),wording,lookup:k=>lookup.get(k)};
}

// The first form is an assertion. An optional second form states its
// direct negation. A contextual reading replaces the entire pair.
export function statements(sort,entries,contexts={}){
  function forms(pair){
    if(!Array.isArray(pair)||![1,2].includes(pair.length)||
      pair.some(w=>typeof w!=='string'||!w.trim())||pair[0]===pair[1])
      throw Error('Expected a positive statement and an optional direct negative');
    return pair;
  }
  const words=Object.create(null);
  for(const [id,base] of Object.entries(entries))
    words[id]={statement:{base:forms(base),under:Object.create(null)}};
  for(const [caller,variants] of Object.entries(contexts)){
    for(const [id,pair] of Object.entries(variants)){
      if(Object.hasOwn(words,id))words[id].statement.under[caller]=forms(pair);
    }
  }
  return {frames:{[sort]:{words}}};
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
