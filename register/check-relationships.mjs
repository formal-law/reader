import assert from 'node:assert/strict';
import {lexicon,definition,sentence} from './hebrew.js';
import {matchesClause} from './layout.js';

const person=v=>[v,'אדם'];
const a=person('א'),b=person('ב'),time=['ת','מועד'];
const companyA=['א','חברה'],companyB=['ב','חברה'];
const parent=person('הורה'),child=person('ילד');
const employee=person('עובד'),employer=person('מעסיק');
const literal=['value','דני'];

function read(name,roles,args,deny=false){
  const call=['call',name,args.map(f=>f===literal?f:['role',f[0]])];
  const clause={witnesses:[],body:deny?['not',call]:call};
  const heading=[a,b,time,companyA,companyB].filter(f=>args.includes(f));
  const rule={name:'question',roles:heading,clauses:[clause]};
  const lex=lexicon({inputs:[{name,roles}],relations:[rule]},{prose:true,orderedDays:['מועד']});
  const plan=sentence(rule,lex);
  assert(plan&&matchesClause(plan,clause));
  const calls=[];
  const {text}=definition(rule,lex,(node,env,origin)=>calls.push(origin));
  assert.equal(calls.length,1);
  const [origin]=calls;
  assert.equal(origin.negative,deny);
  return {text:text.replace(/<[^>]+>/gu,''),origin};
}

// Roles belong to the declaration. Swapping the two actual arguments
// changes the sentence. Swapping the formal names as well restores it.
const direct=read('הורה',[parent,child],[a,b]);
assert.equal(direct.text,'אם אדם א׳ הוא הורה של אדם ב׳');
assert.equal(read('הורה',[parent,child],[b,a]).text,'אם אדם ב׳ הוא הורה של אדם א׳');
const reverse=read('הורה',[child,parent],[b,a]);
assert.equal(reverse.text,direct.text);
assert.deepEqual(reverse.origin.identities,[1,0]);
assert.deepEqual(reverse.origin.mentions,['של אדם ב׳','אדם א׳']);

const negative=read('הורה_של',[child,time,parent],[b,time,a],true);
assert.equal(negative.text,'אם אדם א׳ אינו הורה של אדם ב׳ באותו מועד');
assert.deepEqual(negative.origin.identities,[1,2,0]);
assert.deepEqual(negative.origin.mentions,['של אדם ב׳','באותו מועד','אדם א׳']);
for(const name of ['ילד','ילד_של','ילדו_של'])
  assert.equal(read(name,[time,parent,child],[time,a,b]).text,'אם אדם ב׳ הוא ילד של אדם א׳ באותו מועד');
for(const name of ['מועסק','מועסק_אצל'])
  assert.equal(read(name,[employer,employee],[a,b],true).text,'אם אדם ב׳ אינו מועסק אצל אדם א׳');
assert.equal(read('עובד_אצל',[employee,employer],[b,a]).text,'אם אדם ב׳ עובד אצל אדם א׳');
assert.equal(read('מעסיק_של',[employee,employer],[a,b]).text,'אם אדם ב׳ הוא מעסיק של אדם א׳');
assert.equal(read('מעסיק',[employer,employee],[b,a]).text,'אם אדם ב׳ הוא מעסיק של אדם א׳');
assert.equal(read('עובד_של',[employee,employer],[a,b],true).text,'אם אדם א׳ אינו עובד של אדם ב׳');
assert.equal(read('ילד',[parent,child],[a,b]).text,'אם אדם ב׳ הוא ילד של אדם א׳');
assert.equal(read('מבטח_של',[person('מבוטח'),person('מבטח')],[a,b]).text,
  'אם אדם ב׳ הוא מבטח של אדם א׳');

// An unlabelled or incomplete pair retains the explicit argument list,
// even if the relation name alone looks like a good match.
for(const roles of [[person(''),person('')],[a,b],[parent,person('מבקש')],[child,child]]){
  assert.equal(read('הורה',roles,[a,b]).origin.wording.kind,'identifier');
}
assert.equal(read('קשר',[parent,child],[a,b]).origin.wording.kind,'identifier');
const companies=read('הורה',[['הורה','חברה'],['ילד','חברה']],[companyA,companyB]);
assert.equal(companies.origin.wording.kind,'identifier');
const same=read('הורה',[parent,child],[a,a]);
assert.equal(same.origin.wording.kind,'identifier');
assert.deepEqual(same.origin.identities,[0,0]);
assert.equal(read('הורה',[parent,child],[literal,b]).origin.wording.kind,'identifier');

// Keep the position label separate from the reference itself. A
// negative condition says nothing about whether the addressee is
// generally eligible or whether a delivery actually occurred.
const sender=person('שולח'),addressee=person('נמען');
const returned=read('בדיקת_מסירה',[addressee,time,sender],[b,time,a],true);
assert.match(returned.text,/אינו מתקיים · נמען – אדם ב׳, המועד ושולח – אדם א׳/u);
assert.deepEqual(returned.origin.identities,[1,2,0]);
assert.deepEqual(returned.origin.mentions,['אדם ב׳','המועד','אדם א׳']);
assert.equal(returned.origin.negative,true);
assert.match(read('זוג',[person('מבקש'),person('משיב')],[a,b]).text,
  /מבקש – אדם א׳ ומשיב – אדם ב׳/u);
for(const pair of [[sender,person('')],[sender,sender],[a,b],[sender,person('מאת')]])
  assert.doesNotMatch(read('בדיקת_מסירה',pair,[b,a]).text,/ – /u);
assert.doesNotMatch(read('בדיקת_מסירה',[sender,addressee],[literal,b]).text,/ – /u);
console.log('Declared relationships, direction, identity and time passed.');
