import assert from 'node:assert/strict';
import {lexicon,reading,sentence} from './hebrew.js';
import {composeVocabulary} from './vocabulary.js';
import {hebrewTerms} from './hebrew-terms.js';
import {matchesClause} from './layout.js';

const call=(name,who='x')=>['call',name,[['role',who]]];
const not=x=>['not',x];
const rule=(type,body,two)=>({
  roles:(two?['x','y']:['x']).map(id=>[id,type]),clauses:[{body,witnesses:[]}]
});
function display(type,body,{two=false,terms=hebrewTerms}={}){
  const names=new Set();
  function visit(node){
    if(node[0]==='call')return names.add(node[1]);
    for(const child of node)if(Array.isArray(child))visit(child);
  }
  visit(body);
  const inputs=[...names].map(name=>({name,roles:[['',type]]}));
  const lex=lexicon({inputs,relations:[]},terms);
  const r=rule(type,body,two);
  const plan=sentence(r,lex);
  assert(matchesClause(plan,r.clauses[0]));
  const sites=[];
  const html=reading(r,lex,(n,e,o)=>sites.push(o)-1);
  return {text:html.replace(/<[^>]*>/g,''),sites,plan};
}
const member=call('חבר'),publicWorker=call('עובד_מדינה');
const excluded=display('אדם',['and',member,not(publicWorker)]);
assert.equal(excluded.text,'אם האדם הוא חבר ואינו עובד מדינה');
assert.deepEqual(excluded.sites[1].describedBy,[{key:0,position:0}]);
assert(!matchesClause(excluded.plan,rule('אדם',['and',member,publicWorker]).clauses[0]));
const alternative=display('תאגיד',['or',call('חברת_נמל'),call('תאגיד_מורשה')]);
assert.equal(alternative.text,'אם התאגיד הוא חברת נמל או תאגיד מורשה');
assert.equal(display('ועדה',call('ועדת_ערר')).text,'אם הוועדה היא ועדת ערר');
assert.equal(display('חברה',not(call('ממשלתית'))).text,'אם החברה אינה ממשלתית');
assert.equal(display('רשות',['and',call('מקומית'),call('מוסמכת')]).text,'אם הרשות מקומית ומוסמכת');
const split=display('אדם',['and',member,not(call('עובד_מדינה','y'))],{two:true});
assert(split.text.includes('אדם x הוא חבר'));
assert(split.text.includes('אדם y אינו עובד מדינה'));
assert(!split.sites[1].describedBy);
assert(!display('מקרה',call('שוטר')).text.includes('הוא שוטר'));
assert(!display('אדם',call('שוטר'),{terms:{}}).text.includes('הוא שוטר'));
const changed=composeVocabulary(['shared',hebrewTerms],
  ['book',{frames:{אדם:{words:{חבר:{label:'חברות'}}}}}]);
assert.equal(display('אדם',member,{terms:changed}).text,'לעניין אדם, אם חברות');
assert.equal(display('אדם',publicWorker,{terms:changed}).sites[0].wording.source,'shared');
assert.equal(display('אדם',member,{terms:changed}).sites[0].wording.source,'book');
console.log('Nominal and adjectival agreement, role identity and local overrides passed.');
