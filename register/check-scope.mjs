// Exercise explicit quantifiers with unrelated names and fresh vocabularies.
import assert from 'node:assert/strict';
import {lexicon, sentence, reading, alternatives} from './hebrew.js';
import {clausePlan, boundedValue} from './plan.js';
import {matchesClause,meaning} from './layout.js';

const one=[['t','תיק']];
const fields=[['','תיק'],['','אדם']];
const inputs=[{name:'filed',roles:fields},{name:'signed',roles:fields},
  {name:'fee',roles:[['','תיק'],['','סכום']]},
  {name:'checked',roles:[...fields,['','סכום']]}];
const lex=lexicon({inputs,relations:[]});
const role=k=>['role',k];
const call=(p,...args)=>['call',p,args.map(role)];
const test=(n,op='≥')=>['compare',op,role(n),['value','123']];
const bind=(op,k,type,x)=>[op,k,type,x];
const some=(v,x)=>bind('some',v,'אדם',x);
const rule=(body,witnesses=[])=>({roles:one,clauses:[{body,witnesses}]});
function example(body,witnesses=[]){
  const r=rule(body,witnesses),scope=clausePlan(r,lex.lookup),s=sentence(r,lex);
  assert(matchesClause(s,r.clauses[0]));
  const calls=[],expressions=[];
  const text=reading(r,lex,(node,env,o)=>calls.push({node,env,o}),
    (piece,cue)=>expressions.push({piece,cue,expr:meaning(piece)}));
  return {scope,s,r,calls,expressions,text:text.replace(/<[^>]*>/g,'')};
}

const a=call('filed','t','p'), b=call('signed','t','p');
const separate=['and',some('p',a),some('p',b)];
const joint=some('p',['and',a,b]);
const pair=example(separate), together=example(joint);
assert(!matchesClause(pair.s,together.r.clauses[0]));
assert(!matchesClause(together.s,pair.r.clauses[0]));
assert.deepEqual(pair.calls.map(x=>x.o.slots),[[0,1],[0,1]]);
assert.deepEqual(pair.calls.map(x=>x.o.references[1]),['אדם','אדם']);
assert.equal(pair.expressions.filter(x=>x.piece.kind==='some')[0].piece.source,separate[1]);
assert.equal(pair.expressions.filter(x=>x.piece.kind==='some')[1].piece.source,separate[2]);
assert.deepEqual(pair.calls.map(x=>x.o.identities),[[0,1],[0,2]]);
assert.deepEqual(together.calls.map(x=>x.o.identities),[[0,1],[0,1]]);
assert.deepEqual(pair.calls.map(x=>x.env),[one.concat([['p','אדם']]),one.concat([['p','אדם']])]);
const walk=(x,k)=>[...(x.kind===k?[x]:[]),...x.parts.filter(p=>p.kind).flatMap(p=>walk(p,k))];
const references=walk(pair.s,'role');
references.at(-1).slot=1;
assert.deepEqual(meaning(pair.s).body,separate);
assert(!matchesClause(pair.s,pair.r.clauses[0]));
console.log('Two independent witnesses, a joint witness and a captured reference distinguished.');

const inner=bind('every','n','סכום',['or',call('checked','t','p','n'),test('n')]);
const outer=some('p',['and',a,inner]);
const nested=example(outer);
assert.deepEqual(nested.calls[1].env,[...one,['p','אדם'],['n','סכום']]);
assert.deepEqual(nested.calls[1].o.scopes,['head','some','every']);
assert.deepEqual(nested.expressions.find(x=>x.cue==='לכל').expr,inner);
assert.deepEqual(nested.expressions.find(x=>x.cue==='לכל').piece.outer,[['p','אדם']]);
assert.deepEqual(nested.expressions.find(x=>x.piece.kind==='compare').piece.outer,[['p','אדם'],['n','סכום']]);
assert(!matchesClause(nested.s,rule(bind('every','p','אדם',['and',a,inner])).clauses[0]));
const inWitness=example(inner,[['p','אדם']]);
assert.deepEqual(inWitness.calls[0].o.scopes,['head','witness','every']);

for(const expr of [
  some('p',a), ['and',a,b], ['or',a,b], ['not',a]
]){
  const group=['not',expr],inside=expr[0]==='some'?group:some('p',group);
  const {s,r,expressions}=example(inside);
  assert.deepEqual(expressions.find(x=>x.piece.kind==='not').expr,group);
  assert(!matchesClause(s,rule(inside===group?expr:some('p',expr)).clauses[0]));
}
for(const invalid of [
  some('t',a),some('q',a),some('p',some('p',a)),
  ['and',some('p',a),b],some('p',call('fee','t','p'))
]){
  assert.equal(reading(rule(invalid),lex,()=>assert.fail('registered invalid scope')),null);
}
console.log('Nested quantifiers, operator contexts, shadowing, leakage and grouped negation passed.');

const fee=call('fee','t','n');
for(const op of ['<','≤','=','≥','>']){
  const body=bind('some','n','סכום',['and',fee,test('n',op)]);
  const {text,scope,expressions}=example(body);
  assert(text.includes('יש ל״fee״ (תיק) ערך ש'));
  assert(!text.includes('ערך ש '));
  assert.deepEqual(expressions.find(x=>x.cue==='יש').expr,body);
  assert.deepEqual(expressions.find(x=>x.piece.kind==='compare').expr,test('n',op));
  assert(boundedValue(scope.tree.body,scope.tree.binding.slot));
  const neg=example(['not',body]);
  assert(neg.text.includes('אין ל״fee״'));
  assert.deepEqual(neg.expressions.find(x=>x.cue==='אין').expr,['not',body]);
}
for(const wrong of [
  ['or',fee,test('n')],['and',test('n'),fee],['and',['not',fee],test('n')],
  ['and',fee,['compare','<',role('n'),role('n')]]
]){
  const check=example(bind('some','n','סכום',wrong));
  assert(!check.text.includes('ל״fee״'));
}
console.log('Existential thresholds retain polarity, operands and a possibly nonunique value.');

const restriction=['or',['not',a],b];
const universal=bind('every','p','אדם',restriction);
const conditional=example(universal);
assert(conditional.text.includes('לכל אדם, אם'));
assert(conditional.text.includes(', אז '));
assert(conditional.calls[0].o.antecedent);
assert.deepEqual(conditional.expressions.find(x=>x.cue==='אם').expr,restriction);
assert(!matchesClause(conditional.s,rule(some('p',restriction)).clauses[0]));
assert(!example(some('p',restriction)).text.includes(', אז '));
assert(!example(bind('every','p','אדם',['or',a,b])).text.includes(', אז '));
const chain=some('p',bind('some','f','סכום',call('checked','t','p','f')));
assert(example(chain).text.includes('יש צירוף של אדם וסכום כך ש'));
assert(example(['not',chain]).text.includes('אין צירוף של אדם וסכום כך ש'));
assert(!nested.text.includes('צירוף של'));
console.log('Universal restrictions and like quantifiers preserve their order.');

const publicFact={name:'recess',roles:[]};
const globalLex=lexicon({inputs:[...inputs,publicFact],relations:[]});
const recess=['call','recess',[]];
const noFields={roles:[],clauses:[{witnesses:[],body:recess}]};
const zero=[];
const flat=reading(noFields,globalLex,(node,env)=>zero.push([node,env]));
assert(!flat.includes('לעניין'));
assert.deepEqual(zero,[[recess,[]]]);
assert(!reading(rule(['and',recess,some('p',a)]),globalLex,()=>0).includes('recess (' ));
for(const [l,r] of [[role('t'),['value','Y']],[['value','Y'],role('t')]]){
  const test=['not',['equal',l,r]];
  const literal=example(test);
  assert.deepEqual(meaning(literal.s).body,test);
  assert(literal.text.includes('אין זהות'));
}
const branch=body=>({label:'ground',witnesses:[['p','אדם']],body});
const separateGrounds={roles:one,clauses:[branch(a),branch(b)]};
const sites=[];
const several=alternatives(separateGrounds,globalLex,(node,env,o)=>sites.push([node,env,o.clause]));
assert.equal(several.items.length,2);
assert.deepEqual(sites,[a,b].map((node,i)=>[node,[...one,['p','אדם']],i]));
const bad={...separateGrounds,clauses:[branch(a),branch(call('unknown','p'))]};
assert.equal(alternatives(bad,globalLex,()=>assert.fail('partial registration')),null);
console.log('Global facts, fixed identities and separately bound grounds passed.');
