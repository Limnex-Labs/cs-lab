import routes from './routes.json' with {type:'json'};
import baseline from './original-steps.json' with {type:'json'};
import { reference } from './reference.mjs';
import { decisions } from './decisions.mjs';
import { verifyKeys } from './coverage.mjs';

const json=JSON.stringify;
const variables=f=>Object.fromEntries((f?.auxState?.variables||[]).map(v=>[v.name,String(v.value)]));
function equal(actual,expected,field,fields) {
  if(json(actual)!==json(expected))throw Error(field+' 期望 '+json(expected)+' 实际 '+json(actual));
  fields?.push(field);
}
export function groups(route) {
  const {code,mode,sample,supplements=[],presets}=route;
  const prefix=code+'/'+mode+'/';
  return [
    ...presets.map(([name,input])=>({key:prefix+name,input})),
    ...[sample,...supplements].filter(Boolean).map(({input},i)=>{
      const short=prefix+String(i+1).padStart(2,'0');
      return {key:prefix+'custom-'+short.slice(-2),input,custom:true,decision:decisions[short]};
    })
  ];
}

const treeField=ref=>ref.tree+' '+['root',...ref.path].join('.');
const refField=i=>i?'解说正文子问题 '+i:'解说正文调用对象';

// 应检清单单独从参考步骤推导。实检字段只由 equal 在完成比对后写入。
function requiredFields(expect,frame,first,last,short){
  const vars=variables(frame);
  const names=['stepIndex','活动行','画面','解说','转移','动作次序','解说前后值'];
  for(const key of Object.keys(expect.vars))names.push('状态 '+key);
  if(first)names.push('初态');
  if(last)names.push('终态');
  if(short)names.push('短帧映射','无证据拆并','短帧补充');
  if(frame.auxState.logs?.at(-1)?.text)names.push('动作与日志');
  if(expect.matrix)names.push('最短距离矩阵');
  if(expect.ranks)names.push('压缩排名');
  if(expect.optimum!==undefined)names.push('背包目标');
  if(expect.components)names.push('强连通分组');
  if(expect.matching){
    names.push('匹配边数','匹配互斥 0','匹配互斥 1');
    for(let i=0;i<expect.vars.匹配对数;i++)names.push('匹配边 '+i);
  }
  if(expect.array)names.push('主数组');
  if(expect.sequence)names.push('递推表');
  for(const name of Object.keys(vars))if(/^dist\[.+\]$/.test(name))names.push('图上距离 '+name.slice(5,-1));
  if(expect.stack)names.push('调用栈');
  if(expect.word)names.push('解说缺少 '+expect.word);
  if(expect.answer!==undefined)names.push('解说正文返回值');
  if(expect.refs)names.push('正文引用数量',...expect.refs.map((_,i)=>refField(i)));
  if(expect.action)names.push('动作语义','递归公式','动作色调');
  if(expect.table){
    names.push('缓存表行数','缓存表 rowHeaders','缓存表 colHeaders','缓存表 activeCell','缓存表 sourceCells');
    expect.table.cells.forEach((row,r)=>{
      names.push('缓存表行 '+r+' 列数');
      row.forEach((_,c)=>names.push('缓存格 ['+r+']['+c+'].text','缓存格 ['+r+']['+c+'].state'));
    });
  }
  if(expect.nodes){
    names.push('递归树节点数');
    for(const ref of expect.nodes)for(const field of ['路径','节点 label','节点角色','节点返回值'])names.push(treeField(ref)+' '+field);
  }
  return names;
}

// 按参考形状遍历，不能因实际表缺行、缺列或漏掉非活动格而少做比对。
function cacheFacts(table,expected,fields){
  equal(table?.cells?.length,expected.cells.length,'缓存表行数',fields);
  for(const name of ['rowHeaders','colHeaders','activeCell','sourceCells']){
    equal(table[name],expected[name],'缓存表 '+name,fields);
  }
  expected.cells.forEach((row,r)=>{
    equal(table.cells[r]?.length,row.length,'缓存表行 '+r+' 列数',fields);
    row.forEach((cell,c)=>{
      const actual=table.cells[r][c],label='缓存格 ['+r+']['+c+']';
      equal(actual?.text,cell.text,label+'.text',fields);
      equal(actual?.state,cell.state,label+'.state',fields);
    });
  });
}

function stateFacts(frame,expect,fields) {
  equal(Boolean(frame.stageState&&Object.keys(frame.stageState).length),true,'画面',fields);
  const vars=variables(frame);
  for(const [name,value] of Object.entries(expect.vars))equal(vars[name],String(value),'状态 '+name,fields);
  if(expect.matrix)equal(frame.stageState.matrix.cells.map(row=>row.map(c=>String(c.text))),expect.matrix,'最短距离矩阵',fields);
  if(expect.ranks)equal(frame.stageState.at(-1).data.items.map(i=>i.value),expect.ranks,'压缩排名',fields);
  if(expect.optimum!==undefined)equal(frame.stageState.table.cells.at(-1).at(-1).text,expect.optimum,'背包目标',fields);
  if(expect.components){
    const ids=frame.stageState.table.cells.at(-1).map(c=>c.text);
    const groups=ids.map(id=>ids.flatMap((v,i)=>v===id?[i]:[]).join(','));
    equal(groups,expect.components,'强连通分组',fields);
  }
  if(expect.matching){
    const pairs=[...vars.匹配列表.matchAll(/L(\d+) ↔ R(\d+)/g)].map(([,u,v])=>[+u-1,+v-1+expect.matching.left]);
    equal(pairs.length,expect.vars.匹配对数,'匹配边数',fields);
    pairs.forEach((pair,i)=>equal(expect.matching.edges.some(e=>json(e)===json(pair)),true,'匹配边 '+i,fields));
    for(const i of [0,1])equal(new Set(pairs.map(p=>p[i])).size,Number(vars.匹配对数),'匹配互斥 '+i,fields);
  }
  if(expect.action){
    equal(frame.stageState.formula,expect.formula,'递归公式',fields);
    equal(frame.tone,expect.tone,'动作色调',fields);
  }
  if(expect.nodes){
    // 既检查路径和顺序，也核对已经返回的祖先、兄弟及非活动树。
    const actual=[];
    function walk(node,tree,path){
      if(!node)return;
      actual.push({node,tree,path});
      node.children.forEach((child,i)=>walk(child,tree,[...path,i]));
    }
    for(const tree of ['naiveTree','memoTree'])walk(frame.stageState[tree],tree,[]);
    equal(actual.length,expect.nodes.length,'递归树节点数',fields);
    expect.nodes.forEach((ref,i)=>{
      const {node,tree,path}=actual[i];
      const name=treeField(ref);
      equal([tree,path,node.id],[ref.tree,ref.path,['root',...ref.path].join('.')],name+' 路径',fields);
      equal(node.label,ref.label,name+' 节点 label',fields);
      equal(node.colorRole,ref.colorRole,name+' 节点角色',fields);
      equal(node.subLabel,ref.subLabel,name+' 节点返回值',fields);
    });
  }
  if(expect.stack)equal(frame.auxState.stack,expect.stack,'调用栈',fields);
  if(expect.array)equal(frame.stageState.main.items.map(i=>i.value),expect.array,'主数组',fields);
  if(expect.sequence)equal(frame.stageState.sequence.items.map(i=>i.value),expect.sequence,'递推表',fields);

  for(const node of frame.stageState.nodes||[]){
    const value=vars['dist['+node.label+']'];
    if(value!==undefined)equal(node.badge?.split('d=')[1],value,'图上距离 '+node.label,fields);
  }
}

function textFacts(frame,before,expect,next,pseudo,fields) {
  const text=frame.explanation, prev=variables(before), current=variables(frame);
  equal(Boolean(text?.trim()),true,'解说',fields);
  const transition=(next?'接下来 · ':'停止条件 · ')+pseudo[(next||expect).line-1]+'。';
  equal(frame.detail?.endsWith(transition),true,'转移',fields);
  if(expect.word)equal(text.includes(expect.word),true,'解说缺少 '+expect.word,fields);
  if(!before)equal(frame.detail.includes('初始输入'),true,'初态',fields);
  if(!next)equal(frame.detail.includes('停止条件'),true,'终态',fields);
  const changes=[],fixed=[];
  for(const v of frame.auxState.variables||[]){
    const k=v.name, value=current[k];
    if(k in prev&&prev[k]!==value)changes.push(k+' 从 '+prev[k]+' 变为 '+value);
    else if(!before||!next||v.highlight)fixed.push(k+'='+value);
  }
  if(frame.auxState.stack?.length)changes.unshift('栈顶为 '+frame.auxState.stack.at(-1));
  const facts=changes.concat(fixed).join('，')||'依据 · '+pseudo[expect.line-1];
  const suffix=' '+facts+'。';
  equal(text.endsWith(suffix),true,'解说前后值',fields);
  if(expect.refs){
    const body=text.slice(0,-suffix.length);
    const refs=body.match(/[FW]\(\d+\)/g)||[];
    equal(refs.length,expect.refs.length,'正文引用数量',fields);
    expect.refs.forEach((ref,i)=>equal(refs[i],ref,refField(i),fields));
    // 只比较正文。保留所有引用仍不能把进入、重复计算、返回、命中和写回互换。
    equal(body,expect.action,'动作语义',fields);
    if(expect.answer!==undefined)equal(body.match(/(?:结果 |返回 )(\d+)/)?.[1],String(expect.answer),'解说正文返回值',fields);
  }
  const log=frame.auxState.logs?.at(-1)?.text;
  if(log)equal(text.startsWith(log)||text.startsWith('跳过 '),true,'动作与日志',fields);
}

function checkDecision(frame,[,line,word,vars],back,branch,key) {
  const fields=[], names=['活动行','解说判定','画面',...Object.keys(vars).map(name=>'状态 '+name)];
  const text=frame.explanation;
  equal(frame.activePseudoLines,[line],'活动行',fields);
  if(back) {
    names.push('图上距离','解说距离 A 0','解说距离 A 1','解说距离 A 2','解说距离 A 3');
    ['B→A','A 已定型','无需松弛','A=0、B=1'].forEach((part,i)=>
      equal(text.includes(part),true,'解说距离 A '+i,fields));
    equal(frame.stageState.nodes.map(n=>n.badge),['蓝 · d=0','蓝 · d=1'],'图上距离',fields);
  }
  equal(text.includes(word),true,'解说判定',fields);
  for(const name of Object.keys(variables(frame)))if(/^dist\[.+\]$/.test(name))names.push('图上距离 '+name.slice(5,-1));
  stateFacts(frame,{vars},fields);
  verifyKeys(names,fields,'分支断言漏检或重复');
  branch.push(key);
}

export function auditGroup(route,group,tape,options={}) {
  const {key,input,decision,custom}=group;
  const expected=reference(route.code,route.mode,input);
  const frames=tape?.frames||[], checked=[],short=[],count=new Map();
  const mapping=options.mapping??baseline.short[key]??[];
  const mandatory=baseline.short[key]??[];
  const branch=[];
  const location=i=>key+' 输入 '+json(input)+' 原索引 '+i+' 新索引 '+i+' ';
  const back=key.startsWith('T30/')&&key.endsWith('custom-01');
  if(!frames.length)throw Error(location(decision?.[0]??0)+'未执行 期望 '+json(decision||expected[0])+' 实际 无');
  if(!custom)equal(expected.length,baseline.lengths[key],key+' 原始步数');
  for(const [i,expect] of expected.entries()){
    const ordinal=(count.get(expect.line)||0)+1;
    count.set(expect.line,ordinal);
    if(options.skip===i)continue;
    const f=frames[i];
    try{
      if(!f)throw Error('缺失帧');
      const fields=[];
      equal(f.stepIndex,i,'stepIndex',fields);
      if(decision?.[0]===i&&!options.skipDecision){
        checkDecision(f,decision,back,branch,key);
      }
      equal(f.activePseudoLines,[expect.line],'活动行',fields);
      stateFacts(f,expect,fields);
      if(expect.table)cacheFacts(f.stageState.table,expect.table,fields);
      textFacts(f,frames[i-1],expect,expected[i+1],tape.pseudoCode,fields);
      equal(f.occurrence,ordinal,'动作次序',fields);
      const record={key,index:i,line:expect.line,ordinal,vars:variables(f),text:f.explanation,fields};
      const old=mandatory.find(t=>t[0]===i);
      if(old){
        equal(mapping.filter(t=>t[0]===i),[old],'短帧映射',fields);
        equal(old[1],i,'无证据拆并',fields);
        equal([...f.explanation.replace(/\s/g,'')].length>15,true,'短帧补充',fields);
        short.push({...record,old:old[2],verified:true});
      }
      verifyKeys(requiredFields(expect,f,i===0,i===expected.length-1,old),fields,'断言漏检或重复');
      checked.push(record);
      if(options.repeat===i)checked.push(record);
    }catch(e){
      const kind=frames.length<expected.length?'缺失步骤':frames.length>expected.length?'多余步骤':
        [frames[i-1],frames[i+1]].some(g=>g&&g.explanation===f?.explanation&&g.occurrence===f?.occurrence)?'重复替换':'事实差异';
      throw Error(location(i)+kind+' '+e.message+' 参考步骤 '+json({line:expect.line,vars:expect.vars}));
    }
  }
  equal(frames.length,expected.length,key+' 帧数');
  verifyKeys(expected.map((_,i)=>i),checked.map(t=>t.index),key+' 输入 '+json(input)+' 漏检或重复检查 原索引');
  verifyKeys(mandatory.map(t=>t[0]),mapping.map(t=>t[0]),key+' 短帧');
  verifyKeys(decision?[key]:[],branch,location(decision?.[0])+'分支漏检');
  return {checked,short,branch};
}

export function auditFrames(data,topic,errors,report) {
  const planned=[],completed=[],samples=[],branches=[],short=[];
  let count=0;
  for(const r of routes.filter(r=>r.presets&&(!topic||r.id===topic))){
    const build=data.algoBuilders.get(r.id);
    const opts={submode:r.mode==='default'?undefined:r.mode,maxSteps:2000};
    const presets=data.topics.find(t=>t.id===r.id)?.presets||[];
    equal(presets.filter(p=>!p.submode||p.submode===r.mode).map(p=>[p.id,p.input]),r.presets,r.code+'/'+r.mode+' 预设输入');
    for(const g of groups(r)){
      planned.push(g.key);
      try{
        if(g.custom&&r.presets.some(([,x])=>json(x)===json(g.input)))throw Error('预设冒充自定义输入');
        const tape=build(structuredClone(g.input),opts);
        const records=auditGroup(r,g,tape);
        report?.(g,records);
        if(g.custom)samples.push(g.key);
        else count+=records.checked.length;
        short.push(...records.short);
        branches.push(...records.branch);
        completed.push(g.key);
      }catch(e){errors.push(g.key+' '+e.message);}
    }
  }
  const within=k=>!topic||routes.some(r=>r.id===topic&&k.startsWith(r.code+'/'));
  verifyKeys(planned,completed,'实检组');
  verifyKeys(Object.keys(baseline.lengths).filter(within),completed.filter(k=>!samples.includes(k)),'原始组');
  verifyKeys(Object.keys(decisions).filter(within).map(k=>k.slice(0,-2)+'custom-'+k.slice(-2)),branches,'分支');
  if(!topic)equal([count,short.length,samples.length],[4296,617,89],'覆盖数');
  return '原步 '+count+'，短帧 '+short.length+'，固定自定义 '+samples.filter(k=>k.endsWith('-01')).length+
    '（T43/bottom-up 无字段），预期与实检通过一致 '+samples.join(' ')+'，决策 '+branches.length+' '+branches.join(' ');
}
