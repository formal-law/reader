import {escape as esc, name, sharedFrame} from './structure.js';


const signature = r => r.roles.map(([,sort])=>sort).join(',');
const spaced = s => s.replaceAll('_',' ').replace(/([א-ת])([0-9]{4})(?![0-9])/gu,'$1 $2');

// Reuse labels only in the edition that defines the symbols. A shortened
// name which collides with another symbol keeps its identifying prefix.
export function lexicon({inputs,relations},dict={}) {
  const lookup=new Map(), labels=new Map(), seen=new Map();
  const frame=r=>dict.frames?.[signature(r)];
  for(const r of [...inputs,...relations]){
    lookup.set(r.name,r);
    const label=frame(r)?.words[r.name]?.label || spaced(dict.namespace?r.name.replace(dict.namespace,''):r.name);
    labels.set(r.name,label);
    seen.set(label,(seen.get(label)||0)+1);
  }
  for(const [key,label] of labels)if(seen.get(label)>1 && !frame(lookup.get(key))?.words[key]?.label)
    labels.set(key,spaced(key));
  const term=k=>labels.get(k)||spaced(k);
  const sort=s=>Object.hasOwn(dict.sorts??{},s)?dict.sorts[s]:spaced(s);
  return {term,sort,frame,lookup:k=>lookup.get(k)};
}

const intro=op=>op==='or'?'מתקיים לפחות אחד מאלה':'מתקיימים כל אלה';
function list(items,format){
  return '<ol class="conditions">'+items.map(x=>'<li>'+format(x)+'</li>').join('')+'</ol>';
}

export function reading(r,lex,register) {
  const tree=sharedFrame(r,lex.lookup);
  if(!tree)return null;
  const forms=lex.frame(r);
  const word=x=>forms?.words[x.call[1]];
  const phrase=x=>x.call&&word(x)?.[x.op==='not'?'negative':'positive'];
  function mark(x,text){
    const n=register(x.call,r.roles);
    return '<a class="predicate" data-call="'+n+'" href="#call-'+n+'">'+esc(text)+'</a>';
  }
  function point(x){
    if(x.parts)return '<strong>'+intro(x.op)+'</strong>:'+list(x.parts,point);
    if(phrase(x))return mark(x,phrase(x));
    const text=lex.term(x.call[1]);
    const atomic=/(^| )(או|וגם)($| )/.test(text);
    const label=mark(x,atomic?'״'+text+'״':text);
    return x.op==='not'?'<strong>לא מתקיים</strong> '+label:label;
  }

  // A noun may replace the subject only when it is itself a required,
  // positive conjunct. It remains a clickable occurrence of that call.
  if(forms){
    const parts=tree.op==='and'?tree.parts:[tree];
    const first=parts[0], noun=first.op==='call'&&word(first)?.noun;
    const rest=noun?parts.slice(1):parts;
    const scope=forms.scope?', '+esc(forms.scope)+',':'';
    const subject=()=>noun?mark(first,noun):esc(forms.subject);
    if(tree.op==='or'&&tree.parts.every(phrase)){
      const pronoun=forms.gender==='f'?'בה':'בו';
      return subject()+' ש<strong>מתקיים '+pronoun+scope+' לפחות אחד מאלה</strong>:'+list(tree.parts,point);
    }
    if(!scope&&rest.length&&rest.every((x,i)=>phrase(x)||(i===rest.length-1&&i>0&&x.op==='or'&&x.parts.every(phrase)))){
      return subject()+' ש'+rest.map((x,i)=>(i?' <strong>ו</strong>':'')+point(x)).join('');
    }
  }

  // With no vocabulary, state the shared scope once. Lists distinguish
  // Boolean alternatives from a single name containing a conjunction.
  const scope=r.roles.map(([,s])=>name(lex.sort(s))).join(' ו');
  // For a person and one other role, the latter supplies the context.
  // No identifier, title or source text is used to infer a legal meaning.
  if(r.roles[0][1]==='אדם' && r.roles.length<=2 && tree.parts){
    const subject=r.roles.length===2?'לעניין '+name(lex.sort(r.roles[1][1]))+', אדם':'אדם';
    const quantifier=tree.op==='or'?'מתקיים בו לפחות אחד מאלה':'מתקיימים בו כל אלה';
    return subject+' ש<strong>'+quantifier+'</strong>:'+list(tree.parts,point);
  }
  return 'לעניין '+scope+', אם '+point(tree);
}
