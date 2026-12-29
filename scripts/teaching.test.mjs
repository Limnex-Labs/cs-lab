import test from 'node:test';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {loadSandbox} from './lib/sandbox-loader.mjs';
import {auditLessons} from './lib/audit-lessons.mjs';
import {groups,auditGroup} from './lib/audit-frames.mjs';
import {challenge} from './challenge.mjs';
import routes from './lib/routes.json' with {type:'json'};
import original from './lib/original-steps.json' with {type:'json'};
import {check} from './check-frames.mjs';

const data=loadSandbox();
function lesson(id){
  const topic=data.topics.find(t=>t.id===id);
  return topic.lesson??data.guidesByPath.get(data.bundles.find(b=>b.bundleId===topic.bundleId).guidePath)[id];
}
test('V01 逐项拒绝空壳、重复、成本缺项、错值与源码错位',()=>{
  const a=lesson('array'),q=lesson('queue').study.modes;
  const model=data.topics.find(t=>t.id==='queue').submodeDetails.circular.python;
  for(const [obj,key,bad,field] of [
    ...['  ','！？','T O D O 多写几个字','待 补 充 说明'].map(v=>[a,'concept',v,'concept']),
    [a.checks,1,a.checks[0],'checks'],
    [lesson('stack'),'concept',a.concept,'重复'],
    [a.study,'limit','','limit'],
    [q.circular,'cost','每次只用 O(1) 时间','cost'],
    [q.circular,'result','错误的 999','例题结果'],
    [q.circular.anchors,'cpp.customCode',q.linked.anchors['cpp.customCode'],'cpp.customCode'],
    [q.linear.anchors,'python.customCode','','python.customCode'],
    [model,'customCode',model.customCode+'\n'+q.circular.anchors['python.customCode'],'python.customCode']
  ]){
    const ok=obj[key],errors=[];
    try{
      obj[key]=bad;
      assert.throws(()=>auditLessons(data,errors),/课程路由/);
      assert.ok(errors.join().includes(field),errors.join());
    }finally{obj[key]=ok;}
  }
  assert.match(auditLessons(data,[]),/90/);
});

function run(r,g){
  return data.algoBuilders.get(r.id)(structuredClone(g.input),{submode:r.mode==='default'?undefined:r.mode,maxSteps:2000});
}

test('V02 每组独立拒绝删除重编号、相邻替换、漏查与重复抵数',()=>{
  let count=0;
  for(const r of routes.filter(r=>r.presets))for(const g of groups(r)){
    const tape=run(r,g),i=Math.min(Math.floor(tape.frames.length/2),tape.frames.length-2);
    assert.equal(auditGroup(r,g,tape).checked.length,tape.frames.length);
    for(const [type,reason] of [['delete','缺失步骤'],['replace','重复替换'],['skip','漏检'],['repeat','重复检查']]){
      assert.throws(()=>challenge(data,r,g,tape,type,i),e=>e.message.includes(reason)&&e.message.includes(g.key),g.key+' '+type);
    }
    if(original.short[g.key])for(const type of ['short','merge'])assert.throws(()=>challenge(data,r,g,tape,type,i),/短帧映射/);
    count++;
  }
  assert.equal(count,311);
});
test('V02 两个回边检查点必须执行，检查可见事实、状态与伪代码',()=>{
  for(const r of routes.filter(r=>r.code==='T30')){
    const g=groups(r).find(g=>g.custom);
    const tape=run(r,g);
    for(const type of ['omit','distance','state','line','branch','generic','swap','end']){
      assert.throws(()=>challenge(data,r,g,tape,type,g.decision[0]),/T30.*custom-01/);
    }
  }
});
test('V02 记忆化 W(4) 首次入栈不可省略',()=>{
  const r=routes.find(r=>r.mode==='memo'),g=groups(r).find(g=>g.key.endsWith('memo-stairs')),tape=run(r,g);
  assert.equal(tape.frames.length,47);
  assert.match(tape.frames[2].explanation,/W\(4\)/);
  assert.match(tape.frames.at(-1).explanation,/得到 8/);
  for(const type of ['delete','replace','skip'])assert.throws(()=>challenge(data,r,g,tape,type,2),/memo-stairs.*2/);
});
test('T43 全部递归样本逐帧登记动作和缓存格，命中、空白与非活动格分别核验',()=>{
  const route=routes.find(r=>r.code==='T43'&&r.mode==='memo');
  for(const group of groups(route)){
    const tape=run(route,group);
    const {checked}=auditGroup(route,group,tape);
    for(const [i,f] of tape.frames.entries()){
      const fields=checked[i].fields;
      assert.ok(fields.includes('动作语义'));
      for(let c=0;c<=group.input.n;c++)for(const key of ['text','state']){
        assert.ok(fields.includes('缓存格 [0]['+c+'].'+key),group.key+' '+i+' 列 '+c);
      }
    }
    function corrupt(i,change,field){
      const frames=tape.frames.slice();
      frames[i]=structuredClone(frames[i]);
      change(frames[i]);
      assert.throws(()=>auditGroup(route,group,{...tape,frames}),e=>
        e.message.includes(group.key)&&e.message.includes('原索引 '+i+' ')&&e.message.includes(field));
    }
    const last=tape.frames.length-1;
    corrupt(0,f=>f.stageState.table.cells[0][0].text=999,'缓存格 [0][0].text');
    corrupt(last,f=>f.stageState.table.cells[0][0].state='active','缓存格 [0][0].state');
    corrupt(last,f=>f.stageState.table.cells[0].pop(),'列数');
    corrupt(last,f=>f.stageState.table.cells.push([]),'缓存表行数');
    corrupt(last,f=>f.stageState.table.activeCell=undefined,'缓存表 activeCell');
    corrupt(1,f=>f.explanation=f.explanation.replace('。','。缓存命中，直接返回。'),'动作语义');
    const hit=tape.frames.findIndex(f=>f.activePseudoLines.includes(5));
    if(hit<0)continue;
    corrupt(hit,f=>f.stageState.table.sourceCells=[],'缓存表 sourceCells');
    corrupt(hit,f=>f.explanation=f.explanation.replace('命中缓存','未命中缓存'),'动作语义');
  }
});

test('严格 CLI 逐项拒绝错误课程事实、递归对象和跳过的核验',()=>{
  const script=fileURLToPath(new URL('./review-mutations.mjs',import.meta.url));
  for(const [type,field] of Object.entries({
    cost:'cost',start:'start',meaning:'meaning',
    'reverse-missing':'actions.reverse.meaning','reverse-wrong':'actions.reverse.meaning',
    active:'缺失 活动行',ordinal:'缺失 动作次序',child:'解说正文子问题 1',root:'naiveTree root 节点 label',
    body:'解说正文调用对象',node:'naiveTree root.0 节点 label',
    action:'动作语义',cache:'缓存格 [0][2].text','skip-action':'缺失 动作语义','skip-cache':'缺失 缓存表行数',
    textFacts:'缺失 解说',stateFacts:'缺失 画面'
  })){
    const {status,stdout,stderr}=spawnSync(process.execPath,[script,type],{encoding:'utf8'});
    assert.equal(status,1,type+' '+stdout+stderr);
    const location=type===field?'T01/default':type.startsWith('reverse-')?'T22/opposite':'T43/memo/memo-stairs';
    const line=stdout.split('\n').find(s=>s.includes(location)&&s.includes(field));
    assert.ok(line,type+' '+stdout+stderr);
    if(location.startsWith('T43')){
      const i=type.endsWith('cache')?42:2;
      assert.ok(line.includes('"n":5')&&line.includes('原索引 '+i+' 新索引 '+i),line);
    }
    if(type==='action')assert.match(line,/动作语义 期望 "朴素递归进入 .*实际 "缓存命中，直接返回/);
    if(type==='cache')assert.match(line,/\.text 期望 2 实际 999/);
    if(type==='child')assert.match(line,/期望 "W\(3\)" 实际 "W\(999\)"/);
    if(type==='root')assert.match(line,/期望 "W\(5\)" 实际 "W\(999\)"/);
    if(['body','node'].includes(type))assert.match(line,/期望 "W\(4\)" 实际 "W\(999\)"/);
  }
});

test('选择排序确认最小值，区间合并说明费用来源与后续决策',()=>{
  for(const [code,mode,preset,i,terms] of [
    ['T17','selection','mixed',8,['最小值','有序前缀','下一趟']],
    ['T46','default','merge-boundary',7,['左右两段','共 5','所有切法']]
  ]){
    const r=routes.find(r=>r.code===code&&r.mode===mode);
    const g=groups(r).find(g=>g.key.endsWith('/'+preset));
    const text=run(r,g).frames[i].explanation;
    for(const term of terms)assert.ok(text.includes(term),g.key+' '+i+' '+text);
  }
});

test('V02 非默认模式、错序、截断与检查器异常不被原有全量计数掩盖',()=>{
  const r=routes.find(r=>r.mode==='hoare'),g=groups(r)[0],tape=run(r,g);
  for(const type of ['line','swap','generic','end'])assert.throws(()=>challenge(data,r,g,tape,type,2),/hoare/);
  const build=data.algoBuilders.get(r.id);
  for(const mutation of ['truncated','exception']){
    const algoBuilders=new Map(data.algoBuilders);
    algoBuilders.set(r.id,(input,options)=>{
      if(mutation==='exception'&&input.values?.join()==='4,1,4,0')throw Error('自定义核验异常');
      const result=build(input,options);
      if(result.truncated)result.frames.at(-1).explanation='已经完成。';
      return result;
    });
    const {errors}=check({...data,algoBuilders},{strict:true,topic:r.id});
    assert.match(errors.join(),mutation==='truncated'?/截断解说/:/自定义核验异常/);
  }
});
