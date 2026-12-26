## ADDED Requirements

### Requirement: AUD-044 共享预设漏测子模式

系统 SHALL 按索引模式和页面过滤规则展开，错误携带模式。

#### Scenario: AUD-044 帧覆盖
- **WHEN** 以现有 55 专题运行严格帧检查
- **THEN** 基准覆盖 222 组，非默认共享模式故障可定位到专题、模式和预设。

### Requirement: AUD-045 帧校验不判断结果

系统 SHALL 增加独立预期值测试，覆盖排序和各算法族的关键不变量。

#### Scenario: AUD-045 语义回归
- **WHEN** 在内存中把快排末帧数组清空
- **THEN** 58 组排序末帧逐一等于独立排序结果，清空非空末帧必失败，图、DP、字符串和数值各含独立已知答案。

### Requirement: AUD-046 严格模式漏报缺失可视化

系统 SHALL 逐一检查每个已实装专题具有可调用挂载函数。

#### Scenario: AUD-046 注册校验
- **WHEN** 内存清空 visualizers 再跑严格元数据检查
- **THEN** 55 个正常挂载通过，分别删除一个 DS 或算法挂载时报告对应 ID。

### Requirement: AUD-047 离线校验绕过实际入口

系统 SHALL 增加入口资源存在性、唯一性和依赖次序检查。

#### Scenario: AUD-047 资源回归
- **WHEN** 入口漏引 router-ui、调整依赖顺序或样式路径失效
- **THEN** 当前页面通过，内存夹具中缺样式、重复脚本、核心逆序或漏路由分别失败。

### Requirement: AUD-048 严格子集可在缺包时假通过

系统 SHALL 严格模式统一检查缺包和选定目标，保留渐进模式。

#### Scenario: AUD-048 脚本退出码
- **WHEN** 缺目标包时执行 strict 的单项 smoke 或 frames
- **THEN** 缺包时两种命令均非零并报包名，合法 DS 单独查帧明确不适用，正常全量通过。

### Requirement: AUD-049 路线可将两个节点指向同一模式

系统 SHALL 断言 S45 对应 T45 默认节点，并逐模式核对唯一有效节点。

#### Scenario: AUD-049 路线校验
- **WHEN** 内存将 S45 也指向 dependency
- **THEN** S45 错指 dependency 必失败，基础四模式解析到 S45，依赖模式到 S48。

### Requirement: AUD-050 优化模式测试只查退出码

系统 SHALL 在同进程追加不依赖 assert 的状态或调用检查。

#### Scenario: AUD-050 测试有效性
- **WHEN** 移除链式示例主体且程序正常退出
- **THEN** 正常示例通过，跳过目标调用且正常退出的负例被检出。

### Requirement: AUD-051 脚本加载缺少真实路径约束

系统 SHALL 所有脚本读取前统一校验规范真实路径属于项目根，仅处理受信仓库。

#### Scenario: AUD-051 防御性校验
- **WHEN** 仓库资源经符号链接指向项目外时
- **THEN** 普通文件及根内链接可用，模拟根外解析结果时在读取前拒绝，含 guide 与 bundle 两类路径。

### Requirement: AUD-052 步数保护缺少边界回归

系统 SHALL 为全部生成器增加小上限与恰好完成测试。

#### Scenario: AUD-052 帧覆盖
- **WHEN** 对各组生成器分别设置 maxSteps 为 0、1 及临界值
- **THEN** 34 个生成器各验零步、一步、完整步数和差一步，stepIndex 从 0 连续并准确报告截断。

### Requirement: AUD-053 命令行并发未限制资源峰值

系统 SHALL 为 CLI 与直接调用设置同一并发上限，超额提示并限流。

#### Scenario: AUD-053 脚本资源
- **WHEN** 对全量示例选择远大于任务数的并发
- **THEN** 默认 4 正常，1 与 16 可用，0 与非整数拒绝，大于 16 提示并限至 16。
