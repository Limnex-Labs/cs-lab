## ADDED Requirements

### Requirement: AUD-016 线性结构数值被截断

系统 SHALL 按完整数值解析并校验安全整数，数组符合 int32，保留明确的空值随机逻辑。

#### Scenario: AUD-016 输入校验
- **WHEN** 在 deque、链表、数组和循环队列输入 1e2、1.5 和超界数
- **THEN** 1e2 解释为 100，1.5、超界和 badInput 明示拒绝且不改变数据。

### Requirement: AUD-017 下标截断导致操作错位

系统 SHALL 用完整整数校验及操作对应的开闭区间。

#### Scenario: AUD-017 索引边界
- **WHEN** 数组删除或单链表插入下标 1.5
- **THEN** 1.5 和空值不执行，插入允许 length，访问及删除拒绝 length。

### Requirement: AUD-018 BST 键被截断

系统 SHALL 统一安全整数解析及空输入提示。

#### Scenario: AUD-018 输入校验
- **WHEN** 在初始树中删除 30.5
- **THEN** 30.5 不改树，1e2 插入后可按 100 查询、删除。

### Requirement: AUD-019 Trie 静默改写非法单词

系统 SHALL 只允许完整英文字母串，统一大小写和错误提示。

#### Scenario: AUD-019 输入校验
- **WHEN** 查找 car1
- **THEN** car1、空串与混合字符均拒绝，CAR 可命中 car。

### Requirement: AUD-020 队列建议值重复首字母

系统 SHALL 令建议指针表示下一个字母并同步建议值快照。

#### Scenario: AUD-020 输入状态
- **WHEN** 首次默认入队 D
- **THEN** 初始 D，连续默认入队后依次建议 E、F，回退、重放和重置一致。

### Requirement: AUD-021 反转错误依赖目标和

系统 SHALL 按 operation 选择启用和校验字段。

#### Scenario: AUD-021 条件表单
- **WHEN** 选择原地反转并清空目标和
- **THEN** 反转 1,2,3 无需目标和即可得到 3,2,1，切回求和仍要求有效目标。

### Requirement: AUD-022 非排序结果被标记已排序

系统 SHALL 新增完成态标记，保留真正的排序标记。

#### Scenario: AUD-022 可视语义
- **WHEN** 分别播放反转 1,2,3、含负数前缀和、离散化和数位 DP
- **THEN** 这些非排序结果不出现已排序，排序数组完成态仍标已排序。

### Requirement: AUD-023 多重边与自环超出画布

系统 SHALL 按边路径、标注及节点测量范围扩展视框，留出箭头余量。

#### Scenario: AUD-023 SVG 几何
- **WHEN** Dijkstra 单节点 A 输入 13 条自环
- **THEN** 13 条自环及 25 条平行边在宽窄视口下的路径和权重均位于可见或可滚动范围。

### Requirement: AUD-024 并查集默认秩不成立

系统 SHALL 以四个节点两两合并后再合并两棵等秩树，保留演示路径。

#### Scenario: AUD-024 数据结构
- **WHEN** 打开或重置并查集
- **THEN** 重置后父秩严格大于子秩，根秩 r 对应至少 2^r 个元素，find(2) 压缩且不改变连通分量数。

### Requirement: AUD-025 线性技巧少放一步

系统 SHALL 按初始帧以后的推进数截断。

#### Scenario: AUD-025 步数契约
- **WHEN** 6 个生成器各取首预设并设 maxSteps=1
- **THEN** 6 个生成器的长样例在 0、1 步限制下分别返回 1、2 帧，均标截断。

### Requirement: AUD-026 图算法少放一步

系统 SHALL 统一两处停止条件，保留 2000 步硬上限。

#### Scenario: AUD-026 步数契约
- **WHEN** 6 个图生成器首预设设 maxSteps=1
- **THEN** 对每个长样例，0、1 步分别输出 1、2 帧且 truncated=true。设完整步数为 N，限制为 N 时输出 N+1 帧且 truncated=false。

### Requirement: AUD-027 无权图丢弃第三列

系统 SHALL 文本无权边要求两列，兼容预设回填的标准权重 1 对象。

#### Scenario: AUD-027 输入校验
- **WHEN** 无权解析 A B 42
- **THEN** 无权文本 A B 42 收到行号提示，A B 与默认预设往返可用，带权仍保留 42。

### Requirement: AUD-028 显式数字顶点含义混淆

系统 SHALL 保留整数端点为下标和字符串端点为名称，在图输入处说明并对越界给出名称写法。

#### Scenario: AUD-028 输入契约
- **WHEN** nodes=[1,0] 且 edges=[[1,0]]
- **THEN** 数字端点 [1,0] 解析为名称 0 到 1，字符串端点 ["1","0"] 解析为名称 1 到 0，越界提示含字符串名称示例。
