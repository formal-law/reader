// Keep the decoder independent of the Hebrew surface words. Corruptions
// below preserve the list of calls or comparisons audited by the host.
import assert from 'node:assert/strict';
import {lexicon, sentence} from './hebrew.js';
import {meaning, matchesClause} from './layout.js';

const roles=[['p','Person'],['s','Site']];
const inputs=['a','b','c'].map(name=>({name,roles}));
const lex=lexicon({inputs,relations:[]});
const [a,b,c]=inputs.map(i=>['call',i.name,roles.map(([x])=>['role',x])]);
const neg=p=>['not',p];
const rule=(body,cut=2)=>({name:'rule',roles:roles.slice(0,cut),
  clauses:[{label:'test',witnesses:roles.slice(cut),body}]});
const layout=(body,cut)=>{
  const r=rule(body,cut);
  const tree=sentence(r,lex);
  assert(matchesClause(tree,r.clauses[0]));
  return tree;
};
const clauses=tree=>tree.parts.filter(x=>x.kind);
const root=tree=>clauses(tree)[0];
const grouped=['or',a,['and',b,c]];
const result=layout(grouped);
assert.deepEqual(meaning(result).body,grouped);
assert(!matchesClause(result,rule(['and',['or',a,b],c]).clauses[0]));
root(result).kind='and';
assert(!matchesClause(result,rule(grouped).clauses[0]));
const exception=['and',a,['and',neg(b),neg(c)]];
const excluded=layout(exception);
assert.equal(root(excluded).kind,'except');
root(excluded).kind='and';
assert(!matchesClause(excluded,rule(exception).clauses[0]));
for(const op of ['and','or']){
  const x=[op,neg(a),neg(b)], body=layout(x);
  assert.equal(root(body).kind,op==='and'?'none':'notAll');
  root(body).kind=op==='and'?'notAll':'none';
  assert(!matchesClause(body,rule(x).clauses[0]));
}
const bound=layout(grouped,1);
bound.bindings[1].scope='head';
assert(!matchesClause(bound,rule(grouped,1).clauses[0]));
const reordered=layout(a);
root(reordered).parts.reverse();
assert(!matchesClause(reordered,rule(a).clauses[0]));
for(const corrupt of [
  node=>node.parts[0].slot=1,
  node=>node.call=b,
  node=>node.call=['call',node.value,node.call[2].toReversed()],
  node=>node.origin.identities=[1,0],
  node=>node.origin.slots=[1,0],
  node=>node.context=node.context.toReversed()
]){
  const phrase=layout(a);
  corrupt(root(phrase));
  assert.deepEqual(meaning(phrase).body,a);
  assert(!matchesClause(phrase,rule(a).clauses[0]));
}
const test=['compare','<',['sub',['role','s'],['value','2']],['value','7']];
const calculation=layout(test);
clauses(root(calculation))[0].parts.reverse();
assert(!matchesClause(calculation,rule(test).clauses[0]));
const strict=layout(test);
root(strict).value='≤';
assert(!matchesClause(strict,rule(test).clauses[0]));

// Every bracketing, sign and connective for four leaves, with/without
// a shared existential. Repetitions must not be deduplicated.
function* shapes(xs){
  if(xs.length===1){yield xs[0];yield neg(xs[0]);return}
  for(let i=1;i<xs.length;i++){
    for(const left of shapes(xs.slice(0,i)))for(const right of shapes(xs.slice(i))){
      for(const op of ['and','or'])yield [op,left,right];
    }
  }
}
let total=0;
for(const expr of shapes([a,b,c,a]))for(const cut of [1,2]){
  layout(expr,cut);
  total++;
}
assert.equal(total,1280);
console.log(total,'bracketings, binding choices and polarities passed. Mutated logic, scope and arithmetic rejected.');
