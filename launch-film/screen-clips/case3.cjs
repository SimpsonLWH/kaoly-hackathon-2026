module.exports = async function quote({p,focus,glide,click,waitForResult}, {hold,point,text,center,allow}) {
  const approve=p.getByRole('button',{name:allow[3][1],exact:true});
  const table=p.locator('table').filter({hasText:/labour/i}).first();
  const reading=text(p,/Internal question|Draft, awaiting review/i);
  const [tx,ty]=await point(table);
  focus('Quote / Line / Qty / Unit',[tx,ty],1.4);
  await glide([tx+405,ty-80],650);
  await center(reading);
  const [,ry]=await point(reading);
  focus('Tom / Internal question / walk-in cold room',[tx,ry+50],1.81);
  await glide([tx+311,ry+116],760); await hold(1850);
  await center(table);
  const [x,y]=await point(table);
  focus('Travel / Labour / Unit / Source',[x,y],1.73);
  await glide([x+77,y-49],690); await hold(630);
  await glide([x+78,y+65],750); await hold(1040);
  const [ax,ay]=await point(approve);
  focus('Quote / excl. VAT',[ax-60,ay-60],1.9);
  await glide([ax+44,ay-47],720); await hold(1220);
  focus('Approval / Approve the quote',[ax,ay+40],1.77);
  await hold(650);
  await click(approve,allow[3][1]);
  const done=text(p,/Quote approved\. No email was sent|You approved a quote/i);
  await waitForResult(done);
  const sent=text(p,/Approval: approved|Quote approved\. When/i);
  const [,sy]=await point(sent);
  focus('Quote / sent / Approval: approved',[x,sy+50],1.65);
  await glide([x+390,sy+65],740); await hold(900);
  const note=text(p,/Quote approved\. No email was sent/i);
  if(await note.count()) {
    await center(note);
    const [,dy]=await point(note);
    focus('Quote approved. No email was sent',[x-70,dy-70],1.9);
    await glide([x-3,dy+12],770); await hold(640);
  } else {
    focus('Approval: approved / You approved a quote',[x,sy+270],1.35);
    await hold(1000);
  }
};
