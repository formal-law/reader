// Agreement follows the head of the construct, even when the possessor
// and the literal have different genders. These are property names.
const attributeM=new Set('אופן סוג תאריך מועד תוקף נושא שם מעמד סכום שיעור גובה מקום תחום מקור מין עניין מסלול ענף תוכן סיווג סעיף ייעוד'.split(' '));
const attributeF=new Set('סיבת עילת תוצאת תקופת דרגת מהות מטרת צורת דרך תכלית זהות שיטת'.split(' '));

// The possessive ending belongs to the owner. The stem is the construct
// form of the property, which need not be the name of its standalone sort.
const properties=new Set('מעמד תפקיד תוכן נושא ייעוד תכלית מהות מסלול דירוג סיווג אופן דרגת צורת'.split(' '));
const stems=new Map([['דרגה','דרגת'],['צורה','צורת']]);
const positive={m:'הוא',f:'היא',mp:'הם',fp:'הן'};
const negative={m:'אינו',f:'אינה',mp:'אינם',fp:'אינן'};
const mention=p=>({position:p.position,text:p.definite});

export function attribute(term,fields,deny){
  if(fields.length!==2)return;
  const subject=fields.find(p=>!p.constant),value=fields.find(p=>p.constant);
  if(!subject||!value)return;
  const tail=head=>{
    const f=attributeF.has(head);
    return [deny?(f?' אינה ':' אינו '):(f?' היא ':' הוא '),mention(value)];
  };
  const owned=head=>[head,' ',mention(subject),...tail(head)];
  const [first,second,...rest]=term.split(' ');
  // A term of office can be identified before its holder starts
  // serving. Describe the post attached to the term, never an actor
  // inferred from this pair of fields.
  if(subject.type==='כהונה'&&['תפקיד','משרה'].includes(value.type)&&
     ['בעל תפקיד','בעל משרה','משרת הכהונה','תפקיד הכהונה'].includes(term))
    return [mention(subject),deny?' אינה בתפקיד ':' היא בתפקיד ',mention(value)];
  if(subject.type==='מינוי'){
    const role=['תפקיד','תפקיד במינוי'].includes(value.type)&&
      ['לתפקיד','מינוי לתפקיד','תפקיד המינוי'].includes(term);
    const post=value.type==='משרה'&&['למשרה','מינוי למשרה','משרת המינוי'].includes(term);
    if(role||post)return [mention(subject),deny?' אינו ':' הוא ',role?'לתפקיד ':'למשרת ',mention(value)];
  }
  const construct=second&&!rest.length&&(attributeM.has(first)||attributeF.has(first));
  if(construct&&(second===subject.definite||second===subject.type||second==='ה'+subject.type))
    return owned(first);
  if(!subject.known||subject.numeric||subject.time||subject.type===value.type)return;

  // The property can instead name the entire value sort. Its possessor
  // stays in the label. The case and the claim, for example, are distinct.
  const [head,noun,...extra]=value.type.split(' ');
  if(construct&&head===first&&noun&&!extra.length&&second==='ה'+(noun==='ועדה'?'וועדה':noun))
    return ['לגבי ',mention(subject),', ',term,...tail(first)];

  const namesOwner=noun&&!extra.length&&(noun===subject.type||noun===subject.definite);
  const suffix=subject.g==='m'?'ו':subject.g==='f'?'ה':'';
  const stem=stems.get(head)??head;
  const possessive=stem.replace(/ן$/u,'נ')+suffix;
  // A context can stand for a person involved in it. A suffix alone
  // cannot make a status or a route the property of an engagement.
  if(properties.has(stem)&&(!['מעמד','תפקיד'].includes(stem)||subject.actor)&&
     (namesOwner&&term===stem||suffix&&term===possessive&&(namesOwner||!noun&&!subject.context)))
    return owned(stem);

  // Membership in a category does not imply a unique result. The sort
  // must identify this subject explicitly.
  const state=phrase=>[mention(subject),deny?' '+negative[subject.g]+' ':' ',phrase,' ',mention(value)];
  if(namesOwner&&(head==='סוג'||head==='מין')){
    const copula=positive[subject.g],names=[subject.type,subject.definite];
    if(names.some(name=>term===name+' מסוג'||term==='מסוג '+name)||
       head==='סוג'&&(term===copula||names.some(name=>term===name+' '+copula)))
      return state('מסוג');
    if(suffix&&names.some(name=>term===possessive+' של '+name))
      return owned(head);
  }
  if(namesOwner&&head==='קבוצת'){
    const member={m:'שייך',f:'שייכת',mp:'שייכים',fp:'שייכות'}[subject.g]+' לקבוצה';
    if(term==='ב'+value.type||term===member)return state(member);
  }
  // A request may record the status of its applicant. Only an actor
  // with a literal of the stated sort is described as holding a post.
  if(subject.actor){
    if(term==='במעמד'&&value.type==='מעמד')return state('במעמד של');
    if(term==='בתפקיד'&&value.type==='תפקיד')return state('בתפקיד');
    if(value.type==='משרה'&&(subject.person||subject.type==='גורם')){
      const holds={m:'נושא',f:'נושאת',mp:'נושאים',fp:'נושאות'}[subject.g];
      if(term==='במשרה'||term===holds+' משרה')return state(holds+' במשרת');
    }
  }
}
