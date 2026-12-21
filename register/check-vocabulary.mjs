import assert from 'node:assert/strict';
import {lexicon,reading} from './hebrew.js';
import {compilePattern} from './atom.js';

const fields=[['sender','Person'],['recipient','Person']];
const roles=[['א','Person'],['ב','Person']];
const ink={name:'sent',roles:fields};
const doc={inputs:[ink],relations:[]};
const clause=(reverse=false)=>({
  roles,clauses:[{witnesses:[],body:['call','sent',(reverse?roles.toReversed():roles).map(([x])=>['role',x])]}]
});
const first='{sender} שלח ל{recipient}';
function render(pattern,declaration=fields,columns,reverse=false){
  const frames={'Person,Person':{words:{sent:{pattern,columns,source:'book'}}}};
  const lex=lexicon({inputs:[{...ink,roles:declaration}],relations:[]},{sorts:{Person:'אדם'},frames});
  const trace=[];
  const text=reading(clause(reverse),lex,(n,e,origin)=>trace.push(origin));
  assert.equal(trace.length,1);
  return {text:text.replace(/<[^>]*>/g,''),...trace[0]};
}
for(const [declaration,reverse] of [[fields,false],[fields.toReversed(),true]]){
  const t=render(first,declaration,undefined,reverse);
  assert(t.text.includes('אדם א׳ שלח לאדם ב׳'));
  assert.deepEqual(t.wording,{kind:'pattern',source:'book'});
  assert.equal(t.mentions[Number(reverse)],'אדם א׳');
}
const anon=fields.map(([,sort])=>['',sort]);
const positional='{1} שלח ל{2}';
assert(render(positional,anon,['','']).text.includes('אדם א׳ שלח לאדם ב׳'));
for(const t of [
  render(first,anon),render(first,[fields[1],fields[1]]),
  render(positional),render(positional,anon),render(positional,fields,['','']),
  render(positional,fields.toReversed(),['sender','recipient']),
  render('{sender} שלח ל{sender}'),render('{sender} שלח ל{other}'),
  render('{sender} שלח ל{recipient'), render('{0} שלח ל{1}')
]){
  assert.deepEqual(t.wording,{kind:'identifier',source:'structure'});
  assert(t.text.includes('״sent״ (אדם א׳, אדם ב׳)'));
}
assert.equal(compilePattern('הגיע ל{recipient}',fields,null,'sender').implicit,0);
assert.equal(compilePattern('הגיע ל{recipient}',fields,null,'recipient'),null);
assert.equal(compilePattern('הגיע ל{1}',anon,null,2),null);
assert.equal(compilePattern('הגיע ל{1}',anon,['',''],2).implicit,1);
const styles=lexicon(doc,{frames:{'Person,Person':{words:{sent:{label:'מסירה'}}}}});
assert.deepEqual(styles.wording('sent'),{kind:'label',source:'vocabulary'});
console.log('Named phrase slots, anonymous conventions, reordered declarations and source labels passed.');
