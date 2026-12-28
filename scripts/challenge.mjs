import {loadSandbox} from './lib/sandbox-loader.mjs';
import routes from './lib/routes.json' with {type:'json'};
import original from './lib/original-steps.json' with {type:'json'};
import {groups,auditGroup} from './lib/audit-frames.mjs';

export function challenge(data,r,g,tape,type,index) {
  const frames=[...tape.frames];
  const f=frames[index]={...frames[index]};
  const options={};
  switch(type){
    case 'omit': frames.length=0;break;
    case 'distance': f.explanation=f.explanation.replace('A=0','A=999');break;
    case 'state': f.auxState=structuredClone(f.auxState);f.auxState.variables.find(v=>v.name==='dist[A]').value='999';break;
    case 'line': f.activePseudoLines=[f.activePseudoLines[0]===1?2:1];break;
    case 'skip': options.skip=index;break;
    case 'branch': options.skipDecision=true;break;
    case 'repeat': options.repeat=index;break;
    case 'delete':
      frames.splice(index,1);
      for(let i=index;i<frames.length;i++)frames[i]={...frames[i],stepIndex:i};
      break;
    case 'replace':frames[index]={...frames[index+1],stepIndex:index};break;
    case 'swap':f.explanation=frames[index+1].explanation;break;
    case 'generic': f.explanation='观察当前状态并进行下一步操作。';break;
    case 'end': frames[frames.length-1]={...frames.at(-1),explanation:'得到最终答案 999'};break;
    case 'short': options.mapping=original.short[g.key].slice(1);break;
    case 'merge': options.mapping=structuredClone(original.short[g.key]);options.mapping[0][1]++;break;
    default: throw Error('未知变异 '+type);
  }
  return auditGroup(r,g,{...tape,frames},options);
}

if(import.meta.main) {
  const [mode,type]=process.argv.slice(2);
  const r=routes.find(r=>r.mode===mode&&['T30','T43'].includes(r.code));
  const g=groups(r).find(g=>mode==='memo'?g.key.endsWith('/memo-stairs'):g.key.endsWith('/custom-01'));
  const data=loadSandbox();
  const tape=data.algoBuilders.get(r.id)(structuredClone(g.input),{submode:mode,maxSteps:2000});
  const i=g.decision?.[0]??2;
  auditGroup(r,g,tape);
  try{challenge(data,r,g,tape,type,i);}
  catch(e){console.error(e.message);process.exitCode=1;}
}
