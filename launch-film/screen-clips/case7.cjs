module.exports = async function hire({p,focus,glide,click,waitForResult}, {hold,point,text,allow,center}) {
  const links=p.locator('a,button').filter({hasText:/Hire for this/i});
  const [,warrantyY]=await point(text(p,/Warranty credit never claimed/i));
  const actions=await links.evaluateAll(list=>list.map(e=>e.getBoundingClientRect().top));
  const match=actions.filter(y=>y>warrantyY && y<warrantyY+65);
  if(match.length!==1) throw Error('No unique warranty action');
  const hire=links.nth(actions.indexOf(match[0]));
  const [x,y]=await point(hire);
  focus('Parts coordinator / Warranty claims assistant / Renewals assistant',[x+230,y-60],1.56);
  await glide([x+380,y-141],665); await hold(905);
  await glide([x+285,y+80],800); await hold(700);
  focus('Warranty credit / Hire for this',[x+205,y-30],1.87);
  await glide([x+110,y-4],630); await hold(750);
  await click(hire,allow[7][1]);
  const doc=text(p,allow[7][2]);
  await waitForResult(doc);
  const [u,v]=await point(doc);
  focus('Warranty claims assistant / Warranty claims to file now',[u+210,v],1.76);
  await glide([u+243,v+76],830); await hold(1100);
  const table=p.locator('table:visible,[role=table]:visible').last();
  if(!await table.count()) {
    const link=p.locator('a,button').filter({hasText:/^Warranty claims to file now$/i});
    if(await link.count()!==1) return;
    await click(link,allow[7][2]);
    await table.waitFor({timeout:4500}).catch(()=>{});
  }
  if(!await table.count()) return;
  await center(table);
  const [cx,cy]=await point(table,.5,.15);
  focus('Warranty claims to file now / table',[cx,Math.max(160,Math.min(880,cy))],1.7);
  await glide([Math.min(1820,cx+110),Math.max(100,Math.min(951,cy+40))],830); await hold(1120);
  const draft=text(p,/drafted claim|draft claim|claim draft|Dear |Bonjour/i);
  if(await draft.count()) {
    await center(draft);
    const [dx,dy]=await point(draft);
    focus('Draft claim',[cx,dy],1.65);
    await glide([dx+95,dy+20],690); await hold(500);
  }
};
