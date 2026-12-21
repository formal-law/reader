import {escape as esc, name, sharedFrame, boundFrame} from './structure.js';


// Grammatical person nouns. A homonym over a case or office need not
// refer to a person, so the shared entries apply only to a person column.
const persons=new Set(['שוטר','סוהר','חייל','עובד','מעסיק','עובד_ציבור','שופט','שר',
  'בעל_מניות','קטין','בגיר','תושב','אזרח','רופא','עורך_דין','מאבטח','מנהל']);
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

// Only negate a finite verb directly when its scope is unambiguous.
// Unknown fragments stay quoted, including names with internal alternatives.
const past=new Set(['חלפה','חלפו','נשלחה','הוגשה','הוגש','נשלח','נמסרה','נמסר',
  'נפטר','נפטרה','ניתנה','נקבעה','התקבלה','התקבל','שולמה','התייצב','התקיימה']);
const intro=op=>op==='or'?'מתקיים לפחות אחד מאלה':'מתקיימים כל אלה';
function join(parts,conjunction){
  if(parts.length<2)return parts.join('');
  return parts.slice(0,-1).join(', ')+' <strong>'+conjunction+'</strong>'+parts.at(-1);
}
function list(items,format){
  return '<ol class="conditions">'+items.map(x=>'<li>'+format(x)+'</li>').join('')+'</ol>';
}

export function reading(r,lex,register) {
  return render(r,lex,register,false);
}

// Keep clause boundaries even when two clauses have identical bodies.
// Check the entire rule before registering a single occurrence.
export function alternatives(r,lex,register) {
  if(r.coverage||r.clauses.length<2||r.clauses.some(c=>c.witnesses.length))return null;
  const labels=r.roles.map(([,s])=>lex.sort(s));
  if(new Set(labels).size!==labels.length)return null;
  const values=r.clauses.map(c=>{
    const [tag,left,right]=c.body;
    if(tag!=='equal'||r.roles.length!==1)return null;
    const [role,value]=left[0]==='role'?[left,right]:[right,left];
    return role[0]==='role'&&role[1]===r.roles[0][0]&&value[0]==='value'?value[1]:null;
  });
  if(values.every(v=>v!==null))return {
    lead:'כל '+name(labels[0])+' ברשימה שלהלן',
    items:values.map(v=>'<bdi class="constant" title="'+esc(v)+'">'+esc(v.replaceAll('_',' '))+'</bdi>')
  };
  const branches=r.clauses.map(c=>({...r,clauses:[c]}));
  if(!branches.every(b=>sharedFrame(b,lex.lookup,{subsets:true})))return null;
  const scope=labels.length===1&&labels[0]==='מקרה'?'':'לעניין '+join(labels.map(name),'ו')+', ';
  return {
    lead:scope+'די באחת מהחלופות שלהלן',
    items:branches.map((b,i)=>render(b,lex,(node,env,origin)=>
      register(node,env,{...origin,clause:i}),true))
  };
}

function render(r,lex,register,conditionOnly) {
  const shared=sharedFrame(r,lex.lookup);
  const ordinary=shared||sharedFrame(r,lex.lookup,{subsets:true});
  const bound=!ordinary&&!conditionOnly&&boundFrame(r,lex.lookup);
  const tree=ordinary||bound?.tree;
  if(!tree)return null;
  const env=bound?bound.env:r.roles;
  const types=env.map(([,s])=>lex.sort(s));
  const refs=env.map(([v],i)=>{
    const type=types[i];
    if(types.indexOf(type)===types.lastIndexOf(type))return type;
    return type+' '+v.replaceAll('_',' ')+(/^[א-ת]$/.test(v)?'׳':'');
  });
  if(new Set(refs).size!==refs.length)return null;
  const forms=lex.frame(r);
  function word(x){
    const id=x.call[1], entry=lex.lookup(id);
    const local=lex.frame(entry)?.words[id];
    if(local)return local;
    if(signature(entry)==='אדם' && persons.has(id))return {personNoun:spaced(id)};
  }
  const phrase=x=>x.call&&word(x)?.[x.op==='not'?'negative':'positive'];
  function mark(x,text){
    const origin={negative:x.op==='not',slots:x.slots};
    if(bound){
      origin.references=x.slots.map(i=>refs[i]);
      origin.witnesses=x.slots.map(i=>i>=r.roles.length);
    }
    const n=register(x.call,env,origin);
    return '<a class="predicate" data-call="'+n+'" href="#call-'+n+'">'+esc(text)+'</a>';
  }
  function condition(x){
    const text=lex.term(x.call[1]);
    return mark(x,/(^| )(או|וגם)($| )/.test(text)?'״'+text+'״':text);
  }
  function point(x,person=false){
    if(x.parts){
      // A conjunction of exclusions means none. A disjunction of
      // exclusions only requires that at least one condition fail.
      const bare=y=>y.op==='not'&&!word(y);
      if(shared&&x.parts.every(bare)){
        const lead=x.op==='and'?(person?'לא מתקיים בו אף אחד מאלה':'לא מתקיים אף אחד מאלה'):
          (person?'לפחות אחד מהתנאים הבאים אינו מתקיים בו':'לפחות אחד מהתנאים הבאים אינו מתקיים');
        return '<strong>'+lead+'</strong>:'+list(x.parts,condition);
      }
      if(shared&&x===tree&&x.op==='and'){
        const cut=x.parts.findIndex(bare);
        if(cut>0&&!x.parts.slice(0,cut).some(y=>y.parts)&&cut<=x.parts.length-2&&x.parts.slice(cut).every(bare)){
          const required=cut===1?point(x.parts[0]):'<strong>'+(person?'מתקיימים בו כל אלה':intro('and'))+'</strong>:'+list(x.parts.slice(0,cut),point);
          return required+(cut===1?', ':' ')+'<strong>ובלבד שלא יתקיים אף אחד מאלה</strong>:'+list(x.parts.slice(cut),condition);
        }
      }
      const lead=person?(x.op==='or'?'מתקיים בו לפחות אחד מאלה':'מתקיימים בו כל אלה'):intro(x.op);
      return '<strong>'+lead+'</strong>:'+list(x.parts,point);
    }
    if(!shared){
      const args=x.slots.map(i=>refs[i]);
      if(!x.call){
        return (x.op==='not'?'אין זהות בין ':'יש זהות בין ')+name(args[0])+' לבין '+name(args[1]);
      }
      if(args.length===1&&word(x)?.personNoun){
        const subject=args[0]==='אדם'?'האדם':args[0];
        return mark(x,subject+(x.op==='not'?' אינו ':' הוא ')+word(x).personNoun);
      }
      const pattern=word(x)?.[x.op==='not'?'negativePattern':'pattern'];
      if(pattern){
        const slots=Array.from(pattern.matchAll(/\{(\d+)\}/g),m=>Number(m[1])).sort((a,b)=>a-b);
        if(slots.length!==args.length||slots.some((slot,i)=>slot!==i+1))
          throw Error('Each argument must occur once in '+x.call[1]);
        return mark(x,pattern.replace(/\{(\d+)\}/g,(_,i)=>{
          const ref=args[Number(i)-1];
          return bound&&ref==='אדם'?'אדם זה':ref;
        }));
      }
      if(bound){
        const atom=mark(x,'״'+lex.term(x.call[1])+'״ ('+args.join(', ')+')');
        return x.op==='not'?atom+' <strong>אינו מתקיים</strong>':atom;
      }
      const predicate=mark(x,'״'+lex.term(x.call[1])+'״');
      return predicate+' '+(x.op==='not'?'<strong>אינו חל</strong>':'חל')+' לגבי '+join(args.map(name),'ו');
    }
    if(phrase(x))return mark(x,phrase(x));
    if(word(x)?.personNoun)return mark(x,(x.op==='not'?'אינו ':'הוא ')+word(x).personNoun);
    const text=lex.term(x.call[1]);
    if(x.op!=='not')return condition(x);
    if(past.has(text.split(' ')[0])&&!/(^| )(או|וגם|לא|אלא|ו[^ ]+)($| )/.test(text))
      return mark(x,'לא '+text);
    return 'התנאי '+mark(x,'״'+text+'״')+' <strong>אינו מתקיים</strong>';
  }

  if(bound){
    const scope=join(refs.slice(0,r.roles.length).map(name),'ו');
    const witnesses=refs.slice(r.roles.length);
    const binder=witnesses.length?'יש '+join(witnesses.map(name),'ו')+
      (tree.parts&&witnesses.length===1&&witnesses[0]==='אדם'?' שלגביו ':' כך ש'):'';
    return 'לעניין '+scope+', אם '+binder+point(tree);
  }
  if(conditionOnly)return point(tree);

  // A noun may replace the subject only when it is itself a required,
  // positive conjunct. It remains a clickable occurrence of that call.
  if(shared&&forms){
    const parts=tree.op==='and'?tree.parts:[tree];
    const first=parts[0], noun=first.op==='call'&&word(first)?.noun;
    // P and not Q and not R can be expressed as P except Q or R.
    // Only combine class nouns on the very same person. Never split an input.
    if(first.op==='call'&&word(first)?.personVerb&&parts.length>1&&
       parts.slice(1).every(x=>x.op==='not'&&word(x)?.personNoun)){
      const action=mark(first,word(first).personVerb);
      const excluded=parts.slice(1).map(x=>mark(x,word(x).personNoun));
      return 'מי ש'+action+', <strong>למעט</strong> '+join(excluded,'או ');
    }
    const rest=noun?parts.slice(1):parts;
    const scope=forms.scope?', '+esc(forms.scope)+',':'';
    const subject=()=>noun?mark(first,noun):esc(forms.subject);
    if(forms.subject&&tree.op==='or'&&tree.parts.every(phrase)){
      const pronoun=forms.gender==='f'?'בה':'בו';
      return subject()+' ש<strong>מתקיים '+pronoun+scope+' לפחות אחד מאלה</strong>:'+list(tree.parts,point);
    }
    if((noun||forms.subject)&&!scope&&rest.length&&rest.every((x,i)=>phrase(x)||(i===rest.length-1&&i>0&&x.op==='or'&&x.parts.every(phrase)))){
      return subject()+' ש'+rest.map((x,i)=>(i?' <strong>ו</strong>':'')+point(x)).join('');
    }
  }

  // With no vocabulary, state the shared scope once. Lists distinguish
  // Boolean alternatives from a single name containing a conjunction.
  const labels=r.roles.map(([,s])=>lex.sort(s));
  if(new Set(labels).size!==labels.length)return null;
  const scope=join(labels.map(name),'ו');
  // For a person and one other role, the latter supplies the context.
  // No identifier, title or source text is used to infer a legal meaning.
  if(r.roles.length===1&&labels[0]==='מקרה')return 'אם '+point(tree);
  if(!shared && forms?.actor && tree.parts){
    const [subject,...others]=labels;
    const about=join(others.map(name),'ול');
    const quantifier=tree.op==='or'?'לפחות אחד מאלה':'כל אלה';
    const verb=tree.op==='or'?'מתקיים':'מתקיימים';
    const pronoun=forms.gender==='f'?'לגביה':'לגביו';
    return name(subject)+' ש<strong>'+verb+' '+pronoun+'</strong>, ביחס ל'+about+', '+quantifier+':'+list(tree.parts,point);
  }
  if(shared && r.roles[0][1]==='אדם' && r.roles.length<=2 && tree.parts){
    const subject=r.roles.length===2?'לעניין '+name(lex.sort(r.roles[1][1]))+', אדם':'אדם';
    return subject+' ש'+point(tree,true);
  }
  return 'לעניין '+scope+', אם '+point(tree);
}
