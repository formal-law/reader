// Build a clause plan before making any lexical choices. The source nodes
// remain available for inspection. A slot belongs to this clause alone.
export function clausePlan(rule,lookup) {
  if(rule.coverage||rule.clauses.length!==1||!rule.roles.length)return null;
  const clause=rule.clauses[0], env=clause.witnesses.length?rule.roles.concat(clause.witnesses):rule.roles;
  const bindings=env.map(([variable,sort],slot)=>({
    variable,sort,slot,scope:slot<rule.roles.length?'head':'witness',uses:[]
  }));
  const byName=new Map(bindings.map(x=>[x.variable,x]));
  if(byName.size!==bindings.length||byName.has(''))return null;
  const distinct=new Set(bindings.map(b=>b.sort)).size===env.length;
  let ordered=distinct&&!clause.witnesses.length, complete=true;
  function role(node){
    const b=node[0]==='role'&&byName.get(node[1]);
    if(!b)return null;
    b.uses.push(node);
    return {op:'role',slot:b.slot,source:node,sort:b.sort};
  }
  function quantity(node){
    const [op,a,b]=node;
    if(op==='role')return role(node);
    if(op==='value'&&/^-?[0-9]+$/.test(a))return {op,value:a,source:node};
    if(!['add','sub','mul'].includes(op))return null;
    const left=quantity(a),right=quantity(b);
    return left&&right?{op,left,right,source:node}:null;
  }
  function visit(source) {
    const [op,a,b,c]=source;
    if(op==='and'||op==='or'){
      const left=visit(a),right=visit(b);
      if(!left||!right)return null;
      const parts=x=>x.op===op?x.parts:[x];
      return {op,parts:[...parts(left),...parts(right)],source};
    }
    if(op==='compare'){
      if(!['<','≤','=','≥','>'].includes(a))return null;
      const left=quantity(b),right=quantity(c);
      ordered=false;
      return left&&right?{op,test:a,left,right,source}:null;
    }
    const call=op==='not'?a:source;
    if(call[0]==='equal'){
      ordered=false;
      const left=role(call[1]),right=role(call[2]);
      return left&&right&&left.sort===right.sort?
        {op,slots:[left.slot,right.slot],source}:null;
    }
    if(call[0]!=='call')return null;
    const [,predicate,args]=call, fields=lookup(predicate)?.roles;
    if(!args.length||fields?.length!==args.length)return null;
    const refs=args.map(role);
    if(refs.some((x,i)=>!x||x.sort!==fields[i][1]))return null;
    const slots=refs.map(x=>x.slot);
    if(slots.some((slot,i)=>i&&slots[i-1]>=slot))ordered=false;
    if(slots.length!==env.length)complete=false;
    return {op,call,slots,source};
  }
  const tree=visit(clause.body);
  if(!tree||bindings.some(b=>b.scope==='witness'&&!b.uses.length))return null;
  const frame=ordered?(complete?'shared':'subset'):'explicit';
  return {tree,env,bindings,frame,clause};
}

export function sharedFrame(rule,lookup,{subsets=false}={}){
  const plan=clausePlan(rule,lookup);
  return plan&&(plan.frame==='shared'||(subsets&&plan.frame==='subset'))?plan.tree:null;
}

// A relative clause can share a subject only if both constituents use
// the same locally bound slot. Keep both origins and their order.
export function relativeSubject(plan){
  const {tree,bindings}=plan;
  const locals=bindings.filter(b=>b.scope==='witness');
  if(locals.length!==1||tree.op!=='and'||tree.parts.length!==2)return null;
  const [subject,modifier]=tree.parts;
  const {slot,sort}=locals[0];
  if(!subject.call||subject.op!=='call'||!subject.slots.includes(slot)||
     new Set(subject.slots).size!==bindings.length||subject.slots.length!==bindings.length)return null;
  const head=subject.slots.indexOf(slot);
  if(modifier.op==='compare'&&modifier.left.op==='role'&&modifier.left.slot===slot&&
     modifier.right.op==='value')return {subject,head,modifier,sort};
  if(!modifier.call||modifier.op!=='call'||modifier.slots.filter(i=>i===slot).length!==1)return null;
  return {subject,head,modifier,sort,dependent:modifier.slots.indexOf(slot)};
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
