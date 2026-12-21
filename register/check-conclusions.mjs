// A request can put the committee before its applicant in the signature,
// mention it second, then use either field in a call or a separate ground.
import assert from 'node:assert/strict';
import {lexicon,definition,sentence} from './hebrew.js';
import {matchesClause} from './layout.js';
import {compilePattern,matchesConclusion} from './atom.js';

const committee=['c','Committee'], person=['p','Person'];
const roles=[committee,person];
const inputs=[
  {name:'sent',roles:[person,committee]},
  {name:'member',roles:[committee,person]}
];
const call=(name,...fields)=>['call',name,fields.map(([v])=>['role',v])];
const sent=call('sent',person,committee),member=call('member',committee,person);
const ground=body=>({body,witnesses:[]});
const r={name:'applicant',roles,clauses:[ground(['and',sent,member])]};
const applicant={pattern:'{p:topic} הגיש בקשה {c:ל}'};
const frames={
  'Committee,Person':{words:{applicant,member:{pattern:'{p:topic} חבר {c:ב}'}}},
  'Person,Committee':{words:{sent:{pattern:'{p:topic} שלח טופס {c:ל}'}}}
};
const forms={
  frames,sorts:{Committee:'ועדה',Person:'אדם'},
  nouns:{Committee:{agreement:'f',afterPrefix:'וועדה'},Person:'m'}
};
const plain=s=>s.replace(/<[^>]+>/g,'');
function render(rule=r,dict=forms){
  const lex=lexicon({relations:[rule],inputs},dict);
  const calls=[];
  const report=definition(rule,lex,(node,_,origin)=>calls.push([node,origin]),()=>0,{conclusions:true});
  assert(report);
  if(report.conclusion)assert(matchesConclusion(report.conclusion,rule));
  return {...report,calls,lex};
}
const {conclusion:head,calls,text,lex}=render();
assert.deepEqual(head.parts.filter(p=>p.text).map(p=>[p.position,p.text]),[[1,'אדם'],[0,'לוועדה']]);
assert.equal(plain(text),'אם האדם שלח טופס לוועדה וכן האדם חבר בוועדה');
assert.deepEqual(calls.map(([node])=>node),[sent,member]);
assert.deepEqual(calls.map(([,o])=>o.identities),[[1,0],[0,1]]);
assert.deepEqual(calls.map(([,o])=>o.mentions),[['האדם','לוועדה'],['בוועדה','האדם']]);
assert(matchesClause(sentence(r,lex,false,true),r.clauses[0]));
assert(!definition(r,lex,()=>0).conclusion);
for(const damage of [
  h=>{h.name='other'},
  h=>{h.parts[1].position=0},
  h=>{h.parts[1].variable='c'},
  h=>{h.parts[1].sort='Committee'},
  h=>{h.parts[1].text=''},
  h=>{h.parts.splice(1,1)}
]){
  const altered=structuredClone(head);
  damage(altered);
  assert(!matchesConclusion(altered,r));
}

const grouped=render({...r,clauses:[ground(sent),ground(member)]});
assert.deepEqual(grouped.conclusion,head);
assert.equal(grouped.groups.items.length,2);
assert.deepEqual(grouped.calls.map(([,o])=>o.clause),[0,1]);
assert(!render({...r,coverage:member}).conclusion);
assert(!render(r,{...forms,nouns:{Person:'m'}}).conclusion);
assert(!render({...r,roles:roles.toReversed()}).conclusion);
const patterns=[
  '{p} הגיש בקשה {c:לאידוע}', '{p} הגיש בקשה {c:}', '{p} הגיש בקשה {c:ל:ה}',
  '{p} הגיש בקשה {p}', '{p} הגיש בקשה', '{p} הגיש בקשה {c:ל}, שהיא מוסמכת',
  '{p} הגיש או הציג בקשה {c:ל}'
];
for(const pattern of patterns){
  const dict=structuredClone(forms);
  dict.frames['Committee,Person'].words.applicant.pattern=pattern;
  assert(!render(r,dict).conclusion,pattern);
}
assert(!compilePattern('בקשה {c:ל}',roles,null,'p'));
console.log('A heading, separate grounds, field order, governed forms, ambiguity and missing terms passed.');
