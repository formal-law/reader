import assert from 'node:assert/strict';
import {lexicon, reading} from './hebrew.js';

const roles=[['פ','אדם'],['ד','דירה']];
const symbol = name => ({name,roles});
const inputs=['בעל_הדירה','שוכר_או_חוכר','גר_בדירה','פטור'].map(symbol);
const call = i => ['call',inputs[i].name,roles.map(([x])=>['role',x])];
const body=['and',['or',call(0),call(1)],['not',call(3)]];
const rule={...symbol('רשאי_להגיש_בקשה'),clauses:[{witnesses:[],body}]};
const plain=lexicon({inputs,relations:[rule]});
const print=(r,lex=plain,calls=[])=>reading(r,lex,node=>calls.push(node));
const calls=[];
const html=print(rule,plain,calls);
assert.deepEqual(calls,[call(0),call(1),call(3)]);
assert(html.includes('״שוכר או חוכר״'));
assert(html.includes('לא מתקיים'));
assert.equal(html.match(/<li>/g).length,4);
assert.equal(print(rule,lexicon({id:'different',inputs:inputs.toReversed(),relations:[rule]})),html);

const withBody=body=>({...rule,clauses:[{witnesses:[],body}]});
for(const unsafe of [
  {...rule,coverage:call(2)}, {...rule,clauses:[...rule.clauses,...rule.clauses]},
  {...rule,clauses:[{body,witnesses:[['ע','עד']]}]},
  {...rule,roles:[['פ','אדם'],['ד','אדם']]},
  withBody(['call','גר_בדירה',call(2)[2].toReversed()]),
  withBody(['call','גר_בדירה',[['role','פ'],['value','ד']]]),
  withBody(['call','external',call(2)[2]]),
  withBody(['not',body]), withBody(['some','פ','אדם',call(2)])
]){
  const trace=[];
  assert.equal(print(unsafe,plain,trace),null);
  assert.equal(trace.length,0);
}
const custom=lexicon({inputs,relations:[rule]}, {frames:{
  'אדם,דירה':{subject:'אדם', scope:'ביחס לדירה', words:{
    בעל_הדירה:{positive:'הוא בעל הדירה'},
    גר_בדירה:{positive:'הוא גר בדירה'}
  }}
}});
for(const indices of [[0,2],[2,0]]){
  const trace=[];
  const changed=print(withBody(['or',...indices.map(call)]),custom,trace);
  assert.deepEqual(trace,indices.map(call));
  assert.equal(changed.match(/<li>/g).length,2);
  assert(changed.includes('הוא גר בדירה'));
}
console.log('Scoped Hebrew readings, reordered alternatives and explicit fallbacks passed.');
