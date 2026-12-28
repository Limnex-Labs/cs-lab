import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSandbox } from './lib/sandbox-loader.mjs';
import { verifyKeys } from './lib/coverage.mjs';
import routes from './lib/routes.json' with { type:'json' };

test('冻结 #6 的包、专题、模式、预设顺序与自定义底稿',()=>{
  const d=loadSandbox();
  const keys=routes.map(r=>r.code+'/'+r.mode);
  assert.equal(new Set(routes.map(r=>r.bundleId)).size,14);
  assert.equal(new Set(routes.map(r=>r.id)).size,55);
  assert.equal(new Set(keys).size,90);
  assert.equal(routes.filter(r=>r.actions).length,30);
  assert.equal(routes.flatMap(r=>r.presets||[]).length,222);
  assert.equal(routes.filter(r=>r.sample).length,59);
  assert.equal(routes.flatMap(r=>r.supplements||[]).length,30);
  verifyKeys(keys,d.topicIndex.flatMap(t=>(t.submodes||[{}]).map(m=>t.code+'/'+(m.key||'default'))),'路由');
  for(const r of routes) {
    const entry=d.topicIndex.find(t=>t.code===r.code);
    assert.equal(entry.id,r.id);
    assert.equal(entry.bundleId,r.bundleId);
    assert.ok(r.target);
    if (r.actions) {assert.equal(entry.kind,'ds'); continue;}
    const t=d.topics.find(x=>x.id===r.id);
    const ps=t.presets.filter(p=>!p.submode||p.submode===r.mode);
    assert.deepEqual(structuredClone(ps.map(p=>[p.id,p.input])),r.presets);
    const fields=t.inputSpec.fields.filter(f=>!f.submodes||f.submodes.includes(r.mode));
    if(!r.sample) {
      assert.equal(r.code+'/'+r.mode,'T43/bottom-up');
      assert.equal(fields.length,0);
      continue;
    }
    const seen=new Set();
    for(const {input,raw,base} of [r.sample,...(r.supplements||[])]) {
      assert.equal(raw.length,fields.length);
      assert.equal(base,r.code==='T52'?'tie':ps[0].id);
      assert.ok(!seen.has(JSON.stringify(input)),r.id+' 重复用例');
      seen.add(JSON.stringify(input));
      for(const p of ps) assert.notDeepEqual(input,structuredClone(p.input));
      for(const [k,v] of Object.entries(ps.find(p=>p.id===base).input)) {
        if(!fields.some(f=>f.key===k)) assert.deepEqual(input[k],structuredClone(v));
      }
    }
  }
});

test('视口、路由、样本等量替换也要报出缺失和重复',()=>{
  for (const keys of [routes.map(r=>r.code+'/'+r.mode),routes.flatMap(r=>(r.presets||[]).map(([p])=>r.code+'/'+r.mode+'/'+p)),
    ['1440','1280','768','390'],routes.filter(r=>r.sample).map(r=>r.code+'/'+r.mode+'/custom-01')]) {
    assert.throws(()=>verifyKeys(keys,keys.with(0,keys[1]),'覆盖'),e=>e.message.includes(keys[0])&&e.message.includes(keys[1]));
  }
});

import { decisions } from './lib/decisions.mjs';

test('预设外决策的输入、步号、活动行和独立事实',()=>{
  const d=loadSandbox();
  const checks=[];
  for (const r of routes.filter(r=>r.presets)) {
    const run=input=>d.algoBuilders.get(r.id)(structuredClone(input),{submode:r.mode==='default'?undefined:r.mode,maxSteps:2000}).frames;
    const presets=r.presets.map(([,input])=>run(input));
    // 进入决策的两侧按伪代码路径与实际对象共同区分。相同行仍须看结果。
    if (r.code==='T30') assert.ok(presets.flat().every(f=>!f.stageState.edges.some(e=>e.state==='rejected')));
    if (r.code==='T28') assert.ok(presets.every(a=>a.some(f=>f.activePseudoLines[0]===3&&f.auxState.queue.length)));
    if (r.code==='T55') {
      // 只开放左右次序，三张固定图均为森林。交替路径重访右点需要环，穷举合法选项复核。
      for (const [,input] of r.presets) for(const order of ['forward','reverse']) {
        assert.ok(run({...input,order}).every(f=>!f.explanation.includes('已经考察过')));
      }
    }
    if (!r.sample) continue;
    for(const [j,test] of [r.sample,...(r.supplements||[])].entries()) {
      const key=[r.code,r.mode,String(j+1).padStart(2,'0')].join('/');
      const frames=run(test.input);
      if (!decisions[key]) {assert.equal(j,0,key);continue;}
      const [i,line,word,variables]=decisions[key];
      const f=frames[i];
      assert.equal(f.stepIndex,i,key);
      assert.equal(f.activePseudoLines.join(),String(line),key);
      assert.ok(f.explanation.includes(word),key);
      const facts=Object.fromEntries(f.auxState.variables.map(v=>[v.name,v.value]));
      for (const [k,value] of Object.entries(variables)) assert.equal(facts[k],value,key+' '+k);
      checks.push(key);
    }
  }
  verifyKeys(Object.keys(decisions),checks,'分支');
});
