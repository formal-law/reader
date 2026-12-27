// Synthetic declarations exercise the grammar independently of any law.
import assert from 'node:assert/strict';
import {lexicon,definition,sentence} from './hebrew.js';
import {matchesClause} from './layout.js';
import {dateBound} from './measurements.js';

const person=['p','אדם'],app=['a','בקשה'],time=['t','מועד'],other=['q','אדם'];
const years=['n','מספרי'];
const ref=([v])=>['role',v];
const call=(id,...fields)=>['call',id,fields.map(ref)];
const inputs=[
  ['הגיש',person,app,time],['הסכים',person,other],['הוגשה',app,time],
  ['שנות_ותק',person,years],['תנאי_או_חלופה',person],
  ['מינוי_ורשימות',['s','מקום']]
].map(([name,...roles])=>({name,roles}));
const lex=lexicon({inputs,relations:[]},{prose:true,nouns:{בקשה:'f',אדם:'m'},orderedDays:['מועד']});
const strip=text=>text.replace(/<[^>]+>/gu,'');
function read(roles,body,witnesses=[]){
  const r={name:'question',roles,clauses:[{body,witnesses}]};
  const plan=sentence(r,lex);
  assert(plan&&matchesClause(plan,r.clauses[0]));
  const origins=[];
  const result=definition(r,lex,(node,_,origin)=>origins.push({node,...origin}),undefined,{conclusions:true});
  return {html:result.text,text:strip(result.text),origins};
}
const submitted=call('הגיש',person,app,time);
const fact=read([app,person,time],submitted);
assert.match(fact.text,/האדם הגיש את הבקשה באותו מועד/u);
assert.deepEqual(fact.origins[0].identities,[1,0,2]);
assert.match(read([app,person,time],['not',submitted]).text,/האדם לא הגיש את הבקשה/);
assert.match(read([app,time],call('הוגשה',app,time)).text,/הבקשה הוגשה באותו מועד/);
const uncertain=read([person,other],call('הסכים',other,person));
assert.deepEqual(uncertain.origins[0].identities,[1,0]);
assert.equal(uncertain.origins[0].wording.kind,'identifier');
assert(!uncertain.text.includes('הסכים לאדם'));
const place=['s','מקום'];
assert(!read([place],call('מינוי_ורשימות',place)).text.includes('המקום הוא מינוי'));
assert(!read([person],call('תנאי_או_חלופה',person)).html.includes('<ol'));
assert(uncertain.html.includes('<small>'));
const seniority=call('שנות_ותק',person,years);
const comparison=['compare','≥',ref(years),['value','5']];
const experience=read([person],['and',seniority,comparison],[years]);
assert.match(experience.text,/יש לאדם ותק של לפחות 5 שנים/);
assert.equal(experience.origins[0].implicit,1);
for(const op of ['<','≥'])assert.match(dateBound(lex,'מועד','2024022900',op),/29 בפברואר 2024/);
for(const op of ['≤','>','='])assert.equal(dateBound(lex,'מועד','2024022900',op),null);
for(const value of ['2024022901','2023022900','2024013200','2024003100'])
  assert.equal(dateBound(lex,'מועד',value,'<'),null);
assert.equal(dateBound(lex,'פריט','2024022900','<'),null);
console.log('Hebrew roles, argument order, polarity, durations and ordered dates passed.');

// A new predicate with an existing verb and a new field order must still
// bind the object correctly. A changed participant must fail the check.
const deed=['d','מעשה'];
const declarations=[{name:'ביצע',roles:[deed,person]},{name:'הועבר',roles:[person,other]}];
const testLex=lexicon({inputs:declarations,relations:[]},{prose:true});
const act=call('ביצע',deed,person);
const rule={name:'test',roles:[person,deed],clauses:[{witnesses:[],body:act}]};
const tree=sentence(rule,testLex);
assert(matchesClause(tree,rule.clauses[0]));
const body=definition(rule,testLex,(_,env,o)=>{
  assert.deepEqual(o.identities,[1,0]);
  return 1;
}).text;
assert.match(strip(body),/האדם ביצע את המעשה/);
const bad=structuredClone(tree);
const findRole=node=>node?.kind==='role'?node:node?.parts?.map(findRole).find(Boolean);
findRole(bad).slot=1;
assert(!matchesClause(bad,rule.clauses[0]));

// A negative equality has two arguments, unlike a negative group.
// It must not interrupt the binding of another measurement.
const who=call('שנות_ותק',person,years);
const different=['not',['equal',ref(person),ref(other)]];
const checked=read([person,other,years],['and',who,['and',different,comparison]]);
assert.match(checked.text,/שונה מ־/);
assert.match(checked.text,/מספר שנות הוותק/);
const both=read([person,other,years],['and',who,['and',call('שנות_ותק',other,years),comparison]]);
assert(!both.text.includes('מספר שנות הוותק'));
