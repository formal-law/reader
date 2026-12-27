// Each occurrence receives the enclosing lexical environment. Its fields
// can be realized in any order, but each argument must occur exactly once.
import {escape as esc} from './structure.js';
import {form} from './layout.js';
import {argumentOrder} from './plan.js';

export function occurrence(node,wording,plan,references){
  const {call,scope,slots,args}=node;
  const origin={negative:node.op==='not',identities:slots,slots:slots.map(i=>i===null?null:scope.slots.indexOf(i))};
  if(node.ground!==undefined)origin.appliedGround=node.ground;
  if(node.purpose)origin.purpose=node.purpose;
  if(node.antecedent)origin.antecedent=true;
  if(plan.frame==='explicit'){
    origin.references=slots.map(i=>i===null?null:references[i]);
    origin.scopes=slots.map(i=>i===null?'constant':plan.bindings[i].scope);
    origin.witnesses=origin.scopes.map(k=>k!=='head'&&k!=='constant');
  }
  const fields={value:call[1],call,context:scope.env,origin};
  function argument({position,text}){
    const {op,slot,source}=args[position];
    return form(op,[esc(text)],{value:source[1],slot,position});
  }
  if(typeof wording==='string'){
    // The arguments were shared in the heading. A constant never is.
    if(slots.includes(null))throw Error('Hidden constant in '+call[1]);
    return form('call',slots.map((_,position)=>argument({position,text:''})),{...fields,text:esc(wording)});
  }
  const {syntax,parts,separator=' ',implicit}=wording;
  if(syntax)origin.syntax=syntax;
  if(implicit!==undefined)origin.implicit=implicit;
  origin.mentions=Array(slots.length);
  const nodes=parts.map(p=>{
    if(typeof p==='string')return esc(p);
    origin.mentions[p.position]=p.text;
    return argument(p);
  });
  return form('call',nodes,{...fields,realized:true,separator,detailFrom:wording.detailFrom});
}

// Each placeholder names a declared field or gives a one-based index.
// A relative, noun or count can realize one argument in its binder.
export function compilePattern(pattern,fields,columns,subject){
  if(typeof pattern!=='string')return null;
  const literals=[],requests=[],refs=subject===undefined?[]:[subject];
  let start=0;
  for(const match of pattern.matchAll(/\{([^{}]+)\}/gu)){
    const [ref,request,...rest]=match[1].split(':');
    if(!ref||rest.length||request===''||request!==undefined&&subject!==undefined)return null;
    requests.push(request);
    refs.push(/^[0-9]+$/.test(ref)?Number(ref):ref);
    literals.push(pattern.slice(start,match.index));
    start=match.index+match[0].length;
  }
  literals.push(pattern.slice(start));
  if(literals.some(s=>s.includes('{')||s.includes('}')))return null;
  const order=argumentOrder(fields,refs,columns);
  if(!order)return null;
  const implicit=subject===undefined?undefined:order.shift();
  return {literals,order,implicit,requests};
}

export function template({literals,order,implicit,requests},args,realize){
  const parts=implicit===undefined?[]:[{position:implicit,text:''}];
  for(const [i,position] of order.entries()){
    const request=requests?.[i];
    const text=request===undefined?args[position]:realize?.(position,request);
    if(!text)return null;
    parts.push(literals[i],{position,text});
  }
  parts.push(literals.at(-1));
  return {parts,separator:'',implicit};
}

// A declaration introduces roles. It is never a recursive call to the
// predicate it defines. Keep the order of mention separate from that
// of the signature, and require a visible expression for every field.
export function conclusion(row,words,wording){
  if(!words||words.implicit!==undefined||!row.roles.length)return null;
  const parts=words.parts.map(p=>{
    if(typeof p==='string')return p;
    const [variable,sort]=row.roles[p.position]??[];
    return {position:p.position,text:p.text,variable,sort};
  });
  const result={name:row.name,parts,wording,separator:words.separator??' ',syntax:words.syntax};
  return matchesConclusion(result,row)?result:null;
}

export function matchesConclusion(phrase,row){
  if(!phrase||row.name!==phrase.name)return false;
  const roles=phrase.parts.filter(p=>typeof p!=='string').toSorted((a,b)=>a.position-b.position);
  const seen=new Set();
  return roles.length===row.roles.length&&roles.every(({position,text,variable,sort},i)=>{
    if(position!==i||typeof text!=='string'||!text.trim()||seen.has(text))return false;
    seen.add(text);
    return variable===row.roles[i][0]&&sort===row.roles[i][1];
  });
}

// Label and arguments are data, so never parse braces in them as syntax.
export function labelled(label,args,implicit=-1){
  const visible=args.map((text,position)=>({text,position})).filter(x=>x.position!==implicit);
  const parts=[label];
  if(visible.length)parts.push(' (',...visible.flatMap((x,i)=>i?[', ',x]:[x]),')');
  if(implicit>=0)parts.push({position:implicit,text:''});
  return {parts,separator:'',implicit:implicit<0?undefined:implicit};
}
