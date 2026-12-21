// Full propositions with one implicit context. No identification of
// people or objects is inferred from words inside such a proposition.
import assert from 'node:assert/strict';
import {lexicon,reading,sentence} from './hebrew.js';
import {matchesClause,meaning} from './layout.js';
import {composeVocabulary,statements} from './vocabulary.js';

const file=['x','File'],other=['y','File'],person=['p','Person'];
const forms={ready:['התיק מוכן','התיק אינו מוכן'],paid:['האגרה שולמה'],
  signed:['הטופס נחתם'],note:['המשרד הודיע או שלח מכתב'],markup:['<untrusted>']};
const contexts={special:{ready:['הבקשה מוכנה']},other:{ready:['הדיון מוכן','הדיון אינו מוכן']}};
const layer=statements('File',forms,contexts);
const lexical=composeVocabulary(['book',layer]);
const inputs=Object.keys(forms).map(name=>({name,roles:[file]}));
const lex=lexicon({inputs,relations:[]},lexical);
const call=(name,x='x')=>['call',name,[['role',x]]];
const neg=x=>['not',x];
const ready=call('ready'),paid=call('paid'),signed=call('signed');
const group=(op,...args)=>args.reduce((l,r)=>[op,l,r]);
const conjunction=group('and',ready,paid,signed);
function run(body,{name='base',roles=[file],witnesses=[],vocab=lex}={}){
  const r={name,roles,clauses:[{witnesses,body}]};
  const events=[],ops=[];
  const tree=sentence(r,vocab);
  assert(matchesClause(tree,r.clauses[0]));
  const html=reading(r,vocab,(n,e,o)=>events.push(o),(p,word)=>ops.push([word,meaning(p)]));
  return {html,text:html.replace(/<[^>]*>/g,''),events,ops};
}
const basic=run(conjunction);
assert(basic.text.includes('התיק מוכן, האגרה שולמה וכן הטופס נחתם'));
assert.deepEqual(basic.ops,[[' וכן ',conjunction]]);
assert.equal(basic.events[0].wording.source,'book');
const choice=run(['or',ready,paid]);
assert.equal(choice.ops[0][0],' או ');
assert.deepEqual(choice.ops[0][1],['or',ready,paid]);
const atomic=run(['and',ready,call('note')]);
assert(atomic.html.includes('<ol'));
assert.equal(atomic.ops.length,1);
assert.equal(atomic.ops[0][1][0],'and');
const special=run(ready,{name:'special'});
assert(special.text.includes('הבקשה מוכנה'));
assert.deepEqual(special.events[0].wording,{source:'book',kind:'statement',caller:'special',base:forms.ready[0]});
assert.deepEqual(lex.contexts('ready').map(c=>c.caller),['special','other']);
assert(run(neg(ready)).text.includes('התיק אינו מוכן'));
assert(run(neg(ready),{name:'special'}).text.includes('התנאי ״הבקשה מוכנה״ אינו מתקיים'));
assert(run(neg(ready),{name:'other'}).text.includes('הדיון אינו מוכן'));
assert(run(call('markup')).html.includes('&lt;untrusted&gt;'));
for(const t of [
  run(ready,{witnesses:[file],roles:[]}),run(ready,{roles:[file,person]}),
  run(['some',...other,['and',ready,call('ready','y')]]),
  run(['call','ready',[['value','Fixed']]]),
  run(call('ready','p'),{roles:[person],vocab:lexicon({inputs:[{name:'ready',roles:[person]}],relations:[]},lexical)})
]){
  assert(!t.text.includes('התיק מוכן'));
  assert(!t.events.some(o=>o.wording.kind==='statement'));
}
for(const row of [null,[],[''],['a','a'],['a','b','c'],'abc'])
  assert.throws(()=>statements('File',{id:row}));
console.log('Statement polarity, caller context, lexical alternatives and changed argument signatures passed.');
