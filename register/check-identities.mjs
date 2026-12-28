import assert from 'node:assert/strict';
import {lexicon,reading,sentence} from './hebrew.js';
import {matchesClause,meaning} from './layout.js';

const role=x=>['role',x],value=x=>['value',x];
const eq=(a,b)=>['equal',a,b],not=x=>['not',x];
function show(sort,variables,body,prose=true){
  const clause={body,witnesses:[]};
  const r={name:'test',roles:variables.map(v=>[v,sort]),clauses:[clause]};
  const lex=lexicon({inputs:[],relations:[r]},{prose,nouns:{בחירות:'fp'}});
  const plan=sentence(r,lex);
  assert(matchesClause(plan,clause));
  assert.deepEqual(meaning(plan).body,body);
  const links=[];
  const html=reading(r,lex,()=>assert.fail('unexpected call'),piece=>links.push(piece)-1);
  assert.equal(html.match(/data-logic=/gu)?.length,links.length);
  return {text:html.replace(/<[^>]*>/gu,''),html,links};
}

const a=role('א'),b=role('ב');
for(const [sort,first,second,same,different] of [
  ['אדם','א','ב','אדם א׳ זהה לאדם ב׳','אדם א׳ שונה מאדם ב׳'],
  ['אדם','שולח','נמען','השולח זהה לנמען','השולח שונה מהנמען'],
  ['הוראה','א','ב','הוראה א׳ זהה להוראה ב׳','הוראה א׳ שונה מהוראה ב׳'],
  ['ועדה','א','ב','ועדה א׳ זהה לוועדה ב׳','ועדה א׳ שונה מוועדה ב׳'],
  ['רשות','א','ועדה','רשות א׳ זהה לוועדה','רשות א׳ שונה מהוועדה'],
  ['בחירות','א','ב','בחירות א׳ זהות לבחירות ב׳','בחירות א׳ שונות מבחירות ב׳'],
  ['Code','א','ב','Code א׳ זהה ל־Code ב׳','Code א׳ שונה מ־Code ב׳']
]){
  const test=eq(role(first),role(second));
  for(const [body,label] of [[test,same],[not(test),different]]){
    const {text,links}=show(sort,[first,second],body);
    assert.equal(text,'אם '+label);
    assert.equal(links.length,1);
    assert.equal(links[0].source,body);
  }
}
assert.equal(show('אדם',['א','ב'],eq(b,a)).text,'אם אדם ב׳ זהה לאדם א׳');
assert.match(show('אדם',['א','ב'],eq(a,b),false).text,/יש זהות בין אדם א׳ לבין אדם ב׳/u);

const one=eq(a,value('פרט_א')),two=eq(value('פרט_ב'),a);
const opaque='שדה_לא_מוכר';
assert.equal(show(opaque,['א'],one).text,'אם הערך של שדה לא מוכר הוא ״פרט א״');
const negative=show(opaque,['א'],not(one));
assert.equal(negative.text,'אם הערך של שדה לא מוכר אינו ״פרט א״');
assert.deepEqual(negative.links[0].member,{sort:opaque,value:'פרט_א'});
assert.equal(negative.links[0].kind,'not');
assert.match(negative.html,/title="פרט_א"/u);
assert.match(show(opaque,['א'],one,false).text,/יש זהות בין/u);
assert.doesNotMatch(show(opaque,['א'],eq(a,value('<tag>'))).html,/<tag>/u);

const either=['or',one,two],neither=['and',not(one),not(two)];
const list=show(opaque,['א'],either);
assert.equal(list.text,'אם הערך של שדה לא מוכר הוא ״פרט א״ או ״פרט ב״');
assert.equal(show('סוג_עסקה',['א'],one).text,'אם סוג העסקה הוא ״פרט א״');
assert.match(show('עסקה',['א'],neither).text,/העסקה אינה אחת מאלה/u);
assert.match(show('בחירות',['א'],neither).text,/הערך של הבחירות אינו אחד מאלה/u);
for(const body of [either,neither]){
  const members=show(opaque,['א'],body).links.filter(link=>link.member);
  assert.equal(members.length,2);
  members.forEach((m,i)=>assert.equal(m.source,body[i+1]));
}
console.log('Identity agreement, prefixes, source order and typed value links passed.');
