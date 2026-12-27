import {escape as esc, name} from './structure.js';
import {form, cue} from './layout.js';

export const limits={'<':'קטן ממש מהערך הנקוב','≤':'לכל היותר','=':'','≥':'לפחות','>':'גדול ממש מהערך הנקוב'};
export const tests={'<':'קטן מ־','≤':'אינו עולה על ','=':'שווה ל־','≥':'אינו קטן מ־','>':'גדול מ־'};
export const datePredicate={'<':'חל לפני ','≤':'אינו מאוחר מ־','=':'חל ב־','≥':'אינו מוקדם מ־','>':'חל אחרי '};
export const calendarTests={'<':'לפני ','≤':'לא יאוחר מ־','=':'ביום ','≥':'לא לפני ','>':'אחרי '};
const operations={add:'ועוד',sub:'פחות',mul:'כפול'};
const months='ינואר פברואר מרץ אפריל מאי יוני יולי אוגוסט ספטמבר אוקטובר נובמבר דצמבר'.split(' ');

export function dateLiteral(value){
  if(!/^[1-9][0-9]{7}$/.test(value))return null;
  const year=Number(value.slice(0,4)),month=Number(value.slice(4,6)),day=Number(value.slice(6));
  const date=new Date(Date.UTC(year,month-1,day));
  if(date.getUTCFullYear()!==year||date.getUTCMonth()!==month-1||date.getUTCDate()!==day)return null;
  return '<bdi title="'+value+'">'+day+' ב'+months[month-1]+' '+year+'</bdi>';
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
  const days=lex.calendar(sort)&&terms.map(t=>dateLiteral(t.right.value));
  const dated=days&&days.every(Boolean);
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
export function comparison(x,refs,lex,aggregate,calendarDay){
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
  if(left.op==='role'&&right.op==='value'&&lex.calendar(left.sort)){
    const date=dateLiteral(right.value);
    if(date)return compare(x,quantity(left),literal(right,date),calendarTests);
  }
  if(left.op==='role'&&right.op==='role'&&left.sort===right.sort&&lex.temporal(left.sort)){
    const order={'<':'קודם ל־','≤':'אינו מאוחר מ־','=':'זהה ל־','≥':'אינו מוקדם מ־','>':'מאוחר מ־'};
    return compare(x,quantity(left),quantity(right),order);
  }
  if(left.op==='role'&&right.op==='value'&&lex.countNoun(left.sort)){
    const words={'<':'קטן מ־','≤':'אינו עולה על ','=':'הוא ','≥':'הוא לפחות ','>':'גדול מ־'};
    const result=compare(x,quantity(left),quantity(right),words);
    if(refs[left.slot]===lex.sort(left.sort))result.parts.unshift('ה');
    return result;
  }
  if(left.op==='count'||left.op==='size'){
    const words={'<':'קטן מ־','≤':'אינו עולה על ','=':'הוא ','≥':'הוא לפחות ','>':'עולה על '};
    return compare(x,quantity(left),quantity(right),words);
  }
  if(left.op==='sum')return compare(x,quantity(left),quantity(right),tests);
  const result=compare(x,quantity(left),quantity(right),tests);
  result.parts.unshift('הערך של ');
  return result;
}
