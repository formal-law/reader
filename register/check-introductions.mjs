import assert from 'node:assert/strict';
import {lexicon,reading,sentence} from './hebrew.js';
import {matchesClause} from './layout.js';

const test=(...roles)=>['call','בדיקת_נתונים',roles.map(([v])=>['role',v])];
const some=role=>['some',...role,test(role)];
function read(fields,body=test(...fields),witnesses=fields,roles=[]){
  const clause={body,witnesses};
  const r={name:'בדיקה',roles,clauses:[clause]};
  const lex=lexicon({inputs:[{name:'בדיקת_נתונים',roles:fields}],relations:[r]},{prose:true});
  assert(matchesClause(sentence(r,lex),clause));
  const calls=[];
  const text=reading(r,lex,(_,__,o)=>calls.push(o)).replace(/<[^>]*>/gu,'');
  return {text,calls};
}

const worker=['עובד','אדם'],employer=['מעסיק','אדם'];
const unary=read([worker]);
assert.equal(unary.text,'אם יש עובד שלגביו מתקיים התנאי ״בדיקת נתונים״');
assert.deepEqual(unary.calls[0].mentions,['שלגביו']);
assert.deepEqual(unary.calls[0].references,['העובד']);
assert.match(read([worker,employer]).text,/יש עובד ומעסיק /u);
assert.match(read([worker],['not',some(worker)],[]).text,/אין עובד שלגביו מתקיים התנאי/u);
for(const body of [test(worker),['or',['not',test(worker)],test(worker)]]){
  assert.match(read([worker],['every',...worker,body],[]).text,/לכל עובד[ ,].*העובד/u);
}
const pair=read([worker,employer],['some',...worker,test(worker,employer)],[],[employer]);
assert.deepEqual(pair.calls[0].references,['העובד','המעסיק']);
assert.deepEqual(pair.calls[0].identities,[1,0]);
const separate=read([worker],['and',some(worker),some(worker)],[]);
assert.deepEqual(separate.calls.map(c=>c.identities),[[0],[1]]);
assert.equal(separate.text.match(/יש עובד /gu).length,2);

// A lexical initial letter survives, as does a title's own initial letter.
assert.match(read([['x','העסקה']]).text,/יש העסקה /u);
assert.deepEqual(read([['הורה','אדם']]).calls[0].references,['ההורה']);
const recipient=['מקבל','רשות'],sender=['שולח','רשות'];
assert.match(read([recipient]).text,/יש מקבל שלגביו מתקיים התנאי/u);
assert.deepEqual(read([recipient,sender]).calls[0].references,['המקבל','השולח']);
assert.deepEqual(read([['ועדה','רשות']]).calls[0].references,['הוועדה']);
const assigned=([v],value)=>['equal',['role',v],['value',value]];
const roles=[recipient,sender];
const delivery=['and',assigned(sender,'הוועדה'),assigned(recipient,'הרשות')];
assert.match(read(roles,delivery,[],roles).text,/השולח הוא ״הוועדה״.*המקבל הוא ״הרשות״/u);
assert.doesNotMatch(read([worker],['every',...worker,test(worker)],[]).text,/מתקיים שמתקיים/u);
// An existing sort named by the variable has priority over the proposed title.
const existing=['x','עובד'];
assert.match(read([worker,existing],test(worker,existing),[worker],[existing]).text,/יש אדם /u);
console.log('Role introductions, agreement and binding identities passed.');
