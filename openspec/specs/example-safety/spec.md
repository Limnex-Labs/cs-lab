# example-safety Specification

## Purpose

让学习者在运行和修改内嵌的 C++ 与 Python 示例时，能够辨认容量边界、节点归属和资源释放的规则。示例应区分不同的失败原因，并在关闭断言后仍执行所演示的操作。

## Requirements

### Requirement: AUD-029 动态数组零容量无法增长

系统 SHALL 构造时将零容量归一到 1，负容量在分配前拒绝。

#### Scenario: AUD-029 示例边界
- **WHEN** 对零容量对象首次追加或头插
- **THEN** 零容量分别追加与头插首值均可读回，负容量抛出明确异常。

### Requirement: AUD-030 动态数组翻倍缺少上界检查

系统 SHALL 抽取检查过的增长计算并在分配前拒绝不可表示值。

#### Scenario: AUD-030 示例边界
- **WHEN** 容量大于 INT_MAX/2 时再增长
- **THEN** 不分配巨量内存即可验证临界值及临界值加一，失败保留原数组。

### Requirement: AUD-031 动态数组隐式浅拷贝

系统 SHALL 显式禁用拷贝构造及赋值。

#### Scenario: AUD-031 示例所有权
- **WHEN** 对 DynamicArray 做值拷贝或赋值
- **THEN** 编译期断言不可拷贝构造和赋值，原追加及插入示例通过。

### Requirement: AUD-032 单链表隐式浅拷贝

系统 SHALL 禁用拷贝构造及赋值，保留默认构造。

#### Scenario: AUD-032 示例所有权
- **WHEN** 复制非空 SinglyLinkedList
- **THEN** 类型特征验证默认可构造、不可拷贝与赋值，原插删通过。

### Requirement: AUD-033 双链表隐式浅拷贝

系统 SHALL 禁用拷贝构造及赋值。

#### Scenario: AUD-033 示例所有权
- **WHEN** 对 DoublyLinkedList 检查拷贝构造和赋值的类型特征
- **THEN** 类型特征验证不可拷贝与赋值，空表和首尾操作可正常结束。

### Requirement: AUD-034 双链表构造部分失败泄漏

系统 SHALL 构造阶段使用局部 RAII，成功后才转移所有权。

#### Scenario: AUD-034 示例资源
- **WHEN** 尾哨兵分配失败
- **THEN** 注入第二次分配失败并断言无遗留哨兵，正常构造仍双向连通。

### Requirement: AUD-035 双链表节点归属不受控

系统 SHALL 仅允许操作本表有效节点，示例通过本表获得句柄，Python 摘除时断链。

#### Scenario: AUD-035 示例契约
- **WHEN** 把甲表节点交给乙表删除，或 Python 重删已摘节点
- **THEN** 对两个实例验证跨表操作被拒、Python 重删不改变现存邻接关系，正常中间插删保持前后对称。

### Requirement: AUD-036 预留槽循环队列隐式浅拷贝

系统 SHALL 显式禁用拷贝构造及赋值。

#### Scenario: AUD-036 示例所有权
- **WHEN** 值拷贝或赋值
- **THEN** 类型特征断言两种复制都不可用，原回绕案例通过。

### Requirement: AUD-037 预留槽容量算术未保护

系统 SHALL 在初始化前检查正数和加一上界。

#### Scenario: AUD-037 示例边界
- **WHEN** 传入负一或 int 上界
- **THEN** 负一、零、INT_MAX 在分配前拒绝，容量 1 可入队、拒绝满写并回绕。

### Requirement: AUD-038 环形下标回退可能溢出

系统 SHALL 用零下标分支回绕，否则直接减一。

#### Scenario: AUD-038 示例边界
- **WHEN** 大容量且指针接近末尾时读队尾或反向移动
- **THEN** 独立测试 cap=INT_MAX 的 0、1、末下标分别回退到 cap-1、0、cap-2，循环队列与 deque 回绕顺序不变。

#### Scenario: AUD-038 同页提示与可执行示例一致
- **WHEN** 检查循环队列专题的 C++ 提示、Python 移植说明和易错点（linear.bundle.js 基准 1070、1148、1203 行）
- **THEN** 同步改正这三处运行时提示，C++ 以 idx == 0 ? cap - 1 : idx - 1 回退，解释有符号加法可能溢出，保留 Python 正容量取模说明。不再把先加 cap 写成普遍安全的做法。不改纯文档、讲解文件或 AUD-043。

### Requirement: AUD-039 Python 队列允许无效容量

系统 SHALL 对 NaiveArrayQueue、CircularQueue 和 CircularDeque 的容量要求正整数，显式排除 bool，禁止隐式转换。

#### Scenario: AUD-039 示例边界
- **WHEN** 分别构造负容量顺序、循环、双端队列后写入
- **THEN** 分别拒绝 -1 和 0，容量 1 的满空行为符合各自约定。

#### Scenario: AUD-039 类型边界
- **WHEN** 分别给三个构造器传入 True、False、1.0、1.5、"1"、None、0、-1 和整数 1
- **THEN** 前六项在分配前抛 TypeError，0 和 -1 抛 ValueError。整数 1 可正常构造、写入单项并读出，不得将浮点数或布尔值转换为容量。

### Requirement: AUD-040 顺序队列混淆真满与假溢出

系统 SHALL 基于 front 判断两类原因，保持异常类型。

#### Scenario: AUD-040 示例语义
- **WHEN** 容量 2 连续入队三次，期间没有出队
- **THEN** 未出队时提示真满，出队一次后重试提示假溢出且剩余元素不变。

### Requirement: AUD-041 C++ Trie 节点未回收

系统 SHALL 根按值持有，子节点用独占所有权递归管理。

#### Scenario: AUD-041 示例资源
- **WHEN** 反复构造、插入并离开作用域
- **THEN** 多次创建和销毁后节点存活数归零，app 补全仍返回 app 与 apple。

### Requirement: AUD-042 最大堆出堆依赖断言

系统 SHALL 先执行操作保存返回值，再单独校验。

#### Scenario: AUD-042 示例测试
- **WHEN** 关闭 C++ 断言或 Python 优化执行
- **THEN** 开启和关闭断言两种运行均实际移除 35，再次弹出得到 12。
