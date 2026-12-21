// Alternatives of the record, alternatives in the book and the limits of
// a provider's answer have separate syntax and distinct scope.
import assert from 'node:assert/strict';
import {lexicon,reading,sentence,definition} from './hebrew.js';
import {matchesClause,meaning} from './layout.js';
import {printer} from './structure.js';
const role=['p','Person'],roles=[role];
const source=name=>({name,roles,mode:'open'});
const call=(name,v='p')=>['call',name,[['role',v]]];
const first=call('filed'),second=call('signed'),key=call('covered'),qualified=call('eligible');
const clause=(body,label='ground')=>({label,body,witnesses:[]});
const rule=(body,coverage=null)=>({name:'result',roles,coverage,clauses:[clause(body)]});
const eligible={name:'eligible',roles,clauses:[clause(first,'A'),clause(second,'B')]};
const inputs=['filed','signed','covered'].map(source);
const lex=lexicon({inputs,relations:[eligible]});
const across=(all,sources,body,pairs=[])=>['across',all,sources,body,pairs];
function inspect(r){
  const calls=[],expressions=[],expected=[];
  const display=definition(r,lex,(node,env,o)=>calls.push({node,env,o}),(x,t)=>expressions.push(meaning(x)));
  assert(display);
  const raw=printer({},(node,env)=>expected.push({node,env}));
  if(r.coverage)raw(r.coverage,r.roles);
  for(const c of r.clauses)raw(c.body,r.roles.concat(c.witnesses));
  assert.deepEqual(calls.map(({node,env})=>({node,env})),expected);
  return {display,calls,expressions};
}
const compared=across(true,[first,second],['not',qualified],[[key,first],[first,first]]);
const {calls,expressions}=inspect(rule(compared));
assert.deepEqual(calls.map(x=>x.o.purpose),[
  'source','source','current','alternative','current','alternative',undefined
]);
assert.deepEqual(expressions[0],compared);
const s=sentence(rule(compared),lex);
for(const changed of [
  across(false,[first,second],compared[3],compared[4]),
  across(true,null,compared[3],compared[4]),
  across(true,[second,first],compared[3],compared[4]),
  across(true,[first,second],compared[3],[[first,key],[first,first]]),
  across(true,[first,second],qualified,compared[4]),['not',across(true,[first,second],qualified,compared[4])]
])assert(!matchesClause(s,clause(changed)));
const whole=across(false,null,qualified);
assert.deepEqual(inspect(rule(whole)).expressions[0],whole);
const nested=rule(['not',across(true,null,across(false,[second],first))]);
assert(matchesClause(sentence(nested,lex),nested.clauses[0]));
const active=['applies','A',qualified];
assert.equal(inspect(rule(['not',active])).calls[0].o.appliedGround,'A');
assert(!matchesClause(sentence(rule(active),lex),clause(['applies','B',qualified])));
const protectedRule=rule(qualified,key);
const no=()=>assert.fail('registered a partial definition');
assert.equal(reading(protectedRule,lex,no),null);
const guarded=inspect(protectedRule);
assert(guarded.display.coverage.includes('covered'));
assert(!guarded.display.text.includes('covered'));
assert.equal(guarded.calls[0].o.coverage,true);
const grounds=inspect({...eligible,coverage:key});
assert(grounds.display.coverage);
assert.equal(grounds.display.groups.items.length,2);
assert.deepEqual(grounds.calls.map(x=>x.o.clause),[undefined,0,1]);
for(const broken of [
  rule(call('unresolved'),key),rule(qualified,call('covered','other')),rule(first,['not',key]),
  rule(across(false,[qualified],first)),rule(across(false,[first],second,[[key,call('missing')]])),
  rule(['applies','unknown',qualified]),rule(['applies','A',key])
])assert.equal(definition(broken,lex,no),null);
console.log('Whole records, source lists, asymmetric matching, labelled grounds and coverage boundaries passed.');
