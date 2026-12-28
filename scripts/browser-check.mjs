// 使用独立的本地 Chromium 配置执行浏览器验收。Node 22+，可用 CSLAB_BROWSER 指定可执行文件。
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
}

async function viewport(width, height) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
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
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  };
  await once(socket, 'open');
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

try {
  await connect();
  await evaluate(setup);
  await evaluate(scriptAttributes);
  await evaluate(resetDuringRestore);
  await evaluate(sameTurn);
  await evaluate(restoreErrors);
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
} finally {
  if (socket?.readyState === WebSocket.OPEN) await send('Browser.close');
  else browser.kill();
  await closed;
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}
