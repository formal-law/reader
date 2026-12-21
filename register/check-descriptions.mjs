import assert from 'node:assert/strict';
import {lexicon,reading,sentence} from './hebrew.js';
import {matchesClause,meaning} from './layout.js';

// An independent vocabulary and different role order from the register.
const file=['r','File'],party=['p','Party'];
const which=[party,file];
const nominal={slot:'p',text:'ל{r} נציג',head:'נציג'};
const qualifies=(form,text)=>({qualifier:{form,text,head:nominal.head}});
const entries={
  represents:{nominal,embedded:['תיק']},
  home:{...qualifies('phrase','מטעם המוסד'),embedded:['המוסד']},
  other:qualifies('phrase','מטעם הרשות'),
  signed:qualifies('clause','חתם על הבקשה'),
  appeared:{relative:{slot:'p',text:'הופיע בדיון ב{r}'},
    negativeRelative:{slot:'p',text:'לא הופיע בדיון ב{r}'}}
};
function vocabulary(words=entries){
  const inputs=Object.keys(words).map(name=>({name,roles:which}));
  inputs.push({name:'open',roles:[file]},{name:'reversed',roles:which.toReversed()});
  return lexicon({inputs,relations:[]},{sorts:{File:'תיק',Party:'צד'},frames:{
    'Party,File':{words},
    'File,Party':{words:{reversed:words.home}},
    'File':{words:{open:{pattern:'ה{1} פתוח'}}}
  }});
}
const call=(id,args=which)=>['call',id,args.map(([x])=>['role',x])];
const and=(...parts)=>parts.reduce((a,b)=>['and',a,b]);
const either=(a,b)=>['or',a,b];
const not=a=>['not',a];
const open=call('open',[file]);
const [base,home,other,signed,appeared]=Object.keys(entries).map(k=>call(k));
const options=either(home,other);
const body=and(open,base,options,signed);
const rule=(body,witnesses=[party])=>({roles:[file],clauses:[{body,witnesses}]});
function sample(expr,witnesses,dictionary=vocabulary()){
  const r=rule(expr,witnesses);
  const tree=sentence(r,dictionary);
  assert(matchesClause(tree,r.clauses[0]));
  const trace=[],operators=[];
  const html=reading(r,dictionary,(n,env,o)=>trace.push(o)-1,
    (p,cue)=>operators.push([cue,meaning(p)]));
  assert(html);
  return {r,tree,trace,operators,text:html.replace(/<[^>]*>/g,'')};
}
const answer=sample(body);
assert.equal(answer.text,'אם התיק פתוח, ויש לתיק נציג מטעם המוסד או מטעם הרשות, שחתם על הבקשה');
assert.equal(answer.trace[1].wording.fixed,undefined);
assert.deepEqual(answer.trace[2].wording.fixed,['המוסד']);
for(const t of answer.trace.slice(2)){
  assert.equal(t.implicit,0);
  assert.deepEqual(t.describedBy,[{key:1,position:0},{key:1,position:1}]);
}
assert.deepEqual(answer.operators.find(([word])=>word.trim()==='או')[1],options);
assert.deepEqual(answer.operators.find(([word])=>word==='יש')[1],and(base,options,signed));
assert.equal(sample(base).text,'אם יש לתיק נציג');
assert.equal(sample(and(base,appeared,not(appeared))).text,
  'אם יש לתיק נציג שהופיע בדיון בתיק ושלא הופיע בדיון בתיק');
const inside=['some',...party,and(base,options,signed)];
assert(sample(inside,[]).text.includes('יש לתיק נציג'));
assert(sample(not(inside),[]).text.includes('אין לתיק נציג'));
for(const expression of [
  either(open,and(base,options)),and(base,open,options),and(base,not(home)),
  and(base,either(home,signed)),and(base,call('reversed',which.toReversed())),
  and(base,['call','home',[['role','p'],['value','unmentioned']]])
])assert(!sample(expression).text.includes('נציג'));
const foreign={...entries,home:{qualifier:{...entries.home.qualifier,head:'גוף'}}};
assert(!sample(body,undefined,vocabulary(foreign)).text.includes('נציג'));

const nodes=(t,kind)=>[...(t.kind===kind?[t]:[]),...t.parts.filter(x=>x.kind).flatMap(x=>nodes(x,kind))];
const checkMutation=(expr,mutate,other)=>{
  const {tree}=sample(expr);
  const expected=other??meaning(tree).body;
  mutate(tree);
  assert.deepEqual(meaning(tree).body,expected);
  assert(!matchesClause(tree,rule(expected).clauses[0]));
};
checkMutation(body,t=>nodes(t,'call')[2].origin.implicit=1);
checkMutation(body,t=>nodes(t,'call')[1].origin.anchor=false);
checkMutation(body,t=>nodes(t,'witness')[0].slot=0);
// Same calls, but no existential can be moved across the disjunction.
checkMutation(body,t=>nodes(t,'and')[0].kind='or',either(open,and(base,options,signed)));
// Try moving a use of the witness before its spoken introduction.
const escaped=sample(and(open,base));
const group=nodes(escaped.tree,'and')[0];
const prefix=group.parts[0];
group.parts[0]=nodes(escaped.tree,'call')[1];
nodes(escaped.tree,'witness')[0].parts[2]=prefix;
assert.deepEqual(meaning(escaped.tree).body,and(base,open));
assert(!matchesClause(escaped.tree,rule(and(base,open)).clauses[0]));
console.log('Descriptions, inherited arguments, local scope, alternatives and moved witnesses checked.');
