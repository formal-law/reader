import {escape as esc, name, clausePlan, relativeSubject} from './structure.js';
import {boundedValue} from './plan.js';
import {inflect} from './inflection.js';
import {form, html, matchesClause, cue} from './layout.js';

// Grammatical person nouns. A homonym over a case or office need not
// refer to a person, so the shared entries apply only to a person column.
const persons=new Set(['שוטר','סוהר','חייל','עובד','מעסיק','עובד_ציבור','שופט','שר',
  'בעל_מניות','קטין','בגיר','תושב','אזרח','רופא','עורך_דין','מאבטח','מנהל']);
const signature = r => r.roles.map(([,sort])=>sort).join(',');
const spaced = s => s.replaceAll('_',' ').replace(/([א-ת])([0-9]{4})(?![0-9])/gu,'$1 $2');

// Reuse labels only in the edition that defines the symbols. A shortened
// name which collides with another symbol keeps its identifying prefix.
export function lexicon(doc,dict={},analyzeKeys) {
  const {inputs,relations}=doc;
  const keys=analyzeKeys?.(doc);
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
  const noun=(s,text,labelled)=>{
    if(!Object.hasOwn(dict.nouns??{},s))return null;
    const n=dict.nouns[s];
    return {text,labelled,agreement:typeof n==='string'?n:n.agreement,
      afterPrefix:labelled?undefined:n.afterPrefix};
  };
  const calendar=s=>dict.calendar?.includes(s)===true;
  const unique=(id,slot)=>keys?.forRelation(id).find(f=>f.value===slot&&f.total);
  return {term,sort,noun,frame,calendar,unique,lookup:k=>lookup.get(k)};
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
function list(items) {
  return ['<ol class="conditions">',...items.flatMap(item=>['<li>',item,'</li>']),'</ol>'];
}

function sequence(items,conjunction,separator=', ') {
  return items.flatMap((item,i)=>i?[i===items.length-1?conjunction:separator,item]:[item]);
}

function group(kind, lead, items) {
  return form(kind,[cue(lead),':',...list(items)]);
}

export function reading(r,lex,register,annotate) {
  const body=sentence(r,lex);
  return body&&matchesClause(body,r.clauses[0])?html(body,register,annotate):null;
}

// The caller retains the label and position of each ground. No partial
// clauses are registered if one branch requires the explicit printer.
export function groundSentences(r,lex) {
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
    items:values.map((v,i)=>{
      const role=form('role',[],{value:r.roles[0][0]});
      const entry=form('value',['<bdi class="constant" title="'+esc(v)+'">'+esc(v.replaceAll('_',' '))+'</bdi>'],{value:v});
      const args=r.clauses[i].body[1][0]==='role'?[role,entry]:[entry,role];
      return form('clause',[form('equal',args)],{bindings:[]});
    })
  };
  const branches=r.clauses.map(c=>sentence({...r,clauses:[c]},lex,true));
  if(branches.some(branch=>!branch))return null;
  const scope=labels.length===1&&labels[0]==='מקרה'?'':'לעניין '+join(labels.map(name),'ו')+', ';
  return {lead:scope+'די באחת מהחלופות שלהלן',items:branches};
}

export function alternatives(r,lex,register,annotate) {
  const groups=groundSentences(r,lex);
  if(!groups||!groups.items.every((item,i)=>matchesClause(item,r.clauses[i])))return null;
  return {
    lead:groups.lead,
    items:groups.items.map((branch,i)=>html(branch,(node,env,origin)=>
      register(node,env,{...origin,clause:i}),(piece,text)=>annotate?.(piece,text,i)))
  };
}

export function sentence(r,lex,conditionOnly=false) {
  const plan=clausePlan(r,lex.lookup);
  if(!plan||conditionOnly&&plan.frame==='explicit')return null;
  const {tree,env,clause,bindings}=plan;
  const shared=plan.frame==='shared', bound=plan.frame==='explicit';
  const types=bindings.map(b=>lex.sort(b.sort));
  const refs=bindings.map(({variable:v},i)=>{
    const type=types[i];
    if(types.indexOf(type)===types.lastIndexOf(type))return type;
    return type+' '+v.replaceAll('_',' ')+(/^[א-ת]$/.test(v)?'׳':'');
  });
  // Two disjoint scopes can bind the same spelling independently.
  if(new Set(refs.slice(0,env.length)).size!==env.length||
     bindings.some(b=>b.outer?.some(i=>refs[i]===refs[b.slot])))return null;
  const forms=lex.frame(r);
  function word(x){
    const id=x.call[1], entry=lex.lookup(id);
    const local=lex.frame(entry)?.words[id];
    if(local)return local;
    if(signature(entry)==='אדם'&&persons.has(id))return {personNoun:spaced(id)};
  }
  const phrase=x=>x.call&&word(x)?.[x.op==='not'?'negative':'positive'];
  function role(slot,text='') {
    return form('role',[text],{value:bindings[slot].variable,slot});
  }
  function mark(x,text,realization) {
    const context=x.scope.env;
    const origin={negative:x.op==='not',slots:x.slots.map(i=>x.scope.slots.indexOf(i))};
    if(x.antecedent)origin.antecedent=true;
    if(bound){
      origin.references=x.slots.map(i=>refs[i]);
      origin.witnesses=x.slots.map(i=>i>=r.roles.length);
      origin.scopes=x.slots.map(i=>bindings[i].scope);
      origin.identities=x.slots;
    }
    if(realization){
      origin.syntax=realization.syntax;
      origin.mentions=Array(x.slots.length);
      const parts=realization.parts.map(part=>{
        if(typeof part==='string')return esc(part);
        const {position,text}=part;
        origin.mentions[position]=text;
        return {...role(x.slots[position],esc(text)),position};
      });
      return form('call',parts,{value:x.call[1],call:x.call,context,origin,realized:true});
    }
    return form('call',x.slots.map(i=>role(i)),{
      value:x.call[1],call:x.call,context,origin,text:esc(text)
    });
  }
  function verb(x,relative=false){
    const entry=x.call&&word(x)?.verb;
    if(!entry)return null;
    const nouns=x.slots.map(i=>lex.noun(bindings[i].sort,refs[i],refs[i]!==types[i]));
    const words=inflect(entry,lex.lookup(x.call[1]).roles,nouns,x.op==='not',{relative});
    return words&&mark(x,null,words);
  }
  function finite(x){
    const atom=verb(x);
    return atom&&x.op==='not'?form('not',[atom]):atom;
  }
  function premise(x,text,before='',after='') {
    const atom=mark(x,text);
    return x.op==='not'?form('not',[before,atom,after]):atom;
  }
  function fill(x,pattern,implicit=-1){
    const args=x.slots.map(i=>refs[i]);
    const indices=Array.from(pattern.matchAll(/\{(\d+)\}/g),m=>Number(m[1])-1);
    if(implicit>=0)indices.push(implicit);
    if(indices.length!==args.length||indices.sort((a,b)=>a-b).some((slot,i)=>slot!==i))
      throw Error('Each argument must occur once in '+x.call[1]);
    return pattern.replace(/\{(\d+)\}/g,(_,i)=>{
      const ref=args[Number(i)-1];
      return bound&&ref==='אדם'?'אדם זה':ref;
    });
  }
  function condition(x){
    const text=lex.term(x.call[1]);
    return mark(x,/(^| )(או|וגם)($| )/.test(text)?'״'+text+'״':text);
  }

  function quantified(x,negative=false,continuation=false){
    const {slot,variable,sort}=x.binding;
    const exists=x.op==='some';
    const bind=parts=>form(x.op,parts,{value:[variable,sort],slot});
    const bound=exists&&!continuation&&boundedValue(x.body,slot);
    const chain=exists&&x.body.op==='some';
    const [guard,result]=x.body.parts??[];
    const restriction=!exists&&x.body.op==='or'&&x.body.parts.length===2&&
      guard.op==='not'&&guard.call&&guard.slots.includes(slot);
    const parts=[];
    if(chain){
      parts.push(name(refs[slot]),quantified(x.body,false,true));
    }else if(restriction){
      // Only the body of this universal is an implication. No assertion
      // is made that anyone satisfies its antecedent.
      const condition=point({...guard,op:'call',antecedent:true});
      parts.push(name(refs[slot]),', ',form('implies',[cue('אם'),' ',condition,', ',cue('אז'),' ',point(result)]));
    }else if(bound){
      const {subject,test}=bound;
      const args=subject.slots.slice(0,-1).map(i=>refs[i]);
      const descriptor='ל״'+lex.term(subject.call[1])+'״'+(args.length?' ('+args.join(', ')+')':'');
      const date=lex.calendar(sort)&&dateLiteral(test.right.value);
      const value=literal(test.right,date||'<bdi dir="ltr">'+esc(test.right.value)+'</bdi>');
      const predicate=compare(test,role(slot),value,date?calendarTests:tests,date?' ':'');
      parts.push(form('relative',[mark(subject,descriptor),date?' תאריך':' ערך ש',predicate]));
    }else{
      parts.push(name(refs[slot]),exists?' כך ש':x.body.parts?' ':' מתקיים ש',point(x.body));
    }
    if(continuation)return bind([cue(chain?', ':' ו'),...parts]);
    if(negative)return form('not',[cue(chain?'אין צירוף של':'אין'),' ',bind(parts)]);
    return bind([cue(chain?'יש צירוף של':exists?'יש':'לכל'),' ',...parts]);
  }

  function point(x,person=false){
    if(x.op==='some'||x.op==='every')return quantified(x);
    if(x.op==='not'&&x.body){
      if(x.body.op==='some')return quantified(x.body,true);
      if(x.body.parts){
        const lead=x.body.op==='and'?'התנאים שלהלן אינם מתקיימים כולם יחד':'אף אחד מאלה אינו מתקיים';
        return form('not',[cue(lead),':',form(x.body.op,list(x.body.parts.map(y=>point(y))))]);
      }
      return form('not',[cue('התנאי הבא אינו מתקיים'),':',...list([point(x.body)])]);
    }
    if(x.op==='compare')return comparison(x,refs,lex);
    if(x.parts){
      const bare=y=>y.op==='not'&&!word(y);
      if(shared&&x.parts.every(bare)){
        const all=x.op==='and';
        const lead=all?(person?'לא מתקיים בו אף אחד מאלה':'לא מתקיים אף אחד מאלה'):
          (person?'לפחות אחד מהתנאים הבאים אינו מתקיים בו':'לפחות אחד מהתנאים הבאים אינו מתקיים');
        return group(all?'none':'notAll',lead,x.parts.map(condition));
      }
      if(shared&&x===tree&&x.op==='and'){
        const cut=x.parts.findIndex(bare);
        if(cut>0&&!x.parts.slice(0,cut).some(y=>y.parts)&&cut<=x.parts.length-2&&x.parts.slice(cut).every(bare)){
          const required=cut===1?point(x.parts[0]):group('and',person?'מתקיימים בו כל אלה':intro('and'),
            x.parts.slice(0,cut).map(y=>point(y)));
          const lead='ובלבד שלא יתקיים אף אחד מאלה';
          return form('except',[required,cut===1?', ':' ',cue(lead),':',...list(x.parts.slice(cut).map(condition))]);
        }
      }
      const lead=person?(x.op==='or'?'מתקיים בו לפחות אחד מאלה':'מתקיימים בו כל אלה'):intro(x.op);
      return group(x.op,lead,x.parts.map(y=>point(y)));
    }
    const inflected=finite(x);
    if(inflected)return inflected;
    if(x.call&&word(x)?.verb){
      // Do not silently share a tuple when a reviewed direction no longer fits.
      return premise(x,'״'+lex.term(x.call[1])+'״ ('+x.slots.map(i=>refs[i]).join(', ')+')','',cue(' אינו מתקיים'));
    }
    if(!shared){
      const args=x.slots.map(i=>refs[i]);
      if(!x.call){
        const neg=x.op==='not';
        const both=form('equal',[role(x.slots[0],name(args[0])),
          ' לבין ',role(x.slots[1],name(args[1]))]);
        if(neg)return form('not',[cue('אין זהות בין '),both]);
        both.parts.unshift(cue('יש זהות בין '));
        return both;
      }
      if(args.length===1&&word(x)?.personNoun){
        const subject=args[0]==='אדם'?'האדם':args[0];
        return premise(x,subject+(x.op==='not'?' אינו ':' הוא ')+word(x).personNoun);
      }
      const pattern=word(x)?.[x.op==='not'?'negativePattern':'pattern'];
      if(pattern)return premise(x,fill(x,pattern));
      const label='״'+lex.term(x.call[1])+'״';
      if(bound)return premise(x,label+' ('+args.join(', ')+')','',cue(' אינו מתקיים'));
      const atom=mark(x,label);
      const about=' לגבי '+join(args.map(name),'ו');
      if(x.op==='not')return form('not',[atom,cue(' אינו חל'),about]);
      atom.after=' חל'+about;
      return atom;
    }
    if(phrase(x))return premise(x,phrase(x));
    if(word(x)?.personNoun)return premise(x,(x.op==='not'?'אינו ':'הוא ')+word(x).personNoun);
    const text=lex.term(x.call[1]);
    if(x.op!=='not')return condition(x);
    if(past.has(text.split(' ')[0])&&!/(^| )(או|וגם|לא|אלא|ו[^ ]+)($| )/.test(text))
      return premise(x,'לא '+text);
    return premise(x,'״'+text+'״','התנאי ',cue(' אינו מתקיים'));
  }

  const wrap=(...parts)=>form('clause',parts,{bindings:plan.bindings});
  if(bound){
    const relative=relativeSubject(plan);
    if(relative){
      const {subject,head,modifier,sort,dependent}=relative;
      const noun=word(subject)?.nominal;
      if(noun?.slot===head+1){
        const unique=noun.definite&&lex.unique(subject.call[1],head);
        const lead=mark(subject,fill(subject,unique?noun.definite:noun.text,head));
        if(unique)lead.origin.assumption=unique.bound.assumption;
        const inflected=verb(modifier,true);
        if(inflected&&inflected.origin.syntax.subject===dependent){
          return wrap('אם ',form('relative',unique?[lead,' ',inflected]:[cue('יש'),' ',lead,' ש',inflected]));
        }
        const relativeVerb=modifier.call&&word(modifier)?.relative;
        if(relativeVerb&&relativeVerb.slot===dependent+1){
          // A definite subject needs an independent verb, not a restrictive relative.
          const detail=mark(modifier,fill(modifier,relativeVerb.text,dependent));
          return wrap('אם ',form('relative',unique?[lead,' ',detail]:[cue('יש'),' ',lead,' ש',detail]));
        }
        if(modifier.op==='compare'&&lex.calendar(sort)){
          const date=dateLiteral(modifier.right.value);
          if(date){
            const test=compare(modifier,role(modifier.left.slot),literal(modifier.right,date),
              unique?datePredicate:calendarTests);
            return wrap('אם ',form('relative',unique?[lead,test]:[cue('יש'),' ',lead,test]));
          }
        }
      }
    }
    const scope=join(refs.slice(0,r.roles.length).map(name),'ו');
    if(tree.op==='compare'&&!clause.witnesses.length&&plan.bindings.every(b=>b.uses.length))
      return wrap('אם ',point(tree));
    const witnesses=refs.slice(r.roles.length,env.length);
    const binder=witnesses.length?'יש '+join(witnesses.map(name),'ו')+
      (tree.parts&&witnesses.length===1&&witnesses[0]==='אדם'?' שלגביו ':' כך ש'):'';
    return wrap('לעניין '+scope+', אם '+binder,point(tree));
  }
  if(conditionOnly)return wrap(point(tree));

  if(shared){
    const action=finite(tree);
    if(action)return wrap('אם ',action);
  }
  if(shared&&forms){
    const parts=tree.op==='and'?tree.parts:[tree];
    const first=parts[0], noun=first.op==='call'&&word(first)?.noun;
    if(first.op==='call'&&word(first)?.personVerb&&parts.length>1&&
       parts.slice(1).every(x=>x.op==='not'&&word(x)?.personNoun)){
      const action=mark(first,word(first).personVerb);
      const excluded=parts.slice(1).map(x=>mark(x,word(x).personNoun));
      return wrap('מי ש',form('except',[action,', ',cue('למעט'),' ',...sequence(excluded,cue(' או '))]));
    }
    const rest=noun?parts.slice(1):parts;
    const scope=forms.scope?', '+esc(forms.scope)+',':'';
    if(forms.subject&&tree.op==='or'&&tree.parts.every(phrase)){
      const pronoun=forms.gender==='f'?'בה':'בו';
      return wrap(esc(forms.subject)+' ש',group('or','מתקיים '+pronoun+scope+' לפחות אחד מאלה',tree.parts.map(y=>point(y))));
    }
    if((noun||forms.subject)&&!scope&&rest.length&&rest.every((x,i)=>phrase(x)||(i===rest.length-1&&i>0&&x.op==='or'&&x.parts.every(phrase)))){
      const modifiers=sequence(rest.map(y=>point(y)),cue(' ו'),cue(' ו'));
      const parts=noun?[mark(first,noun),' ש',...modifiers]:modifiers;
      return wrap(noun?'':esc(forms.subject)+' ש',tree.op==='and'?form('and',parts):parts[0]);
    }
  }

  const labels=refs;
  const scope=join(labels.map(name),'ו');
  if(r.roles.length===1&&labels[0]==='מקרה')return wrap('אם ',point(tree));
  if(!shared&&forms?.actor&&tree.parts){
    const [subject,...others]=labels;
    const about=join(others.map(name),'ול');
    const quantifier=tree.op==='or'?'לפחות אחד מאלה':'כל אלה';
    const verb=tree.op==='or'?'מתקיים':'מתקיימים';
    const pronoun=forms.gender==='f'?'לגביה':'לגביו';
    return wrap(name(subject)+' ש',group(tree.op,verb+' '+pronoun+', ביחס ל'+about+', '+quantifier,
      tree.parts.map(y=>point(y))));
  }
  if(shared&&r.roles[0][1]==='אדם'&&r.roles.length<=2&&tree.parts){
    const subject=r.roles.length===2?'לעניין '+name(lex.sort(r.roles[1][1]))+', אדם':'אדם';
    return wrap(subject+' ש',point(tree,true));
  }
  return wrap('לעניין '+scope+', אם ',point(tree));
}
const tests={'<':'קטן מ־','≤':'אינו עולה על ','=':'שווה ל־','≥':'אינו קטן מ־','>':'גדול מ־'};
const datePredicate={'<':'חל לפני ','≤':'אינו מאוחר מ־','=':'חל ב־','≥':'אינו מוקדם מ־','>':'חל אחרי '};
const calendarTests={'<':'לפני ','≤':'לא יאוחר מ־','=':'ביום ','≥':'לא לפני ','>':'אחרי '};
const operations={add:'ועוד',sub:'פחות',mul:'כפול'};
const months='ינואר פברואר מרץ אפריל מאי יוני יולי אוגוסט ספטמבר אוקטובר נובמבר דצמבר'.split(' ');

function dateLiteral(value){
  if(!/^[1-9][0-9]{7}$/.test(value))return null;
  const year=Number(value.slice(0,4)),month=Number(value.slice(4,6)),day=Number(value.slice(6));
  const date=new Date(Date.UTC(year,month-1,day));
  if(date.getUTCFullYear()!==year||date.getUTCMonth()!==month-1||date.getUTCDate()!==day)return null;
  return '<bdi title="'+value+'">'+day+' ב'+months[month-1]+' '+year+'</bdi>';
}

function literal(x,text){
  return form('value',[text],{value:x.value});
}
function compare(x,left,right,words,space=' '){
  const operator=words[x.test];
  return form('compare',[left,space,cue(operator),right],{value:x.test});
}
function comparison(x,refs,lex){
  const {left,right}=x;
  function quantity(q){
    if(q.op==='role')return form('role',[name(refs[q.slot])],{slot:q.slot,value:q.source[1]});
    if(q.op==='value')return literal(q,'<bdi dir="ltr">'+esc(q.value)+'</bdi>');
    return form(q.op,['(',quantity(q.left),' ',cue(operations[q.op]),' ',quantity(q.right),')']);
  }
  if(left.op==='role'&&right.op==='value'&&lex.calendar(left.sort)){
    const date=dateLiteral(right.value);
    if(date)return compare(x,quantity(left),literal(right,date),calendarTests);
  }
  const result=compare(x,quantity(left),quantity(right),tests);
  result.parts.unshift('הערך של ');
  return result;
}
