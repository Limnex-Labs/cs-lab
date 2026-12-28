import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadSandbox } from './lib/sandbox-loader.mjs';
import { check as frames } from './check-frames.mjs';
import { check as meta } from './check-metadata.mjs';
import { check as dag } from './check-dag.mjs';

const strict = { strict: true };
test('展开 222 组，58 组独立排序；共享预设非默认模式变异必须定位', () => {
  const data = loadSandbox();
  const result = frames(data, strict);
  assert.deepEqual(result.errors, []);
  assert.match(result.summary, /222.*58.*34/);
  const build = data.algoBuilders.get('quick-sort');
  data.algoBuilders.set('quick-sort', (input, opts) => {
    const tape = build(input, opts);
    if (opts.submode === 'hoare') tape.frames.at(-1).stageState.main.items = [];
    return tape;
  });
  assert.match(frames(data, { ...strict, topic:'quick-sort' }).errors.join(), /quick-sort\/hoare\/mixed.*排序/);
});

test('帧序号、步数临界点和各族独立答案', () => {
  for (const [id, mutate, error] of [
    ['greedy', t => { t.frames[0].stepIndex++; }, /stepIndex/],
    ['dfs-bfs', (t,o) => { if (o.maxSteps === 1) t.truncated = false; }, /maxSteps=1/],
    ['dijkstra', t => { t.frames.at(-1).auxState.variables = []; }, /不可达/],
    ['big-integer', t => { t.frames.at(-1).auxState.variables = []; }, /进位/],
    ['knapsack-dp', t => { t.frames.at(-1).stageState = {}; }, /零容量/],
    ['kmp', t => { t.frames.at(-1).auxState.variables = []; }, /重叠/],
  ]) {
    const data = loadSandbox();
    const build = data.algoBuilders.get(id);
    data.algoBuilders.set(id, (input, opts) => {
      const tape = build(input,opts);
      mutate(tape,opts);
      return tape;
    });
    assert.match(frames(data, { ...strict, topic:id }).errors.join(), error);
  }
});

test('严格检查挂载、入口依赖、重复脚本和样式', () => {
  const data = loadSandbox();
  assert.equal(data.visualizers.size >= 55, true);
  assert.deepEqual(meta(data,strict).errors, []);
  const html = data.entryHtml;
  for (const [before,after] of [
    ['style.css','absent.css'], ['router-ui.js',''],
    ['app-core.js','loader.js'], ['timeline-player.js','missing.js'],
  ]) {
    const entryHtml = html.replace(before,after);
    assert.match(meta({ ...data,entryHtml },strict).errors.join(), /入口/);
  }
  const entryHtml = html.replace('app-core.js','swap').replace('loader.js','app-core.js').replace('swap','loader.js');
  assert.match(meta({ ...data,entryHtml },strict).errors.join(), /顺序/);
  data.visualizers.clear();
  const errors = meta(data,strict).errors.join();
  for (const t of data.topicIndex) assert.ok(errors.includes(t.id),t.id);
});

test('路线各模式唯一，S45 不能重复指向 dependency', () => {
  const data = loadSandbox();
  const get = mode => data.roadmap.getNodesByTopic('knapsack-dp',mode);
  for (const mode of ['01','complete','bounded','group']) assert.equal(get(mode)[0].nodeId,'S45');
  assert.equal(get('dependency')[0].nodeId,'S48');
  get('01')[0].targetSubmode = 'dependency';
  assert.match(dag(data,strict).errors.join(), /S45/);
});

// 在独立副本中替换加载结果，实际执行 CLI，检查进程退出码。
function fixture(t) {
  const cwd = mkdtempSync(path.join(tmpdir(),'cs-lab-check-'));
  t.after(() => rmSync(cwd, { recursive:true, force:true, maxRetries:3 }));
  for (const file of ['index.html','src','scripts']) cpSync(new URL('../' + file,import.meta.url),path.join(cwd,file),{recursive:true});
  const loader = path.join(cwd,'scripts/lib/sandbox-loader.mjs');
  const original = readFileSync(loader,'utf8').replace('export function loadSandbox(', 'function original(');
  return (mutation, args, expected, pattern, preload = '') => {
    writeFileSync(loader, original + '\nexport function loadSandbox() { const d = original(); ' + mutation + '; return d; }');
    const options = [];
    if (preload) {
      writeFileSync(path.join(cwd,'preload.mjs'),preload);
      options.push('--import','./preload.mjs');
    }
    // 子进程独立运行 node:test，避免继承父进程的二进制报告通道。
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const child = spawnSync(process.execPath,[...options,...args],{cwd,env,encoding:'utf8',timeout:30000,windowsHide:true});
    const log = child.stdout + child.stderr;
    assert.equal(child.status,expected,log);
    assert.match(log,pattern);
    return log;
  };
}

test('严格子集、组合与渐进模式的真实退出码', t => {
  const run = fixture(t);
  const cli = ['scripts/verify-all.mjs','--strict'];
  const array = [...cli,'--topic=array'];
  run('', [...array,'--only=frames'],0,/array.*不适用/);
  for (const [mutation,topic,check,reason] of [
    ["d.missingBundles.push('basic-ds-linear')",'array','frames',/basic-ds-linear/],
    ["d.missingBundles.push('basic-ds-linear')",'array','smoke',/basic-ds-linear/],
    ["d.visualizers.delete('array')",'array','frames',/array.*挂载/],
    ["d.visualizers.delete('quick-sort')",'quick-sort','frames',/quick-sort.*挂载/],
    ["d.topics=d.topics.filter(t=>t.id!=='array')",'array','smoke',/array.*详情/],
    ["d.algoBuilders.delete('quick-sort')",'quick-sort','frames',/quick-sort.*生成器/],
    ["d.topics.find(t=>t.id==='quick-sort').presets=[]",'quick-sort','frames',/quick-sort.*预设/],
    ["d.topics.find(t=>t.id==='array').codePolicy='missing'",'array','smoke',/array.*codePolicy/],
    ["d.algoBuilders.clear()",'','frames',/生成器/],
  ]) {
    for (const only of [check,'dag,' + check]) {
      const args = [...cli,'--only=' + only];
      if (topic) args.push('--topic=' + topic);
      const log = run(mutation,args,1,reason);
      assert.match(log,new RegExp(check + '\\s+FAIL'));
    }
  }
  run("d.roadmap.getNodeById('S45').targetSubmode='dependency'",[...array,'--only=frames,dag'],1,/dag\s+FAIL/);
  run("d.missingBundles.push('basic-ds-linear')",['scripts/check-frames.mjs','--stage=progressive','--topic=array'],0,/progressive/);
});

function entryVariant(attrs) {
  if (!attrs) return '';
  return "d.entryHtml=d.entryHtml.replace('<script src='," + JSON.stringify('<script ' + attrs + ' src=') + ")";
}

test('入口依赖按同步经典脚本执行，单独更改 app-core 属性须返回非零', t => {
  const run = fixture(t);
  const cli = ['scripts/check-metadata.mjs','--strict'];
  for (const attrs of ['defer','ASYNC="false"',"type='module'",'nomodule','type=text/plain','language=vbscript']) {
    const log = run(entryVariant(attrs),cli,1,/依赖执行顺序.*app-core\.js/);
    assert.match(log, new RegExp(attrs.split('=')[0], 'i'));
    if (attrs === 'language=vbscript') assert.match(log,/vbscript/);
  }
  for (const attrs of ['', 'type=""', 'type=" text/javascript "', 'language="javascript"',
    'type="" language="vbscript"', 'data-note="> defer async" type="text/javascript"']) {
    run(entryVariant(attrs),cli,0,/专题/);
  }
});

for (const attrs of ['type=" "', 'language=" javascript "']) {
  test('只改 app-core 的 ' + attrs + ' 必须阻止通过依赖检查', t => {
    const run = fixture(t);
    const log = run(entryVariant(attrs),['scripts/check-metadata.mjs','--strict'],1,/依赖执行顺序.*app-core\.js/);
    assert.ok(log.includes(attrs),log);
    t.diagnostic(log.split(/\r?\n/).find(line => line.includes(attrs)));
  });
}

test('交互测试与沙箱共用真实路径检查，根外拒绝读取并定位相对路径', t => {
  const run = fixture(t);
  const args = ['--test-name-pattern=BST 叶子','scripts/interaction.test.mjs'];
  for (const file of ['src/js/core/app-core.js','src/js/modules/basic-ds/linear.bundle.js']) {
    for (const outside of [true,false]) {
      const preload = `import fs from 'node:fs';
        import path from 'node:path';
        import {syncBuiltinESMExports} from 'node:module';
        import {fileURLToPath} from 'node:url';
        const real = fs.realpathSync, read = fs.readFileSync;
        const original = path.resolve('${file}');
        const target = path.resolve('${outside ? '../outside' : 'inside'}.js');
        let checked = 0, reads = 0;
        fs.realpathSync = file => {
          if (file !== original) return real(file);
          checked++;
          return target;
        };
        fs.readFileSync = (file,...args) => {
          const name = file instanceof URL ? fileURLToPath(file) : file;
          if (name === original || name === target) reads++;
          return read(name === target ? original : file,...args);
        };
        process.on('exit', () => console.log('checked=' + checked + ' reads=' + reads));
        syncBuiltinESMExports();`;
      const log = run('',args,Number(outside),outside ? /资源超出项目根目录/ : /BST 叶子/,preload);
      if (outside) assert.ok(log.includes('资源超出项目根目录 ' + file),log);
      assert.match(log, outside ? /checked=[1-9]\d* reads=0\b/ : /checked=[1-9]\d* reads=[1-9]\d*/);
    }
  }
});

test('真实路径检查覆盖包与讲解，拒绝根外文件且不读取', t => {
  const run = fixture(t);
  const args = ['scripts/check-frames.mjs','--strict','--topic=array'];
  for (const file of ['src/js/modules/basic-ds/linear.bundle.js','src/js/lessons/basic-linear.js']) {
    for (const outside of [true,false]) {
      const preload = `import fs from 'node:fs';
        import path from 'node:path';
        import {syncBuiltinESMExports} from 'node:module';
        const real = fs.realpathSync, read = fs.readFileSync;
        const original = path.resolve('${file}');
        const target = path.resolve('${outside ? '../outside' : 'inside'}.js');
        fs.realpathSync = file => file === original ? target : real(file);
        fs.readFileSync = (file,...args) => {
          if (file === original || (${outside} && file === target)) throw Error('越界读取');
          return read(file === target ? original : file,...args);
        };
        syncBuiltinESMExports();`;
      const log = run('',args,Number(outside),outside ? /项目根/ : /不适用/,preload);
      assert.doesNotMatch(log,/越界读取/);
    }
  }
});

test('CLI 和直接调用的实际并发峰值与拒绝非法参数', t => {
  const run = fixture(t);
  // 在模块导入前替换子进程执行器，记录同时在途的任务。保留生产调度路径。
  const mock = `import child from 'node:child_process';
    import {syncBuiltinESMExports} from 'node:module';
    child.execFile = function () {};
    syncBuiltinESMExports();
    import {promisify} from 'node:util';
    let active=0, peak=0, calls=0;
    let release;
    const firstWave = new Promise(resolve => { release = resolve; });
    Object.defineProperty(child.execFile,promisify.custom,{value: async () => {
      calls++;
      peak=Math.max(peak,++active);
      if (calls === 1) setTimeout(release, 500);
      await firstWave;
      active--;
      return {stdout:'',stderr:''};
    }});
    process.on('exit',()=>console.log('peak='+peak+' calls='+calls));`;
  for (const value of [undefined,1,16,17,0,-1,1.5,Number.MAX_SAFE_INTEGER+1]) {
    const bad = value !== undefined && (!Number.isSafeInteger(value) || value < 1);
    const expected = bad ? 0 : Math.min(value ?? 4,16);
    for (const direct of [false,true]) {
      const args = direct ? ['--input-type=module','-e',`
        import {check} from './scripts/check-code-smoke.mjs';
        import {loadSandbox} from './scripts/lib/sandbox-loader.mjs';
        const r=await check(loadSandbox(),{concurrency:${value}});
        console.log(r.summary,r.errors);
        if (r.errors.length) process.exitCode=1;`]
        : ['scripts/check-code-smoke.mjs', ...(value === undefined ? [] : ['--concurrency=' + value])];
      const log = run('',args,Number(bad),new RegExp('peak='+expected+' calls='+(bad?'0':'234')),mock);
      if (value === 17) assert.match(log,/限流.*16/);
    }
  }
});
