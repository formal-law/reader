// Callers keep their own date. The day of the occurrence is private to
// the helper and may differ from the day being tested.
import assert from 'node:assert/strict';
import {lexicon,definition,sentence} from './hebrew.js';
import {matchesClause} from './layout.js';
import {factsBy} from './plan.js';

const request=['r','בקשה'],day=['d','מועד'],filed=['f','מועד'],end=['e','מועד'];
const roles=[request,day],ref=([v])=>['role',v];
const call=(name,...args)=>['call',name,args.map(ref)];
const bound=(l,op,r)=>['compare',op,ref(l),ref(r)];
const both=(a,b)=>['and',a,b],some=(v,x)=>['some',...v,x],no=x=>['not',x];
const helper=(body,witnesses=[])=>({name:'הוגשה_עד',roles,clauses:[{body,witnesses}]});
const inputs=['הוגשה','הגשה_או_רישום','פקיעה'].map(name=>({name,roles}));
const before=bound(filed,'≤',day),submission=call('הוגשה',request,filed);
const required=some(filed,both(submission,before));
const except=no(some(end,both(bound(day,'≥',end),call('פקיעה',request,end))));
const qualified=helper(both(both(before,call('הגשה_או_רישום',request,filed)),except),[filed]);
function read(row,deny=false,options={},categories=[]){
  const use=call(row.name,...roles);
  const clause={body:deny?no(use):use,witnesses:[]};
  const rule={name:'test',roles,clauses:[clause]};
  const lex=lexicon({inputs,relations:[row,rule],types:{categories}},{prose:true,orderedDays:['מועד'],...options});
  const plan=sentence(rule,lex);
  assert(matchesClause(plan,clause));
  assert(!matchesClause(plan,{...clause,body:deny?use:no(use)}));
  const links=[];
  const html=definition(rule,lex,(node,_,origin)=>links.push({node,origin})).text;
  assert.equal(links.length,1);
  assert.deepEqual(links[0].node,use);
  assert.deepEqual(links[0].origin.identities,[0,1]);
  return html.replace(/<[^>]+>/gu,'');
}
assert.match(read(helper(required)),/עד אותו מועד \(כולל\) הבקשה הוגשה/u);
assert.match(read(helper(required),true),/עד אותו מועד \(כולל\) הבקשה לא הוגשה/u);
assert.match(read(qualified),/עד אותו מועד \(כולל\) התקיים לגבי הבקשה התנאי ״הגשה או רישום״ ולא התקיים התנאי ״פקיעה״/u);
assert.doesNotMatch(read(qualified,true),/כולל|פקיעה/u);
assert.doesNotMatch(read(helper(required),false,{frames:{'בקשה,מועד':{words:{הוגשה:{label:'מסירה'}}}}}),/כולל/u);
const row=helper(required);
assert.doesNotMatch(read(row,false,{},[[row.name,'Permission']]),/כולל/u);
assert.doesNotMatch(read(row,false,{},[['הוגשה','Obligation']]),/כולל/u);
assert.match(read(row,false,{},[['הוגשה','State']]),/התנאי ״הוגשה״/u);
for(const other of [
  helper(some(filed,both(submission,bound(filed,'<',day)))),
  helper(some(filed,both(submission,bound(day,'≤',filed)))),
  helper(some(filed,both(call('הוגשה',request,day),before))),
  helper(some(filed,both(submission,both(before,bound(filed,'≥',day))))),
  helper(both(required,no(some(end,both(call('פקיעה',request,end),bound(end,'<',day)))))),
  helper(['or',required,except]),helper(both(required,except[1])),
  {...row,coverage:required},{...row,clauses:row.clauses.concat(row.clauses)}
])assert.doesNotMatch(read(other),/כולל/u);
const from=['p','אדם'],to=['q','אדם'];
const transfer={roles:[from,to,day],clauses:[{body:some(filed,
  both(call('מסר',to,from,filed),before)),witnesses:[]}]};
assert.equal(factsBy(transfer,()=>transfer),undefined);
console.log('Inclusive occurrence, excluded event, slot order, negative scope and linked cutoff passed.');
