// Hebrew noun phrases for an existential binding. Head and modifiers
// come from a checked description in plan.js. No connector is supplied
// by the noun's vocabulary entry.
import {form,cue} from './layout.js';
import {bounds} from './measurements.js';
import {labelled} from './atom.js';
import {escape as esc} from './structure.js';
import {measure,participant} from './prose.js';

function limits({predicates}){
  return predicates.flatMap((p,i)=>i?[cue(' ו'),p]:[p]);
}

// A value may have more than one bound without becoming a function.
// Keep other arguments in the call, including constants.
export function describeValue(d,{lex,role,mark,names}){
  const {subject,tests}=d;
  const result=bounds(tests,role,lex);
  const position=subject.args.length-1;
  if(lex.prose){
    const refs=names(subject);
    const fields=subject.args.map((q,i)=>participant(lex,q.sort,refs[i],q.op==='value'));
    const reading=!lex.word(subject.call[1])&&measure(lex.term(subject.call[1]),fields);
    if(reading){
      const judged=result.dated?result:fields.at(-1).numeric&&bounds(tests,role,lex,{quantity:{unit:reading.unit}});
      if(judged&&(judged.dated||judged.measured)){
        const head=mark(subject,reading.phrase,'measure');
        head.origin.introduces=position;
        const unit=reading.unit?[' ',cue(reading.unit)]:[];
        return {content:form('relative',[head,result.dated?' ':' של ',...limits(judged),...unit]),definite:false};
      }
    }
    // Keep the event and its bounds when it has no measured noun.
    return null;
  }
  const words=labelled('ל״'+lex.term(subject.call[1])+'״',names(subject),position);
  const head=mark(subject,words);
  head.origin.introduces=position;
  return {content:form('relative',[head,result.dated?' תאריך ':' ערך ש',...limits(result)]),definite:false};
}

export function describe(d,{lex,word,role,mark,fill,verb},allowDefinite){
  const {subject,head,slot,modifiers}=d;
  const noun=word(subject)?.nominal;
  if(noun?.slot!==head+1)return null;

  // A phrase such as “towards the recipient” can inherit the entire
  // argument tuple from a compatible noun. Even the same variables in
  // a different order would need another construction.
  function qualifier(x,form){
    const entry=word(x)?.qualifier;
    if(!noun.head||entry?.head!==noun.head||entry.form!==form||
      x.op!=='call'||typeof entry.text!=='string'||!entry.text||
      x.slots.length!==subject.slots.length||x.slots.some((i,j)=>i!==subject.slots[j])||
      new Set(subject.args.map(q=>q.sort)).size!==subject.args.length)return null;
    const atom=mark(x,entry.text,'qualifier');
    atom.origin.implicit=head;
    atom.origin.inherited=true;
    return atom;
  }
  function adjunct(x){
    if(x.op!=='or')return qualifier(x,'phrase');
    const variants=x.parts.map(t=>qualifier(t,'phrase'));
    if(variants.includes(null))return null;
    return form('or',variants.flatMap((a,i)=>i?[cue(' או '),a]:[a]));
  }
  function predicate(x){
    if(!x.call)return null;
    const dependent=x.slots.indexOf(slot);
    const action=verb(x,{relative:true});
    if(action?.origin.syntax.subject===dependent)
      return x.op==='not'?form('not',[action]):action;
    const relative=word(x)?.[x.op==='not'?'negativeRelative':'relative'];
    if(relative?.slot===dependent+1&&!x.slots.includes(null))
      return x.op==='not'?form('not',[mark(x,fill(x,relative.text),'relative')]):
        mark(x,fill(x,relative.text),'relative');
    return qualifier(x,'clause');
  }

  // A standalone noun only asserts existence. A definite subject may
  // replace an existential in front of a predicate when a total key
  // proves that there is a unique referent.
  const extra=modifiers.length?adjunct(modifiers[0]):null;
  const unique=allowDefinite&&!extra&&!noun.quantity&&modifiers.length&&noun.definite&&lex.unique(subject.call[1],head);
  const lead=mark(subject,fill(subject,unique?noun.definite:noun.text),'nominal');
  lead.origin.introduces=head;
  if(unique)lead.origin.assumption=unique.bound.assumption;
  if(!modifiers.length)return {content:lead,definite:false};
  const parts=[lead];
  if(extra)parts.push(' ',extra);
  const rest=modifiers.slice(extra?1:0);
  if(!extra&&rest[0]?.op==='compare'){
    const result=bounds(rest,role,lex,{definite:!!unique,quantity:noun.quantity});
    if(!result||!result.dated&&!result.measured)return null;
    const population=noun.quantity?.plural;
    if(population){
      // "There are n members" treats a roster as having one count.
      // An upper bound permits this wording only because the existential
      // is still expressed. It cannot justify a definite description.
      const bound=lex.single(subject.call[1],head);
      if(!bound||!result.measured)return null;
      lead.origin.single=bound.bound.assumption;
    }
    parts.push(result.dated||population?' ':' של ',...limits(result));
    if(result.unit){
      lead.origin.wording.unit=result.unit;
      parts.push(' ',cue(esc(result.unit)));
    }
  }else{
    for(const [i,t] of rest.entries()){
      const item=predicate(t);
      if(!item)return null;
      if(i)parts.push(cue(' ו'));
      else parts.push(extra?', ':' ');
      if(!unique)parts.push('ש');
      parts.push(item);
    }
  }
  lead.origin.anchor=true;
  return {content:form('relative',parts),definite:!!unique};
}
