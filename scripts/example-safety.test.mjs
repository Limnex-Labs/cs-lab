import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { loadSandbox } from './lib/sandbox-loader.mjs';

const data = loadSandbox();
const topic = id => data.topics.find(t => t.id === id);
const circle = topic('queue').submodeDetails.circular;

function execute(code, flags = [], python = false) {
  const cwd = mkdtempSync(path.join(tmpdir(), 'cs-example-'));
  const run = (cmd, args) => execFileSync(cmd, args, { cwd, timeout: 60000, windowsHide: true, stdio: 'pipe' });
  try {
    const file = python ? 'case.py' : 'case.cpp';
    writeFileSync(path.join(cwd,file), code);
    if (python) return run('python', ['-I','-X','utf8', ...flags, file]);
    const exe = path.join(cwd, process.platform === 'win32' ? 'case.exe' : 'case');
    run('g++', ['-std=c++17','-finput-charset=UTF-8', ...flags, file, '-o', exe]);
    run(exe, []);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

function owning(code, name, body) {
  execute('#include <type_traits>\n#include <climits>\n' + code.replace('int main()', 'int example()') + `
static_assert(!std::is_copy_constructible_v<${name}>);
static_assert(!std::is_copy_assignable_v<${name}>);
int main() {
    if (example()) return 1;
    ${body}
}`);
}

test('动态数组增长临界点及单链表所有权', () => {
  owning(topic('array').cpp.customCode, 'DynamicArray', `
    DynamicArray a(0), b(0);
    a.pushBack(4);
    b.insertAt(0, 9);
    assert(a.get(0) == 4 && b.get(0) == 9);
    try { DynamicArray bad(-1); return 2; } catch (const std::invalid_argument&) {}
    assert(nextCapacity(INT_MAX / 2) == INT_MAX - 1);
    try { nextCapacity(INT_MAX / 2 + 1); return 3; } catch (const std::length_error&) {}
    assert(a.size() == 1 && a.get(0) == 4);`);
  owning(topic('singly-linked-list').cpp.customCode, 'SinglyLinkedList',
    'static_assert(std::is_default_constructible_v<SinglyLinkedList>);');
});

test('双链表构造失败回收哨兵，拒绝跨表节点及重复摘除', () => {
  const list = topic('doubly-linked-list');
  const counted = list.cpp.customCode.replace('struct DNode {', `
#include <new>
int live = 0;
bool fail = false;
struct DNode {
    static void* operator new(std::size_t size) {
        if (fail && live == 1) throw std::bad_alloc();
        void* p = ::operator new(size);
        ++live;
        return p;
    }
    static void operator delete(void* p) { --live; ::operator delete(p); }
`);
  owning(counted, 'DoublyLinkedList', `
    fail = true;
    try { DoublyLinkedList broken; return 2; } catch (const std::bad_alloc&) {}
    assert(live == 0);
    fail = false;
    {
        DoublyLinkedList a, b;
        auto left = a.pushFront(1);
        auto right = a.pushBack(3);
        b.removeNode(left);
        b.insertAfter(left, 9);
        assert(left->next == right && right->prev == left && live == 6);
        auto middle = a.insertAfter(left, 2);
        assert(middle->prev == left && middle->next == right);
        a.removeNode(middle);
        assert(left->next == right && right->prev == left);
    }
    assert(live == 0);`);
  execute(list.python.customCode + `
a, b = DoublyLinkedList(), DoublyLinkedList()
left, right = a.push_front(1), a.push_back(3)
b.remove_node(left)
assert left.next is right and right.prev is left
mid = a._insert_between(left, right, 2)
assert left.next is mid and right.prev is mid and mid.prev is left and mid.next is right
a.remove_node(mid)
assert mid.prev is None and mid.next is None
new = a._insert_between(left, right, 4)
a.remove_node(mid)
assert left.next is new and right.prev is new
`, [], true);
});

test('预留槽上限与容量一回绕，两个独立 C++ 示例的有符号下标', () => {
  owning(circle.cpp.customCode, 'RingBufferReserveOne', `
    for (int n : {-1,0,INT_MAX}) {
        try { RingBufferReserveOne bad(n); return 2; } catch (const std::invalid_argument&) {}
    }
    RingBufferReserveOne q(1);
    int out = 0;
    assert(q.push(9) && !q.push(7) && q.pop(out) && out == 9);
    assert(q.push(8) && q.pop(out) && out == 8);`);
  for (const src of [circle.cpp.builtinCode, topic('deque').cpp.customCode]) {
    execute('#include <climits>\n' + src + `
static_assert(previousIndex(0, INT_MAX) == INT_MAX - 1);
static_assert(previousIndex(1, INT_MAX) == 0);
static_assert(previousIndex(INT_MAX - 1, INT_MAX) == INT_MAX - 2);`);
  }
  const tips = [circle.cpp.tips[0],circle.python.tips[1],circle.pitfalls[1]];
  assert.match(tips[0], /idx == 0 .*cap - 1 .*idx - 1/);
  assert.match(tips[1], /正容量/);
  assert.match(tips[2], /溢出/);
});

test('三类 Python 队列容量类型及真满与假溢出', () => {
  execute([topic('queue'), circle, topic('deque')].map(t => t.python.customCode).join('\n') + `
for cls in (NaiveArrayQueue, CircularQueue, CircularDeque):
    for n in (True, False, 1.0, 1.5, "1", None, 0, -1):
        try:
            cls(n)
        except (TypeError if type(n) is not int else ValueError):
            continue
        raise AssertionError((cls, n))
    q = cls(1)
    push, pop = (q.push_back, q.pop_front) if cls is CircularDeque else (q.enqueue, q.dequeue)
    push(7)
    if cls is not NaiveArrayQueue:
        assert not push(9)
    else:
        try:
            push(9)
        except OverflowError as e:
            assert "真满" in str(e)
        else:
            raise AssertionError("容量一")
    assert pop() == 7
    try:
        pop()
    except IndexError:
        continue
    raise AssertionError("空读")
q = NaiveArrayQueue(2)
q.enqueue(1)
q.enqueue(2)
for message in ("真满", "假溢出"):
    try:
        q.enqueue(3)
    except OverflowError as e:
        assert message in str(e)
    else:
        raise AssertionError(message)
    assert q.dequeue() == (1 if message == "真满" else 2)
`, [], true);
});

test('Trie 反复创建和释放，补全 app', () => {
  const code = topic('trie').cpp.templateCode.replace('struct Node {', `struct Node {
        Node() { ++live; }
        ~Node() { --live; }`).replace('int main()', 'int example()');
  execute('int live = 0;\n' + code + `
int main() {
    for (int i = 0; i < 20; ++i) {
        assert(example() == 0);
        assert(live == 0);
    }
}`);
});

test('普通及优化模式均实际移除最大堆顶', () => {
  const heap = topic('min-heap');
  for (const optimized of [false,true]) {
    const cpp = heap.cpp.customCode.replace(/return 0;\s*}$/, 'return firstMax == 35 && maxHeap.pop() == 12 ? 0 : 1; }');
    assert.notEqual(cpp, heap.cpp.customCode);
    execute(cpp, optimized ? ['-DNDEBUG'] : []);
    execute(heap.python.customCode + '\nif first_max != 35 or max_heap.pop() != 12: raise RuntimeError("出堆序列")',
      optimized ? ['-O'] : [], true);
  }
});
