// 按数学操作推演，输入只来自固定清单，不读取生成器、帧或解说。
// 每次 emit 记录活动行、对象与需要核实的画面值。末值另用直接求和、枚举等方法。
export function reference(code, mode, x) {
  const steps = [];
  const emit = (line, vars = {}, extra = {}) => steps.push({line, vars, ...extra});
  const range = n => Array.from({length:n}, (_,i) => i);
  const sum = a => a.reduce((s,v) => s+v,0);
  const a = x.values?.slice() || [], n = a.length;
  const swap = (i,j) => { [a[i],a[j]] = [a[j],a[i]]; };
  const sorted = () => ({array:a.slice().sort((p,q)=>p-q)});
  // 补样中含 10^308 的链。统一按 10^-18 为单位累加，避免浮点舍入和溢出。
  const units = w => {
    const [m,e='0']=String(w).split('e');
    return BigInt(m.replace('.','')) * 10n ** BigInt(18+Number(e)-(m.split('.')[1]?.length||0));
  };
  const display = d => {
    if(d===Infinity)return '∞';
    const digits=String(d<0n?-d:d).padStart(19,'0');
    if(d===1n)return '1e-18';
    if(d===10n**326n)return '1e+308';
    return (d<0n?'-':'')+(digits.slice(0,-18)+'.'+digits.slice(-18)).replace(/\.?0+$/,'');
  };
  emit(1);
  switch (code) {
    case 'T13': {
      const found = [];
      for (const [i,v] of a.entries()) {
        emit(2,{i});
        if ({ge:v>=x.target,le:v<=x.target,eq:v===x.target}[x.condition]) {
          found.push(v);
          emit(4,{计数:found.length,最小值:Math.min(...found),最大值:Math.max(...found)});
        } else emit(3,{计数:found.length});
      }
      emit(5,{计数:found.length}); break;
    }
    case 'T14': {
      if (mode==='simulation') {
        let {row:r,col:c}=x;
        for (const op of x.moves) {
          const [dr,dc]={R:[0,1],U:[-1,0],L:[0,-1],D:[1,0]}[op];
          emit(2,{位置:'('+r+', '+c+')'});
          if (x.grid[r+dr]?.[c+dc]===0) { r+=dr; c+=dc; emit(4); }
          else emit(3);
        }
        emit(5,{位置:'('+r+', '+c+')'});
      } else {
        const f=[x.first,x.second].slice(0,x.length);
        const reverse=x.direction==='backward';
        for (const _ of f) emit(2);
        while (f.length<x.length) {
          f.push(reverse?f.at(-2)-f.at(-1):sum(f.slice(-2)));
          emit(3);
        }
        emit(4,{}, {sequence:reverse?f.reverse():f});
      }
      break;
    }
    case 'T15': {
      const u=BigInt(x.a), v=BigInt(x.b??x.divisor);
      const val={add:u+v,subtract:u-v,multiply:u*v,divide:v?u/v:0n}[mode];
      const p=String(u).length, q=String(v).length;
      if (mode==='subtract') emit(2);
      const count={add:String(val).length,subtract:Math.max(p,q),multiply:p*q,divide:p}[mode];
      for (let i=0;i<count;i++) emit(mode==='subtract'?3:2);
      if (mode==='multiply') for (let i=0;i<p+q;i++) emit(3);
      emit(['add','divide'].includes(mode)?3:4, {结果:String(val).replace('-','−'),...mode==='divide'?{余数:String(u%v)}:{}});
      break;
    }
    case 'T16': {
      const fact=mode==='recursion';
      function visit(k) {
        emit(2);
        if (k<=1) emit(3);
        else {
          emit(4);
          visit(fact?k-1:Math.ceil(k/2));
          if (!fact) visit(Math.floor(k/2));
          emit(5);
        }
        emit(6);
      }
      visit(x.n??x.length);
      emit(7,{返回值:fact?range(x.n).reduce((s,i)=>s*(i+1),1):sum(a.slice(0,x.length))});
      break;
    }
    case 'T17': {
      let compares=0,swaps=0;
      function compare(){emit(2,{比较次数:++compares});}
      function exchange(i,j){swap(i,j);emit(3,{交换次数:++swaps},{array:[...a]});}
      for(let i=1;i<n;i++) {
        if(mode==='bubble') {
          const prev=swaps;
          for(let j=1;j<=n-i;j++) {compare(); if(a[j-1]>a[j]) exchange(j-1,j);}
          emit(4);
          if(swaps===prev) break;
        } else if(mode==='selection') {
          let min=i-1;
          for(let j=i;j<n;j++) {compare(); if(a[j]<a[min]) {min=j;emit(4);}}
          if(min!==i-1) exchange(min,i-1);
          emit(4);
        } else {
          for(let j=i;j>0;j--) {compare();if(a[j]>=a[j-1])break;exchange(j-1,j);}
          emit(4);
        }
      }
      emit(5,{比较次数:compares,交换次数:swaps},sorted());break;
    }
    case 'T18': {
      function merge(b) {
        if(b.length<2)return b;
        emit(2);
        const mid=Math.ceil(b.length/2),l=merge(b.slice(0,mid)),r=merge(b.slice(mid)),out=[];
        while(l.length||r.length) {
          if(l.length&&r.length)emit(3);
          const left=!r.length||(l.length&&l[0]<=r[0]);
          out.push((left?l:r).shift()); emit(left?4:5);
        }
        b.forEach(()=>emit(6)); emit(7); return out;
      }
      merge(a);
      emit(8,{逆序对:sum(a.map((v,i)=>a.slice(i+1).filter(w=>w<v).length))},sorted());break;
    }
    case 'T19': {
      const end=sorted();
      function split(l,r) {
        if(l>=r)return;
        emit(2);
        if(mode==='lomuto') {
          let i=l;
          for(let j=l;j<r;j++){emit(3);if(a[j]<=a[r]){swap(i++,j);emit(4);}}
          swap(i,r);emit(5);split(l,i-1);split(i+1,r);
        } else {
          let i=l-1,j=r+1,p=a[(l+r)>>1];
          for(;;){
            do {i++;emit(3);}while(a[i]<p);
            do {j--;emit(4);}while(a[j]>p);
            if(i>=j)break;
            swap(i,j);emit(5);
          }
          emit(6);split(l,j);split(j+1,r);
        }
      }
      split(0,n-1);emit(mode==='lomuto'?6:7,{},end);break;
    }
    case 'T20': {
      const min=Math.min(...a),max=Math.max(...a);
      if(mode==='radix') {
        if(n)for(let i=0;i<String(max-Math.min(min,0)).length;i++) {
          emit(2);a.forEach(()=>emit(3));a.forEach(()=>emit(4));emit(5);
        }
        emit(6,{},sorted());
      } else {
        a.forEach(()=>emit(2));
        if(mode==='counting')for(let i=min;i<max;i++)emit(3);
        else {
          const width=Math.ceil((max-min+1)/n);
          const buckets=a.map(v=>Math.floor((v-min)/width));
          for(const b of new Set(buckets)){
            const group=a.filter((v,i)=>buckets[i]===b);
            if(group.length>1)emit(3);
            group.forEach((v,i)=>group.slice(0,i).filter(w=>w>v).forEach(()=>emit(3)));
          }
        }
        a.forEach(()=>emit(4));emit(5,{},sorted());
      }
      break;
    }
    case 'T21': {
      const b=x.matrix||[a];
      b.flat().forEach(()=>emit(2));
      const total=sum(b.slice(x.top||0,(x.bottom||0)+1).flatMap(row=>row.slice(x.left??x.columnStart,(x.right??x.columnEnd)+1)));
      emit(3,{[x.matrix?'子矩阵和':'区间和']:total});break;
    }
    case 'T22': {
      if(mode==='fast-slow') {
        for(const v of a){emit(2);emit(3);}
        emit(4,{有效长度:new Set(a).size});
      } else {
        let l=0,r=n-1;
        while(l<r) {
          emit(2);
          if(x.operation==='reverse')swap(l++,r--);
          else if(a[l]+a[r]===x.target)break;
          else if(a[l]+a[r]<x.target)l++;else r--;
          emit(3);
        }
        emit(4,l<r?{l,r}:{});
      }
      break;
    }
    case 'T23': {
      let left=0,best=Infinity;
      for(let i=0;i<n;i++){
        emit(2);
        while(left<=i&&sum(a.slice(left,i+1))>=x.target){
          best=Math.min(best,i-left+1);emit(3);left++;emit(4);
        }
      }
      emit(5,{最短长度:Number.isFinite(best)?best:'无解'});break;
    }
    case 'T24': {
      const capacity=mode==='answer';
      let l=capacity?Math.max(...x.weights):0,r=capacity?sum(x.weights):n;
      let hit=false;
      while(l<r){
        const m=Math.floor((l+r)/2);emit(2);
        if(capacity) {
          let days=1,weight=0;
          for(const w of x.weights){if(weight+w>m){days++;weight=0;}weight+=w;}
          if(days<=x.days){r=m;emit(3);}else{l=m+1;emit(4);}
        }else{
          if(mode==='exact'&&a[m]===x.target){hit=true;emit(3,{命中下标:m});break;}
          if(mode!=='exact')emit(3);
          if(a[m]<x.target||(mode==='upper-bound'&&a[m]===x.target))l=m+1;else r=m;
          emit(4);
        }
      }
      if(!hit)emit(5,capacity?{最小运力:l}:mode==='exact'?{}:{结果:l});break;
    }
    case 'T25': {
      const b=[...new Set(a)].sort((p,q)=>p-q);
      emit(2);a.forEach(()=>emit(3));
      for(const v of a){
        let l=0,r=b.length;
        while(l<r){const m=(l+r)>>1;if(b[m]<v)l=m+1;else r=m;emit(4);}
        emit(4);
      }
      emit(5,{不同值数:b.length},{ranks:a.map(v=>b.indexOf(v))});break;
    }
    case 'T26': {
      let end=-Infinity,count=0;
      emit(2);
      for(const [l,r] of [...x.intervals].sort((u,v)=>u[1]-v[1]||u[0]-v[0])){
        emit(3);if(l>=end){end=r;count++;emit(4);}else emit(5);
      }
      emit(6,{已选数量:count});break;
    }
    case 'T29': {
      function sink(i,m) {
        while(2*i+1<m){
          let j=2*i+1;
          if(j+1<m&&a[j]<a[j+1])j++;
          emit(3);emit(4);if(a[i]>=a[j])return;
          swap(i,j);i=j;
        }
      }
      for(let i=(n>>1)-1;i>=0;i--){emit(2);sink(i,n);}
      if(n)emit(5);
      for(let i=n-1;i>0;i--){swap(0,i);emit(6);sink(0,i);}
      emit(7,{},sorted());break;
    }
    case 'T27': case 'T28': case 'T30': case 'T31': case 'T33': {
      const {nodes,edges}=x.graph, size=nodes.length, ids=range(size), start=nodes.indexOf(x.start);
      const out=u=>edges.filter(e=>e.u===u);
      const adjacent=u=>edges.filter(e=>e.u===u||e.v===u).map(e=>e.u===u?e.v:e.u);
      const queue=[],seen=new Set(),order=[];
      if(code==='T27') {
        function dfs(u){
          seen.add(u);order.push(nodes[u]);emit(2);
          for(const v of adjacent(u)){
            emit(3);if(!seen.has(v)){emit(4);dfs(v);}
          }
          emit(5);
        }
        if(mode==='dfs')dfs(start);
        else{
          queue.push(start);seen.add(start);emit(2);
          while(queue.length){
            const u=queue.shift();order.push(nodes[u]);emit(3);
            for(const v of adjacent(u)){
              emit(4);if(!seen.has(v)){seen.add(v);queue.push(v);emit(5);}
            }
          }
        }
        emit(6,{访问顺序:order.join(' → ')});
      } else if(code==='T28'){
        const deg=ids.map(()=>0);
        for(const {v} of edges){deg[v]++;emit(2);}
        queue.push(...ids.filter(i=>!deg[i]));emit(3);
        while(queue.length){
          const u=queue.shift();order.push(nodes[u]);emit(4);
          for(const {v} of out(u)){
            deg[v]--;emit(5,{['入度['+nodes[v]+']']:deg[v]});
            if(!deg[v]){queue.push(v);emit(6);}
          }
        }
        emit(7,order.length?{拓扑序:order.join(' → ')}:{});
      } else if(code==='T33'){
        let total=0,components=size;
        if(mode==='kruskal'){
          const part=[...ids];emit(2);
          for(const {u,v,w} of [...edges].sort((a,b)=>a.w-b.w)){
            emit(3);
            if(part[u]===part[v])emit(4);
            else{
              const old=part[v];
              for(const i of ids)if(part[i]===old)part[i]=part[u];
              components--;total+=w;emit(5);
            }
          }
        }else{
          function add(u){
            seen.add(u);
            for(const e of edges)if(e.u===u||e.v===u){
              const v=e.u===u?e.v:e.u;
              if(!seen.has(v)){queue.push({v,w:e.w});emit(3);}
            }
          }
          for(const i of ids)if(!seen.has(i)){
            emit(2);add(i);
            while(queue.length){
              const {v,w}=queue.sort((p,q)=>p.w-q.w).shift();emit(4);
              if(!seen.has(v)){components--;total+=w;emit(5);add(v);}
            }
            emit(6);
          }
        }
        emit(6,{分量数:components,...Number.isSafeInteger(total)?{总权重:total}:{}});
      }else{
        const dist=ids.map(()=>Infinity),cnt=ids.map(()=>0);
        dist[start]=0n;
        const values=()=>Object.fromEntries(ids.map(i=>
          ['dist['+nodes[i]+']',display(dist[i])]));
        let cycle=false;
        if(code==='T30'){
          const heap=mode==='heap';
          emit(2);queue.push([start,0n]);
          while(heap?queue.length:seen.size<size){
            let u;
            if(heap){
              const [v,w]=queue.sort(([i,a],[j,b])=>a<b?-1:a>b?1:i-j).shift();emit(3);
              if(seen.has(v)||dist[v]!==w)continue;
              u=v;
            }else{
              for(const i of ids)if(!seen.has(i)){
                emit(3);if(dist[i]<(dist[u]??Infinity))u=i;
              }
              if(u===undefined)break;
            }
            seen.add(u);emit(4);
            for(const {v,w} of out(u)){
              emit(5,values());
              if(!seen.has(v)&&(dist[u]===Infinity?Infinity:dist[u]+units(w))<dist[v]){
                dist[v]=(dist[u]===Infinity?Infinity:dist[u]+units(w));emit(6,values());queue.push([v,dist[v]]);
              }
            }
          }
          emit(7,values());
        }else if(mode==='spfa'){
          queue.push(start);emit(2);
          while(queue.length&&!cycle){
            const u=queue.shift();emit(3);
            for(const {v,w} of out(u)){
              emit(4);
              if((dist[u]===Infinity?Infinity:dist[u]+units(w))>=dist[v])continue;
              dist[v]=(dist[u]===Infinity?Infinity:dist[u]+units(w));cnt[v]=cnt[u]+1;
              if(cnt[v]>=size){cycle=true;emit(5);break;}
              if(!queue.includes(v)){queue.push(v);emit(6);}
            }
          }
          if(!cycle)emit(7,values());
        }else{
          for(let k=1;k<size;k++){
            let changed=false;emit(2);
            for(const {u,v,w} of edges){
              if((dist[u]===Infinity?Infinity:dist[u]+units(w))<dist[v]){dist[v]=(dist[u]===Infinity?Infinity:dist[u]+units(w));changed=true;}
              emit(3);
            }
            if(!changed){emit(4);break;}
          }
          emit(5);
          if(edges.some(({u,v,w})=>(dist[u]===Infinity?Infinity:dist[u]+units(w))<dist[v]))emit(5);else emit(6,values());
        }
      }
      break;
    }
    case 'T32': {
      let g;
      if(/^[{[]/.test(x.data))g=JSON.parse(x.data);
      else{
        const list=x.data.split(';').map(e=>e.split(' '));
        const nodes=[...new Set(list.flatMap(([u,v])=>[u,v]))];
        g={nodes,edges:list.map(([u,v,w])=>[nodes.indexOf(u),nodes.indexOf(v),Number(w)])};
      }
      const ids=range(g.nodes?.length??g.length);
      const b=ids.map(i=>ids.map(j=>i===j?0n:g[i]?.[j]==null?Infinity:units(g[i][j])));
      for(const [i,j,w] of g.edges||[])if(units(w)<b[i][j])b[i][j]=units(w);
      for(const k of ids){
        emit(2);
        for(const i of ids)for(const j of ids){
          if(b[i][k]!==Infinity&&b[k][j]!==Infinity&&b[i][k]+b[k][j]<b[i][j]){b[i][j]=b[i][k]+b[k][j];emit(4);}else emit(3);
        }
      }
      const matrix=ids.map(i=>ids.map(j=>ids.some(k=>b[k][k]<0n&&b[i][k]!==Infinity&&b[k][j]!==Infinity)?'−∞':display(b[i][j])));
      emit(5,{}, {matrix});break;
    }
    case 'T43': {
      if(mode==='memo'){
        const letter=x.problem==='fib'?'F':'W',cache=new Map(),stack=[],seen=new Set();
        const name=k=>letter+'('+k+')';
        // 独立按先序记录调用和返回。每帧留存两棵树的全部路径，已退出的分支也必须保留。
        const nodes=[];
        const snapshot=active=>nodes.map(node=>({
          tree:node.tree,path:node.path,label:node.label,
          subLabel:[node.badge,node.result===undefined?'':'返回 '+node.result].filter(Boolean).join(' · '),
          colorRole:node===active?'active':node.badge?'highlight':'default'
        }));
        // 根据本次调用的读写时点复制整张表，后续递归不能回填较早的帧。
        let calls=0,memoCalls=0,hits=0;
        const counts=()=>({朴素调用:calls,记忆化调用:memoCalls,缓存命中:hits});
        const columns=range(x.n+1);
        const table=(write,reads=[])=>({
          rowHeaders:['缓存'],colHeaders:columns,
          activeCell:write===undefined?undefined:[0,write],
          sourceCells:reads.map(i=>[0,i]),
          cells:[columns.map(i=>({text:cache.get(i)??'—',state:'default'}))]
        });
        Object.assign(steps[0],{vars:counts(),refs:[name(x.n)],nodes:[],stack:[],table:table(),
          action:'准备求 '+name(x.n)+'，调用栈和缓存均为空。',tone:'info'});
        function visit(k,memo,path=[]){
          const hit=memo&&cache.has(k);
          const node={tree:memo?'memoTree':'naiveTree',path,label:name(k),
            badge:hit?'缓存命中':!memo&&seen.has(k)?'重复计算':''};
          nodes.push(node);
          stack.push(node.label);
          if(memo)memoCalls++;
          else {seen.add(k);calls++;}
          const label=name(k);
          function record(line,action,extra={}){
            const refs=[name(k)];
            if(line===2&&k>1)refs.push(name(k-1),name(k-2));
            const reads=hit?[k]:line===6&&k>1?[k-1,k-2]:[];
            emit(line,counts(),{refs,nodes:snapshot(node),stack:[...stack],action,
              table:table(line===6?k:undefined,reads),tone:hit?'success':'info',...extra});
          }
          if(hit){
            node.result=cache.get(k);
            hits++;
            const word='下标 '+k+' 已有值 '+node.result;
            record(5,label+' 命中缓存，直接返回并剪去子调用。缓存'+word+'，免去重复递归。',
              {word,formula:label+' = 缓存['+k+'] = '+node.result});
          }else{
            if(memo)record(4,'进入 '+label+' 并检查对应缓存。',{formula:'缓存['+k+'] 尚未计算'});
            else {
              const reason=k<=1?'已到基例，无需再拆分。':'要先求 '+name(k-1)+' 和 '+name(k-2)+' 才能相加。';
              record(2,(node.badge?'朴素递归再次计算 ':'朴素递归进入 ')+label+'。'+reason);
            }
            let formula;
            if(k<=1){
              node.result=k||Number(letter==='W');
              formula=label+' = '+node.result+'（基例）';
            }else{
              const left=visit(k-1,memo,[...path,0]),right=visit(k-2,memo,[...path,1]);
              node.result=left+right;
              formula=label+' = '+name(k-1)+' + '+name(k-2)+' = '+left+' + '+right+' = '+node.result;
            }
            if(memo)cache.set(k,node.result);
            const action=memo?'将 '+label+' 的结果 '+node.result+' 写入缓存。':'朴素调用 '+label+' 返回 '+node.result+'。';
            record(memo?6:3,action,{answer:node.result,formula});
          }
          stack.pop();
          return node.result;
        }
        const expected=visit(x.n,false);
        visit(x.n,true);
        const word='均得到 '+expected;
        emit(7,counts(),{word,refs:[],nodes:snapshot(),stack:[],tone:'success',table:table(x.n),
          action:'两种算法'+word+(hits?'，记忆化共剪枝 '+hits+' 次。':'，本次没有重复子问题可剪枝。'),
          formula:'朴素结果 '+expected+' = 记忆化结果 '+cache.get(x.n)});
      }else if(x.grid){
        const b=x.grid.map(r=>r.slice());
        for(const [i,row] of b.entries())for(const [j,v] of row.entries()){
          emit(v===null?4:i+j===0?5:6);
          row[j]=v===null?Infinity:v+(i+j?Math.min(b[i-1]?.[j]??Infinity,row[j-1]??Infinity):0);
        }
        const p=b.at(-1).at(-1);emit(7,{}, {word:p===Infinity?'无法':'代价为 '+p});
      }else{
        let p=Number(x.problem==='stairs'),q=1;
        for(let i=0;i<=x.n;i++){emit(i<2?2:3);if(i<x.n)[p,q]=[q,p+q];}
        emit(7,{}, {word:'结果为 '+p});
      }
      break;
    }
    case 'T44': {
      if(mode==='lis'){
        const ends=[];
        for(let i=0;i<n;i++){
          emit(2);
          for(let j=0;j<i;j++)emit(a[j]<a[i]?4:3);
          let k=ends.findIndex(v=>v>=a[i]);ends[k<0?ends.length:k]=a[i];
        }
        emit(5,{}, {word:'长度为 '+ends.length});
      }else if(mode==='lcs'){
        emit(2);for(const u of x.left)for(const v of x.right)emit(u===v?3:4);
        function longest(l,r){
          if(!l||!r)return 0;
          return l[0]===r[0]?1+longest(l.slice(1),r.slice(1)):Math.max(longest(l.slice(1),r),longest(l,r.slice(1)));
        }
        emit(5,{}, {word:'长度为 '+longest(x.left,x.right)});
      }else{
        const b=typeof x.triangle==='string'?JSON.parse(x.triangle):x.triangle;
        b.at(-1).forEach(()=>emit(2));
        b.slice(0,-1).flat().forEach(()=>emit(3));
        const path=(i,j)=>b[i][j]+(i===b.length-1?0:Math.min(path(i+1,j),path(i+1,j+1)));
        emit(4,{}, {word:'路径和为 '+path(0,0)});
      }
      break;
    }
    case 'T45': {
      const c=x.capacity??x.items.capacity, capacities=range(c+1), groups=[];
      let best=0;
      if(x.nodes){
        function visit(u){
          const children=x.nodes.flatMap(([p],i)=>p===u?[i+1]:[]);
          const weight=u?x.nodes[u-1][1]:0;
          children.forEach(visit);
          emit(2);
          for(const v of children){
            for(const cap of capacities){
              for(let j=x.nodes[v-1][1];j<=cap-weight;j++)emit(3);
              emit(4);
            }
          }
        }
        visit(0);
        for(let mask=0;mask<2**x.nodes.length;mask++){
          const has=i=>i===0||Boolean(mask&(1<<(i-1)));
          const pack=x.nodes.filter((_,i)=>has(i+1));
          if(pack.every(([p])=>has(p))&&sum(pack.map(t=>t[1]))<=c)best=Math.max(best,sum(pack.map(t=>t[2])));
        }
      }else{
        if(x.items)x.items.weights.forEach((w,i)=>groups.push([[w,x.items.values[i]]]));
        if(x.groups)groups.push(...x.groups);
        if(x.stock)for(const [w,v,qty] of x.stock){
          emit(2);let left=qty;
          for(let k=1;left>0;k*=2){
            const m=Math.min(k,left);left-=m;groups.push([[m*w,m*v]]);
          }
        }
        const offset=x.stock?1:0;
        for(const g of groups){
          emit(2+offset);
          for(const cap of mode==='complete'?capacities:[...capacities].reverse()){
            const fits=g.filter(([w])=>w<=cap);
            if(!fits.length)emit(3+offset);else fits.forEach(()=>emit(4+offset));
          }
        }
        function choose(i,left){
          if(i===groups.length)return 0;
          return Math.max(choose(i+1,left),...groups[i].filter(([w])=>w<=left)
            .map(([w,v])=>v+choose(mode==='complete'?i:i+1,left-w)));
        }
        best=choose(0,c);
      }
      emit(x.stock?6:5,{}, {optimum:best,word:'最大价值为 '+best});break;
    }
    case 'T46': {
      const b=[x.firstWeight,...x.piles.slice(1)];
      b.forEach(()=>emit(2));
      for(let len=2;len<=b.length;len++)for(let i=len;i<=b.length;i++){
        emit(3);for(let j=1;j<len;j++){emit(4);emit(5);}
      }
      const fee=p=>p.length<=1?0:sum(p)+Math.min(...p.slice(1).map((_,i)=>fee(p.slice(0,i+1))+fee(p.slice(i+1))));
      emit(6,{}, {word:'最小费用为 '+fee(b)});break;
    }
    case 'T47': {
      function walk(u,parent){
        emit(2,{u});
        const children=x.edges.filter(e=>e.includes(u)).map(([i,j])=>i+j-u).filter(v=>v!==parent);
        children.forEach(v=>walk(v,u));emit(3);
        children.forEach(()=>{emit(4);emit(5);});emit(6);
      }
      walk(x.rootPosition==='last'?x.size-1:0);
      const good=range(2**x.size).filter(m=>x.edges.every(([u,v])=>!((m>>u)&(m>>v)&1)));
      emit(7,{最大选取数:Math.max(...good.map(m=>m.toString(2).replaceAll('0','').length))});break;
    }
    case 'T48': {
      const size=x.costs.length,s=x.startPosition==='last'?size-1:0,ids=range(size);
      emit(2);
      const states=new Set(),ends=new Set();
      let best=Infinity;
      function paths(mask,i,w){
        if(mask===2**size-1){
          ends.add(i);if(x.costs[i][s]!==null)best=Math.min(best,w+x.costs[i][s]);return;
        }
        states.add(mask*size+i);
        for(const j of ids)if(!(mask&(1<<j))&&x.costs[i][j]!==null)paths(mask|(1<<j),j,w+x.costs[i][j]);
      }
      paths(1<<s,s,0);
      for(const state of [...states].sort((u,v)=>u-v)){
        const mask=Math.floor(state/size),i=state%size;
        emit(3);for(const j of ids)emit(mask&(1<<j)||x.costs[i][j]===null?4:5);
      }
      for(let k=0;k<Math.max(1,size-1);k++)emit(6);
      emit(7,{}, {word:best===Infinity?'找不到':'费用为 '+best});break;
    }
    case 'T49': {
      const str=String(x.upper),seen=new Set();
      function digits(i,limit,zero){
        if(i===str.length){emit(3);return;}
        emit(2);
        const key=i+'-'+zero;
        if(!limit&&seen.has(key)){emit(4);return;}
        for(let d=0;d<=(limit?+str[i]:9);d++){
          emit(5);if(!zero&&!d)continue;
          digits(i+1,limit&&d===+str[i],zero&&!d);emit(6);
        }
        if(!limit){seen.add(key);emit(7);}
      }
      digits(0,true,true);
      emit(8,{累计方案数:range(x.upper).filter(i=>!String(i+1).includes('0')).length});break;
    }
    case 'T50': {
      const p=[...x.pattern],s=[...x.text],hits=[];
      function border(j){
        for(let k=j-1;k>0;k--)if(p.slice(0,k).join('')===p.slice(j-k,j).join(''))return k;
        return 0;
      }
      emit(2);
      for(let i=1;i<p.length;i++){
        emit(3);let k=border(i);
        while(k&&p[k]!==p[i]){emit(4);k=border(k);}
        emit(5);
      }
      let j=0;
      for(const [i,ch] of s.entries()){
        emit(6);
        while(j&&ch!==p[j]){j=border(j);emit(7);}
        if(ch===p[j]){j++;emit(8);}else emit(6);
        if(s.slice(i+1-p.length,i+1).join('')===x.pattern&&i+1>=p.length){
          hits.push(i+1-p.length);emit(9);j=border(p.length);
        }
      }
      emit(10,{匹配起点:hits.join('、')||'—'});break;
    }
    case 'T51': {
      const s=[...x.text];
      for(let i=1;i<=s.length;i++){emit(2);emit(3,{k:i});}
      for(let i=0;i<2;i++){emit(4);emit(5);emit(5);}
      const equal=s.slice(x.l1,x.r1+1).join('')===s.slice(x.l2,x.r2+1).join('');
      const digest=(l,r)=>[1000000007n,1000000009n].map(m=>s.slice(l,r+1).reduce(
        (h,ch)=>(h*1114113n+BigInt(ch.codePointAt(0)+1))%m,0n)).join('、');
      emit(6,{'A 的双哈希':digest(x.l1,x.r1),'B 的双哈希':digest(x.l2,x.r2)},
        {word:equal?'相同':x.r1-x.l1===x.r2-x.l2?'不同':'长度'});break;
    }
    case 'T52': {
      const s=[...x.text],b=[null,...s.flatMap(v=>[v,null])];
      let right=0,best=0,center=0;
      for(let i=0;i<b.length;i++){
        emit(i<right?2:3);
        let r=0;
        while(i-r>=1&&i+r+1<b.length&&b[i-r-1]===b[i+r+1]){
          r++;if(i+r>right)emit(4);
        }
        emit(4);
        if(i+r>right){right=i+r;emit(5);}
        if(r>best||r===best&&x.tie==='right'){center=i;best=r;emit(6);}
      }
      emit(7,{最长长度:best,最佳中心:center,最长回文:s.slice((center-best)/2,(center+best)/2).join('')});break;
    }
    case 'T53': {
      const levels=Math.floor(Math.log2(x.parents.length))+1;
      x.parents.forEach(()=>emit(2));
      for(let i=1;i<levels;i++)x.parents.forEach(()=>emit(3));
      const chain=u=>u<0?[]:[u,...chain(x.parents[u])];
      const l=chain(x.u),r=chain(x.v),common=l.find(v=>r.includes(v));
      emit(4);
      for(const bit of Math.abs(l.length-r.length).toString(2))if(bit==='1')emit(5);
      if(common===x.u||common===x.v)emit(6,{LCA:common});
      else{for(let i=0;i<levels;i++)emit(7);emit(8,{LCA:common});}
      break;
    }
    case 'T54': {
      const order=range(x.size),pending=[],num=[],low=[];
      let t=0,count=0;
      function walk(i){
        num[i]=low[i]=++t;pending.push(i);emit(2);
        for(const [u,v] of x.edges)if(u===i){
          if(!num[v]){emit(3);walk(v);low[u]=Math.min(low[u],low[v]);emit(4);}
          else if(pending.includes(v)){low[u]=Math.min(low[u],num[v]);emit(5);}
          else emit(6);
        }
        if(low[i]===num[i]){
          count++;emit(7);do{emit(7);}while(pending.pop()!==i);
        }
        emit(8);
      }
      if(x.start==='last')order.reverse();
      for(const i of order)if(!num[i])walk(i);
      const reach=range(x.size).map(i=>new Set([i]));
      for(const [u,v] of x.edges)reach[u].add(v);
      for(const k of order)for(const set of reach)if(set.has(k))reach[k].forEach(v=>set.add(v));
      const components=reach.map((set,i)=>[...set].filter(j=>reach[j].has(i)).sort().join(','));
      emit(9,{分量数:count},{components});break;
    }
    case 'T55': {
      const match=new Map(),ids=range(x.left);
      function search(i,seen){
        for(const [u,v] of x.edges)if(u===i&&match.get(v)!==u){
          emit(3);if(seen.has(v))continue;emit(4);
          seen.add(v);
          if(!match.has(v))emit(5);
          else{emit(6);if(!search(match.get(v),seen)){emit(7);continue;}}
          match.set(v,i);return true;
        }
        return false;
      }
      if(x.order==='reverse')ids.reverse();
      for(const i of ids){emit(2);emit(search(i,new Set())?8:9);}
      function maximum(i,used){
        if(i===x.left)return 0;
        const choices=x.edges.filter(([u,v])=>u===i&&!used.includes(v));
        return Math.max(maximum(i+1,used),...choices.map(([,v])=>1+maximum(i+1,[...used,v])));
      }
      emit(10,{匹配对数:maximum(0,[])},{matching:x});break;
    }
    default: throw Error('未知演示 '+code);
  }
  return steps;
}
