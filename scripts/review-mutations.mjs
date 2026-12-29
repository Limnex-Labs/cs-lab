// 隔离进程内改动一处输入或跳过一条调用，复用 strict CLI，不写回仓库。
import {registerHooks} from 'node:module';

const type=process.argv[2];
const lessons={cost:'O(1) O(n) 额外',start:'[1] 删下标 0',meaning:'弹出栈顶'};
const actions={
  'reverse-missing':'delete row.actions.reverse.meaning;',
  'reverse-wrong':'row.actions.reverse.meaning=row.meaning;'
};
const frames={
  action:'f.explanation=f.explanation.replace("朴素递归进入","缓存命中，直接返回");',
  cache:'f.stageState.table.cells[0][2].text=999;',
  'skip-action':'f.skipAction=true;',
  child:'f.explanation=f.explanation.replace("W(3)","W(999)");',
  root:'f.stageState.naiveTree.label="W(999)";',
  body:'f.explanation=f.explanation.replace("W(4)","W(999)");',
  node:'f.stageState.naiveTree.children[0].label="W(999)";'
};
const calls={
  'skip-cache':'cacheFacts(f.stageState.table,expect.table,fields);',
  active:"equal(f.activePseudoLines,[expect.line],'活动行',fields);",
  ordinal:"equal(f.occurrence,ordinal,'动作次序',fields);",
  textFacts:'textFacts(f,frames[i-1],expect,expected[i+1],tape.pseudoCode,fields);',stateFacts:'stateFacts(f,expect,fields);'};
const meta=Object.hasOwn(lessons,type)||Object.hasOwn(actions,type);
const target=new URL(meta?'./lib/audit-lessons.mjs':'./lib/audit-frames.mjs',import.meta.url).href;
const index=['cache','skip-cache'].includes(type)?42:2;
const at='key==="T43/memo/memo-stairs"&&i==='+index;
let mark,replacement;
if(Object.hasOwn(actions,type)){
  mark='require(row.result===result,';
  replacement='if(key==="T22/opposite")'+actions[type]+'\n'+mark;
}else if(meta){
  mark='require(row.result===result,';
  replacement='if(key==="T01/default")row.'+type+'='+JSON.stringify(lessons[type])+';\n'+mark;
}else if(Object.hasOwn(frames,type)){
  mark="equal(f.stepIndex,i,'stepIndex',fields);";
  replacement=mark+'\nif('+at+')'+frames[type];
}else if(Object.hasOwn(calls,type)){
  mark=calls[type];
  replacement='if(!('+at+'))'+mark;
}else throw Error('未知负例 '+type);

let applied=false;
registerHooks({
  load(url,context,next){
    const loaded=next(url,context);
    if(url!==target)return loaded;
    let source=loaded.source.toString();
    if(type==='skip-action'){
      const assertion="equal(body,expect.action,'动作语义',fields);";
      if(source.split(assertion).length!==2)throw Error('动作断言不唯一');
      source=source.replace(assertion,'if(!frame.skipAction)'+assertion);
    }
    if(source.split(mark).length!==2)throw Error('变异目标不唯一 '+mark);
    applied=true;
    return {...loaded,source:source.replace(mark,replacement)};
  }
});
const {runCli}=await import('./verify-all.mjs');
await runCli(['--strict','--only='+(meta?'meta':'frames')]);
if(!applied){
  console.error('未执行变异 '+type);
  process.exitCode=2;
}
