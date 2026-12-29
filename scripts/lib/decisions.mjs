// 下标从 0 开始。每项依次给出步号、伪代码行、可见判定事实和辅助变量。
export const decisions = {
  'T15/subtract/01':[1,2,'A − B',{'结果符号':'非负'}],
  'T15/subtract/02':[1,2,'B − A',{'结果符号':'负'}],
  'T26/default/02':[5,5,'冲突',{'已选数量':'1'}],
  'T28/default/01':[3,3,'零入度',{'入度[A]':'1','入度[B]':'1'}],
  'T28/default/02':[2,3,'零入度',{'入度[A]':'1'}],
  'T30/naive/01':[9,5,'跳过',{'dist[A]':'0','dist[B]':'1','蓝点':'A、B'}],
  'T30/heap/01':[8,5,'跳过',{'dist[A]':'0','dist[B]':'1','蓝点':'A、B'}],
  'T30/heap/02':[16,3,'D',{'dist[D]':'6'}],
  'T31/spfa/01':[6,4,'未缩短',{'dist[A]':'0','dist[B]':'2'}],
  'T31/spfa/02':[5,4,'缩短',{'dist[B]':'1'}],
  'T32/default/02':[2,3,'未缩短',{'中转点 k':'A'}],
  'T33/kruskal/01':[5,5,'合并',{'代表元[A]':'B','总权重':'4'}],
  'T33/kruskal/02':[5,5,'合并',{'代表元[A]':'B','总权重':'4'}],
  'T47/default/01':[0,1,'6',{'根节点':'6'}],
  'T48/default/01':[1,2,'0',{'起点':'E','已访问 mask':'10000'}],
  'T50/default/02':[6,9,'匹配',{'匹配起点':'1'}],
  'T51/default/02':[4,3,'33',{'k':'2'}],
  'T52/default/01':[25,6,'中心 5',{'最佳中心':'5','最长长度':'3','最长回文':'aba'}],
  'T53/default/01':[38,6,'相遇',{'LCA':'3'}],
  'T54/default/01':[1,2,'访问 G',{'当前点':'G'}],
  'T55/default/01':[1,2,'L3',{'当前左点':'L3'}]
};

// 其余图补样固定为单点、分数链和大整数链。十进制总和依公共单位逐位相加。
const large='2'+'0'.repeat(307)+'1';
for (const [mode,start,steps,lines] of [
  ['T30/naive',2,[4,19,19],[5,6,6]],['T30/heap',3,[4,13,13],[5,6,6]],
  ['T31/bellman-ford',2,[2,4,4],[6,3,3]],['T31/spfa',3,[3,9,9],[4,4,4]],
  ['T32/default',3,[3,39,39],[5,4,4]],['T33/prim',2,[3,10,10],[6,5,5]],
  ['T33/kruskal',3,[3,7,7],[4,5,5]]
]) {
  const sum=mode.startsWith('T33'), floyd=mode.startsWith('T32');
  const small=mode.startsWith('T30')?'0.300000000000000001':'-0.299999999999999999';
  for (const [i,value] of ['0',small,large].entries()) {
    const expected=sum?{'总权重':value}:floyd?{}:{[i?'dist[D]':'dist[A]']:value};
    decisions[mode+'/0'+(start+i)]=[steps[i],lines[i],i?value:'',expected];
  }
}
