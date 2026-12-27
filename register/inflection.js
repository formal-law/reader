import {argumentOrder} from './plan.js';
import {conjugate} from './verbs.js';

// A noun supplies a grammatical agreement class. The article is absorbed
// by the inseparable prepositions in these reviewed common-noun phrases.
// A variable label such as "אדם א׳" already identifies its referent.
const same={m:'אותו', f:'אותה', mp:'אותם', fp:'אותן'};
const prefixes=['ב','כ','ל'];
const govern=new Set(['','את','על','אל','עם','מאת','של','בידי','בשל','מ',...prefixes]);
function mention(noun,prep,again) {
  const {agreement,labelled,text}=noun;
  if(!govern.has(prep))return null;
  const prefix=prefixes.includes(prep);
  if(again&&!labelled&&!prefix&&prep!=='מ'&&prep!=='את')
    return (prep?prep+' ':'')+same[agreement]+' '+text;
  const base=noun.afterPrefix??text;
  if(prefix)return prep+base;
  const full=labelled?text:noun.definite??'ה'+base;
  return prep?prep+(prep==='מ'?'':' ')+full:full;
}

// Field requests come from a lexical frame, never a test on the name
// of a sort. An introduction can use an indefinite topic. Its later
// mentions, like ordinary verb complements, refer to the same binder.
export function fieldForm(noun,request,introducing=false){
  if(!noun||!Object.hasOwn(same,noun.agreement))return null;
  if(request==='topic'&&introducing)return noun.text;
  if(request==='office')return mention(noun,'ב',false);
  if(request==='at'){
    if(noun.labelled)return mention(noun,'ב',false);
    if(introducing)return 'ב'+noun.text+(noun.agreement==='f'?' הנדונה':' הנדון');
    return 'ב'+same[noun.agreement]+' '+noun.text;
  }
  const prep=request==='topic'||request==='definite'?'':request;
  return mention(noun,prep,false);
}

// Resolve the argument contract before selecting a verb. A fixed piece
// belongs to the predicate. It can never fill an argument position.
export function inflect(entry,fields,nouns,negative,{relative=false,implicit=false,introducing=false}={}) {
  const {lemma,tense,subject,complements=[],columns}=entry;
  const objects=complements.filter(x=>typeof x!=='string');
  const order=argumentOrder(fields,[subject,...objects.map(x=>x[1])],columns);
  if(!order||nouns.some(n=>!n||!Object.hasOwn(same,n.agreement)))return null;
  const [head]=order;
  const agreement=nouns[head].agreement;
  const verb=conjugate(lemma,tense,agreement,negative);
  if(!verb)return null;
  // יש ועדה שחתמה ... introduces a participant, without a definite
  // article. A proper name or plural cannot introduce one in this way.
  if(introducing&&(relative||implicit||negative||nouns[head].labelled||
    !['m','f'].includes(agreement)))return null;
  const word=introducing?'ש'+verb:verb;
  const subjectText=introducing?nouns[head].text:relative||implicit?'':mention(nouns[head],'',false);
  const parts=[{position:head,text:subjectText},word];
  let i=1;
  for(const spec of complements){
    if(typeof spec==='string'){
      parts.push(spec);
      continue;
    }
    const position=order[i++];
    const text=mention(nouns[position],spec[0],relative);
    if(!text)return null;
    parts.push({position,text});
  }
  const fixed=complements.filter(x=>typeof x==='string');
  return {parts,syntax:{lemma,word,tense,agreement,subject:head,relative,fixed},
    implicit:implicit?head:undefined};
}

const copula={m:'הוא',f:'היא',mp:'הם',fp:'הן'};
const negativeCopula={m:'אינו',f:'אינה',mp:'אינם',fp:'אינן'};

// A classification is an assertion about an existing subject. Distinguish
// noun predicates (the body is a bank) from adjectives (it is public).
// On coordination, a positive copula may serve another positive noun.
// A negative copula is always expressed at the predicate it negates.
export function classify(entry,noun,negative,{implicit=false,repeat=false}={}){
  if(!noun||!Object.hasOwn(copula,noun.agreement))return null;
  const {classNoun,adjective}=entry;
  if(!!classNoun===!!adjective)return null;
  const complement=classNoun||adjective;
  if(typeof complement!=='string'||!complement.trim())return null;
  const head=noun.agreement;
  const verb=negative?negativeCopula[head]:classNoun&&!repeat?copula[head]:null;
  const word=(verb?verb+' ':'')+complement;
  return {parts:[{position:0,text:implicit?'':mention(noun,'',false)},word],
    syntax:{form:'class',complement:classNoun?'noun':'adjective',agreement:head,subject:0,word},
    implicit:implicit?0:undefined};
}

// A typed identity test may use a nominal sentence. With no agreement
// information use the neutral expression “the value of …”.
export function identityWords(noun,negative){
  if(!noun||!Object.hasOwn(copula,noun.agreement))return null;
  const {agreement}=noun;
  return {subject:mention(noun,'',false),verb:(negative?negativeCopula:copula)[agreement],
    one:agreement==='f'?'אחת':'אחד'};
}
