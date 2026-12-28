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
  'T24/answer': ["最小运力为 6",[36,25,8,5],["O(n)","O(n log(S+1))","O(1)"],"3"],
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
  'T03/default': ["倒序为 30、20、10",[55,31,9,9],["O(n)","O(1)"],"插入"],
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
        require(costs.length&&costs.every(s=>row.cost.includes(s))&&/额外|空间|占|临时|栈|缓冲/.test(row.cost),key+' cost 时间或空间缺失');
        let i=0;
        for(const kind of ['templateCode','customCode','builtinCode'])for(const lang of ['cpp','python']){
          const raw=model[lang][kind];
          if(!raw)continue;
          const field=lang+'.'+kind,needle=row.anchors?.[field], lines=raw.split('\n');
          require(needle?.trim()&&lines.filter(v=>v===needle).length===1,key+' '+field+' 锚点缺失或多匹配');
          require(lines[positions[i++]-1]===needle,key+' '+field+' 锚点模式或位置错误');
        }
        require(i===positions.length&&Object.keys(row.anchors).length===i,key+' 双语实现缺项');
        report?.({key,source:topic.lesson?'inline':path,example:[row.start,row.turn,result],costs,mistakes:study.mistakes,positions});
        covered.push(key);
      }
    }catch(e){errors.push(label+' '+e.message);}
  }
  verifyKeys(Object.keys(examples),covered,'课程路由');
  return '14 包、55 课、'+covered.length+' 条有效路由';
}
