// 以 JSON Lines 输出逐课证据和原步到新步的一一映射，供独立复核。
// node scripts/teaching-report.mjs --short 只列基线短帧，省略参数则输出全部记录。
import {loadSandbox} from './lib/sandbox-loader.mjs';
import {auditLessons} from './lib/audit-lessons.mjs';
import {auditFrames} from './lib/audit-frames.mjs';

const data=loadSandbox(),errors=[];
const compact=process.argv.includes('--short');
const output=row=>console.log(JSON.stringify(row));
try {
  auditLessons(data,errors,facts=>{if(!compact)output({type:'lesson',...facts});});
  auditFrames(data,undefined,errors,(g,{checked,short,branch})=>{
    const old=new Map(short.map(row=>[row.index,row.old]));
    if(!compact)output({type:g.custom?'custom':'preset',key:g.key,input:g.input,branch});
    for(const record of checked){
      if(compact&&!old.has(record.index))continue;
      const {key,index,line,ordinal,vars,text,fields}=record;
      output({type:'step',key,original:g.custom?undefined:index,index,line,ordinal,old:old.get(index),
        previous:checked[index-1]?.vars,vars,text,fields,verified:true});
    }
  });
} catch(e) { errors.push(e.message); }
if(errors.length){ console.error(errors.join('\n'));process.exitCode=1; }
