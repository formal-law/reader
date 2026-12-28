// The two people have the same sort. Only a complete pair of named
// fields in the called declaration can orient the relationship.
const pairs=new Map([
  ['הורה',['הורה','ילד']],
  ['הורה של',['הורה','ילד']],
  ['ילד',['ילד','הורה']],
  ['ילד של',['ילד','הורה']],
  ['ילדו של',['ילד','הורה']],
  ['מעסיק',['מעסיק','עובד']],
  ['מעסיק של',['מעסיק','עובד']],
  ['מבטח של',['מבטח','מבוטח']],
  ['עובד אצל',['עובד','מעסיק','עובד']],
  ['עובד של',['עובד','מעסיק']],
  ['מועסק אצל',['עובד','מעסיק','מועסק']],
  ['מועסק',['עובד','מעסיק','מועסק']]
]);

export function relationship(term,fields,deny,declaration){
  if(fields.length!==2||!declaration?.roles)return;
  const pair=pairs.get(term);
  if(!pair||fields.some(p=>p.constant||p.sort!=='אדם'||p.type!=='אדם'||
     declaration.roles[p.position]?.[1]!==p.sort))return;
  // A time may occupy any position. Use the original call indices for
  // lookup and for the inspector, including when the object comes first.
  const [subject,object,participle]=pair;
  const named=role=>fields.find(p=>declaration.roles[p.position][0]===role);
  const who=named(subject),other=named(object);
  // A repeated reference would need a reflexive. Keep both explicit
  // argument positions in the fallback, even in a negative condition.
  if(!who||!other||who.g!=='m'||who.definite===other.definite)return;
  const link=deny?' אינו ':participle?' ':' הוא ';
  return [{position:who.position,text:who.definite},link,participle??subject,' ',
    {position:other.position,text:other.prep(participle?'אצל':'של')}];
}
