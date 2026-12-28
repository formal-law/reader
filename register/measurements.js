import {escape as esc, name} from './structure.js';
import {quantityName} from './fields.js';
import {form, cue} from './layout.js';

export const limits={'<':'קטן ממש מהערך הנקוב','≤':'לכל היותר','=':'','≥':'לפחות','>':'גדול ממש מהערך הנקוב'};
export const tests={'<':'קטן מ־','≤':'אינו עולה על ','=':'שווה ל־','≥':'אינו קטן מ־','>':'גדול מ־'};
export const datePredicate={'<':'חל לפני ','≤':'אינו מאוחר מ־','=':'חל ב־','≥':'אינו מוקדם מ־','>':'חל אחרי '};
export const calendarTests={'<':'לפני ','≤':'לא יאוחר מ־','=':'ביום ','≥':'לא לפני ','>':'אחרי '};
const reversedTest={'<':'>','≤':'≥','=':'=','≥':'≤','>':'<'};
const startOrder={'≤':'אינה מאוחרת מ','>':'מאוחרת מ'};
const operations={add:'ועוד',sub:'פחות',mul:'כפול'};
const months='ינואר פברואר מרץ אפריל מאי יוני יולי אוגוסט ספטמבר אוקטובר נובמבר דצמבר'.split(' ');
function calendarText(value){
  if(!/^[1-9][0-9]{7}$/.test(value))return null;
  const year=Number(value.slice(0,4)),month=Number(value.slice(4,6)),day=Number(value.slice(6));
  const date=new Date(Date.UTC(year,month-1,day));
  if(date.getUTCFullYear()!==year||date.getUTCMonth()!==month-1||date.getUTCDate()!==day)return null;
  return day+' ב'+months[month-1]+' '+year;
}
export function dateLiteral(value,source=value){
  const text=calendarText(value);
  return text&&'<bdi title="'+esc(source)+'">'+text+'</bdi>';
}

// A position within a day is not an hour. Only the lower boundary 00
// licenses "before that day" or "on or after that day". A comparison
// against 01, or an equality with 00, still needs the exact position.
function boundDay(lex,sort,value,test){
  if(lex.calendar(sort)&&value.length===8)return value;
  if(!lex.orderedDay(sort)||!/^\d{8}00$/.test(value)||!['<','≥'].includes(test))return null;
  return value.slice(0,8);
}
export function dateBound(lex,sort,value,test){
  const day=boundDay(lex,sort,value,test);
  return day&&dateLiteral(day,value);
}

// A unary date predicate may itself be exactly one cutoff. Keep its
// link as the predicate, and take both the date and the inclusion of
// the endpoint from its definition. No inference from the name.
export function dateRestriction(lex,test){
  if(test.args.length!==1)return;
  const row=lex.lookup(test.call[1]);
  if(row.coverage||row.clauses?.length!==1)return;
  const [[variable,sort]]=row.roles,[clause]=row.clauses;
  const [kind,operator,left,right]=clause.body;
  if(clause.witnesses.length||kind!=='compare')return;
  const [role,value,op]=left[0]==='value'?[right,left,reversedTest[operator]]:[left,right,operator];
  if(role[0]!=='role'||role[1]!==variable||value[0]!=='value')return;
  const day=calendarText(boundDay(lex,sort,value[1],op));
  if(!day)return;
  const sign=test.op==='not'?{'<':'≥','≤':'>','>':'≤','≥':'<'}[op]:op;
  return {'<':'לפני '+day,'≤':'לא יאוחר מ־'+day,'=':'ב־'+day,
    '≥':'ב־'+day+' או לאחר מכן','>':'אחרי '+day}[sign];
}

export function literal(x,text){
  return form('value',[text],{value:x.value});
}
export function compare(x,left,right,words,space=' '){
  const operator=words[x.test];
  return form('compare',[left,space,cue(operator),right],{value:x.test,source:x.source});
}

const quantityLimits={'<':'פחות מ־','≤':'לכל היותר ','=':'בדיוק ','≥':'לפחות ','>':'יותר מ־'};

// Preserve every bound, in order, even if they conflict. The caller
// supplies the same bound slot for each comparison. An invalid date in
// a range keeps both endpoints numeric.
export function bounds(terms,role,lex,{definite=false,quantity}={}){
  if(!terms.length||terms.some(t=>t.op!=='compare'||t.left.op!=='role'||
    t.left.slot!==terms[0].left.slot||t.right.op!=='value'))return null;
  const {slot,sort}=terms[0].left;
  const days=terms.map(t=>dateBound(lex,sort,t.right.value,t.test));
  const dated=days.every(Boolean);
  const measured=quantity&&!lex.calendar(sort);
  const unit=measured&&(quantity.plural??quantity.unit);
  // A plural count noun has no automatic singular or dual form.
  if(unit&&terms.some(t=>!/^([3-9]|[1-9][0-9]+)$/.test(t.right.value)))return null;
  const operators=dated?(definite?datePredicate:calendarTests):measured?quantityLimits:tests;
  const predicates=terms.map((test,i)=>{
    const digits=esc(lex.digits(sort,test.right.value));
    const text=dated?days[i]:'<bdi dir="ltr">'+digits+'</bdi>';
    return compare(test,role(slot),literal(test.right,text),operators,'');
  });
  return {dated,measured,predicates,unit};
}
// The calendar uses YYYYMMDD integers. An ordered instant may also
// have a two-digit position within its day. Keep the original factor
// order even when it makes no difference to the wording.
function calendarComparison(x,subject,lex,refs){
  const {left,right}=x;
  function endpoint(q,other,onLeft){
    if(q.op==='role'&&lex.yearSpan(q.sort))return {term:subject(q),role:true,sort:q.sort};
    const base=q.op==='add'?q.left:q;
    const delta=q.op==='add'?q.right:null;
    if(delta&&(delta.op!=='value'||!/^([1-9][0-9]*)$/.test(delta.value)))return;
    if(base.op==='role'&&lex.yearSpan(base.sort)&&/^[1-9][0-9]{0,2}0000$/.test(delta?.value)){
      const length=delta.value.slice(0,-4);
      const years=lex.duration('שנים',length);
      if(!years)return;
      // Never normalise 29 February to a neighbouring day.
      const verb=length==='1'?'תחלוף ':'יחלפו ';
      const term=form('anniversary',[onLeft?'המועד שבו ':'',verb,form('value',[esc(years)],{value:length}),' ',cue('מ'),subject(base)],{source:q.source});
      return {term,anniversary:true,sort:base.sort};
    }
    if(base.op!=='mul')return;
    const reversed=base.left.op==='value';
    const [field,factor]=reversed?[base.right,base.left]:[base.left,base.right];
    if(field.op!=='role'||factor.op!=='value')return;
    const year=field.sort==='שנה'&&factor.value==='10000';
    const day=lex.yearSpan(field.sort)&&factor.value==='100'&&other.op==='role'&&lex.orderedDay(other.sort);
    if(!year&&!day)return;
    const ref=refs[field.slot],plain=ref===lex.sort(field.sort);
    function scaled(text){
      const value=literal(factor,''),unit={...subject(field),parts:[name(text)]};
      return form('mul',reversed?[value,unit]:[unit,value],{source:base.source,cell:true});
    }
    if(!delta||delta.value===factor.value){
      // YYYY0000 separates years but is not itself a date. Only the
      // half-open bounds beginning there represent a calendar boundary.
      if(!(onLeft?['≤','>']:['≥','<']).includes(x.test))return;
      const which=plain?(year?'השנה':'היום הנדון'):ref;
      if(!delta)return {term:scaled('תחילת '+which),boundary:true,day};
      const label=plain?(year?'השנה':'היום'):which;
      const prefix=plain?'תחילת ':year?'תחילת השנה שאחרי ':'תחילת היום שאחרי ';
      const suffix=plain?(year?' הבאה':' הבא'):'';
      const term=form('add',[cue(prefix),scaled(label),literal(delta,suffix)],{source:q.source});
      return {term,boundary:true,day};
    }
    if(!year||delta.value.length>4)return;
    const n=Number(delta.value),m=Math.floor(n/100),d=n%100;
    // 0229 needs an independent fact about the chosen year.
    if(!dateLiteral('2001'+delta.value.padStart(4,'0')))return;
    const date=literal(delta,d+' ב'+months[m-1]);
    const unit=scaled(plain?'באותה שנה':'ב'+ref);
    return {term:form('monthDay',[date,' ',unit],{source:q.source})};
  }
  const a=endpoint(left,right,true),b=endpoint(right,left,false);
  if(a?.day)return compare(x,a.term,subject(right),startOrder);
  if(b?.day)return compare(x,subject(left),b.term,left.sort==='עת'?
    {'<':'קודמת ל','≥':'אינה מוקדמת מ'}:{'<':'קודם ל','≥':'אינו מוקדם מ'});
  if(!a||!b||a.role&&b.role||a.sort&&b.sort&&a.sort!==b.sort)return;
  if(b.anniversary){
    const ops=a.boundary?{'≤':'אינה מאוחרת מהמועד שבו ','>':'מאוחרת מהמועד שבו '}:
      {'<':'קודם למועד שבו ','≤':'אינו מאוחר מהמועד שבו ','=':'הוא המועד שבו ','≥':'אינו מוקדם מהמועד שבו ','>':'מאוחר מהמועד שבו '};
    return compare(x,a.term,b.term,ops);
  }
  const suffix=b.role||b.boundary?'':'־';
  if(a.boundary)return compare(x,a.term,b.term,{[x.test]:startOrder[x.test]+suffix});
  const ops={'<':'חל לפני ','≤':'אינו מאוחר מ'+suffix,'=':b.role?'חל באותו יום כמו ':'חל ב־','≥':'אינו מוקדם מ'+suffix,'>':'חל אחרי '};
  return compare(x,a.term,b.term,ops);
}
export function comparison(x,refs,lex,aggregate,calendarDay,agreement){
  const {left,right}=x;
  function quantity(q){
    if(q.op==='count'||q.op==='sum')return aggregate(q);
    if(q.op==='size')return form('size',[cue('מספר הערכים מסוג'),' ',name(lex.sort(q.sort))],{value:q.sort});
    if(q.op==='measured')return form('measured',['<bdi dir="ltr">'+esc(lex.digits(q.sort,q.value))+'</bdi> ',
      cue('ביחידות של'),' ',name(lex.sort(q.sort))],{value:[q.value,q.sort]});
    if(q.op==='role')return form('role',[name(refs[q.slot])],{slot:q.slot,value:q.source[1]});
    if(q.op==='value')return literal(q,'<bdi dir="ltr">'+esc(q.value)+'</bdi>');
    return form(q.op,['(',quantity(q.left),' ',cue(operations[q.op]),' ',quantity(q.right),')'],{source:q.source});
  }
  // Write a bound relative to another date in the same calendar. An
  // arbitrary sum, offset expression or relation retains its full formula.
  if(left.op==='sum'&&right.op==='add'&&right.right.op==='value'){
    const end=calendarDay?.(left,true), start=calendarDay?.(right.left,true);
    const duration=end&&start&&end.unit===start.unit&&
      left.body.call[1]===right.left.body.call[1]&&lex.duration(end.unit,right.right.value);
    if(duration){
      const offset=form('add',[start,' ',cue('עוד'),' ',literal(right.right,esc(duration))],{source:right.source});
      const words={'<':'חל לפני היום','≤':'אינו מאוחר מהיום','=':'חל ביום','≥':'אינו מוקדם מהיום','>':'חל אחרי היום'};
      const prefix=words[x.test]+' המתקבל כשמוסיפים ל';
      return form('compare',[end,' ',cue(prefix),offset],{value:x.test,source:x.source});
    }
  }
  function subject(q){
    const text=refs[q.slot];
    const plain=text===lex.sort(q.sort);
    const amount=lex.prose&&quantityName(text);
    const definite=plain&&lex.noun(q.sort,text,false)?.definite;
    const label=plain?amount||definite||'ה'+text:text;
    return form('role',[name(label)],{slot:q.slot,value:q.source[1]});
  }
  const shifted=lex.prose&&calendarComparison(x,subject,lex,refs);
  if(shifted)return shifted;
  if(left.op==='value'&&right.op==='role'){
    // Only the eligibility check reads the bound from the role's
    // perspective. Speak and inspect both operands in source order.
    const date=dateBound(lex,right.sort,left.value,reversedTest[x.test]);
    if(date){
      const start=left.value.length===10;
      const words=start?startOrder:
        {'<':'חל לפני ','≤':'אינו מאוחר מ','=':'הוא ','≥':'אינו מוקדם מ','>':'חל אחרי '};
      return compare(x,literal(left,start?'תחילת יום '+date:date),subject(right),words);
    }
  }
  if(left.op==='role'&&right.op==='value'){
    const date=dateBound(lex,left.sort,right.value,x.test);
    if(date){
      const words=left.sort==='עת'?{'<':'חלה לפני ','≤':'אינה מאוחרת מ־','=':'חלה ביום ','≥':'אינה מוקדמת מ־','>':'חלה אחרי '}:
        lex.prose||lex.orderedDay(left.sort)?datePredicate:
        {'<':'חל לפני ','≤':'חל לא יאוחר מ־','=':'חל ביום ','≥':'חל לא לפני ','>':'חל אחרי '};
      return compare(x,subject(left),literal(right,date),words);
    }
  }
  if(left.op==='role'&&right.op==='role'&&left.sort===right.sort&&lex.temporal(left.sort)){
    const female=lex.noun(left.sort,refs[left.slot],false)?.agreement==='f';
    const order=female?{'<':'קודמת ל־','≤':'אינה מאוחרת מ־','=':'זהה ל־','≥':'אינה מוקדמת מ־','>':'מאוחרת מ־'}:
      {'<':'קודם ל־','≤':'אינו מאוחר מ־','=':'זהה ל־','≥':'אינו מוקדם מ־','>':'מאוחר מ־'};
    // A Hebrew preposition attaches directly to a named time.
    if(lex.prose&&/^(מועד|יום|רגע|תאריך|זמן|עת) [א-ת]/u.test(refs[right.slot]))
      order[x.test]=order[x.test].replace(/־$/u,'');
    return compare(x,subject(left),subject(right),order);
  }
  if(left.op==='role'&&lex.countNoun(left.sort)){
    if(lex.prose&&left.sort==='שנה'&&right.op==='value'&&/^[1-9]\d{3}$/.test(right.value)){
      const years={'<':'קודמת לשנת ','≤':'אינה מאוחרת משנת ','=':'היא שנת ','≥':'אינה מוקדמת משנת ','>':'מאוחרת משנת '};
      return compare(x,subject(left),quantity(right),years);
    }
    const amount=quantityName(lex.sort(left.sort));
    const female=agreement?agreement==='f':!amount&&lex.noun(left.sort,refs[left.slot],false)?.agreement==='f';
    const words=female?{'<':'קטנה מ־','≤':'אינה עולה על ','=':'היא ','≥':'היא לפחות ','>':'גדולה מ־'}:
      {'<':'קטן מ־','≤':'אינו עולה על ','=':'הוא ','≥':'הוא לפחות ','>':'גדול מ־'};
    const bound=right.op==='value'?literal(right,'<bdi dir="ltr">'+esc(lex.digits(left.sort,right.value))+'</bdi>'):
      right.op==='role'&&right.sort===left.sort?subject(right):quantity(right);
    return compare(x,subject(left),bound,words);
  }
  if(left.op==='count'||left.op==='size'){
    const words={'<':'קטן מ־','≤':'אינו עולה על ','=':'הוא ','≥':'הוא לפחות ','>':'עולה על '};
    return compare(x,quantity(left),quantity(right),words);
  }
  if(left.op==='sum')return compare(x,quantity(left),quantity(right),tests);
  const result=compare(x,quantity(left),quantity(right),tests);
  if(!lex.prose||left.op==='role')result.parts.unshift('הערך של ');
  return result;
}
