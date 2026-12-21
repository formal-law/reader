import assert from 'node:assert/strict';
import {lexicon,reading} from './hebrew.js';
import {compilePattern} from './atom.js';
import {composeVocabulary} from './vocabulary.js';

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

// Similar display words never make two questions the same question.
const offices=composeVocabulary(['book',{namespace:['A_','B_','X_'],
  qualify:(term,section)=>term+' (§'+section+')',
  sorts:{Office:'agency',Body:'agency'},
  frames:{Office:{words:{A_reviewed:{label:'reviewed'}}}}}]);
const port=name=>({name,roles:[['at','Office']]});
const local=(name,...sections)=>({...port(name),clauses:sections.map(id=>
  ({sections:[id],body:['call','external',[]]}))});
const cases={
  inputs:['A_reviewed','B_reviewed','A_equal','B_equal','X_A_equal','A_external','A_site',
    'A_region','region','A_','Aland','X_regional'].map(port),
  relations:[local('X_site','4'),local('A_term','1'),local('B_term','4'),
    local('A_many','1','4'),local('B_many','2'),local('A_same','1'),local('B_same','1')],
  sections:[{id:'1'},{id:'4'}]
};
const gloss=lexicon(cases,offices);
assert.equal(gloss.term('A_region'),'A region');
assert.equal(gloss.term('A_reviewed'),'reviewed');
assert.equal(gloss.term('B_reviewed'),'B reviewed');
assert.equal(gloss.term('A_equal'),'A equal');
assert.equal(gloss.term('B_equal'),'B equal');
assert.equal(gloss.term('X_A_equal'),'X A equal');
assert.equal(gloss.term('A_external'),'A external');
assert.equal(gloss.term('A_site'),'A site');
assert.equal(gloss.term('X_site'),'site');
assert.equal(gloss.term('Aland'),'Aland');
assert.equal(gloss.term('A_'),'A ');
assert.equal(gloss.term('A_term'),'term (§1)');
assert.equal(gloss.term('B_term'),'term (§4)');
assert.equal(gloss.term('A_many'),'A many');
assert.equal(gloss.term('B_many'),'B many');
assert.equal(gloss.term('A_same'),'A same');
assert.equal(gloss.term('B_same'),'B same');
assert.equal(gloss.sort('Body'),'Body');
assert.equal(gloss.sort('Office'),'Office');
assert.deepEqual(gloss.wording('X_regional'),{kind:'abbreviation',source:'book'});
assert.deepEqual(gloss.wording('A_term'),{kind:'qualified',source:'book',section:'1'});
const reverse=lexicon({...cases,inputs:[...cases.inputs].reverse(),relations:[...cases.relations].reverse()},offices);
const ids=[...cases.inputs,...cases.relations].map(x=>x.name);
assert.deepEqual(ids.map(gloss.term),ids.map(reverse.term));
assert.equal(new Set(ids.map(gloss.term)).size,ids.length);
console.log('Local names, collisions, unresolved calls, order invariance and section references passed.');
