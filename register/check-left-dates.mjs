import assert from 'node:assert/strict';
import {lexicon,sentence} from './hebrew.js';
import {html,matchesClause} from './layout.js';
import {dateRestriction} from './measurements.js';

const calendar={prose:true,calendar:['תאריך'],orderedDays:['רגע']};
const date='20240229',start=date+'00',day='29 בפברואר 2024';
const ref=['role','d'];
function rule(sort,op,value,left=true){
  const literal=['value',value];
  const body=['compare',op,...(left?[literal,ref]:[ref,literal])];
  return {name:'cutoff',roles:[['d',sort]],clauses:[{body,witnesses:[]}]};
}
function render(...args){
  const r=rule(...args),lex=lexicon({inputs:[],relations:[r]},calendar);
  const plan=sentence(r,lex),[clause]=r.clauses;
  assert(matchesClause(plan,clause));
  const seen=[];
  const markup=html(plan,()=>1,node=>seen.push(node.source));
  assert.deepEqual(seen,[clause.body]);
  return {markup,text:markup.replace(/<[^>]+>/gu,'')};
}
for(const [op,words] of [['<','חל לפני התאריך'],['≤','אינו מאוחר מהתאריך'],['=','הוא התאריך'],
                         ['≥','אינו מוקדם מהתאריך'],['>','חל אחרי התאריך']]){
  const {markup,text}=render('תאריך',op,date);
  assert.equal(text,'אם '+day+' '+words);
  assert(markup.includes('title="'+date+'"'));
}
assert.equal(render('תאריך','≤',date,false).text,'אם התאריך אינו מאוחר מ־'+day);
assert.equal(render('תאריך','≥',date,false).text,'אם התאריך אינו מוקדם מ־'+day);

// A day-start on the left denotes a whole-day cutoff only for ≤ and >.
for(const [op,words] of [['≤','אינה מאוחרת מהרגע'],['>','מאוחרת מהרגע']]){
  const {markup,text}=render('רגע',op,start);
  assert.equal(text,'אם תחילת יום '+day+' '+words);
  assert(markup.includes('title="'+start+'"'));
}
for(const op of ['<','=','≥'])assert(render('רגע',op,start).text.includes(start));
for(const [sort,value] of [['תאריך','20230229'],['תאריך','20240000'],['תאריך',start],
                         ['רגע',date],['רגע','2023022900'],['רגע',date+'01'],['רגע',date+'99'],
                         ['שקלים',date],['שקלים',start]]){
  assert(render(sort,'≤',value).text.includes(value));
}

// An event can also call a unary restriction defined by the same comparison.
function restriction(sort,op,value,negative=false){
  const r=rule(sort,op,value),lex=lexicon({inputs:[],relations:[r]},calendar);
  return dateRestriction(lex,{op:negative?'not':'call',args:[ref],call:['call',r.name,[ref]]});
}
assert.equal(restriction('תאריך','<',date),'אחרי '+day);
assert.equal(restriction('תאריך','<',date,true),'לא יאוחר מ־'+day);
assert.equal(restriction('תאריך','=',date,true),undefined);
assert.equal(restriction('רגע','≤',start),'ב־'+day+' או לאחר מכן');
assert.equal(restriction('רגע','≤',start,true),'לפני '+day);
assert.equal(restriction('רגע','<',start),undefined);
assert.equal(restriction('שקלים','≤',date),undefined);
console.log('Calendar literals on the left preserve operand order, signs and exact day boundaries.');
