import { chromium } from 'playwright-core';
import { createInterface } from 'node:readline';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import {available,menu,cached,checkPlan} from './catalog.mjs';
let selected='search';
const root = join(process.env.LOCALAPPDATA, 'BB-Search');
const send = obj => console.log(JSON.stringify({jsonrpc:'2.0', ...obj}));
let context, page, busy=false, cancelled=false, timer;
const open = headless => chromium.launchPersistentContext(join(root,'profile'), {
  executablePath:join(root,'browser','brave.exe'), headless, chromiumSandbox:true,
  args:['--no-first-run','--no-default-browser-check']
});
async function close(){
  clearTimeout(timer);
  const old=context; context=page=undefined;
  await old?.close();
}
async function ask(text){
  clearTimeout(timer);
  context ??= await open(true);
  if(text==='/plan')return 'Perplexity Search · '+await checkPlan(context);
  if(!page){
    page=await context.newPage();
    await page.goto('https://www.perplexity.ai/', {waitUntil:'domcontentloaded'});
  }
  const button = name => page.getByRole('button',{name,exact:true}).first();
  const search=button(/^(Search|Поиск)$/i);
  await search.waitFor({timeout:12000});
  if(await button(/^(Sign in|Log in|Войти)$/i).isVisible()) throw Error('Sign in via /login first');
  if(!/\/search\//.test(page.url())) await search.click();
  if(text==='/models'||text==='/refresh'){
    const list=await menu(page);
    return 'Perplexity Search · '+await checkPlan(context)+'\n'+list.map(m=>m.name).join('\n')+'\nОбновите список моделей BB.';
  }
  await menu(page,selected);
  const input=page.locator('[contenteditable="true"][role="textbox"]:visible,textarea:visible');
  await input.waitFor({timeout:5000});
  if(new URL(page.url()).origin!=='https://www.perplexity.ai' || /\/computer/.test(page.url()) || cancelled)
    throw Error('Search unavailable');
  const answers=page.locator('.prose:visible');
  const previous=await answers.allInnerTexts();
  await input.fill(text);
  await input.press('Enter');
  let last='', stable=0;
  for(let i=0;i<180 && !cancelled;i++){
    await page.waitForTimeout(1000);
    const current=(await answers.allInnerTexts()).at(-1);
    if(!current || previous.includes(current) || await button(/^(Stop|Stop generating|Остановить)$/i).isVisible()) continue;
    stable=current===last ? stable+1 : 0; last=current;
    if(stable>=4) return current;
  }
  throw Error('No complete Search response detected');
}
async function handle({method,id,params:p}){
  if(method==='session/cancel'){cancelled=true; await close(); return;}
  if(id===undefined)return;
  let result={};
  if(method==='initialize') result={protocolVersion:1,agentCapabilities:{},agentInfo:{name:'perplexity-search',version:'0.1.0'}};
  else if(method==='session/new'){
    if(busy) throw Error('Busy');
    await close();
    const models=available();
    selected=models.find(m=>m.modelId==='search')?.modelId??models[0].modelId;
    result={sessionId:randomUUID(),models:{currentModelId:selected,availableModels:models}};
  }else if(method==='session/set_model'){
    if(busy||p.modelId?.startsWith('locked-')||!available().some(m=>m.modelId===p.modelId)||cached().some(m=>m.modelId===p.modelId&&m.locked))
      return send({id,error:{code:-32602,message:'Model unavailable on this plan'}});
    selected=p.modelId;
  } else if(method==='session/prompt'){
    if(busy) throw Error('Busy');
    busy=true; cancelled=false;
    let reply;
    try{
      const text=p.prompt.filter(x=>x.type==='text').map(x=>x.text).join('\n').trim();
      if(text==='/login'){
        await close(); context=await open(false);
        await context.pages()[0].goto('https://www.perplexity.ai/',{waitUntil:'domcontentloaded'});
        const login=context;
        login.once('close',async()=>{
          if(context!==login)return;
          context=page=undefined;
          busy=true;
          try{await ask('/refresh')}catch{}finally{await close();busy=false}
        });
        reply='Войдите на сайте Perplexity, выберите Search и закройте окно Brave.';
      }else{
        if(!text||(/^\//.test(text)&&!['/refresh','/models','/plan'].includes(text)))throw Error('Text only');
        reply=await ask(text);
        timer=setTimeout(close,300000);
      }
    }catch(e){
      if(process.env.BB_SEARCH_DEBUG)console.error(e.message.split('\n')[0].slice(0,180),e.stack.split('\n').find(s=>s.includes('.mjs:')));
      await close();reply='Search unavailable. Close other Search windows and use /login. '+e.name;
    }
    finally{busy=false;}
    if(!cancelled)send({method:'session/update',params:{sessionId:p.sessionId,update:{sessionUpdate:'agent_message_chunk',content:{type:'text',text:reply}}}});
    result={stopReason:cancelled?'cancelled':'end_turn'};
  }else if(method!=='session/set_model'||p.modelId!=='search')return send({id,error:{code:-32601,message:'Unsupported method'}});
  send({id,result});
}
const lines=createInterface({input:process.stdin});
lines.on('line',line=>{try{const m=JSON.parse(line);handle(m).catch(()=>send({id:m.id,error:{code:-32603,message:'Search unavailable'}}))}catch{}});
lines.on('close',close);
