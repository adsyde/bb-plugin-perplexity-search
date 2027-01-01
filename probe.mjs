import {spawn} from 'node:child_process';
const child=spawn(process.execPath,['search.mjs'],{cwd:process.env.LOCALAPPDATA+'/BB-Search',env:{...process.env,BB_SEARCH_DEBUG:'1'},stdio:['pipe','pipe','inherit']});
child.stdout.on('data',b=>{console.log(b.toString().slice(0,850));if(b.toString().includes('stopReason'))child.stdin.end()});
child.stdin.write(JSON.stringify({id:1,method:'session/prompt',params:{sessionId:'test',prompt:[{type:'text',text:'/refresh'}]}})+'\n');
