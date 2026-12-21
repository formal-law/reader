import assert from 'node:assert/strict';
import {lexicon,sentence,reading} from './hebrew.js';
import {matchesClause,meaning} from './layout.js';
import {printer} from './structure.js';

const role=x=>['role',x], value=x=>['value',String(x)];
const call=(p,...args)=>['call',p,args.map(role)];
const compare=(left,right)=>['compare','≥',left,right];
const book=(body,roles=[])=>({roles,clauses:[{body,witnesses:[]}]});
const owner=['p','Person'],account=['a','Account'],line=['l','Slip'],cash=['v','Money'];
const inputs=[{name:'paid',roles:[line,cash]},{name:'amount',roles:[cash]},
  {name:'owns',roles:[owner,account]},{name:'selected',roles:[]},{name:'active',roles:[account]}];
const dictionary={sorts:{Account:'חשבון'},frames:{
  'Person,Account':{words:{owns:{counted:{slot:1,text:'בעלי ה{2}'}}}}
}};
const lex=lexicon({inputs,relations:[]},dictionary);
const checked=(rule,vocab=lex)=>{
  const s=sentence(rule,vocab);
  assert(matchesClause(s,rule.clauses[0]));
  const calls=[],signals=[];
  const html=reading(rule,vocab,(node,env,o)=>calls.push({node,env,o}),
    (x,text)=>signals.push({text,kind:x.kind,expr:meaning(x),outer:x.outer}));
  return {s,html,text:html.replace(/<[^>]*>/g,''),calls,signals};
};
const count=['count',...owner,call('owns','p','a')];
const two=book(compare(count,value(2)),[account]);
const nominal=checked(two);
assert.equal(nominal.text,'אם מספר בעלי החשבון הוא לפחות 2');
assert.deepEqual(nominal.calls[0].o.slots,[1,0]);
assert.deepEqual(nominal.calls[0].o.scopes,['count','head']);
assert.deepEqual(nominal.signals[0].expr,count);
const wrong=lexicon({inputs,relations:[]},{frames:{
  'Person,Account':{words:{owns:{counted:{slot:2,text:'חשבונות של {1}'}}}}
}});
assert(!checked(two,wrong).text.includes('חשבונות של'));
assert(!checked(book(compare(['count',...account,count[3]],value(2)),[owner])).text.includes('בעלי'));
const sum=['sum',[line],cash,call('paid','l','v')];
const gross=['measured','9007199254740993','Money'];
const total=checked(book(compare(['mul',value(2),sum],gross)));
assert.deepEqual(total.calls[0].env,[line,cash]);
assert.deepEqual(total.calls[0].o.scopes,['sum','sum']);
assert.deepEqual(total.signals.find(x=>x.kind==='sum').expr,sum);
assert.deepEqual(total.signals.find(x=>x.kind==='measured').expr,gross);
assert(total.text.includes('9007199254740993'));
for(const changed of [
  ['sum',[],cash,call('amount','v')],
  ['sum',[cash],line,call('paid','l','v')],
  ['count',...cash,call('amount','v')]
])assert(!matchesClause(total.s,book(compare(['mul',value(2),changed],gross)).clauses[0]));
assert(!matchesClause(total.s,book(compare(['mul',value(2),sum],value(gross[1]))).clauses[0]));
const sizes=checked(book(compare(['size','Person'],['count',...owner,call('selected')])));
assert.deepEqual(sizes.calls[0].env,[owner]);
assert.deepEqual(sizes.signals[0].expr,['size','Person']);
const nested=checked(book(compare(['sum',[line],cash,['and',sum[3],
  compare(['count',...account,call('active','a')],value(1))]],value(0))));
assert.deepEqual(nested.calls.at(-1).env,[line,cash,account]);
assert.deepEqual(nested.signals.find(x=>x.kind==='count').outer,[line,cash]);
// Sibling binders have separate nodes even for two identical amounts.
// In a compact phrase and the explicit printer each operator still
// points to its own occurrence, including both nested multiplications.
{
  const amount=()=>compare(['mul',role('v'),value(2)],value(7));
  const left=amount(),right=amount();
  const body=['and',['some',...cash,left],['some',...cash,right]];
  const explicit=[],projected=[];
  const raw=printer({some:'some',where:'in',mul:'*','≥':'>=',and:'and'},null,null,(node,ctx)=>{
    assert.deepEqual(ctx,[cash]);
    return explicit.push(node);
  })(body,[]);
  reading(book(body),lex,()=>1,piece=>{
    if(piece.kind==='compare'||piece.kind==='mul'){
      assert.deepEqual(meaning(piece),piece.source);
      projected.push(piece.source);
    }
  });
  assert.equal(raw.split('data-logic=').length-1,4);
  for(const trace of [explicit,projected]){
    assert.equal(trace.length,4);
    [left[2],left,right[2],right].forEach((node,i)=>assert.equal(trace[i],node));
  }
}
assert(!checked(book(compare(['sum',[],cash,call('amount','v')],value(12)))).text.includes('צירוף'));
for(const malformed of [
  ['sum',[line,line],cash,sum[3]],['sum',[line],line,sum[3]],
  ['count',...line,call('amount','l')],['count',...account,call('paid','l','v')]
]){
  assert.equal(reading(book(compare(malformed,value(3))),lex,()=>assert.fail('partial registration')),null);
}
console.log('Counted subjects, tuple indices, sum order, units, sizes and nested aggregate scopes passed.');
