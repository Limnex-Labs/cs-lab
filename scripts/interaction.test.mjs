import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

const flush = () => new Promise(resolve => setImmediate(resolve));
const clone = value => JSON.parse(JSON.stringify(value));

function lab(localStorage = {}) {
  const timers = new Set();
  const document = { createElement: () => ({ setAttribute() {}, select() {}, style: {} }) };
  document.createElementNS = () => ({ appendChild() {}, append() {}, setAttribute() {} });
  const win = createContext({
    localStorage, document, console, navigator: {},
    setTimeout(fn) { timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  });
  win.window = win;
  function load(name) {
    runInContext(readFileSync(new URL('../src/js/' + name + '.js', import.meta.url), 'utf8'), win);
  }
  for (const file of ['app-core', 'loader', 'timeline-player', 'roadmap-progress', 'validator']) load('core/' + file);
  const app = win.CSLab;
  async function drain() {
    await flush();
    for (let i = 0; timers.size && i < 100; i++) {
      const fn = timers.values().next().value;
      timers.delete(fn);
      fn();
      await flush();
    }
    assert.equal(timers.size, 0);
  }
  return { app, win, load, drain, timers, document };
}

// 通过真实挂载函数的 capture 观察数据，直接调用事件处理器，绕开 disabled 的浏览器保护。
function mount(id, mode) {
  const env = lab();
  const { app, load } = env;
  for (const bundle of ['basic-ds/linear', 'basic-ds/tree-graph', 'advanced-ds/dsu-trie', 'advanced-ds/heap-mono']) {
    load('modules/' + bundle + '.bundle');
  }
  const controls = {};
  function el(selector) {
    return controls[selector] ??= {
      addEventListener(type, fn) { this['on' + type] = fn; },
      querySelector: el, appendChild() {}, querySelectorAll: () => [], replaceChildren() {}, style: {}, validity: {}, value: '',
      get valueAsNumber() { return Number(this.value); },
    };
  }
  const host = {
    querySelector: el,
    querySelectorAll: selectors => selectors.split(',').map(s => el(s.trim())),
    set innerHTML(html) {
      for (const [, key, value] of html.matchAll(/<input id="([^"]+)"[^>]*?value="([^"]*)"/g)) el('#' + key).value = value;
    },
    replaceChildren() {},
  };
  app.setPlayMode('step');
  let hooks;
  const view = app.getVisualizer(id)(host, { ...app, initialSubmode: mode,
    createRunner(options) { hooks = options; return app.createRunner(options); },
  });
  const snapshot = () => clone(hooks.capture());
  const state = () => clone(app.getRunnerState());
  async function finish() {
    await flush();
    for (let i = 0; state().canNext && i < 100; i++) {
      app.stepNext();
      await flush();
    }
    assert.equal(state().canNext, false);
  }
  return { ...env, el, view, snapshot, state, finish, click: key => el('#' + key + 'Btn').onclick() };
}

const inorder = n => n ? [...inorder(n.left), n.val, ...inorder(n.right)] : [];
const words = n => Number(n.isEnd) + Object.values(n.children).reduce((sum, child) => sum + words(child), 0);
const cases = [
  ['bst', 'bstIns', 'bstVal', '45', 'bstFind', ['bstIns','bstDel','bstFind','bstRand','bstIn','bstPre','bstPost','bstLvl'], /成功命中/],
  ['bst', 'bstDel', 'bstVal', '30', 'bstFind', ['bstIns','bstDel','bstFind','bstRand','bstIn'], /未在 BST/],
  ['trie', 'trIns', 'trWord', 'xyz', 'trSearch', ['trIns','trSearch','trPrefix'], /命中完整/],
  ['array', 'arrDel', 'arrIdx', '1', 'arrAcc', ['arrPush','arrIns','arrDel','arrAcc','arrRand'], /读取到值 45/],
];

for (const [id, command, input, value, query, buttons, result] of cases) {
  test(command + ' 等待、暂停及两类回退均拒绝竞争命令，末帧再查模型', async () => {
    const { app, el, click, snapshot, state, finish } = mount(id);
    const field = el('#' + input);
    field.value = value;
    click(command);
    await flush();
    function locked() {
      const before = [snapshot(), state()];
      for (const button of buttons) {
        assert.equal(el('#' + button + 'Btn').disabled, true, button);
        for (field.value of [value, '', '-1', '1.5', '5']) {
          click(button);
          assert.deepEqual([snapshot(), state()], before);
        }
      }
      field.value = value;
    }
    locked();
    app.pause();
    locked();
    app.stepPrev();
    locked();
    app.stepNext();
    locked();
    await finish();
    const end = snapshot();
    app.stepPrev();
    locked();
    app.stepNext();
    assert.deepEqual(snapshot(), end);
    if (id === 'bst') assert.deepEqual(inorder(end.root), command === 'bstIns'
      ? [20,30,40,45,50,60,70,80] : [20,40,50,60,70,80]);
    if (id === 'array') assert.deepEqual(end.arr, [12,45,63]);
    if (id === 'trie') assert.equal(words(end.root), 7);
    const idle = state();
    field.value = '';
    click(command);
    assert.deepEqual(state(), idle);
    field.value = value;
    click(query);
    await flush();
    if (state().canNext) locked();
    await finish();
    assert.match(snapshot().logState.text, result);
    if (id === 'trie') {
      field.value = 'x';
      click('trPrefix');
      await finish();
      assert.deepEqual(snapshot().matchedWords, ['xyz']);
    }
  });

  test(command + ' 重置和离开不残留操作', async () => {
    for (const phase of ['waiting','paused','back','done','resolving']) {
      for (const leave of [false,true]) {
        const m = mount(id);
        const model = () => m.snapshot().root ?? m.snapshot().arr;
        const initial = model();
        m.el('#' + input).value = value;
        m.click(command);
        await flush();
        if (phase === 'done') await m.finish();
        if (phase === 'done' || phase === 'back') m.app.stepPrev();
        if (phase === 'paused') m.app.pause();
        if (phase === 'resolving') m.app.stepNext();
        else m.app.setPlayMode('auto');
        if (leave) m.view.destroy();
        else m.click(command.slice(0, -3) + 'Reset');
        const before = m.snapshot();
        await m.drain();
        assert.deepEqual(m.snapshot(), before);
        assert.equal(m.state().total, 0);
        if (!leave) assert.deepEqual(model(), initial);
      }
    }
  });
}

test('BST 叶子、单子、根删除', async () => {
  const m = mount('bst');
  for (const key of [20,30,50]) {
    m.el('#bstVal').value = String(key);
    m.click('bstDel');
    await m.finish();
  }
  assert.deepEqual(inorder(m.snapshot().root), [40,60,70,80]);
});

test('单步数组与小顶堆等待不在播，切回自动只推进一次', async () => {
  for (const id of ['array','min-heap']) {
    const m = mount(id);
    const isHeap = id !== 'array';
    const count = m.snapshot().heap?.length;
    m.el('#hpVal').value = '-9999';
    m.click(isHeap ? 'hpPush' : 'arrPush');
    for (let i = 0; i < 2; i++) {
      if (i) m.app.stepNext();
      await flush();
      const { waitingNext, running, canNext } = m.state();
      assert.deepEqual([waitingNext,running,canNext], [true,false,true]);
      if (isHeap) for (const key of ['Push','Pop','Rand']) assert.ok(m.el('#hp' + key + 'Btn').disabled);
    }
    m.app.setPlayMode('auto');
    await m.drain();
    if (isHeap) {
      assert.equal(m.snapshot().heap[0], -9999);
      assert.equal(m.snapshot().heap.length, count + 1);
      for (const key of ['Push','Pop','Rand']) assert.equal(m.el('#hp' + key + 'Btn').disabled, false);
    } else assert.equal(m.snapshot().arr.length, 5);
  }
});

test('第二帧异常只报一次，可以加载正常帧带', async () => {
  const { app, drain } = lab();
  const errors = [];
  const player = app.createTimelinePlayer({
    onFrame(frame) { if (frame === 2) throw Error('渲染'); },
    onError: err => errors.push(err.message),
  });
  player.loadTape({ frames: [1,2,3] });
  player.play();
  await drain();
  assert.deepEqual(errors, ['渲染']);
  assert.equal(player.getState().running, false);
  player.loadTape({ frames: [1,3] });
  player.play();
  await drain();
  assert.equal(player.getState().cursor, 1);
});

test('同步、异步失败回滚，旧实例拒绝不报告', async () => {
  const { app, drain } = lab();
  const errors = [];
  let value = 1;
  const runner = app.createRunner({
    capture: () => ({ value }), restore: s => { value = s.value; }, onError: e => errors.push(e.message),
  });
  runner.recordInstant(() => { value++; throw Error('同步'); });
  assert.equal(value, 1);
  runner.run(async t => { value++; await runner.sleep(5, t); throw Error('异步'); });
  await drain();
  assert.equal(value, 1);
  assert.equal(runner.getState().canNext, false);
  runner.run(async t => { await runner.sleep(5, t); throw Error('旧'); });
  await flush();
  runner.destroy();
  await drain();
  assert.deepEqual(errors, ['同步','异步']);
});

test('三次复制失败均移除临时节点并恢复焦点', async () => {
  const { app, document } = lab();
  let count = 0, focused = 0;
  document.body = { appendChild() { count++; }, removeChild() { count--; } };
  document.activeElement = { focus() { focused++; } };
  document.execCommand = () => { throw Error('拒绝'); };
  for (let i = 0; i < 3; i++) assert.equal(await app.copyText('代码'), false);
  assert.deepEqual([count,focused], [0,3]);
});

test('缺讲解只重取失效路径，部分注册须显式重试，pending 保留', async () => {
  const { app, document } = lab();
  const requests = [];
  document.head = { appendChild(script) { requests.push(script.src); queueMicrotask(() => script.onload()); } };
  app.registerTopicIndex([{ id: 'a', bundleId: 'b' }, { id: 'p', bundleId: 'pending' }]);
  app.registerBundle({ bundleId: 'b', scriptPath: 'b.js', guidePath: 'g.js' });
  app.registerBundle({ bundleId: 'pending', scriptPath: 'p.js', pending: true });
  app.registerTopic({ id: 'a' });
  const load = () => app.loader.ensureTopic('a');
  await assert.rejects(load(), /a/);
  assert.equal(app.loader.getBundleState('b'), 'error');
  let mounted = 0;
  app.registerVisualizer('a', () => mounted++);
  await app.loader.retryBundle('b');
  const first = await load();
  first.mount();
  assert.ok(first.guideError);
  app.guidedLessons = { a: {} };
  const pair = await Promise.all([load(), load()]);
  assert.ok(pair.every(x => x.guide));
  assert.deepEqual(requests, ['b.js','b.js','g.js','g.js']);
  assert.equal(mounted, 1);
  assert.equal((await app.loader.ensureTopic('p')).status, 'pending');
});

function progress(storage) {
  const { app } = lab(storage);
  app.registerRoadmap([], ['S01','S02','S03'].map(nodeId => ({ nodeId })));
  return app.progress;
}

test('未知进度基线重读与删除意图，拒绝覆盖损坏或未知版本', () => {
  for (const fault of ['throw','{','{"version":2,"nodes":{}}','{"version":1,"nodes":[]}']) {
    for (const immediate of [true,false]) {
      let bad = true, writes = 0;
      let raw = JSON.stringify({ version: 1, nodes: { S01: 'mastered', S03: 'learning' } });
      const storage = {
        getItem() {
          if (!bad) return raw;
          if (fault === 'throw') throw Error('读失败');
          return fault;
        },
        setItem(k, v) { writes++; raw = v; },
        removeItem: assert.fail, clear: assert.fail,
      };
      const p = progress(storage);
      assert.ok(p.getSummary().unsaved);
      if (!immediate) {
        p.setStatus('S03','mastered');
        p.setStatus('S03','unstarted');
        assert.equal(writes, 0);
        assert.ok(p.getSummary().unsaved);
      }
      bad = false;
      p.setStatus('S02','learning');
      assert.equal(writes, 1);
      assert.equal(p.getSummary().unsaved, false);
      const loaded = progress(storage);
      assert.equal(loaded.getStatus('S01'), 'mastered');
      assert.equal(loaded.getStatus('S02'), 'learning');
      assert.equal(loaded.getStatus('S03'), immediate ? 'learning' : 'unstarted');
    }
  }
});

test('确认全量重置后写失败可重试，不复活旧记录', () => {
  for (const fail of [true,false]) {
    let raw, bad = true, quota = fail;
    const storage = {
      getItem() { if (bad) throw Error('不可读'); return raw; },
      setItem(k, v) {
        assert.equal(k, 'cslab_progress_v1');
        if (quota) throw Error('配额');
        raw = v;
      },
    };
    const p = progress(storage);
    p.setStatus('S01','mastered');
    p.resetAll();
    assert.equal(p.getSummary().unsaved, fail);
    if (!fail) assert.deepEqual(JSON.parse(raw).nodes, {});
    bad = quota = false;
    p.setStatus('S02','learning');
    assert.deepEqual(JSON.parse(raw).nodes, { S02: 'learning' });
    assert.equal(p.getSummary().unsaved, false);
  }
});
