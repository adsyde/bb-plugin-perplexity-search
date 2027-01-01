import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const file=join(process.env.LOCALAPPDATA,'BB-Search','catalog.json');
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
  const models=cached().map(({name,modelId,locked})=>({name:locked?name+' · недоступна':name,modelId}));
  return models.length?models:[{modelId:'search',name:'Search · Best'}];
}
export async function menu(page,choose){
  const trigger=page.locator('button:visible').filter({hasText:/^(Model|Модель|Best|Лучшая)$/i})
    .or(page.locator('button[aria-label*="model" i]:visible,button[aria-label*="модель" i]:visible'));
  let opener=trigger.first();
  if(!await opener.count()){
    for(const m of cached()){
      const btn=page.getByRole('button',{name:m.title,exact:true});
      if(await btn.count()===1){opener=btn;break}
    }
  }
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
  if(choose!=='search' && !(await opener.textContent({timeout:2000}).catch(()=>''))?.includes(m.title)
    && !await page.getByRole('button',{name:m.title,exact:true}).isVisible())throw Error('Выбор модели не подтверждён');
  return list;
}
