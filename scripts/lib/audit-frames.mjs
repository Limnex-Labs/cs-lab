import routes from './routes.json' with {type:'json'};
import baseline from './original-steps.json' with {type:'json'};
import { reference } from './reference.mjs';
import { decisions } from './decisions.mjs';
import { verifyKeys } from './coverage.mjs';

const json=JSON.stringify;
const variables=f=>Object.fromEntries((f?.auxState?.variables||[]).map(v=>[v.name,String(v.value)]));
function equal(actual,expected,field) {
  if(json(actual)!==json(expected))throw Error(field+' 期望 '+json(expected)+' 实际 '+json(actual));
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

function stateFacts(frame,expect,fields) {
  const vars=variables(frame);
  for(const [name,value] of Object.entries(expect.vars))equal(vars[name],String(value),'状态 '+name);
  if(expect.matrix)equal(frame.stageState.matrix.cells.map(row=>row.map(c=>String(c.text))),expect.matrix,'最短距离矩阵');
  if(expect.ranks)equal(frame.stageState.at(-1).data.items.map(i=>i.value),expect.ranks,'压缩排名');
  if(expect.optimum!==undefined)equal(frame.stageState.table.cells.at(-1).at(-1).text,expect.optimum,'背包目标');
  if(expect.components){
    const ids=frame.stageState.table.cells.at(-1).map(c=>c.text);
    const groups=ids.map(id=>ids.flatMap((v,i)=>v===id?[i]:[]).join(','));
    equal(groups,expect.components,'强连通分组');
  }
  if(expect.matching){
    const pairs=[...vars.匹配列表.matchAll(/L(\d+) ↔ R(\d+)/g)].map(([,u,v])=>[+u-1,+v-1+expect.matching.left]);
    for(const pair of pairs)equal(expect.matching.edges.some(e=>json(e)===json(pair)),true,'不存在的匹配边 '+pair);
    for(const i of [0,1])equal(new Set(pairs.map(p=>p[i])).size,Number(vars.匹配对数),'匹配互斥');
  }
  if(expect.call){
    const {tree,path,label}=expect.call;
    const node=path.reduce((parent,i)=>parent?.children?.[i],frame.stageState[tree]);
    const target=tree+' root'+path.map(i=>'.'+i).join('');
    equal(node?.label,label,target+' 节点 label');
    equal(node?.colorRole,'active',target+' 当前节点');
  }
  if(expect.stack)equal(frame.auxState.stack,expect.stack,'调用栈');
  if(expect.array)equal(frame.stageState.main.items.map(i=>i.value),expect.array,'主数组');
  if(expect.sequence)equal(frame.stageState.sequence.items.map(i=>i.value),expect.sequence,'递推表');
  if(!frame.stageState||!Object.keys(frame.stageState).length)throw Error('缺少画面');
  for(const node of frame.stageState.nodes||[]){
    const value=vars['dist['+node.label+']'];
    if(value!==undefined&&node.badge?.includes('d='))equal(node.badge.split('d=')[1],value,'图上距离 '+node.label);
  }
  fields?.push('画面');
}

function textFacts(frame,before,expect,next,pseudo,fields) {
  const text=frame.explanation, prev=variables(before), current=variables(frame);
  if(!text?.trim()||!frame.detail?.includes(pseudo[(next||expect).line-1]))throw Error('解说去向或停止条件错误');
  if(expect.call){
    // 只读动作句，绝不从同帧的栈顶尾注补足正文对象。
    const sentence=text.split('。',1)[0];
    equal(sentence.match(/[FW]\(\d+\)/)?.[0],expect.call.label,'解说正文调用对象');
    if(expect.answer!==undefined)equal(sentence.match(/(?:结果 |返回 )(\d+)/)?.[1],String(expect.answer),'解说正文返回值');
  }
  if(expect.word&&!text.includes(expect.word))throw Error('解说缺少 '+expect.word+' 实际 '+text);
  if(!before&&!frame.detail.includes('初始输入'))throw Error('缺少初态');
  if(!next&&!frame.detail.includes('停止条件'))throw Error('缺少终态');
  const changes=[],fixed=[];
  for(const v of frame.auxState.variables||[]){
    const k=v.name, value=current[k];
    if(k in prev&&prev[k]!==value)changes.push(k+' 从 '+prev[k]+' 变为 '+value);
    else if(!before||!next||v.highlight)fixed.push(k+'='+value);
  }
  if(frame.auxState.stack?.length)changes.unshift('栈顶为 '+frame.auxState.stack.at(-1));
  const facts=changes.concat(fixed).join('，')||'依据 · '+pseudo[expect.line-1];
  if(!text.endsWith(' '+facts+'。'))throw Error('解说前后值 期望 '+facts+' 实际 '+text);
  const log=frame.auxState.logs?.at(-1)?.text;
  if(log&&!text.startsWith(log)&&!text.startsWith('跳过 '))throw Error('动作与日志不符 '+log);
  fields.push('解说');
}

function checkDecision(frame,[index,line,word,vars],back) {
  equal(frame.activePseudoLines,[line],'活动行');
  const text=frame.explanation;
  if(back) {
    for(const part of ['B→A','A 已定型','无需松弛','A=0、B=1'])if(!text.includes(part))throw Error('解说距离 A 期望 '+part+' 实际 '+text);
    equal(frame.stageState.nodes.map(n=>n.badge),['蓝 · d=0','蓝 · d=1'],'图上距离');
  }
  if(!text.includes(word))throw Error('解说判定 期望 '+word+' 实际 '+text);
  stateFacts(frame,{vars});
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
      equal(f.stepIndex,i,'stepIndex');
      if(decision?.[0]===i&&!options.skipDecision){
        checkDecision(f,decision,back);
        branch.push(key);
      }
      const fields=[];
      equal(f.activePseudoLines,[expect.line],'活动行');
      fields.push('活动行');
      stateFacts(f,expect,fields);
      textFacts(f,frames[i-1],expect,expected[i+1],tape.pseudoCode,fields);
      equal(f.occurrence,ordinal,'动作次序');
      fields.push('转移');
      verifyKeys(['活动行','画面','解说','转移'],fields,'断言漏检或重复');
      const record={key,index:i,line:expect.line,ordinal,vars:variables(f),text:f.explanation,fields};
      const old=mandatory.find(t=>t[0]===i);
      if(old){
        equal(mapping.filter(t=>t[0]===i),[old],'短帧映射');
        equal(old[1],i,'无证据拆并');
        if([...f.explanation.replace(/\s/g,'')].length<=15)throw Error('短帧未补充');
        short.push({...record,old:old[2],verified:true});
      }
      checked.push(record);
      if(options.repeat===i)checked.push(record);
    }catch(e){
      const kind=frames.length<expected.length?'缺失步骤':frames.length>expected.length?'多余步骤':
        [frames[i-1],frames[i+1]].some(g=>g&&g.explanation===f?.explanation&&g.occurrence===f?.occurrence)?'重复替换':'事实差异';
      throw Error(location(i)+kind+' 期望 '+json(expect)+' '+e.message);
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
