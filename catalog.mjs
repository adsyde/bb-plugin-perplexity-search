import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const file=join(process.env.LOCALAPPDATA,'BB-Search','catalog.json');
const planFile=join(process.env.LOCALAPPDATA,'BB-Search','plan.json');
export async function checkPlan(context){
  const tab=await context.newPage();
  let plan=null;
  try{
    await tab.goto('https://www.perplexity.ai/account/details',{waitUntil:'domcontentloaded',timeout:15000});
    const badges=tab.locator('section:visible').filter({hasText:/subscription|подписк/i}).locator('span:visible').filter({hasText:/^(?:Perplexity )?(?:Pro|Max|Free|Enterprise(?: Pro| Max)?|Education Pro)$/i});
    await badges.first().waitFor({timeout:6500});
    await tab.getByText(/manage.{0,20}subscription|управлен.{0,20}подписк/i).first().waitFor({timeout:4000});
    if(new URL(tab.url()).origin==='https://www.perplexity.ai'){
      const current=await badges.evaluateAll(nodes=>nodes.filter(n=>{
        const section=n.closest('section');
        return !n.closest('button,a') && section && /manage.{0,20}subscription|управлен.{0,20}подписк/i.test(section.textContent)
          && !/upgrade|перейти на/i.test(n.parentElement.innerText);
      }).map(n=>n.innerText));
      const unique=new Set(current.map(x=>x.trim().replace(/^Perplexity /i,'')));
      if(unique.size===1)plan=[...unique][0];
    }
  }catch(e){if(process.env.BB_SEARCH_DEBUG)console.error(e.name,new URL(tab.url()).pathname)}finally{await tab.close()}
  writeFileSync(planFile,JSON.stringify({plan,checked:Date.now()}));
  return plan??'не определён';
}
export function parse(rows){
  const list=[];
  for(const row of rows){
    const lines=row.text.split(/\n/).map(s=>s.trim()).filter(Boolean);
    const title=lines[0]?.replace(/\s+(Max|Pro|New)$/i,'').trim();
    if(!title || title.length>90 || /@|https?:|^(model|модель|upgrade|thinking)$/i.test(title)) continue;
    const tags=lines.filter(s=>/^(Max|Pro|New|Thinking)$/i.test(s));
    const suffix=lines[0].slice(title.length).trim();
    if(suffix)tags.push(suffix);
    const id=/^(Best|Лучшая)$/i.test(title)?'search':'m-'+Buffer.from(title).toString('base64url');
    if(!list.some(m=>m.modelId===id))list.push({modelId:id,name:[title,...tags].join(' · '),title,locked:!!row.locked,index:row.index});
  }
  return list;
}
export function cached(){
  try{return JSON.parse(readFileSync(file,'utf8')).filter(x=>x.title)}catch{return []}
}
export function available(){
  const models=cached().filter(m=>!m.locked).map(({name,modelId})=>({name,modelId}));
  return models.length?models:[{modelId:'search',name:'Search · Best'}];
}
export async function menu(page,choose){
  const label=m=>new RegExp('^'+m.title.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:\\s*(?:Thinking|New))?$','i');
  const trigger=page.locator('button:visible').filter({hasText:/^(Model|Модель|Best|Лучшая)$/i})
    .or(page.locator('button[aria-label*="model" i]:visible,button[aria-label*="модель" i]:visible'));
  let opener=trigger.first();
  if(!await opener.count())opener=page.getByRole('button',{name:cached().map(label).reduce((a,b)=>new RegExp(a.source+'|'+b.source,'i'),/^Model$/i)}).first();
  await opener.click({timeout:5000});
  const items=page.locator('[role="menuitem"]:visible,[role="menuitemradio"]:visible,[role="option"]:visible');
  await items.first().waitFor({timeout:5000});
  const list=parse(await items.evaluateAll(nodes=>nodes.map((e,index)=>({
    index,text:e.innerText,locked:e.matches(':disabled,[aria-disabled=true],[data-disabled]:not([data-disabled=false])')||
      !!e.querySelector('[data-icon*="lock" i],[aria-label*="locked" i]') ||
      Array.from(e.querySelectorAll('use')).some(s=>/lock/i.test(s.href.baseVal.split('#').pop()))
  }))));
  if(!list.some(m=>m.modelId==='search')||list.length<2)throw Error('Не удалось распознать меню моделей');
  writeFileSync(file,JSON.stringify(list));
  if(!choose){await page.keyboard.press('Escape');return list}
  const m=list.find(x=>x.modelId===choose);
  if(!m||m.locked)throw Error('Модель недоступна');
  await items.nth(m.index).click({timeout:4000});
  await items.first().waitFor({state:'hidden',timeout:4000});
  if(choose!=='search')await page.getByRole('button',{name:label(m)}).first().waitFor({state:'visible',timeout:3500});
  return list;
}
