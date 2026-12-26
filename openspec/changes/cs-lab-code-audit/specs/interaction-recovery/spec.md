## ADDED Requirements

### Requirement: AUD-001 BST 回退后插入丢失

系统 SHALL 等待后按路径重新定位父节点。

#### Scenario: AUD-001 树回放
- **WHEN** 单步插入 45，在首个等待点后退再前进并走完
- **THEN** 中序为 20,30,40,45,50,60,70,80 且能命中 45。

### Requirement: AUD-002 BST 回退后删除无效

系统 SHALL 用可重定位路径或独立操作副本完成删除。

#### Scenario: AUD-002 树回放
- **WHEN** 单步删除 30，首个等待点回退再前进并走完
- **THEN** 30 消失且余下 6 键中序严格递增，另测删叶、单子与删根。

### Requirement: AUD-003 Trie 回退后插入失效

系统 SHALL 每次恢复后按前缀重取活动节点。

#### Scenario: AUD-003 树回放
- **WHEN** 单步插入 xyz，首字符处回退再前进并走完
- **THEN** 精确查找和 x 前缀补全均含 xyz，词数增至 7。

### Requirement: AUD-004 Trie 中途取消产生空前缀

系统 SHALL 在提交前隔离草稿或禁止抢占，重置清除草稿。

#### Scenario: AUD-004 操作原子性
- **WHEN** 插入 xyz 到 x 后立即启动前缀 x 查询
- **THEN** 未完成插入不能被查询当作有效前缀，重置后无 x 分支。

### Requirement: AUD-005 数组搬移中可提交重复元素

系统 SHALL 未完成或浏览中间帧时禁用竞争操作，校验前不得清洗活动数组。

#### Scenario: AUD-005 操作原子性
- **WHEN** 默认数组删除下标 1，下一步后立即访问
- **THEN** 搬移中访问不打断，完成后为 12,45,63，重置可恢复初值。

### Requirement: AUD-006 单步等待误报运行中

系统 SHALL 区分待推进和在播，保留防重入所需状态。

#### Scenario: AUD-006 播放状态
- **WHEN** 在单步模式点击数组追加并等待下一步
- **THEN** 等待时 waitingNext=true、running=false，堆操作仍锁定，转自动能继续。

### Requirement: AUD-007 算法加载失败仍能播放旧帧

系统 SHALL 解析或构建失败统一停止并清空旧帧及可视输出。

#### Scenario: AUD-007 异常恢复
- **WHEN** Dijkstra 加载仅含 A 的图后分别提交空图及不存在的起点 B
- **THEN** 两类失败后 total=0、不可播放或拖动、错误可读，再交有效输入能从首帧恢复。

### Requirement: AUD-008 计时回调异常后播放器卡住

系统 SHALL 在定时推进边界停止、通知并交给宿主错误提示。

#### Scenario: AUD-008 异常恢复
- **WHEN** 让第二帧渲染钩子抛出异常
- **THEN** 只报告一次、running=false、无残留定时器，换正常帧带可播放。

### Requirement: AUD-009 操作异常只有控制台记录

系统 SHALL 统一捕获并还原操作起点，路由仅向当前实例显示错误。

#### Scenario: AUD-009 异常恢复
- **WHEN** 令操作修改状态后抛错或拒绝
- **THEN** 同步异常和异步拒绝均恢复起点、清除等待并提示，旧实例失败不覆盖新页。

### Requirement: AUD-010 复制降级泄漏文本框

系统 SHALL 在 finally 移除并恢复原焦点。

#### Scenario: AUD-010 资源清理
- **WHEN** 禁用异步剪贴板并模拟 execCommand 抛错
- **THEN** 连续三次异常后节点数不变，焦点仍在原按钮且显示失败。

### Requirement: AUD-011 复制提示被旧计时器提前清除

系统 SHALL 按按钮记录请求序号和唯一复位计时器。

#### Scenario: AUD-011 异步竞态
- **WHEN** 间隔 1 秒连续复制，或旧请求后完成
- **THEN** 第二次结果从完成起保留 1400ms，旧回调和卸载后回调无效。

### Requirement: AUD-012 抽屉跨断点意外重开

系统 SHALL 跨到桌面宽度时清理抽屉及遮罩状态。

#### Scenario: AUD-012 响应式状态
- **WHEN** 375px 打开侧栏，放宽到 1100px 再缩回
- **THEN** 同序列返回移动端时两者关闭、aria-expanded=false，仍可再次打开。

### Requirement: AUD-013 进度持久化失败静默丢失

系统 SHALL 保留内存降级并提示本次进度未持久化。

#### Scenario: AUD-013 存储反馈
- **WHEN** 禁用存储或模拟配额耗尽，再标为已掌握并刷新
- **THEN** 读写失败时仍可学习并有可见警告，后续保存成功后提示消失且刷新保留状态。

### Requirement: AUD-014 讲解条目缺失后无法重新加载

系统 SHALL 缺条目时失效对应缓存，下次进入重取并保留并发去重。

#### Scenario: AUD-014 加载恢复
- **WHEN** 模拟讲解脚本加载完成但未登记当前专题，修正后再次进入
- **THEN** 首次仍能使用实验，第二次成功显示讲解，并发进入同一路径只请求一次。

### Requirement: AUD-015 部分注册会被当作就绪

系统 SHALL 对已实装专题核验可调用挂载函数，缺失则标记失败并允许显式重载。

#### Scenario: AUD-015 加载恢复
- **WHEN** 模拟专题登记后脚本中断，未注册可视化
- **THEN** 缺挂载时出现重试，补齐后只挂载一次，pending 仍按建设中处理。
