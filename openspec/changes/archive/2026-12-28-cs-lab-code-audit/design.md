## Context

基准与编号见 [#3 审查台账](https://github.com/Limnex-Labs/cs-lab/issues/3#issuecomment-8098133371)。在独立工作区逐文件检查以下 46 个文件，包含运行时登记数据、内嵌程序和测试，排除纯文档。下表是审查覆盖范围，不代表全部文件都要改。

|区域|文件|
|---|---|
|index.html|入口 HTML|
|scripts/|check-code-smoke.mjs、check-dag.mjs、check-frames.mjs、check-metadata.mjs、guided-lessons.test.mjs、lib/sandbox-loader.mjs、verify-all.mjs|
|src/css/|style.css|
|src/js/core/|app-core.js、loader.js、roadmap-progress.js、router-ui.js、timeline-player.js、validator.js|
|src/js/registry/|bundles-manifest.js、domains.js、matrices-data.js、roadmap-data.js、topic-index.js|
|src/js/lessons/|advanced-algos.js、advanced-ds.js、basic-foundations.js、basic-linear.js、basic-nonlinear.js、basic-tech-graph.js|
|src/js/primitives/|array-bar-view.js、aux-state-panel.js、graph-svg-view.js、matrix-table-view.js、pseudo-code-panel.js、tree-svg-view.js|
|src/js/modules/basic-ds/|linear.bundle.js、string-hash.bundle.js、tree-graph.bundle.js|
|src/js/modules/advanced-ds/|balanced-bst.bundle.js、dsu-trie.bundle.js、heap-mono.bundle.js、range-tree.bundle.js|
|src/js/modules/basic-algo/|foundations.bundle.js、graph-basic.bundle.js、linear-tech.bundle.js、sorting.bundle.js|
|src/js/modules/advanced-algo/|dp-complex.bundle.js、dp-core.bundle.js、string-graph-adv.bundle.js|

基线严格检查为 55 专题、56 节点、14 包、5 矩阵、156 段示例及 193 组预设。Edge 无头模式下访问了 90 个入口组合，按页面展开 222 组预设。Node 对同组生成 4296 帧并核对了 58 组排序结果。实测不等于每帧都已人工目视或每个算法都已有独立答案。根因、复现条件、静态判断与文件行号以台账为准。

## Goals / Non-Goals

保留原生浏览器和离线入口、索引 ID、模式键、学习进度 v1 及已有控制器接口。本次冻结 52 项修复的行为和验证方法。排除 AUD-043、文档、CI、权限、依赖升级及任何合并操作。

## Decisions

### 1. 结构操作和回放

- 在 app-core.js 区分操作令牌、可回放游标和播放状态。回退只切换显示快照。到达最新帧后恢复同一未完成操作，不能让持有旧树节点的异步闭包继续修改已脱离的对象。tree-graph.bundle.js 和 dsu-trie.bundle.js 用独立的树副本执行写操作，按路径或前缀定位当前节点，完成后一次性更新数据模型。比较快照和实际查询结果，不能只看日志。
- AUD-001 至 AUD-005 统一锁定历史态。BST、Trie、数组分别保存已提交模型、操作副本和只用于展示的快照。未完成操作（含读操作、等待、暂停、回退再前进）或游标仍有后续历史时锁定。已完成后回退也重新锁定。只有空闲且无后续历史时才接收业务命令。堆沿用此锁，禁止用 running 代替操作是否完成。
- 按钮禁用并在命令入口二次拦截。锁定时拒绝查询、遍历、增删、随机生成等全部读写，先于参数校验、清洗数组、启动 runner 和清空历史。合法或非法输入均不改变模型、草稿、游标、历史和待推进操作。保留回放、重置与导航。解锁后先校验，非法输入只提示错误。回放到历史尾若操作未完则继续原操作，完成只提交一次。重播已完成操作不再提交。
- 在进行中回退和完成后回退两条路径分别验证末帧。初始 BST 插入 45 后有 8 键，独立删除 30 后有 6 键。Trie 插入 xyz 后有 7 词。数组删除下标 1 后为 [12,45,63]。用解锁后的新查询验证实际模型。重置或离页先使令牌失效，取消等待和定时器，清除草稿与历史，离页解除订阅。旧回调和微任务不得写入模型、DOM 或新实例。同步、异步或计时回调异常均向当前宿主报告并停止，回滚到可用起点。
- timeline-player.js 与 app-core.js 在构建失败时清空旧 tape，隐藏过时主画面、辅助面板和伪代码。恢复合法输入后重新显示并遵从当前播放模式。切换自动与单步只允许一个定时器。

### 2. 资源、交互与反馈

- loader.js 区分文件到达和登记完成。已实装项必须同时有详情和可调用挂载，失败重试重载对应包。缺讲解只降级讲解区域，删除失效缓存时比较 Promise 身份，避免旧请求移除新请求。
- router-ui.js 按代次检查加载、复制和错误回调，复制回退始终回收节点。仅注册一次断点监听，与 style.css 的 960px 断点一致。
- AUD-013 在 roadmap-progress.js 区分已读基线与未知基线。只有成功读取合法 v1 或确认键不存在才能普通写入。读取异常、解析失败或未知版本时告警并保留按节点记录的本次变更，含明确改回 unstarted 的删除意图。基线未知时每次保存先重读，恢复后仅用本次明确修改覆盖同名节点，保留其他节点。预置 S01=mastered，首读失败后设置 S02=learning，恢复保存并重载须两者并存。
- 持续不可读时普通保存不调用 setItem、removeItem 或 clear。唯一例外是用户确认重置全部进度，允许舍弃旧基线并仅写空 v1，取消确认则完全不变。重置写失败时保留重置意图和后续变更，不恢复旧记录，持续提示未保存。只有成功写入才清除对应待保存状态和告警。
- 维持 textContent、escapeHtml 和相对脚本路径约束，错误文案不作为 HTML 注入。脚本只执行受信仓库示例。sandbox-loader.mjs 在统一读取点使用真实根路径和路径组件判断归属，拒绝越界资源并返回相对文件定位。此检查不提供不受信代码执行隔离。

### 3. 输入、算法与原语

- 在 validator.js 和各输入绑定处区分空值、格式错误、整数范围及索引区间。操作校验成功才进入新事务。反转跳过目标和，恢复求和时重新启用。图 JSON 维持整数端点作索引、字符串作名称，保留对象预设回填。队列输入建议随快照恢复。
- linear-tech.bundle.js 和 graph-basic.bundle.js 采用其余 22 个生成器的规则。第零帧不计入步数，最多推进 min(maxSteps, 2000) 次，非负安全整数为有效上限，未提供时取 2000。仅当下一帧确被阻止才标 truncated。不同步修改无关算法。
- array-bar-view.js 和 dp-complex.bundle.js 等调用点区分已完成与已排序。graph-svg-view.js 在几何更新后确定内容边界，留出箭头、字形和标注余量，必要时以局部滚动保持可读。覆盖窄屏及视口重新变宽。并查集以真实按秩合并序列初始化并验证路径压缩。

### 4. 示例与测试边界

- 只改 linear.bundle.js、dsu-trie.bundle.js、heap-mono.bundle.js 中对应可执行片段，保留 C++17 与 Python 示例原有教学操作。沿用 LinkedQueue 的显式复制限制。容量检查先于分配，回退计算避免有符号溢出。双链表由容器拥有节点并核对归属，示例只使用容器提供的有效位置。禁止用无效地址做运行测试。Trie 由独占指针持有子节点，失败路径同样回收。
- 在 scripts/ 复用 node:test、现有加载器和语言工具。类型特征用编译期断言，容量算术单独测边界，使用局部计数器核验释放。优化模式用显式条件失败或进程返回值校验真实操作，不能依赖被移除的 assert。所有变异在内存或独立临时夹具中进行。
- AUD-038 仅同步 linear.bundle.js 中与可执行示例直接冲突的同页提示（基准 1070、1148、1203 行）。C++ 使用零下标分支，Python 保留正容量下的取模语义，不再推荐有符号加容量公式。排除 README、docs、讲解文件和 AUD-043。
- check-frames 复用页面模式规则，独立结果至少包括排序、不可达图、背包零容量、重叠模式匹配与大整数进位。check-metadata 覆盖挂载及入口资源，check-dag 验证路线节点解析。AUD-048 在 strict 下先核对包、目标及注册完整性，只有合法 DS 单项帧检查可明确跳过并退出 0，异常零样本退出 1。
- AUD-053 的 CLI 和 check-code-smoke 直接调用默认并发为 4，硬上限为 16。正安全整数超过 16 时提示并按 16 调度，实际并行数不超过待处理任务数。非法值在创建子进程前拒绝。

## Risks / Trade-offs

PR #2（dot/deque-storage-lesson）与审查范围重叠的文件为 `src/js/modules/basic-ds/linear.bundle.js` 和 `src/js/lessons/basic-linear.js`。后续代码计划只改前者，尤其 AUD-016、AUD-038、AUD-039 涉及 deque。存在同文件合并冲突风险，未试合并。AUD-043 留给 Owner 的 #2 核对，禁止覆盖其讲解。README.md 不在范围内。

重叠编号为 AUD-005、AUD-016、AUD-017、AUD-020、AUD-029 至 AUD-040 及 AUD-043。CodeBuilder 按编号限定修改块，发现冲突提交 Owner 裁决。禁止改 #2 或代替 Owner 决定合并次序。回放副本有额外内存开销，仅保留当前操作需要的快照，离开专题时释放。

## Migration Plan

Gate 1 后才实施。每组执行对应 Delta 场景并保留日志，最终运行 tasks.md 联合验收。按逻辑单元独立提交以便回退，无存储迁移。Spec PR 与后续 Code PR 都保持未合并。
