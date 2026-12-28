// Build a clause plan before making any lexical choices. The source nodes
// remain available for inspection. A slot belongs to this clause alone.
export function clausePlan(rule,lookup,comparable=(a,b)=>a===b) {
  if(rule.coverage||rule.clauses.length!==1)return null;
  const clause=rule.clauses[0], env=clause.witnesses.length?rule.roles.concat(clause.witnesses):rule.roles;
  const bindings=env.map(([variable,sort],slot)=>({
    variable,sort,slot,scope:slot<rule.roles.length?'head':'witness',uses:[]
  }));
  // Contexts contain only the visible fields, in lexical nesting order.
  // Slots identify declarations in the entire clause, including siblings.
  const context={env,slots:bindings.map(b=>b.slot),names:new Map(bindings.map(b=>[b.variable,b]))};
  if(context.names.size!==bindings.length||context.names.has(''))return null;
  function extend(scope,kind,variable,sort){
    if(!variable||!sort||scope.names.has(variable))return null;
    const slot=bindings.length;
    const binding={variable,sort,slot,scope:kind,outer:scope.slots,uses:[]};
    bindings.push(binding);
    const inner={env:scope.env.concat([[variable,sort]]),slots:scope.slots.concat(slot),
      names:new Map(scope.names).set(variable,binding)};
    return {binding,inner};
  }
  const distinct=new Set(bindings.map(b=>b.sort)).size===env.length;
  let ordered=distinct&&!clause.witnesses.length, complete=true;
  function role(node,scope){
    const b=node[0]==='role'&&scope.names.get(node[1]);
    if(!b)return null;
    b.uses.push(node);
    return {op:'role',slot:b.slot,source:node,sort:b.sort};
  }
  function argument(node,scope,sort){
    if(node[0]==='value'&&typeof node[1]==='string')
      return {op:'value',value:node[1],sort,source:node,slot:null};
    const ref=role(node,scope);
    return ref&&(!sort||ref.sort===sort)?ref:null;
  }
  function quantity(node,scope){
    const [op,a,b,c]=node;
    if(op==='role')return role(node,scope);
    if(op==='size')return {op,sort:a,source:node};
    if(op==='measured'&&/^[0-9]+$/.test(a))return {op,value:a,sort:b,source:node};
    if(op==='count'||op==='sum'){
      // Count one value per assignment. Sum the last field separately
      // for each satisfying tuple, even when amounts coincide.
      const fields=op==='count'?[[a,b]]:a.concat([b]);
      const locals=[];
      let inner=scope;
      for(const [variable,sort] of fields){
        const next=extend(inner,op,variable,sort);
        if(!next)return null;
        locals.push(next.binding);
        inner=next.inner;
      }
      const body=visit(c,inner);
      return body?{op,locals,body,source:node}:null;
    }
    if(op==='value'&&/^-?[0-9]+$/.test(a))return {op,value:a,source:node};
    if(!['add','sub','mul'].includes(op))return null;
    const left=quantity(a,scope),right=quantity(b,scope);
    return left&&right?{op,left,right,source:node}:null;
  }
  function visit(source,scope) {
    const [op,a,b,c,d]=source;
    if(op==='applies'){
      ordered=false;
      const target=b[0]==='call'&&visit(b,scope);
      const grounds=target&&lookup(b[1])?.clauses;
      if(!grounds||grounds.filter(g=>g.label===a).length!==1)return null;
      return {op,label:a,target:{...target,ground:a},source};
    }
    if(op==='across'){
      ordered=false;
      const test=(node,purpose)=>{
        if(node[0]!=='call')return null;
        if(purpose==='source'&&lookup(node[1])?.clauses)return null;
        const parsed=visit(node,scope);
        return parsed?{...parsed,purpose}:null;
      };
      const sources=b?.map(n=>test(n,'source'))??null;
      const pairs=d.map(([l,r])=>[test(l,'current'),test(r,'alternative')]);
      if(typeof a!=='boolean'||sources&&(!sources.length||sources.includes(null))||
         pairs.some(pair=>pair.includes(null)))return null;
      const body=visit(c,scope);
      return body?{op,all:a,sources,pairs,body,source}:null;
    }
    if(op==='some'||op==='every'){
      ordered=false;
      const local=extend(scope,op,a,b);
      if(!local)return null;
      const body=visit(c,local.inner);
      return body&&local.binding.uses.length?{op,binding:local.binding,body,source}:null;
    }
    if(op==='not'&&!['call','equal'].includes(a[0])){
      ordered=false;
      const body=visit(a,scope);
      return body?{op,body,source}:null;
    }
    if(op==='and'||op==='or'){
      const left=visit(a,scope),right=visit(b,scope);
      if(!left||!right)return null;
      const parts=x=>x.op===op?x.parts:[x];
      return {op,parts:[...parts(left),...parts(right)],source};
    }
    if(op==='compare'){
      if(!['<','≤','=','≥','>'].includes(a))return null;
      const left=quantity(b,scope),right=quantity(c,scope);
      ordered=false;
      return left&&right?{op,test:a,left,right,source}:null;
    }
    const call=op==='not'?a:source;
    if(call[0]==='equal'){
      ordered=false;
      const left=argument(call[1],scope),right=argument(call[2],scope);
      if(!left||!right||!left.sort&&!right.sort||left.sort&&right.sort&&!comparable(left.sort,right.sort))return null;
      left.sort??=right.sort;
      right.sort??=left.sort;
      return {op,args:[left,right],slots:[left.slot,right.slot],source};
    }
    if(call[0]!=='call')return null;
    const [,predicate,args]=call, fields=lookup(predicate)?.roles;
    if(fields?.length!==args.length)return null;
    const refs=args.map((node,i)=>argument(node,scope,fields[i][1]));
    if(refs.some(x=>!x))return null;
    const slots=refs.map(x=>x.slot);
    if(slots.some((slot,i)=>slot===null||i&&slots[i-1]>=slot))ordered=false;
    if(slots.length!==env.length)complete=false;
    return {op,call,slots,args:refs,source,scope};
  }
  const tree=visit(clause.body,context);
  if(!tree||bindings.some(b=>b.scope==='witness'&&!b.uses.length))return null;
  const frame=ordered?(complete?'shared':'subset'):'explicit';
  return {tree,env,bindings,frame,clause};
}

export function sharedFrame(rule,lookup,{subsets=false}={}){
  const plan=clausePlan(rule,lookup);
  return plan&&(plan.frame==='shared'||(subsets&&plan.frame==='subset'))?plan.tree:null;
}

// Recognize one occurrence by a cutoff, optionally excluding another
// occurrence by that same cutoff. Apart from the local instant, every
// argument must be exactly the corresponding field of the outer call.
// In particular "no end since the start" needs a different reading.
export function factsBy(rule,lookup){
  if(!rule?.clauses||!rule.roles.length)return;
  const plan=clausePlan(rule,lookup);
  if(!plan||plan.tree.op!=='and'&&plan.tree.op!=='some')return;
  const cutoff=rule.roles.length-1;
  const sort=rule.roles[cutoff][1];
  function event(parts,local){
    if(parts.length!==2||local?.sort!==sort)return;
    const atom=parts.find(t=>t.op==='call'),bound=parts.find(t=>t.op==='compare');
    if(!atom||!bound||atom.slots.length!==rule.roles.length||
       !atom.slots.every((s,i)=>s===(i===cutoff?local.slot:i)))return;
    const {left,right,test}=bound;
    if(left.op!=='role'||right.op!=='role')return;
    if(left.slot===local.slot&&right.slot===cutoff&&test==='≤'||
       right.slot===local.slot&&left.slot===cutoff&&test==='≥')return atom.call[1];
  }
  const some=t=>t.op==='some'&&t.body.op==='and'&&event(t.body.parts,t.binding);
  const terms=plan.tree.op==='and'?plan.tree.parts:[plan.tree];
  const absence=terms.find(t=>t.op==='not');
  const excluded=absence?.body&&some(absence.body);
  if(absence&&!excluded)return;
  const rest=terms.filter(t=>t!==absence);
  const count=plan.clause.witnesses.length;
  const fact=count===1?event(rest,plan.bindings[cutoff+1]):count===0&&rest.length===1&&some(rest[0]);
  if(fact)return {fact,excluded};
}

// Does fixing the other arguments leave at most one possible value?
// Propagate keys through local variables of a single definition. A
// partial lookup stays partial, even if each later lookup is total.
// This is deliberately separate from evidence for a total noun.
export function dependencies(lookup,single){
  const proved=new Set(),active=new Set();
  function determines(id,position){
    if(single(id,position))return true;
    const key=JSON.stringify([id,position]);
    if(proved.has(key))return true;
    const row=lookup(id);
    if(active.has(key)||!row?.clauses||!row.roles[position])return false;
    const plan=clausePlan(row,lookup);
    if(!plan)return false;
    const {tree}=plan;
    const calls=(tree.op==='and'?tree.parts:[tree]).filter(t=>t.op==='call');
    const known=new Set(row.roles.map((_,i)=>i));
    known.delete(position);
    active.add(key);
    let size;
    do{
      size=known.size;
      for(const call of calls){
        const unknown=call.slots.filter(i=>i!==null&&!known.has(i));
        if(unknown.length!==1)continue;
        const [slot]=unknown;
        if(determines(call.call[1],call.slots.indexOf(slot)))known.add(slot);
      }
    }while(!known.has(position)&&known.size>size);
    active.delete(key);
    // A failed search may depend on the current recursion stack.
    if(known.has(position))proved.add(key);
    return known.has(position);
  }
  return determines;
}

// The first conjunct supplies a field. Every following predicate
// must use the very same binding once, in this scope and in order.
// Repeated arguments and constants need a fuller description.
export function valueBinding(tree,binding,determines){
  if(tree.op!=='and'||tree.parts.length!==binding.uses.length)return;
  const [source,...tests]=tree.parts;
  const {slot}=binding;
  if(source.op!=='call'||source.slots.includes(null)||
     new Set(source.slots).size!==source.slots.length)return;
  const position=source.slots.indexOf(slot);
  if(position<0||!tests.every(t=>t.op==='compare'?
    t.left.op==='role'&&t.left.slot===slot:
    t.call&&t.slots.filter(i=>i===slot).length===1))return;
  if(determines(source.call[1],position))return {source,position,tests,slot};
}

// A two-digit position within a day is ordered more finely than the
// date. Check the defining half-open interval, independently of the
// name and of which argument is declared first.
function dayOf(call,bindings,lex){
  if(call.op!=='call'||call.slots.length!==2||call.slots.includes(null))return;
  const row=lex.lookup(call.call[1]);
  if(row.coverage||row.clauses?.length!==1||row.clauses[0].witnesses.length)return;
  const [op,lower,upper]=row.clauses[0].body;
  if(op!=='and')return;
  for(const i of [0,1]){
    const moment=bindings[call.slots[i]],day=bindings[call.slots[1-i]];
    if(!lex.orderedDay(moment.sort)||!lex.calendar(day.sort)||day.scope!=='witness'||day.uses.length!==2)continue;
    const role=(q,pos)=>q[0]==='role'&&q[1]===row.roles[pos][0];
    const scale=q=>q[0]==='value'&&q[1]==='100';
    const base=q=>q[0]==='mul'&&(role(q[1],1-i)&&scale(q[2])||scale(q[1])&&role(q[2],1-i));
    function inequality(t,sign,left,right){
      return t[0]==='compare'&&(t[1]===sign&&left(t[2])&&right(t[3])||
        t[1]===(sign==='≤'?'≥':'>')&&right(t[2])&&left(t[3]));
    }
    const at=q=>role(q,i);
    const from=t=>inequality(t,'≤',base,at);
    const until=t=>inequality(t,'<',at,q=>q[0]==='add'&&base(q[1])&&scale(q[2]));
    if(from(lower)&&until(upper)||from(upper)&&until(lower))return {call,index:i,moment,day};
  }
}

// The projections may be read as the endpoints of a period only if
// every use of both days is accounted for. The order check on moments
// stays separate, even if the two moments fall on the same date.
export function projectedPeriods(tree,bindings,lex){
  const periods=[];
  if(tree.op!=='and'||!lex.prose)return periods;
  const {parts}=tree;
  const isRole=(q,b)=>q.op==='role'&&q.slot===b.slot;
  for(let i=0;i+2<parts.length;i++){
    const start=dayOf(parts[i],bindings,lex);
    if(!start)continue;
    const end=dayOf(parts[i+1],bindings,lex);
    if(!end||start.day===end.day||start.moment===end.moment||
        start.day.sort!==end.day.sort||start.moment.sort!==end.moment.sort||
        [start.day,end.day].includes(start.moment)||[start.day,end.day].includes(end.moment))continue;
    const ordered=t=>t.op==='compare'&&(
      ['<','≤'].includes(t.test)&&isRole(t.left,start.moment)&&isRole(t.right,end.moment)||
      ['>','≥'].includes(t.test)&&isRole(t.left,end.moment)&&isRole(t.right,start.moment));
    const order=parts.find(ordered);
    const middle=parts[i+2]===order?order:null;
    const test=parts[i+(middle?3:2)];
    if(!test)continue;
    if(test.op==='compare'){
      if(!lex.yearSpan(end.day.sort)||!isRole(test.left,end.day)||test.right.op!=='add'||
         !isRole(test.right.left,start.day)||test.right.right.op!=='value'||
         !/^[1-9][0-9]{0,2}0000$/.test(test.right.right.value)||
         !order&&['<','≤'].includes(test.test))continue;
    }else if(!test.call||!test.slots.includes(start.day.slot)||!test.slots.includes(end.day.slot))continue;
    periods.push({start,end,middle,test});
    i+=middle?3:2;
  }
  return periods;
}

// A positive alternative can share a topic even if some arms also
// introduce participants of their own. Never lift a local out of its
// arm or merge arguments that happen to have the same sort.
export function sharedFacts(node){
  const arms=[];
  for(let t of node.op==='or'?node.parts:[node]){
    const locals=[];
    while(t.op==='some'){
      if(t.binding.uses.length!==1)return;
      locals.push(t);
      t=t.body;
    }
    if(t.op!=='call'||t.slots.includes(null)||new Set(t.slots).size!==t.slots.length)return;
    const common=t.slots.filter(i=>!locals.some(l=>l.binding.slot===i));
    if(!common.length||arms.length&&(arms[0].common.length!==common.length||
        common.some((slot,i)=>arms[0].common[i]!==slot)))return;
    arms.push({atom:t,common,locals});
  }
  return {arms,common:arms[0].common};
}

// An event may introduce the time consumed by the next predicate.
// This is a join on one local binding, not an assumption that the event
// has a date in every record. Never cross a choice or a negated event.
export function eventDate(tree,binding){
  if(tree.op!=='and'||tree.parts.length!==2||binding.uses.length!==2)return null;
  const [event,test]=tree.parts;
  if(event.op!=='call'||!test.call||!['call','not'].includes(test.op))return null;
  const {slot}=binding;
  if([event,test].some(t=>t.slots.includes(null)||t.slots.filter(i=>i===slot).length!==1))return null;
  return {event,test};
}

// A time may be spoken as a range only when the range and a single
// positive event account for *all* uses of that binding. Keep the order
// and the two original operands of every bound, even for "a <= t".
export function eventRange(tree,binding){
  if(tree.op!=='and'||![2,3].includes(tree.parts.length)||
     binding.uses.length!==tree.parts.length)return null;
  const slot=binding.slot;
  const index=tree.parts.findIndex(t=>t.op==='call');
  if(index!==0&&index!==tree.parts.length-1)return null;
  const event=tree.parts[index];
  if(event.slots.filter(i=>i===slot).length!==1)return null;
  const bounds=[];
  for(const t of tree.parts){
    if(t===event)continue;
    if(t.op!=='compare'||t.test==='='||t.left.op!=='role'||t.right.op!=='role'||
       t.left.sort!==binding.sort||t.right.sort!==binding.sort||
       t.left.slot===t.right.slot||t.left.slot!==slot&&t.right.slot!==slot)return null;
    const left=t.left.slot===slot;
    const lower=left===(t.test==='>'||t.test==='≥');
    bounds.push({t,left,lower,inclusive:t.test==='≤'||t.test==='≥',endpoint:left?t.right:t.left});
  }
  if(bounds.length===2&&(!bounds[0].lower||bounds[1].lower))return null;
  return {event,first:index===0,bounds};
}

// One noun can stand for the witness of a whole run of predicates.
// In A(y) and B(y,x) and C(x), the spoken introduction of x may follow
// A(y). Never move it through an alternative, a negative or a binder.
export function relativeSubject(plan){
  const locals=plan.bindings.filter(b=>b.scope==='witness');
  return locals.length===1?description(plan.tree,locals[0]):null;
}

export function description(tree,binding){
  const {slot,sort}=binding;
  const terms=tree.op==='and'?tree.parts:[tree];
  const start=terms.findIndex(t=>t.call&&t.slots.includes(slot));
  if(start<0)return null;
  const prefix=terms.slice(0,start);
  if(prefix.some(t=>!t.call)||prefix.length&&binding.scope!=='witness')return null;
  const subject=terms[start];
  // A description mentions every visible binding once. The planner
  // already verified membership in this scope for every argument.
  if(subject.op!=='call'||subject.slots.includes(null)||
    new Set(subject.slots).size!==subject.scope.slots.length||
    subject.slots.length!==subject.scope.slots.length)return null;
  const head=subject.slots.indexOf(slot);
  const modifiers=terms.slice(start+1);
  const usesOnce=t=>t.call&&t.slots.filter(i=>i===slot).length===1;
  const qualifies=t=>t.op==='compare'?
    t.left.op==='role'&&t.left.slot===slot&&t.right.op==='value':
    t.op==='or'?t.parts.every(usesOnce):usesOnce(t);
  if(!modifiers.every(qualifies))return null;
  return {subject,head,modifiers,prefix,slot,sort};
}

// A linguistic frame may refer to the declared fields by name. Unnamed
// fields with the same sort need an explicit positional convention from
// the vocabulary. A change to that declaration invalidates the convention.
// Return positions in the predicate, never slots in its caller.
export function argumentOrder(fields, references, convention) {
  const names=fields.map(([field])=>field);
  const duplicateSorts=new Set(fields.map(([,sort])=>sort)).size!==fields.length;
  if(convention&&(convention.length!==names.length||convention.some((k,i)=>k!==names[i])))return null;
  const positions=[];
  for(const ref of references){
    if(typeof ref==='string'){
      if(!ref||names.indexOf(ref)!==names.lastIndexOf(ref))return null;
      positions.push(names.indexOf(ref));
    }else{
      if(!Number.isInteger(ref)||duplicateSorts&&!convention)return null;
      positions.push(ref-1);
    }
  }
  if(positions.length!==fields.length||positions.toSorted((a,b)=>a-b).some((p,i)=>p!==i))return null;
  return positions;
}

// Bounds on one value of a relation. Neither existence nor uniqueness
// can be inferred from the name of a field. An inline quantifier keeps
// its entire body. Inside a clause the shorter description may be one
// conjunct, provided no surrounding item depends on the witness.
export function boundedValue(body,slot,{clause=false}={}){
  if(body.op!=='and')return null;
  const terms=body.parts;
  const independent=x=>x.call&&!x.slots.includes(slot);
  const start=terms.findIndex(t=>!independent(t));
  if(start<0||start&&!clause)return null;
  const subject=terms[start];
  if(subject.op!=='call'||subject.slots.at(-1)!==slot||subject.slots.slice(0,-1).includes(slot))return null;
  let end=start+1;
  while(end<terms.length){
    const t=terms[end];
    if(t.op!=='compare'||t.left.op!=='role'||t.left.slot!==slot||t.right.op!=='value')break;
    end++;
  }
  const suffix=terms.slice(end);
  if(end===start+1||suffix.length&&(!clause||!suffix.every(independent)))return null;
  const tests=terms.slice(start+1,end);
  return {subject,tests,slot,prefix:terms.slice(0,start),suffix};
}

// A schedule is a disjunction of rows. Each row starts with one literal
// comparison per heading field in a common order. Extra conditions stay
// within the row. There is no inference about uniqueness or priority.
export function tablePlan(plans){
  const first=plans[0];
  if(plans.length<3||!first||first.env.length<2)return null;
  const n=first.env.length;
  let columns=null;
  for(const p of plans){
    if(!p||p.clause.witnesses.length||p.env.length!==n||p.tree.op!=='and'||p.tree.parts.length<n)
      return null;
    const tests=p.tree.parts.slice(0,n);
    if(tests.some(t=>t.op!=='compare'||t.left.op!=='role'||t.right.op!=='value'))return null;
    if(!columns){
      columns=tests.map(t=>({slot:t.left.slot,test:t.test}));
      if(new Set(columns.map(c=>c.slot)).size!==n)return null;
    }
    if(columns.some(({slot,test},i)=>tests[i].left.slot!==slot||tests[i].test!==test||
       p.env[slot][0]!==first.env[slot][0]||p.env[slot][1]!==first.env[slot][1]))return null;
  }
  return {columns};
}

// A list of allowed values is a disjunction of equalities. A list of
// exclusions is a conjunction of inequalities. Never merge different
// variables, even if their sorts, labels or candidate values coincide.
export function membership(tree){
  if(!tree.parts)return null;
  const exclude=tree.op==='and';
  if(!exclude&&tree.op!=='or')return null;
  const rows=[];
  for(const item of tree.parts){
    if(item.op!==(exclude?'not':'equal')||item.call||!item.args)return null;
    const [a,b]=item.args;
    const left=a.op==='role';
    const role=left?a:b,value=left?b:a;
    if(role.op!=='role'||value.op!=='value'||rows.length&&role.slot!==rows[0].role.slot)return null;
    rows.push({role,value,left});
  }
  return {exclude,rows};
}
