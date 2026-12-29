import routes from './routes.json' with {type:'json'};
import { verifyKeys } from './coverage.mjs';

// 逐模式复算点与行号。位置以随包发布的原始示例为准，顺序为 C++、Python，手写在前。
export const examples = {
  'T05/linear': ["D 被拒，剩 B、C",[19,18,8,4],["O(1)","O(k)"],"enqueue("],
  'T05/circular': ["从槽 1 依次取 B、C、D",[29,18,22,5],["O(1)","O(k)"],"写入 buf["],
  'T05/linked': ["再接 C 得 B、C",[34,17,8,4],["O(n)","O(1)"],"旧尾节点"],
  'T27/dfs': ["访问序 A B D C",[11,12],["O(V+E)","O(V)"],"4"],
  'T27/bfs': ["D 经 B 在第 2 层",[25,26],["O(V+E)","O(V)"],"5"],
  'T43/memo': ["W(5)=5+3=8",[8,4],["O(n)","O(2ⁿ)"],"5"],
  'T43/bottom-up': ["F(4)=3",[20,17],["O(n)","O(RC)","O(C)"],"3"],
  'T13/default': ["命中 2 次，最小最大均为 7",[14,9],["O(n)","O(1)"],"4"],
  'T14/simulation': ["D 到达 (1,0)",[16,7],["O(m)","O(1)"],"2"],
  'T14/recurrence': ["末项为 3+5=8",[31,21],["O(n)","O(1)"],"3"],
  'T15/add': ["十位满十，再添一位得 104",[19,12],["O(n)","O(1)"],"2"],
  'T15/subtract': ["十位 8−1−3=4，结果 42",[34,23],["O(n)","O(1)"],"3"],
  'T15/multiply': ["进位后为 391",[45,32],["O(nm)","O(n+m)"],"2"],
  'T15/divide': ["商 11 余 6",[60,43],["O(n)","O(1)"],"2"],
  'T16/recursion': ["根调用得 24",[6,4],["O(n)"],"4"],
  'T16/divide-conquer': ["合并为 9",[12,11],["O(n)","O(log n)"],"4"],
  'T28/default': ["再出 B 才轮到 C，得到 A B C",[23,16],["O(V+E)","O(V)"],"5"],
  'T30/naive': ["B 定型为 3",[21,12],["O(V²+E)","O(V²)","O(V)"],"3"],
  'T30/heap': ["跳过旧条目，B 保持 3",[47,35],["O((V+E) log(E+1))","O(V+E)"],"6"],
  'T31/bellman-ford': ["次轮 C 得 1，额外检查无下降",[17,13],["O(VE)","O(V)"],"3"],
  'T31/spfa': ["未优于 0，队空，B 为 2",[44,34],["O(VE)","O(V)"],"4"],
  'T32/default': ["无别的边，AC 最短为 5",[19,12],["O(V³)","O(V²)"],"4"],
  'T33/prim': ["两条边都选，总重 4",[26,19],["O(V+E log(E+1))","O(V+E)"],"3"],
  'T33/kruskal': ["再选 AB 得总重 4",[63,50],["O(V+E log(E+1))","O(V)","O(E)"],"5"],
  'T44/lis': ["严格上升最长为 2",[12,6],["O(n²)","O(n)"],"4"],
  'T44/lcs': ["取上左最大得 1",[23,13],["O(mn)"],"3"],
  'T44/triangle': ["最小和为 5",[33,20],["O(n²)","O(n)"],"3"],
  'T45/01': ["最多得 3",[17,8],["O(nC)","O(C)"],"4"],
  'T45/complete': ["容量 4 再加 3 得 6",[15,8],["O(nC)","O(C)"],"4"],
  'T45/bounded': ["最多装三件得 6",[30,19],["O(n log(K+1))","O(nC log(K+1))","O(C)"],"2"],
  'T45/group': ["只能选一件，最优 4",[44,31],["O(nC)","O(C)"],"4"],
  'T45/dependency': ["父子总重 3 超限，只取父得 1",[65,48],["O(nC²)","O(nC)","O(n)"],"3"],
  'T17/bubble': ["下一趟不换，得 [1,2,3]",[10,6,9,4],["O(n²)","O(n)","O(1)"],"3"],
  'T17/selection': ["后两项已顺序，得 [1,2,3]",[22,18,9,4],["O(n²)","O(1)"],"3"],
  'T17/insertion': ["有序前缀扩成 [1,2,3]",[29,24,9,4],["O(n²)","O(n)","O(1)"],"3"],
  'T18/default': ["结果 [1,3,4]，共 2 对",[15,17,9,4],["O(n log n)","O(n)","O(log n)"],"5"],
  'T19/lomuto': ["枢轴放到下标 1 得 [1,2,3]",[10,8,7,4],["O(n log n)","O(n²)","O(log n)","O(n)"],"5"],
  'T19/hoare': ["边界为 0，结果 [1,2]",[21,23,7,4],["O(n)","O(n log n)","O(n²)","O(log n)"],"5"],
  'T20/counting': ["逆向放置得 [−1,−1,1]",[15,11],["O(n+k)"],"2"],
  'T20/bucket': ["按桶收回 [0,2,3]",[30,28],["O(n+b)","O(n²)"],"2"],
  'T20/radix': ["十位收集得 [2,11,12]",[47,49],["O(d(n+b))","O(n+b)"],"3"],
  'T21/1d': ["下标 1 到 2 的和为 5−2=3",[10,4,9,5],["O(n)","O(1)"],"2"],
  'T21/2d': ["右下格为 10−3−4+1=4",[24,16,9,5],["O(RC)","O(1)"],"3"],
  'T22/opposite': ["4+7 命中下标 1、2",[9,4],["O(n)","O(1)"],"2"],
  'T22/fast-slow': ["再写 4，有效前缀 [1,4]",[26,24],["O(n)","O(1)"],"3"],
  'T23/default': ["再移去 4 就不足，最短为 2",[10,5],["O(n)","O(1)"],"2"],
  'T24/exact': ["命中 2，未必最左",[18,13,8,5],["O(log n)","O(1)"],"3"],
  'T24/lower-bound': ["首个位置为 1",[10,5,8,5],["O(log n)","O(1)"],"3"],
  'T24/upper-bound': ["返回 3，对应 7",[10,5,9,5],["O(log n)","O(1)"],"3"],
  'T24/answer': ["最小运力为 6",[36,25],["O(n)","O(n log(S+1))","O(1)"],"3"],
  'T25/default': ["原序排名 [2,1,2,0]",[13,9],["O(n log n)","O(n)"],"4"],
  'T26/default': ["第三场恰可衔接，选 2 场",[20,8],["O(n log n)","O(n)"],"4"],
  'T29/default': ["再次取顶得 [1,2,3]",[20,16,9,6],["O(n)","O(n log n)","O(1)"],"6"],
  'T46/default': ["再付总重 6，最少 9",[19,13],["O(n²)","O(n)","O(n³)"],"5"],
  'T47/default': ["最大独立集大小 2",[12,8],["O(n)"],"4"],
  'T48/default': ["回到 A 合计 6",[13,8],["O(n²·2ⁿ)","O(n·2ⁿ)"],"2"],
  'T49/default': ["再计 11、12，共 11 个",[12,10],["O(d)","O(10d)"],"4"],
  'T50/default': ["匹配起点为 0、1",[18,17],["O(n+m)","O(m)"],"7"],
  'T51/default': ["两份指纹相符，逐字确认都是 ab",[20,12],["O(n)","O(1)","O(m)"],"3"],
  'T52/default': ["左优先取起点 0，右优先取 1",[27,15],["O(n)"],"6"],
  'T53/default': ["最近公共祖先为 1",[33,21],["O(log n)","O(n log n)"],"3"],
  'T54/default': ["得到 {A,B} 与 {C} 两组",[21,20],["O(V+E)","O(V)"],"5"],
  'T55/default': ["两岗都有人，最大匹配为 2",[14,10],["O(L(E+R))","O(L+R)"],"8"],
  'T01/default': ["长度减为 3，得到 [12,45,63]",[41,17,9,4],["O(1)","O(n)"],"在末尾下标"],
  'T02/default': ["10 改指 20，顺序 10、20、30",[27,11,7,9],["O(n)","O(1)"],"头插"],
  'T03/default': ["倒序为 30、20、10",[70,43,8,7],["O(n)","O(1)"],"head"],
  'T04/array': ["弹出 5 后仅余 2",[10,6,10,6],["O(n)","O(1)"],"入栈"],
  'T04/linked': ["弹出后顶指向 2",[21,12,10,6],["O(n)","O(1)"],"入栈"],
  'T06/default': ["尾删取 8，再头删取 5，计数归零",[30,25,13,5],["O(k)","O(1)"],"pushBack("],
  'T07/default': ["移到 2 匹配成功",[8,5,9,6],["O(nm)","O(1)"],"匹配"],
  'T08/chaining': ["链中保留两个键，查 4 要比原键",[25,17,10,3],["O(1+n/b)","O(n)","O(n+b)","O(1)"],"插入"],
  'T08/open-addressing': ["删 1 留墓碑，查 4 仍到槽 2",[14,9,10,3],["O(1)","O(b)"],"哈希"],
  'T09/default': ["先序为 1、2、3",[19,15],["O(n)","O(h)"],"孩子"],
  'T10/default': ["再根后右，得到 1、2、3",[48,48],["O(n)","O(h)","O(w)"],"层序"],
  'T11/default': ["成为 30 的右孩子，中序 30、45、50",[11,11,8,5],["O(h)","O(log n)","O(n)"],"插入"],
  'T12/adjacency-list': ["邻接次序 B、C",[34,24],["O(V+E)","O(d)","O(1)","O(V²)"],"添加"],
  'T12/adjacency-matrix': ["AB 格为 0，BA 格仍缺边",[33,23],["O(V²)","O(1)","O(V)"],"添加"],
  'T12/forward-star': ["从头枚举为 C、B",[39,28],["O(V+E)","O(1)","O(d)"],"添加"],
  'T34/min': ["首个弹出 2",[36,10,11,6],["O(log n)","O(1)"],"插入"],
  'T34/max': ["堆顶为 7",[64,55,21,12],["O(log n)","O(1)","O(n)"],"插入"],
  'T35/increasing': ["2 左边最近更小值为 1",[12,11],["O(n)","O(1)"],"弹出"],
  'T35/decreasing': ["2 左边最近更大值为 3",[15,14],["O(n)","O(1)"],"入栈"],
  'T36/default': ["第二窗最大 2，输出 [3,2]",[13,11],["O(n)","O(1)","O(k)"],"过期"],
  'T37/default': ["1 与 3 同根，剩一组",[20,19],["O(n+mα(n))","O(n)","O(1)"],"压缩"],
  'T38/default': ["查前缀成功，查完整 app 失败",[29,14],["O(1)","O(L)"],"创建"],
  'T39/default': ["查询前三项为 3+7=10",[22,14],["O(log n)","O(n)","O(1)"],"更新"],
  'T40/point': ["查闭段 [2,3] 得 8",[48,48],["O(log n)","O(n)"],"覆盖"],
  'T40/lazy': ["下推后第 2 项为 4",[21,20],["O(log n)","O(n)"],"标记"],
  'T41/default': ["右旋后根 20，两侧为 10 和 30",[41,47],["O(log n)"],"右旋"],
  'T42/default': ["根 20 黑，10 和 30 黑，5 红",[74,75,7,6],["O(log n)","O(1)","O(n)"],"插入"]
};
function normalize(value) {
  return typeof value==='string'?value.normalize('NFKC').replace(/[\s\p{P}\p{S}]/gu,'').toLowerCase():'';
}
// 与结果、代码行分开核对的复算条件。依次为主导操作、空间项、例题起点、转折和代码动作。
const facts = {
  'T01/default': ["满时复制 n 项","临时空间 O(n)","[12,27,45,63] 删下标 1","45 左移填缺口，63 再左移","尾插写入"],
  'T02/default': ["查前驱","迭代额外 O(1)","10 指向 30","令新节点 20 先指向 30","头插保留旧链，Python 首例直接连节点"],
  'T03/default': ["定位","额外空间 O(1)","10 与 30 互接","中间放入 20，修好两侧链接","把新节点放在表头"],
  'T04/array': ["末端压栈","O(n) 时间和临时空间","空栈压 2、5","顶下标从 0 到 1","追加栈顶"],
  'T04/linked': ["顶端换指针","单次额外 O(1)","空链压 2 后压 5","新顶 5 指向旧顶 2","链接新顶，标准用法隐藏存储"],
  'T05/linear': ["各改一个下标","存储 O(k)","三槽排 A、B、C","取 A 后尾标仍为 3","入队"],
  'T05/circular': ["入队取模","存储 O(k)","计数三槽排 A、B、C","取 A 后 D 写入槽 0","入队"],
  'T05/linked': ["尾接一条链接","额外 O(1)","A 后接 B","取 A 后头尾同指 B","入队"],
  'T06/default': ["头插先退","额外空间 O(1)","三槽从头尾 0 开始，尾入 8、头入 5","头退到 2，物理槽 [8,空,5]，从头读 5、8","尾插后推进，库接口隐藏槽位"],
  'T07/default': ["逐字比较","下标额外 O(1)","ABAC 查 AC，从 0 对齐","首轮第二字失配，位置 1 首字失配","逐字试配"],
  'T08/chaining': ["全冲突","存储 O(n+b)","空的三桶表按模散列","1 和 4 都落到桶 1","追加冲突项，库只演示键值语义"],
  'T08/open-addressing': ["最多查","表占 O(b)","三槽线性探测，1 先占槽 1","4 同桶后移到槽 2","散列定位，手写例以链代探测，Python 字典封装探测"],
  'T09/default': ["逐条过边","递归栈 O(h)","根 1 有孩子 2、3","左孩子记 2，其右兄弟为 3","连接兄弟"],
  'T10/default': ["各访问一次","递归栈 O(h)","根 2 左 1 右 3","中序先输出左边的 1","层序加入左孩子"],
  'T11/default': ["沿一路比较","递归栈 O(h)","根 50 左 30，插入 45","45 小于 50 又大于 30","较小键向左，库仅给有序结果"],
  'T12/adjacency-list': ["枚举度数","邻接表占 O(V+E)","按顺序加 A 到 B、A 到 C","A 的列表尾部追加 C","追加邻接记录"],
  'T12/adjacency-matrix': ["枚举整行","空间 O(V²)","A、B 两站，初始无边","仅加 A 到 B 权 0","写矩阵单元"],
  'T12/forward-star': ["沿链访问","记录占 O(V+E)","按序加 A 到 B、A 到 C","新边索引 1 指回旧边 0","切换表头"],
  'T13/default': ["各做一次","额外空间 O(1)","在 [3,7,7] 中查等于 7 的项，计数从 0 开始","跳过 3，首个 7 同时给出上下界","累加命中"],
  'T14/simulation': ["各查一次","坐标额外 O(1)","2×2 方格右上有墙，从左上 (0,0) 走 RD","R 被挡，位置不变","检查落点通行条件"],
  'T14/recurrence': ["每格读两个","空间 O(n)","顺推 4 项，先填 2、3","第三项取和为 5","组合两个已知项"],
  'T15/add': ["逐列进位","结果缓冲 O(n)","78 加 26，初始进位 0","个位 14 留 4 进 1","逐列相加"],
  'T15/subtract': ["借位各扫一次","差的缓冲 O(n)","81 减 39，先定正号","1 减 9 借十得 2","减去借位"],
  'T15/multiply': ["逐对累乘","额外 O(n+m)","17 乘 23，乘积槽清零","个位 21，十位 17，百位 2，尚未进位","按位权累积"],
  'T15/divide': ["每位一次试商","商占 O(n)","83 除以 7，余数初始 0","先取 8 商 1 余 1，再看 13","逐位试商"],
  'T16/recursion': ["每次减一","调用栈空间均为 O(n)","求 4!，先挂起乘 4","降到 1 返回 1，逐层乘 2、3","继续求较小阶乘"],
  'T16/divide-conquer': ["对半拆","额外栈 O(log n)","求 [2,3,4] 全段和","左段 2+3=5，右段只有 4","按中点拆分"],
  'T17/bubble': ["比较邻项","额外 O(1)","[3,1,2] 从左比较","交换 3 和 1，再将 3 推到尾部","邻项交换，库只保证排序结果"],
  'T17/selection': ["扫描后缀","额外 O(1)","[3,2,1] 先找最小","1 与首项 3 对换","安放最小项，稳定库排序不复现交换"],
  'T17/insertion': ["左移总计","额外 O(1)","[2,3,1] 从首项建前缀","3 已就位，1 连过两项","向左插入，库调用只给结果"],
  'T18/default': ["层各读写","额外缓冲 O(n)","[3,4,1] 左右分为 [3,4] 与 [1]","1 先出，跨段逆序加 2","计入跨段逆序，库排序不计对数"],
  'T19/lomuto': ["每层线性扫描","递归栈平均 O(log n)","[3,1,2] 选末项 2","扫描后 1 站到左端","枢轴归位，库不承诺划分策略"],
  'T19/hoare': ["双端扫描","递归栈从 O(log n)","[2,1] 取左中值 2","两端交换后指针交错","交换错侧记录，库隐藏划分"],
  'T20/counting': ["计数和前缀","额外空间 O(n+k)","[−1,1,−1] 偏移后键为 0、2、0","频次 [2,0,1] 转前缀 [2,2,3]","统计偏移键"],
  'T20/bucket': ["桶内插入","额外 O(n+b)","[3,0,2] 取桶宽 2","0 单独入首桶，3 与 2 在次桶交换","按区间分桶"],
  'T20/radix': ["每位遍历","额外 O(n+b)","[12,2,11] 从个位开始","个位稳定收集得 [11,12,2]","按当前数位分发"],
  'T21/1d': ["累加建表","额外 O(n)","[2,−1,4] 先放 P[0]=0","依次得 2、1、5","累加前缀"],
  'T21/2d': ["常数次容斥","空间 O(RC)","矩阵 [[1,2],[3,4]] 补零边","全矩形和 10，上行和 3，左列和 4","二维容斥，内置示例仅演示一维基础"],
  'T22/opposite': ["每次至少缩小","下标额外 O(1)","[1,4,7] 找 11","1+7 偏小，排除 1","比较两端元素之和与目标值"],
  'T22/fast-slow': ["按序扫描","额外 O(1)","[1,1,4] 慢指针从 0 起","首个 1 写入，第二个 1 跳过","保留新值"],
  'T23/default': ["各进窗一次","额外 O(1)","[1,4,7] 求和至少 9，空窗和 0","扩至 12，移去 1 仍有 11","纳入右端"],
  'T24/exact': ["每次折半","额外 O(1)","[1,4,4,7] 查 4，区间 [0,4)","中点为 2，值等于目标","核对命中，源码以左界复核存在性"],
  'T24/lower-bound': ["排除半段","额外 O(1)","[1,4,4,7] 找首个不小于 4","中点相等就保留左侧候选","左边界判定"],
  'T24/upper-bound': ["每轮折半","额外 O(1)","[1,4,4,7] 找首个大于 4","下标 2 等于 4，左界移到 3","右边界判定"],
  'T24/answer': ["每次模拟","额外 O(1)","[2,4,3] 两天运完，下界 4 上界 9","运力 5 需三天，6 可前两件同送","运力可行，保留当前上界候选并继续向下试探"],
  'T25/default': ["复制排序","额外 O(n)","[4,1,4,0] 从 0 编号","去重表 [0,1,4]","按原值查排名"],
  'T26/default': ["排序","副本占 O(n)","[1,3)、[2,5)、[3,6) 按结束排","先取第一场，第二场冲突","更新可用时间"],
  'T27/dfs': ["每条出边扫描","递归栈 O(V)","从 A 按 AB、AC、BD 深搜","B 先深入 D，返回后才轮到 C","沿树边深入"],
  'T27/bfs': ["出边共扫","额外 O(V)","A 起按 AB、AC、BD 广搜","B、C 同在第 1 层","给新邻点定层"],
  'T28/default': ["扣减入度","额外 O(V)","A、B 都指向 C，C 入度 2","先出 A，C 仍有一个前驱","扣除前驱"],
  'T29/default': ["反复取顶","额外 O(1)","[1,3,2] 建大根堆","根 3 换到尾部，剩余重新下沉","取顶缩堆，Python 库用小根堆另存结果"],
  'T30/naive': ["各扫","额外 O(V)","从 A 到 B 直达 8，经 C 两段为 2 和 1","先定型 C，把 B 从 8 降到 3","线性选择白点"],
  'T30/heap': ["旧条目","额外空间 O(V+E)","从 A 出发，AB 权 8、AC 权 2、CB 权 1","堆中 B 的 3 先于 8 弹出","将改进值入堆"],
  'T31/bellman-ford': ["每轮扫描","额外 O(V)","从 A 出发，先扫 BC 权 −2，再扫 AB 权 3","首轮 B 得 3，C 尚不可达","判断全边松弛"],
  'T31/spfa': ["队列只处理","额外 O(V)","A 到 B 费用 2，B 到 A 费用 −1","弹 B 时回到 A 的候选为 1","检查出边改进"],
  'T32/default': ["每轮查","O(V²) 空间","AB=3，BC=2，AC=9","开放 B 后 3+2 小于 9","经中转改善距离"],
  'T33/prim': ["各入出堆","额外 O(V+E)","AB=3、BC=1，从 A 启动","走 AB 才能发现 BC","加入跨界候选"],
  'T33/kruskal': ["排序主导","代表元占 O(V)","AB=3、BC=1，三点各自独立","先合并 B、C","连接不同集合"],
  'T34/min': ["每层常数次","额外 O(1)","依次插入 5、2、7","2 上浮超过 5，7 留在下层","插入后上浮"],
  'T34/max': ["沿父链","额外 O(1)","依次插入 5、2、7","7 超过父节点 5","插入最大堆，Python 库以相反数转序"],
  'T35/increasing': ["各压一次","栈空间 O(n)","[3,1,2] 找左边首个更小者","1 移除 3，成为栈顶","弹出失效候选"],
  'T35/decreasing': ["进出递减栈","最坏空间 O(n)","[1,3,2] 找左边首个更大者","3 淘汰 1 后入栈","压入新候选"],
  'T36/default': ["各入队一次","额外 O(k)","[3,1,2] 窗宽 2 求最大","首窗最大 3，下一窗 3 过期","移除过期位置"],
  'T37/default': ["按大小合并","数组 O(n)","1、2、3 各自独立","先合 1 与 2，再合 2 与 3","压缩父链"],
  'T38/default': ["沿边查插","额外 O(1)","只插 apple，从根开始","走过 app 三条边但未见终止位","补齐缺失字符边"],
  'T39/default': ["清掉一个置位","树表 O(n)","[1,2,3] 下标从 1 起","第 2 项加 4，前两项和变成 7","累加修改量"],
  'T40/point': ["沿一路回算","树 O(n)","[1,2,3] 先建和 6","位置 2 改为 5","完整覆盖返回节点和"],
  'T40/lazy': ["完整覆盖","标记 O(n)","[1,2,3] 全段加 2","根和从 6 到 12，标记为 2","增量乘区间长度"],
  'T41/default': ["常数次局部调整","递归栈 O(log n)","依次插 30、20、10","30 左侧高出 2，属于 LL","左高时右旋"],
  'T42/default': ["沿路径修复","额外 O(1)","空树依次插 20、10、30、5","10 和 30 同红，插入 5 引发变色","插入后修复，手写示例未实现删除，库只保序"],
  'T43/memo': ["每格只展开一次","递归栈 O(n)","楼梯 W(0)=W(1)=1，求 W(5)","W(3)=3，求 W(4) 时复用 W(2)=2","复用已有答案，Python 由装饰器代查"],
  'T43/bottom-up': ["逐格相加","表空间 O(n)","数列 F(0)=0、F(1)=1","F(2)=1，F(3)=2","从相邻两格递推"],
  'T44/lis': ["枚举更早","额外 O(n)","[3,1,2] 各自能成长度 1","只有 1 可接到 2 前","延长更小结尾"],
  'T44/lcs': ["每对前缀","额外 O(mn)","AB 对 AC，空前缀为 0","两个 A 配成 1，B 和 C 不能配","末字符相等时接续左上格"],
  'T44/triangle': ["逐格比较","额外 O(n)","顶为 2，底行 3、4","底行初值取原数，较小为 3","向上合并路径"],
  'T45/01': ["每件至多比较","额外 O(C)","一件重 2 值 3，容量 4，初值全零","先更新容量 4，旧容量 2 仍为零","倒序使用上轮值"],
  'T45/complete': ["扫描","滚动空间 O(C)","重 2 值 3 可重复，容量 4，初值全零","容量 2 先得 3","正序复用本轮值"],
  'T45/bounded': ["每包倒扫","滚动表空间 O(C)","重 1 值 2 限三件，容量 4","拆成一件包与两件包","按剩余量拆包"],
  'T45/group': ["每格比较","额外 O(C)","容量 2，同组两件均重 1，价值 3 和 4","两件都从上一组的 0 转移","同容量择一"],
  'T45/dependency': ["每条父子边枚举","存状态 O(nC)","容量 2，父重 2 值 1，子重 1 值 8","子虽能单放却不能离开父节点","合并可达子树"],
  'T46/default': ["各试","额外 O(n²)","[1,2,3] 单堆费 0","左两堆先合花 3，右两堆先合花 5","按断点取最小"],
  'T47/default': ["每条树边","递归栈 O(n)","根 0 连叶 1、2","选根得 1，不选可收两叶","不取父节点时择优"],
  'T48/default': ["每个末点试","额外 O(n·2ⁿ)","A 与 B 双向费用都为 3，从 A 起费用 0","访问 B 时掩码 11，费用 3","初始化起点集合"],
  'T49/default': ["每态试","缓存及栈 O(d)","上界 12，从空前缀开始","一位数有 9 个，10 含零被排除","复用无上限状态"],
  'T50/default': ["回退总量","额外 O(m)","aaa 匹配 aa，前缀表 [0,1]","首处命中后保留长度 1","正文失配时退回边界"],
  'T51/default': ["定长乘加","额外空间 O(n)","abab 比较 [0,1] 和 [2,3]","两段长 2，后一段扣掉左前缀乘进制平方","追加字符形成前缀"],
  'T52/default': ["越界扩展","额外 O(n)","babad 从左查，初始半径 0","bab 与 aba 都长 3","处理最佳中心及并列"],
  'T53/default': ["级祖先","额外空间 O(n log n)","根 0 下是 1，1 下有 3 和 4","3、4 同深，父节点均为 1","合并两次半程跳跃"],
  'T54/default': ["每边一次分类","额外 O(V)","A 与 B 互通，B 单向连 C","C 先独立出栈，B 可回到 A","沿在栈边更新"],
  'T55/default': ["每轮最多扫","额外 O(L+R)","甲可去 1、2，乙只能去 1，初始为空","甲先占 1，乙尝试时甲改去 2","沿增广路改派"],
};

const actionFacts = {
  'T22/opposite': {reverse:['交换左右端点的元素',[20,16]]},
  'T03/default': {
    tail:['把新节点追加到表尾',[71,44,9,8]],
    find:['从表头按值定位',[81,59,11,10]],
    remove:['摘除已定位的节点',[82,61,12,11]],
    forward:['从头到尾依次访问',[76,51,14,12]],
    backward:['从尾到头依次访问',[77,55,16,13]],
  }
};

export function auditLessons(data,errors,report) {
  const concepts=new Map(),covered=[];
  for(const topic of data.topics){
    const rows=routes.filter(r=>r.id===topic.id);
    const path=data.bundles.find(b=>b.bundleId===topic.bundleId)?.guidePath;
    const lesson=topic.lesson??data.guidesByPath.get(path)?.[topic.id];
    const label=topic.id+' '+rows[0]?.code;
    function require(ok,why){if(!ok)throw Error(why);}
    function prose(s,field){
      const value=normalize(s);
      require(value&&!/todo|待补充|待完善|占位|待填写|待编写|tbd/.test(value),field+' 空白、标点或占位');
      if(field!=='cost'&&value.length>=18){
        const prior=concepts.get(value);
        require(!prior||prior===label,field+' 整段重复 '+prior);
        concepts.set(value,label);
      }
      return value;
    }
    function list(a,min,k,fields){
      require(Array.isArray(a)&&a.length>=min,k+' 数量不足');
      for(const field of fields){
        const values=a.map(item=>prose(field?item[field]:item,k+'.'+field));
        require(new Set(values).size===values.length,k+'.'+field+' 重复');
      }
    }
    try{
      const study=lesson?.study;
      require(study,label+' 缺少 study');
      for(const field of ['analogy','limit','question','reason'])prose(study[field],field);
      list(study.mistakes,2,'mistakes',['']);
      for(const error of study.mistakes)require(error.split('？').length===2&&error.split('？')[1].length>=8,'反例缺少纠正');
      prose(lesson.concept,'concept');
      list(lesson.implementations,2,'implementations',['name','tradeoff']);
      lesson.implementations.forEach(m=>prose(m.cost,'cost'));
      list(lesson.checks,2,'checks',['question','answer']);
      list(topic.scenarios,3,'scenarios',['why','example']);
      list(lesson.exercise.steps,2,'steps',['']);
      verifyKeys(rows.map(r=>r.mode),Object.keys(study.modes),'模式');
      for(const {code,mode} of rows){
        const key=code+'/'+mode;
        const model={...topic,...topic.submodeDetails?.[mode]};
        const row=study.modes[mode], [result,positions,costs,trigger]=examples[key];
        for(const field of ['cost','start','turn','result','meaning','trigger'])prose(row[field],key+'.'+field);
        require(row.result===result,key+' 例题结果错误 预期 '+result);
        require(row.trigger===trigger,key+' 操作错位');
        require(new Set([row.start,row.turn,row.result]).size===3,key+' 例题缺失转折');
        const [work,space,start,turn,meaning]=facts[key];
        require(costs.length&&costs.every(s=>row.cost.includes(s))&&row.cost.includes(work)&&row.cost.includes(space),
          key+' cost 缺主导操作或时间、空间推导，预期 '+work+'、'+space);
        require(row.start===start,key+' start 起始条件应为 '+start);
        require(row.turn===turn,key+' turn 状态转折应为 '+turn);
        if(code==='T01'){
          const values=[12,27,45,63];
          values.splice(1,1);
          require(row.result==='长度减为 '+values.length+'，得到 '+JSON.stringify(values),key+' result 与删除后的数组不符');
          require(row.cost.includes('1+2+4')&&row.cost.includes('均摊 O(1)'),key+' cost 缺少倍增均摊推导');
        }
        const variants=actionFacts[key]||{};
        verifyKeys(Object.keys(variants),Object.keys(row.actions||{}),key+' actions 操作键');
        for(const [action,[operation,expected]] of Object.entries({default:[meaning,positions],...variants})){
          const source=action==='default'?row:row.actions[action];
          const path=key+(action==='default'?' ':' actions.'+action+'.');
          require(source?.meaning===operation,path+'meaning 代码操作应为 '+operation+'，实际 '+String(source?.meaning));
          let i=0;
          for(const kind of ['templateCode','customCode','builtinCode'])for(const lang of ['cpp','python']){
            const raw=model[lang][kind];
            if(!raw)continue;
            const field=lang+'.'+kind,needle=source.anchors?.[field],lines=raw.split('\n');
            const label=key+' '+action+' '+field;
            if(key==='T24/answer'&&kind==='builtinCode'){
              require(!needle&&row.difference?.includes('运力上界'),label+' 应说明库中无此分支');
              continue;
            }
            require(needle?.trim()&&!/^\s*(#|\/\/)/.test(needle)&&lines.filter(v=>v===needle).length===1,label+' 锚点缺失、注释或多匹配');
            require(lines[expected[i++]-1]===needle,label+' 锚点模式或位置错误');
          }
          require(i===expected.length&&Object.keys(source.anchors).length===i,key+' '+action+' 双语实现缺项');
        }
        report?.({key,source:topic.lesson?'inline':path,example:[row.start,row.turn,result],costs,mistakes:study.mistakes,positions});
        covered.push(key);
      }
    }catch(e){errors.push(label+' '+e.message);}
  }
  verifyKeys(Object.keys(examples),covered,'课程路由');
  return '14 包、55 课、'+covered.length+' 条有效路由';
}
