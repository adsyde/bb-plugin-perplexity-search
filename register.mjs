import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
const root=join(process.env.LOCALAPPDATA,'BB-Search');
const run=(...args)=>execFileSync(process.execPath,[process.argv[2],'plugin','config','provider-acp',...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']});
try{
  const read=()=>JSON.parse(JSON.parse(run('--json')).values.customAgents||'[]');
  const agents=read();
  const id='perplexity-search';
  const old=agents.find(x=>x.id===id);
  if(old && old.command.replaceAll('/','\\').toLowerCase()!==process.execPath.toLowerCase())throw Error();
  const agent={id,displayName:'Perplexity Search',command:process.execPath,args:[join(root,'search.mjs'),'--catalog-v3']};
  if(old)Object.assign(old,agent);else agents.push(agent);
  run('set','customAgents',JSON.stringify(agents));
  if(!read().some(x=>x.id===id))throw Error();
}catch{console.error('Cannot safely register Search. Check BB custom ACP settings.');process.exitCode=1}
