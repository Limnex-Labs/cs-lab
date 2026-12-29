import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createScriptLoader } from './lib/sandbox-loader.mjs';
import { createContext, runInContext } from 'node:vm';

const scripts = createScriptLoader();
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
    scripts.execute('src/js/' + name + '.js', win);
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
  const createElement = env.document.createElement;
  env.document.createElement = tag => tag === 'p' ? el('#dsError') : createElement(tag);
  function el(selector) {
    return controls[selector] ??= {
      addEventListener(type, fn) { this['on' + type] = fn; },
      click() { if (!this.disabled) this.onclick(); },
      id: selector.slice(1), dataset: {}, classList: { remove() {} },
      getAttribute(key) { return this[key] ?? null; },
      setAttribute(key, value) { this[key] = value; },
      removeAttribute(key) { delete this[key]; },
      querySelector: el, appendChild() {}, querySelectorAll: () => [], replaceChildren() {}, style: {}, validity: {}, value: '',
      get valueAsNumber() { return Number(this.value); },
    };
  }
  const host = {
    prepend() {}, querySelector: el,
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

for (const [id, field, commands, mode] of [
  ['array','arrVal',['arrPush','arrIns']],
  ['singly-linked-list','sllVal',['sllHead','sllTail','sllIns','sllDel','sllFind']],
  ['doubly-linked-list','dllVal',['dllHead','dllTail','dllDel']],
  ['queue','cqVal',['cqEnq'],'circular'],
  ['deque','dqVal',['dqPushFront','dqPushBack']],
]) {
  test(id + ' 各数值入口只接受完整整数，区分空值和 badInput', async () => {
    const [lo, hi] = id === 'array' ? [-2147483648,2147483647] : [Number.MIN_SAFE_INTEGER,Number.MAX_SAFE_INTEGER];
    for (const command of commands) {
      const write = !/Del|Find/.test(command);
      for (const raw of [lo,hi,lo-1,hi+1,'1e2','1.5','','bad']) {
        const m = mount(id, mode);
        const input = m.el('#' + field);
        input.validity.badInput = raw === 'bad';
        input.value = raw === 'bad' ? '' : String(raw);
        let draws = 0;
        const random = runInContext('Math', m.win);
        random.random = () => { draws++; return 0.5; };
        const before = m.snapshot();
        m.click(command);
        await m.finish();
        const after = m.snapshot();
        const valid = [lo,hi,'1e2'].includes(raw) || (write && raw === '');
        const absent = command.endsWith('Del') && valid && !before.nodes.some(n => n.val === Number(raw));
        assert.equal(m.state().total > 0, valid && !absent, command + ' ' + raw);
        if (!valid || absent) {
          assert.equal(draws, 0);
          assert.deepEqual(after, before);
          const error = m.el(id === 'array' ? '#arrError' : '#dsError');
          assert.equal(error.hidden, false);
          assert.match(error.textContent, absent ? /未找到/ : id === 'array' ? /32 位有符号整数/ : /安全整数/);
          assert.equal(input['aria-invalid'], 'true');
          assert.equal(input['aria-describedby'], error.id);
        } else if (write) {
          const values = after.arr ?? after.buf ?? after.nodes.map(n => n.val);
          assert.ok(values.includes(raw === '' ? 55 : Number(raw)), command);
          if (raw === '') assert.equal(draws, id.includes('linked-list') ? 2 : 1); // 链表还会生成地址
        }
      }
    }
  });
}

test('数组拒绝越界访问和删除时保留完整快照与历史，合法操作和重置清错', async () => {
  for (const cmd of ['arrAcc','arrDel']) {
    const m = mount('array'), input = m.el('#arrIdx'), error = m.el('#arrError');
    m.click('arrDel');
    await m.finish();
    const last = [m.snapshot(), m.state()];
    assert.equal(last[1].cursor, 4);
    assert.equal(last[1].total, 5);
    input.value = '99';
    m.click(cmd);
    await flush();
    assert.deepEqual([m.snapshot(), m.state()], last);
    assert.equal(input['aria-invalid'], 'true');
    assert.equal(input['aria-describedby'], 'arrError');
    assert.match(error.textContent, cmd === 'arrAcc' ? /访问下标越界/ : /删除下标必须/);
    m.app.stepPrev();
    await flush();
    assert.match(m.snapshot().logState.text, /63.*左移/);
    m.app.stepNext();
    await flush();
    assert.deepEqual([m.snapshot(), m.state()], last);
    for (const action of ['arrAcc','arrReset']) {
      input.value = '99';
      m.click(cmd);
      input.value = '1';
      m.click(action);
      await flush();
      assert.ok(error.hidden && !error.textContent && !input['aria-invalid'] && !input['aria-describedby']);
    }
  }
});

test('单链表非法位置保留插入末帧，回放、合法插入和重置均清除关联', async () => {
  const m = mount('singly-linked-list'), field = m.el('#sllIdx'), error = m.el('#dsError');
  m.el('#sllVal').value = '33';
  field.value = '99';
  m.click('sllIns');
  assert.equal(m.state().total, 0);
  assert.equal(field['aria-invalid'], 'true');
  m.app.reset();
  assert.ok(error.hidden && !field['aria-invalid'] && !field['aria-describedby']);
  field.value = '2';
  m.click('sllIns');
  await m.finish();
  assert.equal(m.state().cursor, 3);
  assert.equal(m.state().total, 4);
  for (const action of ['replay','sllIns','sllReset']) {
    const before = [m.snapshot(), m.state()];
    field.value = '99';
    m.click('sllIns');
    await flush();
    assert.deepEqual([m.snapshot(), m.state()], before);
    assert.match(error.textContent, /插入位置范围/);
    assert.equal(field['aria-invalid'], 'true');
    assert.equal(field['aria-describedby'], error.id);
    if (action === 'replay') {
      assert.ok(m.app.stepPrev());
      assert.ok(m.app.stepNext());
      assert.deepEqual([m.snapshot(), m.state()], before);
    } else {
      field.value = '1';
      m.click(action);
      await m.finish();
    }
    assert.ok(error.hidden && !field['aria-invalid'] && !field['aria-describedby']);
  }
});

test('顺序、循环与链式栈队列在空取、满插时不提交新快照', async () => {
  for (const [id,mode,count,pop,peek,push,reset,limit] of [
    ['stack','array',3,'stkPopBtn','stkPeekBtn','stkPushBtn','stkResetBtn',8],
    ['stack','linked',3,'linkedStackPop','linkedStackPeek','linkedStackPush','linkedStackReset',8],
    ['queue','linear',3,'qDeqBtn','qPeekBtn','qEnqBtn','qResetBtn',6],
    ['queue','circular',4,'cqDeqBtn','cqPeekBtn','cqEnqBtn','cqResetBtn',8],
    ['queue','linked',3,'linkedQueueDeq','linkedQueuePeek','linkedQueueEnq','linkedQueueReset',0]
  ]) {
    const m = mount(id, mode), error = m.el('#dsError');
    const click = name => m.el('#' + name).click();
    const snap = () => [m.snapshot(), m.state()];
    function refuse(name, pattern) {
      const before = snap();
      click(name);
      assert.deepEqual(snap(), before, name);
      assert.equal(error.role, 'alert');
      assert.match(error.textContent, pattern);
      assert.ok(m.app.stepPrev() && error.hidden && m.app.stepNext());
      assert.deepEqual(snap(), before, name);
    }
    for (let i=0; i<count; i++) click(pop);
    assert.equal(m.state().cursor, 1);
    assert.equal(m.state().total, 2);
    refuse(pop, /空/);
    refuse(peek, /空/);
    click(pop);
    click(push);
    assert.ok(error.hidden);
    click(reset);
    if (!limit) continue;
    for (let i=count; i<limit; i++) click(push);
    refuse(push, /满|上限|最多/);
    if (mode==='linear') { click(pop); refuse(push, /假溢出/); }
    click(push);
    click(reset);
    assert.ok(error.hidden);
  }
});

test('下标开闭区间与回退中的非法提交', async () => {
  for (const [id, cmd, key] of [['array','arrIns','arrIdx'],['array','arrDel','arrIdx'],['singly-linked-list','sllIns','sllIdx']]) {
    const m = mount(id);
    const field = m.el('#' + key);
    for (field.value of ['','1.5','-1','5','4']) {
      m.click(cmd);
      if (field.value !== '4' || cmd === 'arrDel') assert.equal(m.state().total, 0);
    }
    await m.finish();
    if (cmd !== 'arrDel') assert.equal((m.snapshot().arr ?? m.snapshot().nodes).length, 5);
    else { m.click('arrAcc'); assert.equal(m.state().total, 0); }
    m.click(cmd.slice(0, -3) + 'Reset');
    field.value = '1';
    m.click(cmd);
    await flush();
    for (const done of [false,true]) {
      if (done) await m.finish();
      else if (id === 'array') {
        while (!m.snapshot().arr.includes(null) && new Set(m.snapshot().arr).size === m.snapshot().arr.length) {
          assert.ok(m.app.stepNext());
          await flush();
        }
      }
      assert.ok(m.app.stepPrev());
      const before = [m.state(),m.snapshot()];
      for (field.value of ['','-1','1.5','6']) {
        m.click(cmd);
        assert.deepEqual([m.state(),m.snapshot()], before);
      }
      m.app.stepNext();
    }
    const ref = mount(id);
    ref.el('#' + key).value = '1';
    ref.click(cmd);
    await ref.finish();
    const values = s => s.arr ?? s.nodes.map(n => n.val);
    assert.deepEqual(values(m.snapshot()), values(ref.snapshot()));
  }
});

test('BST、Trie 拒绝非法输入，支持指数和大写', async () => {
  const b = mount('bst');
  b.el('#bstVal').value = '30.5';
  b.click('bstDel');
  assert.equal(b.state().total, 0);
  for (const cmd of ['bstIns','bstFind','bstDel']) {
    b.el('#bstVal').value = cmd === 'bstIns' ? '1e2' : '100';
    b.click(cmd);
    await b.finish();
    assert.equal(inorder(b.snapshot().root).includes(100), cmd !== 'bstDel');
  }
  const t = mount('trie');
  for (const cmd of ['trSearch','trIns','trPrefix']) {
    for (t.el('#trWord').value of ['car1','','ca-r','大a']) {
      t.click(cmd);
      assert.equal(t.state().total, 0);
    }
  }
  t.el('#trWord').value = 'CAR';
  t.click('trSearch');
  await t.finish();
  assert.deepEqual(t.snapshot().matchedWords, ['car']);
});

test('队列建议值跟随历史', () => {
  const m = mount('queue');
  const input = m.el('#qVal');
  assert.equal(input.value, 'D');
  for (const value of ['E','F']) {
    m.click('qEnq');
    assert.equal(input.value, value);
  }
  m.app.stepPrev();
  assert.equal(input.value, 'E');
  m.app.stepNext();
  assert.equal(input.value, 'F');
  m.click('qReset');
  assert.equal(input.value, 'D');
});

test('并查集秩、分量大小和压缩', async () => {
  const m = mount('union-find');
  const components = p => p.filter((v,i) => i === v).length;
  for (let pass = 0; pass < 2; pass++) {
    const { parent, rank } = m.snapshot();
    const root = i => parent[i] === i ? i : root(parent[i]);
    parent.forEach((p, i) => {
      if (p !== i) assert.ok(rank[p] > rank[i]);
      else assert.ok(parent.filter(v => root(v) === i).length >= 2 ** rank[i]);
    });
    m.el('#ufA').value = '2';
    assert.notEqual(parent[2], root(2));
    m.click('ufFind');
    await m.finish();
    assert.equal(m.snapshot().parent[2], root(2));
    assert.equal(components(m.snapshot().parent), components(parent));
    m.click('ufReset');
  }
});

test('图输入区分权重、数字下标和字符串名称', () => {
  const parse = lab().app.validator.parseGraph;
  assert.match(parse('A B 42').message, /第 1/);
  assert.equal(parse('A B 42',{weighted:true}).data.edges[0].w, 42);
  assert.ok(parse(JSON.stringify(parse('A B').data)).ok);
  for (const edge of [[1,0],['1','0'],[5,6]]) {
    const result = parse(JSON.stringify({nodes:[1,0], edges:[edge]}));
    if (edge[0] === 5) assert.match(result.message, /字符串.*"/);
    else assert.deepEqual(clone(result.data.edges[0]), edge[0] === 1 ? {u:1,v:0,w:1} : {u:0,v:1,w:1});
  }
});

test('12 个生成器截断，压缩和反转保留各行语义', () => {
  const { app, load } = lab();
  load('registry/topic-index');
  for (const file of ['linear-tech','graph-basic']) load('modules/basic-algo/' + file + '.bundle');
  const topics = app.getTopics().filter(t => app.getAlgoVisualizer(t.id));
  assert.equal(topics.length, 12);
  for (const topic of topics) {
    const p = topic.presets[0];
    const build = maxSteps => app.getAlgoVisualizer(topic.id).buildFrames(p.input, { submode: p.submode, maxSteps });
    const n = build().frames.length - 1;
    for (const limit of [0,1,n-1,n]) {
      const tape = build(limit);
      assert.equal(tape.frames.length, limit + 1, topic.id);
      assert.equal(tape.truncated, limit < n, topic.id);
      tape.frames.forEach((f, i) => assert.equal(f.stepIndex, i));
    }
  }
  const last = (id, input, submode) => clone(app.getAlgoVisualizer(id).buildFrames(input,{submode}).frames.at(-1).stageState);
  const rows = last('coordinate-compression',{values:[30,10,30,20]});
  for (const [index, values, mark] of [[0,[30,10,30,20]], [1,[10,20,30,30],'sorted'], [3,[2,0,2,1],'complete']]) {
    assert.deepEqual(rows[index].data.items.map(item => item.value), values);
    if (mark) assert.ok(rows[index].data.items.every(item => item.state === mark));
  }
  const reverse = last('two-pointers',{values:[1,2,3],operation:'reverse'},'opposite')[0].data.items;
  assert.deepEqual(reverse.map(i => i.value), [3,2,1]);
  assert.ok(reverse.every(i => i.state === 'complete'));
  load('modules/advanced-algo/dp-complex.bundle');
  for (const id of ['prefix-sum','digit-dp']) {
    const p = app.getTopicById(id).presets[0];
    const frames = app.getAlgoVisualizer(id).buildFrames(p.input,{submode:p.submode}).frames;
    assert.doesNotMatch(JSON.stringify(frames), /"state":"sorted"/);
    assert.match(JSON.stringify(frames), /"state":"complete"/);
  }
});

test('末端释放等待后拒绝同栈回退与监听器重入，只提交一次', async () => {
  for (const [id, cmd, steps] of [['array','arrDel',1],['array','arrDel',2],['trie','trIns',0],['bst','bstIns',0]]) {
    const m = mount(id);
    const input = id === 'trie' ? '#trWord' : id === 'bst' ? '#bstVal' : '#arrIdx';
    m.el(input).value = { array:'1', trie:'xyz', bst:'45' }[id];
    const button = m.el('#' + cmd + 'Btn');
    let commits = 0;
    let nested;
    let probe = false;
    const off = m.app.onRunnerStateChange(state => {
      if (state.total && !button.disabled) commits++;
      if (!probe) return;
      probe = false;
      nested = [m.app.stepPrev(), m.app.stepNext()];
      m.click(cmd);
    });
    m.click(cmd);
    await flush();
    for (let i = 0; i < steps; i++) {
      m.app.stepNext();
      await flush();
    }
    const before = [m.snapshot(),m.state().cursor,m.state().total];
    probe = true;
    assert.ok(m.app.stepNext());
    assert.deepEqual(nested,[false,false]);
    assert.equal(m.app.stepPrev(), false);
    assert.equal(m.state().canPrev, false);
    assert.ok(button.disabled);
    m.click(cmd);
    assert.deepEqual([m.snapshot(),m.state().cursor,m.state().total],before);
    await m.finish();
    off();
    assert.equal(commits, 1);
    const end = m.snapshot();
    assert.ok(m.app.stepPrev() && m.app.stepNext());
    assert.deepEqual(m.snapshot(), end);
    if (id === 'array') assert.deepEqual(end.arr,[12,45,63]);
    if (id === 'bst') assert.deepEqual(inorder(end.root),[20,30,40,45,50,60,70,80]);
    if (id === 'trie') {
      assert.equal(words(end.root),7);
      for (const [command, value] of [['trSearch','xyz'],['trPrefix','x']]) {
        m.el(input).value = value;
        m.click(command);
        await m.finish();
        assert.deepEqual(m.snapshot().matchedWords,['xyz']);
      }
    }
  }
});

test('恢复重绘同步重置后按钮与锁立即一致，旧操作不再写回', async () => {
  for (const [id, command, input, value, , buttons] of cases) {
    const m = mount(id);
    const prefix = command.slice(0,-3);
    const model = () => m.snapshot().root ?? m.snapshot().arr;
    const initial = model();
    const start = () => {
      m.el('#' + input).value = value;
      m.click(command);
    };
    start();
    await flush();
    assert.ok(m.state().canPrev);
    const stage = m.el('#' + prefix + 'Stage');
    let resets = 0;
    Object.defineProperty(stage, 'innerHTML', { configurable:true, set() {
      delete stage.innerHTML;
      resets++;
      m.app.reset();
      if (command === 'bstDel') throw Error('重置后的旧渲染失败');
    } });
    assert.equal(m.app.stepPrev(),false);
    assert.equal(resets,1);
    assert.deepEqual(model(),initial);
    assert.deepEqual([m.state().total,m.state().cursor,m.state().canNext],[0,-1,false]);
    for (const button of buttons) assert.equal(m.el('#' + button + 'Btn').disabled,false,button);
    assert.match(m.snapshot().logState.text,/重置/);
    const before = [m.snapshot(),m.state()];
    await m.drain();
    assert.deepEqual([m.snapshot(),m.state()],before);
    start();
    assert.ok(m.state().total > 0);
    await flush();
    assert.ok(m.state().canNext);
    m.view.destroy();
    const detached = m.snapshot();
    await m.drain();
    assert.deepEqual(m.snapshot(),detached);
    assert.equal(m.state().total,0);
  }
});

test('恢复钩子同步触发播放和写入时，不改游标或业务数据', async () => {
  const { app } = lab();
  app.setPlayMode('step');
  let value = 0;
  const nested = [];
  const runner = app.createRunner({
    commands: [{}],
    capture: () => ({value}),
    restore(frame) {
      value = frame.value;
      nested.push([runner.isLocked(), app.stepNext(), app.stepPrev()]);
      runner.recordInstant(() => { value = -1; });
    },
  });
  runner.run(async t => {
    value = 1;
    if (await runner.sleep(1,t)) value = 2;
  });
  await flush();
  assert.ok(app.stepPrev());
  assert.deepEqual([value,runner.getState().cursor], [0,0]);
  assert.ok(app.stepNext());
  assert.deepEqual([value,runner.getState().cursor], [1,1]);
  assert.ok(app.stepNext());
  await flush();
  assert.deepEqual([value,runner.getState().cursor,runner.isLocked()], [2,2,false]);
  assert.deepEqual(nested, Array(3).fill([true,false,false]));
});

test('初始、手动和自动恢复异常都只报告一次，回滚到最近提交并释放等待', async () => {
  for (const phase of ['initial','back','forward','auto','completed']) {
    const { app, timers, drain } = lab();
    app.setPlayMode('step');
    const button = {};
    let value = 0, fail = phase === 'initial';
    const errors = [];
    const runner = app.createRunner({
      commands: [button],
      capture: () => ({value}),
      restore(s) {
        value = s.value;
        if (fail) { fail = false; throw Error(phase); }
      },
      onError: e => errors.push(e.message),
    });
    runner.run(async t => {
      value = 1;
      if (await runner.sleep(1,t)) value = 2;
    });
    await flush();
    if (phase !== 'initial') {
      if (phase === 'completed') {
        runner.stepNext();
        await flush();
      }
      const forward = phase === 'forward' || phase === 'auto';
      if (forward) runner.stepPrev();
      fail = true;
      if (phase === 'auto') runner.setMode('auto');
      else assert.equal(forward ? runner.stepNext() : runner.stepPrev(), false);
    }
    await drain();
    assert.equal(value,phase === 'completed' ? 2 : 0);
    assert.deepEqual(errors,[phase]);
    assert.equal(button.disabled,false);
    assert.equal(timers.size,0);
    assert.equal(runner.getState().total,0);
    assert.equal(runner.isLocked(),false);
    assert.equal(runner.stepNext(),false);
    runner.recordInstant(() => { value = 9; });
    assert.equal(value,9);
  }
});

test('按十进制原文拒绝被浮点舍入的值，保留精确指数整数', async () => {
  const { readInteger } = lab().app.validator;
  for (const [input, expected] of [
    ['1e2',100], ['1.2300e2',123], ['.50e1',5], ['10e-1',1], ['-0.0e-99999999',0],
    ['-21474836480e-1',-2147483648], ['2.147483647e9',2147483647],
    ['90071992547409910e-1',Number.MAX_SAFE_INTEGER], ['-9007199254740991.0',Number.MIN_SAFE_INTEGER],
  ]) assert.equal(readInteger({value:input}),expected,input);
  for (const value of ['1e-400','1.0000000000000001','-9007199254740991.1','9007199254740991.001',
    '9007199254740992','-9007199254740992','0x10','3e99999999999999999','1.2','1e','  ']) {
    assert.ok(Number.isNaN(readInteger({value})),value);
  }
  for (const value of ['2147483647.00000001','-2147483648.00000001','21474836480e-1','-2147483649']) {
    assert.ok(Number.isNaN(readInteger({value},true)),value);
  }
  for (const [id, key, cmd, raw] of [
    ['array','arrIdx','arrDel','1.0000000000000001'], ['array','arrIdx','arrDel','1e-400'],
    ['bst','bstVal','bstDel','30.000000000000001'], ['array','arrVal','arrPush','2147483647.00000001'],
    ['singly-linked-list','sllIdx','sllIns','1e-400'], ['deque','dqVal','dqPushBack','9007199254740991.1'],
  ]) {
    const m = mount(id);
    let draws = 0;
    runInContext('Math',m.win).random = () => { draws++; return 0; };
    if (id === 'array') m.click('arrAcc');
    m.el('#sllVal').value = '';
    m.el('#' + key).value = raw;
    const model = () => ({...m.snapshot(),logState:null});
    const before = [model(),m.state()];
    m.click(cmd);
    await flush();
    assert.deepEqual([model(),m.state()],before,raw);
    assert.equal(draws,0);
  }
});
