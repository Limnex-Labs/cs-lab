// 使用独立的本地 Chromium 配置执行浏览器验收。Node 22+，可用 CSLAB_BROWSER 指定可执行文件。
import {changedRows} from './lib/paint-diff.mjs';
import {reference} from './lib/reference.mjs';
import {examples} from './lib/audit-lessons.mjs';
import {decisions} from './lib/decisions.mjs';
import routes from './lib/routes.json' with { type:'json' };
import { verifyKeys } from './lib/coverage.mjs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

const profile = mkdtempSync(path.join(tmpdir(), 'cs-lab-edge-'));
const browser = spawn(process.env.CSLAB_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { windowsHide: true });
const closed = once(browser, 'exit');
let socket;
let sequence = 0;
const pending = new Map();

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => reject(Error('浏览器超时 ' + method)), 60000);
    pending.set(id, message => {
      clearTimeout(timer);
      if (message.error) reject(Error(message.error.message));
      else resolve(message.result);
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(fn, ...args) {
  const expression = '(' + fn + ')(...' + JSON.stringify(args) + ')';
  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (exceptionDetails) throw Error(exceptionDetails.exception?.description || exceptionDetails.text);
  if (result.value !== undefined) console.log(result.value);
  return result.value;
}

async function viewport(width, height) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}

// 页面在同一帧序列中等待 CDP 回执，截图只留在 Node 进程内。
// 按顺序成对采集，禁止把上一主图或上一视口的图片当作对照。
let original;
async function captureLayer({executionContextId,payload}){
  let result;
  try{
    const {clip,hidden}=JSON.parse(payload);
    const {data}=await send('Page.captureScreenshot',{format:'png',clip,fromSurface:true,captureBeyondViewport:false});
    const png=Buffer.from(data,'base64');
    if(!hidden){
      original={png,clip};
      result={};
    }else{
      if(!original||JSON.stringify(original.clip)!==JSON.stringify(clip))throw Error('缺少同区域原始截图');
      result={rows:changedRows(original.png,png,clip)};
      original=null;
    }
  }catch(error){
    original=null;
    result={error:error.message};
  }
  const reply=await send('Runtime.evaluate',{contextId:executionContextId,
    expression:'window.finishLayerCapture('+JSON.stringify(result)+')'});
  if(reply.exceptionDetails)throw Error('截图回调失败 '+reply.exceptionDetails.text);
}

async function connect() {
  const port = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error('未取得本地浏览器端口')), 15000);
    browser.once('error', reject);
    browser.stderr.on('data', chunk => {
      const match = String(chunk).match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/);
      if (match) { clearTimeout(timeout); resolve(match[1]); }
    });
  });
  const pages = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  socket = new WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if(message.method==='Runtime.bindingCalled'&&message.params.name==='captureMainLayer'){
      void captureLayer(message.params);
      return;
    }
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  };
  await once(socket, 'open');
  await send('Runtime.enable');
  await send('Runtime.addBinding',{name:'captureMainLayer'});
  await send('Page.navigate', { url: new URL('../index.html', import.meta.url).href });
  for (let i = 0; i < 100; i++) {
    await wait(50);
    if ((await send('Runtime.evaluate', { expression: 'document.readyState==="complete" && !!window.CSLab' })).result.value) return;
  }
  throw Error('入口未就绪');
}

function setup() {
  window.arrayValues = () => Array.from(document.querySelectorAll('#arrStage .mem-val'), e => e.textContent)
    .filter(v => v !== '空').map(Number);
  window.check = (ok, message) => { if (!ok) throw Error(location.hash + ' ' + message); };
  window.$ = selector => document.querySelector(selector);
  window.tick = () => new Promise(resolve => setTimeout(resolve, 0));
  // 以实际边界和语言标签验收，避免仅有 split 类却被高优先级样式压成单列。
  window.checkReading = (key, tab, stack=false) => {
    const wide=innerWidth>=1200, tabs=$('#readTabs'), lesson=$('#lessonPane'), source=$('#sourcePane');
    const rect=el=>el.getBoundingClientRect();
    const visible=el=>el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&rect(el).height>0;
    const label=key+' '+innerWidth+'×'+innerHeight+' '+($('#sidebar').hidden?'侧栏收起':'侧栏展开');
    const full=(a,b)=>Math.abs(a.left-b.left)<=1&&Math.abs(a.right-b.right)<=1;
    const area=rect($('.reading')), l=rect(lesson), s=rect(source);
    const experiment=rect($('.experiment'));
    check(full(area,experiment)&&experiment.bottom<=area.top+1,label+' 阅读区未在演示下方整宽展示');
    check(tabs.hidden===wide&&visible(tabs)===!wide,label+' 阅读页签断点错误');
    if(wide){
      check(visible(lesson)&&visible(source)&&full(l,area)&&full(s,area)&&l.bottom<=s.top+1,
        label+' 讲解与代码未按整宽上下排列 '+JSON.stringify([l,s,area]));
    }else{
      for(const name of ['lesson','source']){
        const pane=$('#'+name+'Pane'),button=$('#'+name+'Tab'),selected=name===tab;
        check(visible(pane)===selected&&pane.hidden!==selected&&button.getAttribute('aria-selected')===String(selected)&&
          button.tabIndex===(selected?0:-1)&&(!selected||full(rect(pane),area)),label+' 页签未互斥 '+name);
      }
    }
    if(tab!=='source')return;
    const grid=$('#codeGridHost'), box=rect(grid), style=getComputedStyle(source);
    const content=source.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
    check(Math.abs(box.width-content)<=1,label+' 代码网格未占满内容区');
    const pseudo=source.querySelector('.viz-pseudo');
    if(pseudo)check(visible(pseudo)&&rect(pseudo).bottom<=box.top+1&&rect(pseudo).right<=s.right+1,label+' 伪代码遮挡或越界');
    const panes=lang=>{
      const both=lang==='both',names=both?['C++17','Python 3']:[lang==='cpp'?'C++17':'Python 3'];
      const items=[...grid.querySelectorAll(':scope > .lang-pane')];
      check(grid.matches('.code-grid')&&grid.classList.contains('split')===both&&
        $('[data-code-lang][aria-pressed=true]')?.dataset.codeLang===lang&&items.length===names.length&&
        items.every((el,i)=>visible(el)&&el.querySelector('.lang-badge')?.textContent===names[i]),label+' 语言面板错误 '+lang);
      for(const pre of grid.querySelectorAll('pre')){
        check(getComputedStyle(pre).overflowX==='auto'&&pre.tabIndex===0&&pre.getAttribute('aria-label'),label+' 代码局部滚动失效 '+lang);
      }
      check(document.documentElement.scrollWidth<=document.documentElement.clientWidth,label+' 切换语言后横溢出 '+lang);
      return items.map(rect);
    };
    const host=$('#vizMountHost'),state=JSON.stringify(CSLab.getRunnerState());
    const before=grid.getAttribute('style');
    let cpp,py;
    try{
      if(stack)grid.style.setProperty('grid-template-columns','minmax(0, 1fr)','important');
      [cpp,py]=panes('both');
      if(wide){
        check(Math.abs(cpp.top-py.top)<=2&&cpp.right<=py.left+1&&Math.abs(cpp.width-py.width)<=2&&
          Math.abs(cpp.left-box.left)<=1&&Math.abs(py.right-box.right)<=1,
          label+' 双语未左右并排或不等宽 C++17='+JSON.stringify(cpp)+' Python 3='+JSON.stringify(py));
      }else{
        check(full(cpp,box)&&full(py,box)&&cpp.bottom<=py.top+1,label+' 窄屏双语未回退单列');
      }
    }finally{
      if(stack){
        if(before===null)grid.removeAttribute('style');
        else grid.setAttribute('style',before);
      }
    }
    const single=[];
    for(const lang of ['cpp','python']){
      $('[data-code-lang="'+lang+'"]').click();
      const [pane]=panes(lang);
      check(full(pane,box),label+' 单语言未整宽 '+lang);
      single.push(pane.width);
    }
    $('[data-code-lang="both"]').click();
    const restored=panes('both');
    check(full(restored[0],cpp)&&full(restored[1],py)&&$('#vizMountHost')===host&&
      JSON.stringify(CSLab.getRunnerState())===state,label+' 切回双语后布局或实验状态改变');
    return {key,source:s.width,verticalGap:wide?s.top-l.bottom:null,grid:box.width,
      cpp:cpp.width,python:py.width,topDelta:Math.abs(cpp.top-py.top),gap:wide?py.left-cpp.right:py.top-cpp.bottom,single};
  };
  window.go = async (id, mode) => {
    const previous = $('#vizMountHost');
    const hash = location.hash;
    CSLab.navigateToTopic(id, mode);
    for (let i = 0; i < 300; i++) {
      await tick();
      const host = $('#vizMountHost');
      if (host && (host !== previous || location.hash === hash)) return;
    }
    throw Error('挂载超时 ' + id + ' ' + mode);
  };
  window.finish = async () => {
    for (let i = 0; CSLab.getRunnerState().canNext && i < 100; i++) {
      CSLab.stepNext();
      await Promise.resolve();
      await Promise.resolve();
    }
    await tick();
    check(!CSLab.getRunnerState().canNext, '未完成');
  };
  CSLab.setPlayMode('step');
}

async function scriptAttributes() {
  const results = [];
  for (const [attrs, expected] of [
    ['',true], ['type=""',true], ['type=" text/javascript "',true], ['type=" "',false],
    ['language=" javascript "',false], ['language="javascript"',true], ['type="" language="vbscript"',true],
  ]) {
    const frame = document.createElement('iframe');
    const loaded = new Promise(resolve => { frame.onload = resolve; });
    frame.srcdoc = '<script ' + attrs + ' src="src/js/core/app-core.js"></script>' +
      '<script src="src/js/core/loader.js"></script>';
    document.body.append(frame);
    await loaded;
    const app = frame.contentWindow.CSLab;
    const actual = [!!app, !!app?.loader];
    frame.remove();
    check(actual.every(value => value === expected), attrs + ' ' + actual);
    results.push({attrs, actual});
  }
  return JSON.stringify(results);
}

async function resetDuringRestore() {
  customElements.define('reset-on-disconnect', class extends HTMLElement {
    disconnectedCallback() {
      this.calls = (this.calls || 0) + 1;
      CSLab.reset();
    }
  });
  const results = [];
  for (const [id, prefix, field, value, cmd] of [
    ['array','arr','arrIdx','1','arrDel'], ['trie','tr','trWord','xyz','trIns'], ['bst','bst','bstVal','45','bstIns'],
  ]) {
    await go(id);
    const stage = $('#' + prefix + 'Stage');
    const original = stage.innerHTML;
    const button = $('#' + cmd + 'Btn');
    const commands = [...document.querySelectorAll('#vizMountHost button[id^="' + prefix + '"]')]
      .filter(b => b.id !== prefix + 'ResetBtn');
    const start = () => {
      $('#' + field).value = value;
      button.click();
    };
    start();
    await tick();
    check(button.disabled && CSLab.getRunnerState().canPrev, id + ' 未到等待点');
    const probe = document.createElement('reset-on-disconnect');
    stage.append(probe);
    const restored = CSLab.stepPrev();
    const {total, cursor, canNext} = CSLab.getRunnerState();
    const disabled = commands.filter(b => b.disabled).map(b => b.id);
    const initial = stage.innerHTML === original;
    const host = $('#vizMountHost');
    const snapshot = host.innerHTML;
    await tick();
    const unchanged = snapshot === host.innerHTML && !CSLab.getRunnerState().total;
    start();
    const frames = CSLab.getRunnerState().total;
    await tick();
    const waiting = CSLab.getRunnerState().canNext;
    CSLab.navigateToOverview();
    while ($('#vizMountHost')) await tick();
    const detached = host.innerHTML;
    await tick();
    const drained = !CSLab.getRunnerState().total && detached === host.innerHTML;
    results.push({id, resets:probe.calls, restored, total, cursor, canNext, disabled, initial, unchanged, frames, waiting, drained});
  }
  check(results.every(r => r.resets === 1 && !r.restored && r.total === 0 && r.cursor === -1 && !r.canNext &&
    !r.disabled.length && r.initial && r.unchanged && r.frames > 0 && r.waiting && r.drained), JSON.stringify(results));
  return JSON.stringify(results);
}

async function sameTurn() {
  const results = [];
  for (const [id, steps] of [['array',1],['array',2],['trie',0]]) {
    await go(id);
    const array = id === 'array';
    if (array) $('#arrResetBtn').click();
    $(array ? '#arrIdx' : '#trWord').value = array ? '1' : 'xyz';
    const button = $(array ? '#arrDelBtn' : '#trInsBtn');
    let probe = false, commits = 0, nested;
    const stop = CSLab.onRunnerStateChange(state => {
      if (state.total && !button.disabled) commits++;
      if (!probe) return;
      probe = false;
      nested = [CSLab.stepNext(), CSLab.stepPrev()];
      button.dispatchEvent(new Event('click'));
    });
    button.click();
    await tick();
    for (let i = 0; i < steps; i++) {
      check(CSLab.stepNext(), '未到搬移阶段');
      await tick();
    }
    const before = CSLab.getRunnerState();
    probe = true;
    const next = CSLab.stepNext(), prev = CSLab.stepPrev();
    const after = CSLab.getRunnerState();
    check(next && !prev && JSON.stringify(nested) === '[false,false]', '同栈重入');
    check(button.disabled && !after.canPrev && before.cursor === after.cursor && before.total === after.total, '锁或历史异常');
    await tick();
    await finish();
    stop();
    check(commits === 1 && !button.disabled && !$('[data-operation-error]'), '未正常提交');
    const result = { id, steps, next, prev, nested, commits };
    if (array) {
      result.values = arrayValues();
      check(result.values.join() === '12,45,63', '删除结果 ' + result.values);
    } else {
      result.words = $('#trStage').textContent.match(/已存词数:\s*(\d+)/)?.[1];
      check(result.words === '7', 'Trie 词数错误');
      for (const [cmd, word, expected] of [['trSearch','xyz','命中完整单词 "xyz"'],['trPrefix','x','候选词共 1 个：xyz']]) {
        $('#trWord').value = word;
        $('#' + cmd + 'Btn').click();
        await tick();
        await finish();
        result[cmd] = $('#trLog').textContent;
        check(result[cmd].includes(expected), result[cmd]);
      }
    }
    results.push(result);
  }
  return JSON.stringify(results);
}

async function restoreErrors() {
  const create = CSLab.createRunner;
  let runner, rejectOld;
  CSLab.createRunner = hooks => (runner = create(hooks));
  await go('array');
  CSLab.createRunner = create;
  runner.run(() => new Promise((_, reject) => { rejectOld = reject; }));
  await tick();
  await go('trie');
  await go('array');
  const results = [], uncaught = [];
  const collect = e => uncaught.push(e.message);
  window.addEventListener('error', collect);
  const button = $('#arrDelBtn'), stage = $('#arrStage');
  $('#arrIdx').value = '1';
  for (const phase of ['initial','back','forward','auto']) {
    CSLab.setPlayMode('step');
    $('#arrResetBtn').click();
    let reports = 0;
    const observer = new MutationObserver(records => {
      reports += records.filter(r => r.target.matches?.('[data-operation-error]')).length;
    });
    observer.observe($('#vizMountHost'), { childList:true, subtree:true });
    if (phase !== 'initial') {
      button.click();
      await tick();
      if (phase !== 'back') check(CSLab.stepPrev(), '准备前进失败');
    }
    Object.defineProperty(stage, 'innerHTML', { configurable:true, set() {
      delete stage.innerHTML;
      throw Error(phase);
    } });
    if (phase === 'initial') button.click();
    if (phase === 'back') check(!CSLab.stepPrev(), '后退异常返回成功');
    if (phase === 'forward') check(!CSLab.stepNext(), '前进异常返回成功');
    if (phase === 'auto') {
      CSLab.setPlayMode('auto');
      for (let i = 0; i < 100 && button.disabled; i++) await new Promise(resolve => setTimeout(resolve, 40));
    }
    await tick();
    if (phase === 'initial') {
      rejectOld(Error('旧实例'));
      await tick();
    }
    observer.disconnect();
    const state = CSLab.getRunnerState();
    const message = $('[data-operation-error]')?.textContent;
    check(reports === 1 && message?.endsWith(phase) && !uncaught.length, phase + ' ' + reports + ' ' + message + uncaught);
    check(!button.disabled && !state.total && !state.canNext && !state.running, phase + ' 锁或等待残留');
    check(arrayValues().join() === '12,27,45,63', '回滚失败');
    results.push({phase, reports, message, total:state.total, values:arrayValues(), disabled:button.disabled});
    CSLab.setPlayMode('step');
    button.click();
    await tick();
    await finish();
    check(arrayValues().join() === '12,45,63', '失败后无法重试');
  }
  window.removeEventListener('error', collect);
  return JSON.stringify({results, uncaught});
}

async function exactInputs() {
  const rejected = [];
  for (const [id, field, command, raw] of [
    ['bst','bstVal','bstDel','30.000000000000001'],
    ['array','arrIdx','arrDel','1.0000000000000001'],
    ['array','arrIdx','arrDel','1e-400'],
    ['array','arrVal','arrPush','2147483647.00000001'],
  ]) {
    await go(id);
    const input = $('#' + field);
    input.value = raw;
    check(input.value === raw && input.type === 'number', '输入原文被改写 ' + raw);
    const snapshot = () => JSON.stringify([CSLab.getRunnerState(), $(id === 'bst' ? '#bstStage' : '#arrStage').innerHTML]);
    const before = snapshot();
    $('#' + command + 'Btn').click();
    await tick();
    check(before === snapshot(), '非法输入改变状态 ' + raw);
    rejected.push(input.value);
  }
  $('#arrVal').value = '1e2';
  $('#arrPushBtn').click();
  await tick();
  await finish();
  const accepted = arrayValues();
  check(accepted.join() === '12,27,45,63,100', '整数指数未生效');
  $('#arrVal').value = '';
  $('#arrVal').focus();
  return JSON.stringify({ rejected, accepted });
}

async function emptyInput() {
  const input = $('#arrVal'), random = Math.random;
  let draws = 0;
  Math.random = () => { draws++; return 0.5; };
  try {
    check(input.value === '' && input.validity.badInput, '未产生真实 badInput');
    const before = JSON.stringify(CSLab.getRunnerState());
    $('#arrPushBtn').click();
    await tick();
    check(!draws && before === JSON.stringify(CSLab.getRunnerState()), 'badInput 被当作空框');
    input.value = '';
    check(!input.validity.badInput, '未清空无效输入');
    $('#arrPushBtn').click();
    await tick();
    await finish();
    check(draws === 1 && arrayValues().length === 6, '空框抽样异常');
    return 'badInput 抽样 0 次，空框抽样 ' + draws + ' 次';
  } finally {
    Math.random = random;
  }
}

async function interaction() {
  for (const [id, field, value, cmd, read, expected] of [
    ['bst','#bstVal','45','bstIns','bstIn','20 → 30 → 40 → 45 → 50 → 60 → 70 → 80'],
    ['bst','#bstVal','30','bstDel','bstIn','20 → 40 → 50 → 60 → 70 → 80'],
    ['trie','#trWord','xyz','trIns','trSearch','命中完整单词'],
    ['array','#arrIdx','1','arrDel','arrAcc','读取到值 45'],
  ]) {
    await go(id);
    $(field).value = value;
    $('#' + cmd + 'Btn').click();
    await tick();
    check(CSLab.stepPrev() && CSLab.stepNext(), '首步回退');
    await finish();
    check(CSLab.stepPrev() && $('#' + read + 'Btn').disabled && CSLab.stepNext(), '末帧锁');
    $('#' + read + 'Btn').click();
    await tick();
    await finish();
    check($('#vizMountHost').textContent.includes(expected), expected);
    CSLab.navigateToOverview();
    while ($('#vizMountHost')) await tick();
    await go(id);
    check(!CSLab.getRunnerState().total, '离页历史残留');
    if (id === 'bst') $('#bstResetBtn').click();
  }

  const copy = CSLab.copyText;
  const btn = $('[data-copy]');
  const requests = [];
  CSLab.copyText = () => new Promise(resolve => requests.push(resolve));
  btn.click();
  btn.click();
  requests[1](true);
  await tick();
  requests[0](false);
  await tick();
  check(btn.textContent === '已复制', '晚到的旧请求');
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  await delay(1000);
  btn.click();
  requests[2](false);
  await delay(600);
  check(btn.textContent === '复制失败', '旧计时器清除了提示');
  await delay(850);
  check(btn.textContent === '复制代码', '提示未复位');
  btn.click();
  CSLab.copyText = copy;

  await go('dijkstra');
  requests[3](true);
  await tick();
  check(btn.textContent === '复制中…', '卸载后写入');
  const graph = $('[data-algo-input] textarea');
  const start = $('[data-algo-input] input');
  for (const [raw, src, valid] of [['nodes: A','A',true],['','A',false],['nodes: A','B',false],['nodes: A','A',true]]) {
    graph.value = raw;
    start.value = src;
    $('[data-algo-input]').requestSubmit();
    const snap = CSLab.getRunnerState();
    check(valid ? snap.total && snap.cursor === 0 : !snap.total && !snap.canNext && !snap.running &&
      $('#timelineSeek').disabled && $('#timelinePlay').disabled && $('[data-algo-status]').textContent, '输入恢复 ' + raw + src);
    check($('.algo-layout').hidden !== valid, '过时画面');
  }

  localStorage.setItem('other', '保留');
  const write = Storage.prototype.setItem;
  Storage.prototype.setItem = () => { throw Error('配额'); };
  CSLab.progress.setStatus('S01','mastered');
  check(!$('#progressWarning').hidden, '存储警告');
  CSLab.navigateToRoadmap();
  while (!$('#resetProgress')) await tick();
  window.confirm = () => false;
  $('#resetProgress').click();
  check(CSLab.progress.getStatus('S01') === 'mastered', '取消重置');
  window.confirm = () => true;
  $('#resetProgress').click();
  check(CSLab.progress.getStatus('S01') === 'unstarted' && !$('#progressWarning').hidden, '确认重置');
  Storage.prototype.setItem = write;
  CSLab.progress.setStatus('S02','learning');
  check($('#progressWarning').hidden && localStorage.getItem('other') === '保留', '重试保存');
  return '回放实际查询、复制竞态、Dijkstra 错误恢复、进度取消和重试通过';
}

async function form() {
  await go('two-pointers', 'opposite');
  const f = $('[data-algo-input]');
  const [values, target] = f.querySelectorAll('input');
  const op = f.querySelector('select');
  values.value = '1,2,3';
  target.value = '';
  for (op.value of ['reverse','sum']) {
    op.dispatchEvent(new Event('change',{bubbles:true}));
    f.requestSubmit();
    check(target.disabled === (op.value === 'reverse'), '条件字段');
    if (target.disabled) {
      check(CSLab.seekTo(999), '反转未生成');
      check($('[data-algo-stage]').querySelectorAll('[data-state="complete"]').length === 3, '反转完成状态');
    } else check(!CSLab.getRunnerState().total, '求和缺目标');
  }
}

function bounds(count, last) {
  const snap = CSLab.getRunnerState();
  check(CSLab.seekTo(last ? snap.total - 1 : 0), '无法定位帧');
  const svg = $('.viz-graph');
  const box = svg.viewBox.baseVal;
  const paths = svg.querySelectorAll('.viz-graph-stroke');
  check(paths.length === count && svg.querySelectorAll('.viz-graph-edge text').length === count, '边或权重数量');
  const marker = svg.querySelector('marker');
  const base = svg.getScreenCTM().inverse();
  let margin = Infinity;
  function point(x, y, transform, pad = 0) {
    const p = new DOMPoint(x,y).matrixTransform(transform);
    margin = Math.min(margin,p.x-box.x-pad,p.y-box.y-pad,box.x+box.width-p.x-pad,box.y+box.height-p.y-pad);
  }
  for (const el of svg.querySelectorAll('.viz-graph-stroke, circle, text')) {
    const b = el.getBBox();
    const matrix = base.multiply(el.getScreenCTM());
    const pad = parseFloat(getComputedStyle(el).strokeWidth) / 2;
    for (const x of [b.x,b.x+b.width]) for (const y of [b.y,b.y+b.height]) point(x,y,matrix,pad);
    if (!el.matches('path')) continue;
    check(el.getAttribute('marker-end')?.includes(marker.id), '缺箭头');
    const len = el.getTotalLength();
    const end = el.getPointAtLength(len), prev = el.getPointAtLength(len-0.01);
    const angle = Math.atan2(end.y-prev.y,end.x-prev.x)*180/Math.PI;
    const transform = matrix.translate(end.x,end.y).rotate(angle).translate(-marker.refX.baseVal.value,-marker.refY.baseVal.value);
    for (const x of [0,marker.markerWidth.baseVal.value]) for (const y of [0,marker.markerHeight.baseVal.value]) point(x,y,transform);
  }
  check(margin >= 0, '图形越界 ' + margin);
  return [innerWidth,innerHeight,count,CSLab.getRunnerState().cursor,box.x,box.y,box.width,box.height,margin];
}

async function sweep() {
  check(CSLab.progress.getStatus('S02') === 'learning' && CSLab.progress.getStatus('S01') === 'unstarted', '刷新丢失进度');
  let routes = 0, presets = 0, submissions = 0, frames = 0;
  const errors = [];
  window.addEventListener('error', event => errors.push(event.message));
  window.addEventListener('unhandledrejection', event => errors.push(String(event.reason)));
  for (const entry of CSLab.getTopicIndex()) {
    const modes = entry.submodes?.length ? entry.submodes.map(m => m.key) : [null];
    for (const mode of modes) {
      await go(entry.id, mode);
      check($('#vizMountHost').childElementCount && !$('#retryBundle'), '未挂载');
      routes++;
      if (entry.kind !== 'algo') continue;
      const topic = CSLab.getTopicById(entry.id);
      const select = $('[data-algo-presets]');
      const form = $('[data-algo-input]');
      const options = topic.presets.filter(p => !p.submode || p.submode === mode);
      check(options.length && options.length === select.options.length, '预设数量');
      for (const p of options) {
        select.value = p.id;
        select.dispatchEvent(new Event('change'));
        const first = CSLab.getRunnerState();
        check(select.value === p.id && first.cursor === 0 && first.total >= 2 && !$('.algo-layout').hidden, '首帧 ' + p.id);
        frames += first.total;
        check(CSLab.seekTo(first.total - 1) && CSLab.getRunnerState().cursor === first.total - 1, '末帧 ' + p.id);
        presets++;
        if (form.querySelector('button[type=submit]')) {
          form.requestSubmit();
          const fresh = CSLab.getRunnerState();
          check(fresh.cursor === 0 && fresh.total === first.total, '回填 ' + p.id + ' ' + $('[data-algo-status]').textContent);
          submissions++;
        }
      }
    }
  }
  check(routes === 90 && presets === 222, '入口或预设遗漏');
  check(!errors.length, errors.join('、'));
  return { routes, presets, submissions, frames, errors };
}

async function timers() {
  // 仅跟踪应用创建的延时，轮询使用原生计时器。
  const native = window.setTimeout, cancel = window.clearTimeout;
  const active = new Set();
  window.setTimeout = (fn, delay, ...args) => {
    const id = native(() => { active.delete(id); fn(...args); }, delay);
    active.add(id);
    return id;
  };
  window.clearTimeout = id => { active.delete(id); cancel(id); };
  window.tick = () => new Promise(resolve => native(resolve, 0));
  CSLab.setPlayMode('auto');
  for (const id of ['array','bst','trie','dijkstra']) {
    await go(id);
    if (id === 'array') $('#arrDelBtn').click();
    if (id === 'bst') { $('#bstVal').value = '45'; $('#bstInsBtn').click(); }
    if (id === 'trie') { $('#trWord').value = 'xyz'; $('#trInsBtn').click(); }
    await tick();
    check(active.size === 1, '在播计时器 ' + active.size);
    CSLab.setPlayMode('step');
    check(!active.size, '单步计时器残留');
    CSLab.setPlayMode('auto');
    check(active.size === 1, '自动计时器重复');
    CSLab.navigateToOverview();
    while ($('#vizMountHost')) await tick();
    await tick();
    check(!active.size && !CSLab.getRunnerState().total, id + ' 离页残留');
  }
  return '切页与单步/自动切换无残留计时器';
}

// 按冻结清单识别主图，避免把同页辅助数组和矩阵当成演示主体。
async function inspectLayout(rows, theme, mutation, decisions, fault, collapsed) {
  CSLab.setTheme(theme);
  CSLab.setPlayMode('step');
  const errors = [], results = [], presets = [], samples = [], branches = [], comparisons=[], reading=[];
  const rect = el => el.getBoundingClientRect();
  const frame = () => new Promise(resolve => requestAnimationFrame(() => resolve()));
  const style = el => getComputedStyle(el);
  const visible = el => el.getClientRects().length > 0 && style(el).visibility !== 'hidden';
  const hit = (el,x,y) => el.contains(document.elementFromPoint(x,y));
  function typography(el, prose=false, label='') {
    const s=style(el),size=parseFloat(s.fontSize);
    check(size>=(prose?16:14) && parseFloat(s.lineHeight)>=size*(prose?1.6:1.4),label+' '+el.outerHTML.slice(0,50)+' 字号或行高不足 '+size+' / '+s.lineHeight);
    const rgb=value=>value.match(/[\d.]+/g).map(Number);
    const lum=values=>values.slice(0,3).reduce((sum,c,i)=>{
      const v=c/255;
      return sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    },0);
    let background=[255,255,255];
    const layers=[];
    for(let p=el;p;p=p.parentElement) layers.unshift(rgb(style(p).backgroundColor));
    for(const [r,g,b,a=1] of layers) background=background.map((c,i)=>a*[r,g,b][i]+(1-a)*c);
    const levels=[lum(rgb(s.color)),lum(background)].sort((a,b)=>a-b);
    check((levels[1]+.05)/(levels[0]+.05)>=4.5,el.outerHTML.slice(0,60)+' 对比度不足 '+s.color+' '+background);
  }
  for(const selector of ['#topicSearch','#progressWarning','#themeToggleBtn']) typography($(selector));
  const overflow = label => {
    const root = document.documentElement;
    for (const el of [root,document.body,$('#workspace')]) {
      check(!['hidden','clip'].includes(style(el).overflowX),label+' 隐藏横向溢出');
    }
    if (root.scrollWidth > root.clientWidth) {
      const offenders = [...document.querySelectorAll('#workspace *')].filter(e=>rect(e).right>root.clientWidth);
      throw Error(location.hash+' '+label+' 横溢出 '+root.scrollWidth+' '+offenders.slice(0,4).map(el=>el.outerHTML.slice(0,80)));
    }
  };
  async function compareLayers(layers,clip,label){
    const saved=layers.map(layer=>[layer,layer.getAttribute('style')]);
    function capture(hidden){
      return new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error(label+' 截图超时')),10000);
        window.finishLayerCapture=({rows,error})=>{
          clearTimeout(timer);
          if(error)reject(Error(label+' 截图失败 '+error));
          else resolve(rows);
        };
        window.captureMainLayer(JSON.stringify({clip,hidden}));
      });
    }
    try{
      await capture(false);
      // opacity 保持几何与滚动位置，也能隐藏宿主的伪元素、滤镜和替换内容。
      for(const [layer,css] of saved){
        layer.setAttribute('style',(css||'')+';transition:none!important;opacity:0!important');
      }
      await frame();
      const rows=await capture(true);
      check(rows?.length===clip.height,label+' 像素差分行数不符');
      return rows;
    }finally{
      delete window.finishLayerCapture;
      for(const [layer,css] of saved){
        if(css===null)layer.removeAttribute('style');
        else layer.setAttribute('style',css);
      }
      check(saved.every(([layer,css])=>layer.getAttribute('style')===css),label+' 采样后样式未还原');
    }
  }
  const mobile=innerWidth<=960, sidebar=$('#sidebar'), centers=[];
  if(!mobile && sidebar.hidden!==collapsed)$('#sidebarToggleBtn').click();
  function centered(page){
    function sample(open){
      const main=rect($('#workspace'));
      const offset=open&&!mobile?rect(sidebar).right:0;
      const left=main.left-offset,right=document.documentElement.clientWidth-main.right;
      const tag=[page,innerWidth,theme,open?'展开':'收起'].join(' ');
      check((mobile?sidebar.classList.contains('open'):!sidebar.hidden)===open,tag+' 导航状态错误');
      check(left>=-1 && right>=-1 && Math.abs(left-right)<=1,tag+' 主体偏移 '+left+'/'+right);
      overflow(tag);
      centers.push([page,open,left,right]);
    }
    sample(!mobile&&!collapsed);
    if(mobile){
      // 抽屉主动遮住内容，只在关闭后测主图；背景工作区不应发生横移。
      $('#sidebarToggleBtn').click();
      sample(true);
      $('#closeNav').click();
      check(!sidebar.classList.contains('open'),page+' 抽屉未关闭');
    }
  }
  window.addEventListener('error', e=>errors.push(e.message));
  window.addEventListener('unhandledrejection', e=>errors.push(String(e.reason)));
  for (const hash of ['#overview','#roadmap']) {
    location.hash=hash;
    await tick();
    await frame();
    centered(hash);
  }
  for (const row of rows) {
    const {code,id,mode,target,actions,sample}=row;
    const key=code+'/'+mode;
    await go(id,mode==='default'?null:mode);
    scrollTo(0,0);
    const host=$('#vizMountHost');
    const matches=host.querySelectorAll(target);
    const label=[key,innerWidth,innerHeight,theme,target].join(' ');
    const initial = () => {
      const s=CSLab.getRunnerState();
      check(s.playMode==='step' && !s.running && (s.total?s.cursor===0:actions && s.cursor===-1 && !s.canPrev && !s.canNext),
        label+' 初态错误 '+JSON.stringify(s));
      return s.cursor;
    };
    const cursor=initial();
    centered(key);
    check(matches.length===1,label+' cursor='+cursor+' 主目标匹配数='+matches.length);
    const el=matches[0];
    await document.fonts.ready;
    await frame();
    const before=rect(el);
    await frame();
    const r=rect(el);
    check(['top','bottom','left','right'].every(k=>Math.abs(before[k]-r[k])<0.5),label+' 矩形不稳定');
    let top=Math.max(rect($('.topbar')).bottom,r.top), bottom=Math.min(innerHeight,r.bottom);
    let left=Math.max(0,r.left),right=Math.min(document.documentElement.clientWidth,r.right);
    for (let p=el.parentElement;p;p=p.parentElement) {
      const b=rect(p);
      if (style(p).overflowY!=='visible') {
        top=Math.max(top,b.top+p.clientTop);
        bottom=Math.min(bottom,b.top+p.clientTop+p.clientHeight);
      }
      if (style(p).overflowX!=='visible') {
        left=Math.max(left,b.left+p.clientLeft);
        right=Math.min(right,b.left+p.clientLeft+p.clientWidth);
      }
    }
    let cover;
    if (mutation===key && fault.startsWith('--cover')) {
      const aux=host.querySelector(code==='T32'?'.viz-matrix':'.viz-array[aria-label*="输出"]');
      check(aux && visible(aux) && rect(aux).top>=r.bottom-1,label+' 缺少独立辅助图');
      cover=document.createElement('div');
      cover.style.cssText='position:fixed;background:black;z-index:200;left:'+r.left+'px;top:'+r.top+'px;width:'+r.width+'px;height:'+r.height+'px';
      if(fault.includes('gradient'))cover.style.background='linear-gradient(black,black)';
      if(fault.includes('shadow'))cover.style.cssText+=';background:transparent;box-shadow:inset 0 0 0 2000px black';
      if(fault.includes('transparent'))cover.style.background='transparent';
      if(fault.includes('border'))cover.style.cssText+=';background:transparent;box-sizing:border-box;border-top:'+Math.ceil(r.height)+'px solid black';
      if(fault.includes('outline'))cover.style.cssText+=';background:transparent;outline:1000px solid black;outline-offset:-1000px';
      if(fault.includes('backdrop'))cover.style.cssText+=';background:transparent;backdrop-filter:brightness(0)';
      if(fault.includes('filter'))cover.style.cssText+=';background:white;filter:brightness(0)';
      if(fault.includes('pseudo')){
        cover.style.background='transparent';
        cover.id='mainCover';
        const sheet=document.createElement('style');
        sheet.textContent='#mainCover::before{content:"";position:absolute;inset:0;background:black}';
        cover.append(sheet);
      }
      if(fault.endsWith('-none'))cover.style.pointerEvents='none';
      document.body.append(cover);
    }
    const content=$('#workspace').clientWidth-parseFloat(style($('#workspace')).paddingInlineStart)*2;
    let height=0, run=0;
    const clip={x:Math.ceil(left),y:Math.ceil(top),width:Math.floor(right)-Math.ceil(left),
      height:Math.floor(bottom)-Math.ceil(top),scale:1};
    const layers=[],paint=[];
    // 对普通盒按相交区的原生命中顺序排除主图背后的背景。
    // 穿透指针、伪元素和跨层子节点无法仅凭宿主位置证明层级时保留截图兜底。
    function behind(layer,b){
      const x=(Math.max(b.left,left)+Math.min(b.right,right))/2;
      const y=(Math.max(b.top,top)+Math.min(b.bottom,bottom))/2;
      const stack=document.elementsFromPoint(x,y);
      const target=stack.findIndex(box=>el.contains(box));
      return target>=0&&stack.indexOf(layer)>target;
    }
    let data;
    try {
      // 先做几何筛选。绘制属性仅用于识别可能超出边界的效果与诊断，
      // 相交盒一律进入差分，不允许通过未知 CSS、透明底色或穿透指针跳过。
      for(const layer of document.body.querySelectorAll('*')){
        if(el.contains(layer)||layer.contains(el))continue;
        const b=rect(layer);
        const overlaps=b.right>left&&b.left<right&&b.bottom>top&&b.top<bottom;
        if(!b.width&&!b.height&&!overlaps&&!layer.getClientRects().length)continue;
        // Edge 可为折叠的 details 内容返回预布局矩形。只允许真实绘制的盒参与。
        if(!layer.checkVisibility({checkOpacity:true,checkVisibilityCSS:true,contentVisibilityAuto:true}))continue;
        const s=style(layer);
        const outline=s.outlineStyle==='none'?0:parseFloat(s.outlineWidth)+parseFloat(s.outlineOffset);
        const outside=outline>0&&b.right+outline>left&&b.left-outline<right&&b.bottom+outline>top&&b.top-outline<bottom;
        if(!overlaps&&!outside&&s.position!=='fixed')continue;
        const pseudo=['::before','::after'].some(p=>!['none','normal'].includes(getComputedStyle(layer,p).content));
        if(!overlaps&&!outside&&!pseudo)continue;
        if(!pseudo&&!layer.childElementCount&&overlaps&&behind(layer,b))continue;
        if(layers.some(parent=>parent.contains(layer)))continue;
        const effects=[];
        if(s.backgroundImage!=='none'||s.backgroundColor!=='rgba(0, 0, 0, 0)')effects.push('背景');
        if(s.boxShadow!=='none')effects.push('阴影');
        if(['Top','Right','Bottom','Left'].some(d=>parseFloat(s['border'+d+'Width'])))effects.push('边框');
        if(s.outlineStyle!=='none')effects.push('轮廓');
        if(s.filter!=='none'||s.backdropFilter!=='none')effects.push('滤镜');
        if(pseudo)effects.push('伪元素');
        if(layer.matches('img,canvas,video,iframe,object,embed')||layer instanceof SVGGraphicsElement)effects.push('绘制元素');
        layers.push(layer);
        paint.push(layer.localName+'.'+(layer.id||layer.getAttribute('class')||'')+':'+(effects.join('+')||'透明或其他'));
      }
      let diff=[];
      if(layers.length&&clip.width>0&&clip.height>0){
        check(devicePixelRatio===1&&!scrollX&&!scrollY,label+' 截图区坐标系不一致');
        diff=await compareLayers(layers,clip,label);
        comparisons.push([key,paint,diff.filter(Boolean).length,clip.height]);
      }
      // elementsFromPoint 按实际层叠顺序返回。透明层上也应当能找到下方的主图。
      function painted(x,y){
        if(diff[Math.floor(y)-clip.y])return false;
        return document.elementsFromPoint(x,y).some(box=>el.contains(box));
      }
      for(let y=clip.y;y<clip.y+clip.height;y++){
        const seen=[.25,.5,.75].some(t=>painted(left+(right-left)*t,y));
        run=seen?run+1:0;
        height=Math.max(height,run);
      }
      data=[...el.querySelectorAll('text,li,td,strong,.mem-val,span,button,div')].some(e=>{
        if (!e.textContent.trim() || e.children.length || !visible(e)) return false;
        const b=rect(e),x=(b.left+b.right)/2,y=(b.top+b.bottom)/2;
        return x>=clip.x&&x<clip.x+clip.width&&y>=clip.y&&y<clip.y+clip.height&&painted(x,y);
      });
      if(cover)check(layers.includes(cover)&&diff.length===clip.height,label+' 遮挡夹具未执行像素差分');
    } finally {
      cover?.remove();
    }
    initial();
    check(height>=160 && right-left>=content*(innerWidth>=1200?.6:.85) && data,
      label+' cursor='+cursor+' 可见高度='+height+' 宽度='+(right-left)+'/'+content+' 数据命中='+data+' 遮挡或尺寸不足 '+paint.join(',')+' '+JSON.stringify(r));
    const controls=[...document.querySelectorAll('#playbackBar button,#playbackBar input,#vizMountHost .parameters summary')].filter(visible);
    for (const control of controls) {
      const b=rect(control);
      check(b.top>=rect($('.topbar')).bottom && b.bottom<=innerHeight && hit(control,b.x+b.width/2,b.y+b.height/2),label+' 控件遮挡 '+control.outerHTML.slice(0,80));
    }
    results.push([key,cursor,...[r.x,r.y,r.width,r.height].map(Math.round),height,controls.length]);
    overflow(key);
    host.querySelectorAll('.parameters').forEach(e=>e.open=true);
    $('#lessonPane').querySelectorAll('details').forEach(e=>e.open=true);
    let lessonWidth;
    for (const tab of ['lesson','source']) {
      if (!$('#readTabs').hidden) $('#'+tab+'Tab').click();
      if(tab==='lesson')lessonWidth=rect($('#lessonPane')).width;
      const geometry=checkReading(key+' '+theme,tab,fault==='--bilingual-stack');
      if(geometry)reading.push({...geometry,lesson:lessonWidth});
      overflow(key+' '+tab);
      if (tab==='lesson') {
        const detail=$('#stepDetail');
        if(!actions){
          check(visible(detail)&&!detail.open,label+' 依据未折叠或不可见');
          detail.querySelector('summary').click();
          check(detail.open,label+' 依据未展开');
          overflow(key+' 展开依据');
        }
        for(const selector of ['.guided-lesson p','.experiment-title p',...(!actions?['#stepDetail p']:[])]){
          const p=$(selector);
          check(p&&visible(p)&&p.textContent.trim(),label+' 不可见 '+selector);
          if(mutation===key && selector===(fault==='--detail'?'#stepDetail p':fault==='--title'?'.experiment-title p':''))p.style.fontSize='14px';
          typography(p,true,label+' '+selector);
        }
        if(!actions)detail.querySelector('summary').click();
        typography($('#stepNextBtn'));
        typography($('#lessonTab'));
      } else {
        typography($('.code-box code'));
        typography($('.copy-btn'));
      }
      for(const box of document.querySelectorAll('pre,.viz-array,.viz-matrix,.api-table-wrap')) {
        if(!visible(box) || box.scrollWidth<=box.clientWidth) continue;
        check(box.tabIndex===0 && box.getAttribute('aria-label'),key+' 未标注局部滚动区');
        box.scrollLeft=box.scrollWidth;
        check(box.scrollLeft+box.clientWidth>=box.scrollWidth-1,key+' 无法滚至末端');
        box.scrollLeft=0;
      }
    }
    check($('.proof.active-proof')?.dataset.proof===mode,key+' 课程模式未同步');
    if (actions) {
      const actual=[...host.querySelectorAll('button,select,input[type=checkbox]')].map(e=>e.id||e.textContent.trim());
      check(JSON.stringify(actual)===JSON.stringify(actions),label+' 操作差异 '+JSON.stringify(actual));
      continue;
    }
    const select=$('[data-algo-presets]'),form=$('[data-algo-input]');
    check(JSON.stringify([...select.options].map(o=>o.value))===JSON.stringify(row.presets.map(p=>p[0])),key+' 预设差异');
    for (const [pid] of row.presets) {
      select.value=pid;
      select.dispatchEvent(new Event('change'));
      const s=CSLab.getRunnerState();
      check(s.total>1 && initial()===0,key+' '+pid+' 未就绪');
      overflow(key+'/'+pid+'/首帧');
      check(CSLab.seekTo(s.total-1),key+' 末帧定位失败');
      overflow(key+'/'+pid+'/末帧');
      presets.push(key+'/'+pid);
    }
    if (!sample) {
      check(key==='T43/bottom-up'&&!form.elements.length,key+' 非预期不可编辑');
      continue;
    }
    for (const [i,test] of [sample,...(row.supplements||[])].entries()) {
      const factory=CSLab.getAlgoVisualizer(id), build=factory.buildFrames;
      const name=key+'/custom-'+String(i+1).padStart(2,'0');
      let parsed;
      try {
        select.value=test.base;
        select.dispatchEvent(new Event('change'));
        factory.buildFrames=(input,o)=>{ parsed=structuredClone(input); return build(input,o); };
        form.querySelectorAll('input,textarea,select').forEach((e,i)=>e.value=test.raw[i]);
        form.requestSubmit();
        check(JSON.stringify(parsed)===JSON.stringify(test.input) && CSLab.getRunnerState().total>1,name+' 表单解析不符');
        const decision=decisions[key+'/'+String(i+1).padStart(2,'0')];
        if(decision){
          const [index,line,word,vars]=decision;
          const at=()=> {
            check(CSLab.seekTo(index),name+' 未到步骤 '+index);
            const step=$('#currentStep').textContent;
            const active=[...document.querySelectorAll('.viz-pseudo li')].flatMap((li,j)=>li.hasAttribute('aria-current')?[j+1]:[]);
            check(step.includes(word)&&visible($('#currentStep'))&&step===$('[data-algo-code] .viz-explanation').textContent,name+' 解说 '+index+' '+step);
            check(String(active)===String(line),name+' 活动行 '+active);
            $('#stepDetail').open=true;
            check(visible($('#stepDetail p'))&&$('#stepDetail p').textContent.includes('。'),name+' 缺少展开说明');
            const values=[...document.querySelectorAll('.viz-aux-items li')].map(li=>li.textContent.replace(/ 当前$/,''));
            for(const [k,v] of Object.entries(vars))check(values.includes(k+' = '+v),name+' 辅助变量 '+k+'='+v);
            if(code==='T30'&&i===0){
              check(step.includes('B→A')&&step.includes('A 已定型')&&step.includes('无需松弛')&&step.includes('A=0、B=1'),name+' 回边解说错误');
              for(const v of [0,1])check($('[data-algo-stage]').textContent.includes('d='+v),name+' 距离 '+v);
            }
            return step;
          };
          const first=at();
          if(index>0){CSLab.seekTo(index-1);check(first===at(),name+' 回退后解说漂移');}
          branches.push(name);
        }
        samples.push(name);
      } finally { factory.buildFrames=build; }
    }
  }
  check(!errors.length,errors.join('、'));
  return JSON.stringify({viewport:[innerWidth,innerHeight],theme,collapsed,centers,results,presets,samples,branches,comparisons,reading});
}

async function reloadLab() {
  await send('Page.reload',{ignoreCache:true});
  for (let i=0;i<100;i++) {
    await wait(50);
    const {result}=await send('Runtime.evaluate',{expression:'document.readyState==="complete" && !!window.CSLab && !window.go'});
    if (result.value) return evaluate(setup);
  }
  throw Error('重新加载实验室超时');
}

async function navigationChecks() {
  const search=$('#topicSearch'), picker=$('#bundlePicker');
  const choose=(el,value)=>{el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));};
  const links=()=>[...document.querySelectorAll('#sidebarNav .nav-topic-code')].map(e=>e.textContent);
  const index=CSLab.getTopicIndex();
  const historySize=history.length;
  for (const {value} of [...picker.options].slice(1)) {
    choose(picker,value);
    const group=$('#nav-'+value);
    const actual=[...group.querySelectorAll('.nav-topic-code')].map(e=>e.textContent);
    check(!group.hidden && actual.join()===index.filter(t=>t.bundleId===value).map(t=>t.code).join(),value+' 包定位');
  }
  const group=$('[data-group="basic-ds-linear"]');
  group.click();
  for (const term of ['T01','vector','无匹配xyz']) {
    search.value=term;
    search.dispatchEvent(new Event('input'));
    check(term==='无匹配xyz' ? !links().length : links().includes('T01') && !$('#nav-basic-ds-linear').hidden,'检索 '+term);
  }
  $('#clearSearchBtn').click();
  check($('#nav-basic-ds-linear').hidden && new Set(links()).size===55,'未恢复手动折叠');
  choose($('#sidebarDifficulty'),'L1');
  check(links().length===index.filter(t=>t.difficulty==='L1'||t.submodes?.some(m=>m.difficulty==='L1')).length,'难度过滤');
  choose($('#sidebarProgress'),'mastered');
  check(links().every(c=>CSLab.roadmap.getNodesByTopic(index.find(t=>t.code===c).id).some(n=>CSLab.progress.getStatus(n.nodeId)==='mastered')),'进度过滤');
  $('#clearSearchBtn').click();
  $('[data-sidebar-view="roadmap"]').click();
  check(new Set(links()).size===56 && history.length===historySize,'路线或历史数');
  for (const mode of ['01','complete','bounded','group','dependency']) {
    await go('knapsack-dp',mode);
    check($('#sidebarNav [aria-current] .nav-topic-code').textContent===(mode==='dependency'?'S48':'S45'),'背包路线');
  }
  $('[data-sidebar-view="catalog"]').click();
  location.hash='#topic/circular-queue';
  await tick();
  await tick();
  check(location.hash==='#topic/queue?mode=circular','旧链接');
  location.hash='#topic/queue?mode=unknown';
  await tick();
  await tick();
  check(location.hash==='#overview','非法模式');
  history.back();
  for(let i=0;i<100&&!$('#cqStage');i++) await tick();
  check($('#cqStage'),'历史后退');
  history.forward();
  for(let i=0;i<100&&location.hash!=='#overview';i++) await tick();
  check(location.hash==='#overview','历史前进');
  return '14 包、55 专题、56 节点、背包、检索与历史通过';
}

async function responsiveChecks() {
  await viewport(1280,800);
  await reloadLab();
  await evaluate(navigationChecks);
  const key=async(key,code,modifiers=0)=>{
    for(const type of ['keyDown','keyUp']) await send('Input.dispatchKeyEvent',{type,key,code:code===32?'Space':key,windowsVirtualKeyCode:code,modifiers,
      text:type==='keyDown'?(code===13?'\r':code===32?' ':''):''});
  };
  await evaluate(()=>{window.oldX=$('#workspace').getBoundingClientRect().x;$('#sidebarToggleBtn').focus();});
  await key('Enter',13);
  await evaluate(()=>check($('#sidebar').hidden && $('#workspace').getBoundingClientRect().x<oldX,'收起导航'));
  await key(' ',32);
  await evaluate(()=>check(!$('#sidebar').hidden,'展开导航'));
  for (const [w,next] of [[390,1100],[768,1100],[375,1100],[960,961]]) {
    await viewport(w,844);
    await evaluate(()=>{
      $('#sidebarToggleBtn').click();
      check($('#sidebar').contains(document.activeElement)&&$('#workspace').inert,'打开抽屉');
      $('#closeNav').focus();
      check(document.activeElement===$('#closeNav'),'关闭入口不可聚焦 '+document.activeElement.id);
    });
    await key('Tab',9,8);
    await evaluate(()=>check($('#sidebar').contains(document.activeElement)&&document.activeElement!==$('#closeNav'),'反向循环'));
    await key('Tab',9);
    await evaluate(()=>check(document.activeElement===$('#closeNav'),'正向循环'));
    await key('Escape',27);
    await evaluate(()=>{
      check(document.activeElement===$('#sidebarToggleBtn')&&!$('#workspace').inert,'取消焦点');
      $('#sidebarToggleBtn').click();
      $('#sidebarBackdrop').click();
      check(document.activeElement===$('#sidebarToggleBtn'),'遮罩返回焦点');
      $('#sidebarToggleBtn').click();
      $('#sidebarNav a').click();
      check(document.activeElement===$('#workspace'),'选中后聚焦工作区');
      $('#sidebarToggleBtn').click();
    });
    await viewport(next,844);
    await evaluate(()=>check(!$('#workspace').inert&&!$('#sidebar.open'),'桌面锁'));
    await viewport(w,844);
    await evaluate(()=>check(!$('#sidebar.open,#sidebarBackdrop.open') && $('#sidebarToggleBtn').getAttribute('aria-expanded')==='false','返回窄屏'));
  }
  for (const id of ['quick-sort','array']) {
    await viewport(1440,900);
    await evaluate(async id=>{
      await go(id);
      const field=id==='array'?$('#arrVal'):$('[data-algo-input] input');
      if(id==='array') { $('#arrIdx').value=1; $('#arrDelBtn').click(); await tick(); }
      CSLab.stepNext();
      await tick();
      CSLab.stepPrev();
      field.value='932';
      window.saved={host:$('#vizMountHost'),field,state:JSON.stringify(CSLab.getRunnerState()),values:arrayValues().join()};
    },id);
    for (const width of [1440,1199,768,390,1200,1199,1440]) {
      await viewport(width,900);
      await evaluate(()=>{
        if (innerWidth<1200) {
          if(saved.tab)checkReading('返回窄屏',saved.tab);
          $('#lessonTab').click();
          checkReading('继续阅读','lesson');
          $('#lessonTab').dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true,cancelable:true}));
          check(document.activeElement===$('#sourceTab'),'页签焦点');
          saved.tab='source';
        }
        checkReading('继续阅读','source');
        $('#themeToggleBtn').click();
        saved.field.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));
        check(saved.host===$('#vizMountHost')&&saved.field.value==='932'&&saved.field.isConnected&&saved.values===arrayValues().join()&&saved.state===JSON.stringify(CSLab.getRunnerState()),'阅读改变实验');
      });
    }
  }
  for (const [w,h] of [[1440,900],[1280,800],[768,1024],[390,844]]) {
    await viewport(w,h);
    await evaluate(async()=>{
      CSLab.setPlayMode('auto');
      await go('dijkstra','heap');
      check(CSLab.getRunnerState().running && !$('#autoSpeedGroup').classList.contains('hidden'),'自动模式');
      $('#timelinePlay').click();
      check(!CSLab.getRunnerState().running,'暂停');
      CSLab.setPlayMode('step');
      const box=$('.parameters');
      box.open=true;
      const f=$('[data-algo-input]'), input=f.querySelector('textarea');
      input.value='x'.repeat(1024);
      f.requestSubmit();
      check(box.open&&$('[data-algo-status]').textContent&&!CSLab.getRunnerState().total&&!$('#currentStep').textContent,'错误残留');
      input.value='A B 1;B A 1';
      f.querySelector('input').value='A';
      f.requestSubmit();
      check(CSLab.getRunnerState().cursor===0,'输入恢复');
      await go('quick-sort');
    });
  }
}

async function rejections(rows,mutation){
  const done=[], failures=[];
  const queues={
    'T04/array':[3,'stkPopBtn','stkPeekBtn','stkPushBtn'],
    'T04/linked':[3,'linkedStackPop','linkedStackPeek','linkedStackPush'],
    'T05/linear':[3,'qDeqBtn','qPeekBtn','qEnqBtn'],
    'T05/circular':[4,'cqDeqBtn','cqPeekBtn','cqEnqBtn'],
    'T05/linked':[3,'linkedQueueDeq','linkedQueuePeek','linkedQueueEnq']
  };
  for(const r of rows){
    const key=r.code+'/'+r.mode;
    try{
      await go(r.id,r.mode==='default'?null:r.mode);
      const host=$('#vizMountHost');
      host.querySelectorAll('details').forEach(box=>box.open=true);
      const get=name=>{
        const el=host.querySelector(name.startsWith('[')?name:'#'+name);
        check(el,key+' 缺少 '+name);
        return el;
      };
      const click=async name=>{
        const button=get(name);
        check(!button.disabled,key+' 不可操作 '+name);
        button.click();
        await tick();
      };
      const run=async name=>{await click(name);await finish();};
      const error=host.querySelector('[role="alert"]');
      const stage=()=>host.querySelector(r.target);
      const snapshot=()=>JSON.stringify([CSLab.getRunnerState(),$('#currentStep').innerHTML,stage()?.innerHTML,
        host.querySelector('.viz-step-log:not([role=alert])')?.innerHTML]);
      const clear=controls=>check(error.hidden&&!error.textContent&&controls.every(c=>
        !c.hasAttribute('aria-invalid')&&!(c.getAttribute('aria-describedby')||'').split(' ').includes(error.id)),key+' 未清除错误');
      async function refuse(command,controls=[]){
        const before=snapshot();
        await click(command);
        if(mutation===command)$('#currentStep').textContent=error.textContent;
        check(snapshot()===before,key+' '+command+' 拒绝后画布、原解释或历史丢失');
        check(error.getClientRects().length&&error.textContent.trim()&&controls.every(c=>
          c.getAttribute('aria-invalid')==='true'&&(c.getAttribute('aria-describedby')||'').split(' ').includes(error.id)),
          key+' '+command+' 无独立提示或未关联错误输入');
      }
      async function replay(command,total,controls=[]){
        const state=CSLab.getRunnerState(), before=snapshot();
        check(state.total===total&&state.cursor===total-1,key+' '+command+' 末帧不符');
        await refuse(command,controls);
        CSLab.stepPrev();await tick();clear(controls);
        check(CSLab.getRunnerState().cursor===total-2,key+' 回退丢失');
        CSLab.stepNext();await tick();
        check(snapshot()===before,key+' 拒绝后重放不一致');
      }
      async function invalid(field,bad,command,recover,extra=[]){
        const input=get(field),old=input.value,controls=[input,...extra.map(get)];
        input.value=bad;
        await refuse(command,controls);
        input.value=old;
        await click(recover);clear(controls);
      }
      check(error&&stage(),key+' 缺少错误区或画布');
      if(queues[key]){
        const [count,pop,peek,push]=queues[key];
        for(let i=0;i<count;i++)await run(pop);
        await replay(pop,2);
        await refuse(peek);
        await run(push);clear([]);
      }else switch(r.code){
        case 'T01': await run('arrDelBtn');await invalid('arrIdx','99','arrAccBtn','arrResetBtn');break;
        case 'T02': {
          get('sllVal').value='33';get('sllIdx').value='2';await run('sllInsBtn');
          get('sllIdx').value='99';await replay('sllInsBtn',4,[get('sllIdx')]);
          await invalid('sllIdx','99','sllInsBtn','sllResetBtn');break;
        }
        case 'T03': await run('dllHeadBtn');await invalid('dllVal','1.5','dllTailBtn','dllResetBtn');break;
        case 'T06':
          for(let i=0;i<3;i++)await run('dqPopBackBtn');
          await refuse('dqPopBackBtn');await run('dqResetBtn');clear([]);break;
        case 'T07': await invalid('strStart','99','strSlice','strLoad',['strBound']);break;
        case 'T08': await invalid('htKey','','htPutBtn','htResetBtn');break;
        case 'T09': await run('gtDelBtn');await refuse('gtDelBtn');await run('gtResetBtn');clear([]);break;
        case 'T10': await invalid('btIndex','99','btInsert','btReset');break;
        case 'T11': await invalid('bstVal','1.5','bstInsBtn','bstResetBtn');break;
        case 'T12': await invalid('grV',get('grU').value,'grAddEBtn','grResetBtn',['grU']);break;
        case 'T34': await invalid('hpVal','10000','hpPushBtn','hpResetBtn');break;
        case 'T35': case 'T36': {
          const submit='[data-mono-form] button[type=submit]';
          await invalid(r.code==='T35'?'[data-mono-values]':'[data-mono-k]',r.code==='T35'?'x':'0',submit,submit);break;
        }
        case 'T37': await invalid('ufA','','ufFindBtn','ufResetBtn');break;
        case 'T38': await invalid('trWord','x1','trSearchBtn','trResetBtn');break;
        case 'T39': case 'T40': await invalid('[data-range-field=values]','x','[data-range-action=build]','[data-range-action=build]');break;
        case 'T41': case 'T42': await invalid('[data-tree-keys] input','x','[data-action=insert]','[data-action=reset]');break;
        default: throw Error(key+' 未登记拒绝路径');
      }
      check(!host.querySelector('[role=alert]:not([hidden])'),key+' 错误残留');
      done.push(key);
    }catch(error){ failures.push(key+' '+error.message); }
  }
  check(!failures.length,failures.join('\n'));
  return JSON.stringify(done);
}

async function rejectionChecks(mutation){
  const expected=routes.filter(r=>r.actions);
  const done=JSON.parse(await evaluate(rejections,expected,mutation));
  verifyKeys(expected.map(r=>r.code+'/'+r.mode),done,'拒绝与恢复');
  console.log('数据结构拒绝与恢复',done.length);
}

async function operations(rows,mutation) {
  const results=[], failures=[];
  for(const r of rows.filter(r=>r.actions)){
    const key=r.code+'/'+r.mode;
    try {
    await go(r.id,r.mode==='default'?null:r.mode);
    const host=$('#vizMountHost');
    host.querySelectorAll('details').forEach(box=>box.open=true);
    const buttons=()=>[...host.querySelectorAll('button,select,input[type=checkbox]')];
    const log=()=>document.querySelector('[data-tree-pseudo] .viz-explanation')||
      host.querySelector('.viz-step-log:not(.hidden):not([role="alert"])');
    const read=()=>$('#currentStep').textContent;
    const snap=()=>{
      const stage=host.querySelector(r.target);
      // SVG 复用节点，重放时 DOM 插入顺序不固定。按坐标核对节点，另比指针与性质表。
      if(stage&&['T41','T42'].includes(r.code)){
        const nodes=[...stage.querySelectorAll('title')].map(t=>t.parentNode.getAttribute('transform')+t.textContent).sort();
        return [read(),nodes,[...host.querySelectorAll('tbody')].map(table=>table.textContent)];
      }
      return [read(),stage?.textContent];
    };
    let total=0;
    const done=[];
    if(r.code==='T38')$('#trWord').value='xyz';
    if(r.code==='T06'){
      const click=async id=>{ $('#dq'+id+'Btn').click();await tick(); };
      for(let i=0;i<3;i++)await click('PushFront');
      check(read().includes('% 8 = 7'),key+' 左端回绕');
      for(let i=0;i<2;i++)await click('PushBack');
      const full=snap();
      await click('PushBack');
      check($('#dsError').textContent.includes('已满')&&JSON.stringify(full)===JSON.stringify(snap()),key+' 满时拒绝');
      for(const v of [10,10,10,20,30,40,10,10]){
        await click('PopFront');
        check(read().includes('= '+v+'，'),key+' 出队次序 '+v);
      }
      const empty=snap();
      await click('PopBack');
      check($('#dsError').textContent.includes('为空')&&JSON.stringify(empty)===JSON.stringify(snap()),key+' 空时拒绝');
      await click('PushBack');
      check(read().includes('进一格至 0'),key+' 右端入队回绕');
      await click('PopBack');
      check(read().includes('最后元素位 [7]'),key+' 右端出队回绕');
      await click('Reset');
    }
    if(r.code==='T01'){
      $('#arrDelBtn').click();await tick();await finish();
      check(arrayValues().join()==='12,45,63'&&read().includes('27'),key+' 删除 27');
      CSLab.stepPrev();await tick();
      const actual=mutation==='history'?'已删除 27':read();
      check(actual.includes('左移')&&actual.includes('63'),key+' 删除下标 1 回退日志 '+actual);
      CSLab.stepNext();await tick();
      const input=$('#arrIdx'), error=$('#arrError');
      const capture=()=>JSON.stringify([snap(),log().innerHTML,CSLab.getRunnerState()]);
      const last=capture();
      check(CSLab.getRunnerState().cursor===4&&CSLab.getRunnerState().total===5,key+' 删除历史不完整');
      for(const [id,word] of [['arrAccBtn','访问下标越界'],['arrDelBtn','删除下标必须']]){
        input.value='99';$('#'+id).click();await tick();
        if(mutation===id)$('#currentStep').textContent=error.textContent;
        check(capture()===last,key+' '+id+' 拒绝后原解释或历史丢失');
        check(error.getClientRects().length&&error.textContent.includes(word)&&error.getAttribute('role')==='alert'&&
          input.getAttribute('aria-invalid')==='true'&&input.getAttribute('aria-describedby')===error.id,key+' '+id+' 错误提示未关联');
      }
      CSLab.stepPrev();await tick();
      check(read().includes('左移')&&read().includes('63'),key+' 拒绝后历史丢失');
      CSLab.stepNext();await tick();
      check(capture()===last,key+' 拒绝后重放不一致');
      for(const action of ['arrAccBtn','arrResetBtn']){
        input.value='99';$('#arrDelBtn').click();await tick();
        input.value='1';$('#'+action).click();await tick();
        check(error.hidden&&!error.textContent&&!input.hasAttribute('aria-invalid')&&!input.hasAttribute('aria-describedby'),key+' '+action+' 未清错');
      }
    }
    function checkListSource(text,tag){
      const match=[
        [/^头插 /,[8,7,70,43]], [/因为有 TAIL/,[9,8,71,44]],
        [/比对节点/,[11,10,81,59]], [/摘除节点时/,[12,11,82,61]],
        [/沿 next 正向/,[14,12,76,51]], [/从 TAIL 出发沿 prev/,[16,13,77,55]]
      ].find(([pattern])=>pattern.test(text));
      if(!$('#readTabs').hidden)$('#sourceTab').click();
      $('[data-code-lang="both"]').click();
      for(const [offset,impl] of [[0,'primary'],[2,'secondary']]){
        $('[data-code-impl="'+impl+'"]').click();
        for(const [j,lang] of ['cpp','python'].entries()){
          const box=$('[data-source^="'+lang+'."]');
          const expected=match?.[1][offset+j]||0;
          const active=box.querySelector('.current-line');
          if(mutation==='dll'&&expected===7)active?.classList.remove('current-line');
          const line=[...box.querySelectorAll('.source-line')].findIndex(el=>el.classList.contains('current-line'))+1;
          check(line===expected&&(!expected||!/^\s*(#|\/\/)/.test(active.textContent)),tag+' '+lang+' '+impl+' 应高亮 '+expected+' 实际 '+line);
        }
      }
    }
    async function exercise(button,name){
      const tag=key+' '+name;
      check(button&&!button.disabled,tag+' 控件未启用');
      if(button.tagName==='SELECT')button.dispatchEvent(new Event('change',{bubbles:true}));
      else button.click();
      await tick();
      const state=CSLab.getRunnerState();
      const traces=[];
      function record(i){
        const message=log()?.textContent;
        check(message&&message===read(),tag+' 第 '+i+' 步日志滞后 '+message+' / '+read());
        if(r.code==='T03')checkListSource(message,tag+' 第 '+i+' 步');
        const item=snap();
        check(item[1]!==undefined,tag+' 主图缺失');
        traces.push(item);
        total++;
      }
      if(state.canSeek){
        for(let i=0;i<state.total;i++){
          check(CSLab.seekTo(i),tag+' 无法定位 '+i);record(i);
        }
        for(const i of [0,state.total-1]){
          CSLab.seekTo(i);
          check(JSON.stringify(snap())===JSON.stringify(traces[i]),tag+' 重放不一致 '+i+' '+JSON.stringify([traces[i],snap()]));
        }
      }else {
        for(let i=0;i<200;i++){
          record(i);
          if(!CSLab.getRunnerState().canNext)break;
          CSLab.stepNext();
          for(let j=0;j<6;j++)await Promise.resolve();
        }
        await tick();
        check(!CSLab.getRunnerState().canNext,tag+' 操作未排空');
        if(CSLab.getRunnerState().canPrev){
          const final=snap();
          CSLab.stepPrev();await tick();record('回退');
          CSLab.stepNext();await tick();
          check(JSON.stringify(snap())===JSON.stringify(final),tag+' 回退前进后快照不一致');
        }
      }
      let text=read();
      if(name==='hpPopBtn'){
        if(mutation==='heap')text=text.replace(/为 \d+/,'为 999');
        check(text.includes('为 '+(r.mode==='min'?10:35)+'！'),tag+' 堆顶错误 '+text);
      }
      if(name==='区间查询'){
        const fact=r.code==='T39'?['[2, 6]',13]:r.mode==='lazy'?['[1, 8]',40]:['[2, 5]',16];
        if(mutation==='range')text=text.replace(fact[0],'[0, 0]');
        check(text.includes(fact[0])&&text.endsWith('= '+fact[1]+'。'),tag+' 区间端点或和错误 '+text);
      }
      if(/^(LL|RR|LR|RL)/.test(name)){
        let notes=traces.map(([s])=>s).join(' ');
        const expected={LL:'右旋',RR:'左旋',LR:'左旋',RL:'右旋'}[name.slice(0,2)];
        if(mutation==='rotation')notes=notes.replaceAll('右旋','左旋');
        check(notes.includes(expected),tag+' 旋转方向 '+notes);
      }
      if(['qEnqBtn','cqEnqBtn','linkedQueueEnq','dqPushBackBtn'].includes(name)){
        if(!$('#readTabs').hidden)$('#sourceTab').click();
        for(const impl of ['secondary','primary']){
          $('[data-code-impl="'+impl+'"]').click();
          check(document.querySelectorAll('.current-line').length===2,tag+' 双语定位 '+impl+' '+read());
        }
      }
      if(name==='bstInsBtn')check(text.includes('45'),tag+' 未插入 45');
      if(name==='trSearchBtn')check(text.includes('xyz')&&text.includes('命中'),tag+' 未命中 xyz');
    }
    for(const name of r.actions){
      const button=buttons().find(e=>(e.id||e.textContent.trim())===name);
      if(r.code==='T05'&&name==='qGotoCqBtn'){
        button.click();await tick();check(location.hash.includes('circular'),key+' 旧链接');
      }else{
        if(name==='推进一个元素')CSLab.seekTo(0);
        if(name==='grAddEBtn')$('#grV').value=$('#grV').options[5].value;
        await exercise(button,name);
      }
      done.push(name);
    }
    if(['T35','T36'].includes(r.code)){
      const [sample,direction]=buttons().filter(b=>b.tagName==='SELECT');
      for(const a of sample.options)for(const b of direction.options){
        sample.value=a.value;sample.dispatchEvent(new Event('change',{bubbles:true}));
        direction.value=b.value;direction.dispatchEvent(new Event('change',{bubbles:true}));
        await exercise(buttons().find(e=>e.textContent==='装载序列'),a.textContent+b.textContent);
      }
    }
    results.push({key,done,total});
    } catch(error) { failures.push(key+' '+error.message); }
  }
  check(!failures.length,failures.join('\n'));
  return JSON.stringify(results);
}

async function sourceChecks(cases,mutation){
  const errors=[];
  for(const [key,id,mode,pid,i,line] of cases){
    await go(id,mode==='default'?null:mode);
    const select=$('[data-algo-presets]');
    select.value=pid;
    select.dispatchEvent(new Event('change'));
    const pick=(attr,v)=>$('[data-code-'+attr+'="'+v+'"]')?.click();
    if(!$('#readTabs').hidden)$('#sourceTab').click();
    pick('impl','primary');
    pick('lang','both');
    if(!CSLab.seekTo(i)||$('#vizMountHost').dataset.line!==String(line))errors.push(key+' 步骤定位失败');
    const snap=$('#currentStep').textContent;
    for(const lang of ['both','python','cpp']){
      pick('lang',lang);
      const tag=key+'/'+pid+' 步 '+i+' '+lang;
      const capacity=key==='T24/answer';
      if(mutation==='answer'&&capacity)$('.source-line').classList.add('current-line');
      if(mutation==='reverse'&&pid==='reverse-odd')$('.current-line')?.classList.remove('current-line');
      const active=[...document.querySelectorAll('.current-line')];
      if(active.length!==(capacity?0:lang==='both'?2:1)||active.some(el=>!el.textContent.trim()))errors.push(tag+' 锚点 '+active.length);
      if(capacity&&[...document.querySelectorAll('.source-link')].some(el=>!el.textContent.includes('没有模拟装运天数或收缩运力上界')))errors.push(tag+' 库示例未说明差异');
      if(key==='T22/opposite'){
        for(const el of active){
          const reverse=pid==='reverse-odd';
          const cpp=el.closest('[data-source]').dataset.source.startsWith('cpp');
          const want=reverse?(cpp?'std::swap(a[l], a[r]);':'a[l], a[r] = a[r], a[l]'):'a[l] + a[r]';
          if(!el.textContent.includes(want))errors.push(tag+' 应高亮 '+want);
        }
      }
      if(snap!==$('#currentStep').textContent)errors.push(key+' 切语言丢步');
    }
    pick('lang','both');
    if($('[data-code-impl="secondary"]')){
      pick('impl','secondary');
      const count=document.querySelectorAll('.current-line').length;
      if(count!==document.querySelectorAll('[data-source]').length)errors.push(key+' 切实现仍有错误定位');
      if(key==='T24/answer'&&(pid!=='answer-typical'||i!==2||count!==2||
        !$('.current-line')?.textContent.includes('used <= days')||
        !$('[data-source="python.customCode"] .current-line')?.textContent.includes('if used <= days:')))errors.push(key+' 运力上界分支错位');
      pick('impl','primary');
    }
    CSLab.seekTo(0);
    if($('.current-line'))errors.push(key+' 回到初态残留行');
    if(key==='T43/memo'){
      CSLab.seekTo(1);
      const text=$('#currentStep').textContent;
      if($('.current-line')||!['朴素','F(5)','F(4)','F(3)'].every(s=>text.includes(s)))errors.push(key+' 朴素阶段 '+text);
    }
  }
  check(!errors.length,errors.join('、'));
  return '双语与活动行 '+new Set(cases.map(c=>c[0])).size+' 个算法模式，'+cases.length+' 个案例';
}

async function codeChecks(){
  const cases=routes.filter(r=>r.presets).map(({code,id,mode,presets})=>{
    const key=code+'/'+mode;
    const line=Number(examples[key][3]);
    for(const [pid,input] of presets){
      const i=reference(code,mode,input).findIndex(step=>step.line===line);
      if(i>=0)return [key,id,mode,pid,i,line];
    }
    throw Error(key+' 找不到代码动作');
  });
  const reverse=routes.find(r=>r.code==='T22'&&r.mode==='opposite');
  cases.push(['T22/opposite',reverse.id,reverse.mode,'reverse-odd',1,2]);
  await evaluate(sourceChecks,cases,process.argv[3]);
}

async function operationChecks(mutation){
  const expected=routes.filter(r=>r.actions);
  const report=JSON.parse(await evaluate(operations,mutation==='missing'?expected.slice(1):expected,mutation));
  verifyKeys(expected.map(r=>r.code+'/'+r.mode),report.map(r=>r.key),'操作路由');
  for(const row of report)verifyKeys(expected.find(r=>r.code+'/'+r.mode===row.key).actions,row.done,row.key+' 操作');
  console.log('数据结构路由',report.length,'操作',report.reduce((s,r)=>s+r.done.length,0),'快照核查',report.reduce((s,r)=>s+r.total,0));
}

async function matrix(mutation, fault='') {
  const failures=[];
  const sizes=[[1440,900],[1280,800],[768,1024],[390,844]];
  const stack=fault==='--bilingual-stack';
  const full=!mutation||fault==='--layout'||stack;
  if(full)sizes.unshift([1920,1080],[1200,900],[1199,900]);
  const completed=[],planned=[];
  for(const [w,h] of sizes)for(const theme of ['light','dark']){
    if(stack&&w<1200)continue;
    for(const collapsed of w>960&&full?[false,true]:[false]){
      planned.push({w,h,theme,collapsed});
    }
  }
  const rows=mutation?routes.filter(r=>r.code+'/'+r.mode===mutation):routes;
  if (!rows.length) throw Error('未知主图 '+mutation);
  for (const {w,h,theme,collapsed} of planned) {
    await viewport(w,h);
    await reloadLab();
    let report;
    try {
      report=JSON.parse(await evaluate(inspectLayout,rows,theme,mutation,decisions,fault,collapsed));
    } catch(error) {
      if(!mutation)throw error;
      failures.push(error.message.split('\n')[0]);
      continue;
    }
    const key=r=>r.code+'/'+r.mode;
    if(fault.startsWith('--cover-transparent')){
      const [sample]=report.comparisons;
      if(sample?.[0]!==mutation||sample[2]!==0)throw Error(mutation+' '+w+' '+h+' '+theme+' 透明层差分异常');
    }
    verifyKeys(rows.map(key),report.results.map(r=>r[0]),'路由');
    verifyKeys(rows.map(r=>key(r)+' '+theme),report.reading.map(r=>r.key),'阅读与语言布局');
    verifyKeys(rows.flatMap(r=>r.presets?.map(([p])=>key(r)+'/'+p)||[]),report.presets,'预设');
    verifyKeys(rows.filter(r=>r.sample).flatMap(r=>[r.sample,...(r.supplements||[])].map((_,i)=>key(r)+'/custom-'+String(i+1).padStart(2,'0'))),report.samples,'自定义');
    verifyKeys(Object.keys(decisions).filter(k=>!mutation||k.startsWith(mutation+'/')).map(k=>k.slice(0,-2)+'custom-'+k.slice(-2)),report.branches,'可见决策');
    const pages=['#overview','#roadmap',...rows.map(key)];
    verifyKeys(pages.flatMap(page=>(w<=960?[false,true]:[!collapsed]).map(open=>page+'/'+open)),
      report.centers.map(([page,open])=>page+'/'+open),'居中页面与导航');
    completed.push(report.viewport.join('x')+'/'+report.theme+'/'+report.collapsed);
  }
  if(failures.length)throw Error(failures.join('\n'));
  verifyKeys(planned.map(({w,h,theme,collapsed})=>w+'x'+h+'/'+theme+'/'+collapsed),completed,'视口主题与导航');
  console.log('Edge',completed,mutation?'定向检查 '+mutation:'各 90 路由、222 预设、59 自定义及 30 补样');
}

try {
  await connect();
  if(process.argv[2]==='--source') {await evaluate(setup);await codeChecks();}
  else if(process.argv[2]==='--reject') {await evaluate(setup);await rejectionChecks(process.argv[3]);}
  else if(process.argv[2]==='--operations') {await evaluate(setup);await operationChecks(process.argv[3]);}
  else if (process.argv[2]==='--responsive') await responsiveChecks();
  else if (process.argv[2]==='--bilingual-stack') await matrix(process.argv[3]||'T30/naive',process.argv[2]);
  else if (/^--cover(?:-(?:gradient|shadow|transparent|border|outline|backdrop|filter|pseudo))?(?:-none)?$/.test(process.argv[2]) ||
    ['--layout','--title','--detail'].includes(process.argv[2])) await matrix(process.argv[3],process.argv[2]);
  else {
  await evaluate(setup);
  await evaluate(scriptAttributes);
  await evaluate(resetDuringRestore);
  await evaluate(sameTurn);
  await evaluate(restoreErrors);
  await viewport(1280,800);
  await evaluate(exactInputs);
  await send('Input.insertText', { text: 'e' });
  await evaluate(emptyInput);
  await evaluate(interaction);
  await viewport(375,667);
  await evaluate(() => $('#sidebarToggleBtn').click());
  await viewport(1100,800);
  await viewport(375,667);
  await evaluate(() => {
    check(!$('#sidebar.open,#sidebarBackdrop.open') && $('#sidebarToggleBtn').getAttribute('aria-expanded') === 'false', '抽屉残留');
    $('#sidebarToggleBtn').click();
    check($('#sidebar.open') && $('#sidebarBackdrop.open'), '无法再打开');
    $('#sidebarBackdrop').click();
    return '抽屉断点通过';
  });
  await evaluate(form);
  for (const count of [13,25]) {
    await evaluate(async n => {
      await go('dijkstra');
      $('[data-algo-input] textarea').value = Array.from({length:n},(_,i) => (n === 13 ? 'A A ' : 'A B ') + (i+1)).join(';');
      $('[data-algo-input] input').value = 'A';
      $('[data-algo-input]').requestSubmit();
    }, count);
    for (const [w,h] of [[1280,800],[375,667],[1280,800]]) {
      await viewport(w,h);
      for (const last of [false,true]) await evaluate(bounds,count,last);
    }
  }
  await send('Page.reload', { ignoreCache: true });
  for (let i = 0; i < 100; i++) {
    await wait(50);
    const { result } = await send('Runtime.evaluate', {
      expression: 'document.readyState === "complete" && !!window.CSLab && !window.go'
    });
    if (result.value) break;
  }
  await evaluate(setup);
  await evaluate(sweep);
  await evaluate(timers);
  await reloadLab();
  await rejectionChecks();
  await operationChecks();
  await codeChecks();
  await responsiveChecks();
  await matrix();
  }
} finally {
  if (socket?.readyState === WebSocket.OPEN) await send('Browser.close');
  else browser.kill();
  await closed;
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}
