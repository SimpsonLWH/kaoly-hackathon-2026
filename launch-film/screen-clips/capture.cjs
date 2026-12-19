const { chromium } = require('/Users/lewissimpson/planfast-today/node_modules/playwright');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const path = require('node:path');
const { setTimeout: hold } = require('node:timers/promises');
const quote = require('./case3.cjs');
const hire = require('./case7.cjs');

const root = __dirname;
const work = path.join(root, '.work');
const executablePath = '/Users/lewissimpson/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const origin = 'https://kaoly-brevane.vercel.app';
const titles = ['', 'team-overview', 'org-gaps', 'tom-quote', 'email', 'billing', 'dispatch', 'hire', 'dead-quotes', 'contradictions'];
const routes = ['', '/', '/team/org', '/home', '/home', '/team/employee/emp_billing_01', '/team/employee/emp_dispatch_01', '/home', '/quotes/waiting', '/wiki/contradictions'];
const prompts = {
  3: 'Our walk-in cold room is leaking water on the floor',
  5: 'How much do restaurant chains owe us?',
  6: 'Who is free Thursday morning in Lyon?',
  7: "What's slowing us down?"
};
const viewport = {width:1920, height:1080};
const launch = () => chromium.launch({executablePath});
const text = (p, s) => p.getByText(s, {exact:typeof s === 'string'}).first();
const emailTitle = 'Ice machine: no ice production';
const allow = {
  3:['textarea','Approve the quote'], 4:[emailTitle,'Open the quote PDF'],
  5:['textarea'], 6:['textarea'], 7:['textarea','Hire for this','Warranty claims to file now'],
  8:['Let Tom work this one'], 9:["I'm sure we bill everything we do."]
};
async function point(loc, fx=.5, fy=.5) {
  await loc.waitFor({state:'visible'});
  const b = await loc.boundingBox();
  return [b.x+b.width*fx, b.y+b.height*fy];
}
async function ready(p) {
  await p.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].filter(i => i.getBoundingClientRect().top < innerHeight)
      .map(i => i.decode().catch(() => {})));
  });
  await hold(650);
}
async function center(loc) {
  await loc.evaluate(e=>e.scrollIntoView({behavior:'smooth',block:'center',inline:'nearest'}));
  await hold(820);
}

// Record untransformed Chromium frames. Keep the real presentation clock so a
// camera move never changes how fast the app responds, types or scrolls.
async function shoot(browser, id, flow) {
  const ctx = await browser.newContext({viewport});
  const p = await ctx.newPage();
  p.setDefaultTimeout(15000);
  const dir = fs.mkdtempSync(path.join(work, `${id}-`));
  const take = {id, file:`clip-0${id}-${titles[id]}.mp4`, startURL:origin+routes[id],
    typedText:prompts[id] || '', frames:[], moves:[], zooms:[], clicks:[], cuts:[]};
  const cdp = await ctx.newCDPSession(p);
  const now = () => Date.now()-take.start;
  let pos = [1070,660];
  async function start(target) {
    await target.waitFor({state:'visible',timeout:30000});
    await ready(p);
    await p.mouse.move(...pos);
    take.pointer = pos;
    cdp.on('Page.screencastFrame', ({data,metadata,sessionId}) => {
      cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
      const t = Math.round(metadata.timestamp*1000);
      fs.writeFileSync(path.join(dir,`${take.frames.length}.png`), Buffer.from(data,'base64'));
      take.frames.push(t);
    });
    await cdp.send('Page.startScreencast',{format:'png',everyNthFrame:1});
    for(let i=0;i<100 && !take.frames.length;i++) await hold(30);
    assert(take.frames.length && Math.abs(Date.now()-take.frames[0])<4000, 'frame clock');
    take.start = Date.now();
    await hold(900);
  }
  function focus(target, [x,y], scale) {
    assert(x>=0 && x<1920 && y>=0 && y<1080 && scale>=1.35 && scale<=1.9, `${target} offscreen: ${x},${y}`);
    take.zooms.push({at:now(), target, x,y,scale});
  }
  async function glide(to, ms=680) {
    const from=pos, at=now();
    take.moves.push({at,from,to,ms});
    while(now()-at < ms) {
      const t = Math.min(1,(now()-at)/ms), u=t*t*(3-2*t);
      await p.mouse.move(...from.map((v,i)=>v+(to[i]-v)*u));
      await hold(13);
    }
    await p.mouse.move(...to);
    pos=to;
  }
  async function click(loc, label, fx=.5, fy=.5) {
    assert.equal(allow[id]?.[take.clicks.length], label);
    const to=await point(loc,fx,fy);
    await glide(to);
    await hold(160);
    const actual=await loc.evaluate((e,[x,y])=>{
      const hit=document.elementFromPoint(x,y);
      if(!hit || !e.contains(hit) || hit.closest('button,a,textarea')!==e) return null;
      return e.tagName==='TEXTAREA' ? 'textarea' : e.innerText.trim();
    },to);
    assert(actual && ([emailTitle,allow[9][0]].includes(label) ? actual.includes(label) : actual===label),
      `Unexpected click target: ${actual}`);
    take.clicks.push({at:now(),label});
    console.log(id,'click',label);
    await p.mouse.down(); await hold(78); await p.mouse.up();
  }
  async function ask() {
    const field = p.locator('textarea:visible');
    if(routes[id]==='/home') await text(p,/Ice machine: no ice production/).waitFor();
    await start(field);
    const [x,y]=await point(field,.44,.5);
    focus('textarea',[x,y],id===3 || id===7 ? 1.65 : 1.56);
    await click(field,'textarea',.18,.32);
    await glide([x+260,y+42],420);
    for(const ch of prompts[id]) {
      await p.keyboard.type(ch);
      await hold((id===3?92:76)+(ch===' '?47:ch.charCodeAt(0)%27));
    }
    assert.equal(await field.inputValue(),prompts[id]);
    await hold(370);
    await p.keyboard.press('Enter');
  }
  async function waitForResult(loc, keep=1100) {
    const before=now();
    await loc.waitFor({state:'visible',timeout:65000});
    await ready(p);
    if(now()-before>3000) take.cuts.push([before+keep,now()-380]);
  }
  try {
    await p.goto(take.startURL,{waitUntil:'domcontentloaded',timeout:45000});
    await flow({p,start,focus,glide,take,now,id,ask,click,waitForResult,dir,cdp});
    const required=id===7 ? 2 : (allow[id]||[]).length;
    assert(take.clicks.length>=required);
    await hold(1550);
    take.end=now();
    await cdp.send('Page.stopScreencast');
    fs.writeFileSync(path.join(dir,'take.json'),JSON.stringify(take,null,2));
    console.log('Recorded',dir,take.end,take.frames.length);
    return dir;
  } catch(e) {
    take.end=now();
    fs.writeFileSync(path.join(dir,'partial.json'),JSON.stringify(take));
    await p.screenshot({path:path.join(dir,'failure.png')}).catch(()=>{});
    console.error(dir,(await p.locator('body').innerText().catch(()=>'' )).slice(-1600));
    throw e;
  } finally { await ctx.close(); }
}

async function overview({p,start,focus,glide}) {
  const cards = ['Tom','Billing chaser','Dispatch','Parts coordinator'].map(s=>
    p.locator('button').filter({hasText:new RegExp('^'+s)}).first());
  await text(p,/across all visitors/i).waitFor();
  await start(cards[3]);
  const [a,b,c,d] = await Promise.all(cards.map(x=>point(x,.69,.68)));
  focus('Tom / Billing chaser / Dispatch / Parts coordinator',[(a[0]+d[0])/2-60,a[1]-30],1.86);
  await glide(a,850); await hold(520);
  await glide(b,790); await hold(490);
  await glide(d,620); await hold(450);
  await glide(c,810); await hold(500);
  const strip = await point(text(p,/across all visitors/i));
  const q = await point(text(p,'Quotes approved'));
  const m = await point(text(p,'Missed invoices found'));
  focus('ACROSS ALL VISITORS / Quotes approved / Missed invoices found',[strip[0]+125,strip[1]],1.9);
  await glide([q[0]+18,q[1]+51],820); await hold(400);
  await glide([m[0]+35,m[1]+49],720);
}
async function org({p,start,focus,glide}) {
  const count=text(p,/150 people/);
  const gaps=p.locator('button').filter({hasText:/Gap found:/i});
  await gaps.nth(2).waitFor();
  await start(count);
  const [billing,dispatch,tom]=await Promise.all(['Billing chaser','Dispatch','Tom'].map(s=>point(text(p,s))));
  const [parts,warranty,renewals]=await Promise.all(['parts','warranty','renewals'].map(s=>
    point(gaps.filter({hasText:new RegExp(`Gap found: ${s}`,'i')}))));
  const [x,y]=await point(count,.22);
  focus('150 people',[x+135,y],1.75);
  await glide([x,y+22],850); await hold(1050);
  focus('Billing chaser / Julien + Dispatch / Sebastien',[dispatch[0]-35,dispatch[1]-85],1.82);
  await glide([billing[0]+42,billing[1]+35],810); await hold(550);
  await glide([dispatch[0]+32,dispatch[1]+32]); await hold(450);
  focus('Tom / Rachid Masson',[tom[0]-120,tom[1]],1.68);
  await glide([tom[0]+65,tom[1]+39],970); await hold(650);
  focus('Gap found: renewals / warranty claims / parts',[warranty[0],warranty[1]-115],1.83);
  await glide([renewals[0]+30,renewals[1]+1],550); await hold(340);
  await glide([parts[0]+20,parts[1]+4],800); await hold(360);
  await glide([warranty[0]+65,warranty[1]+2],660);
}

async function contradiction({p,start,focus,glide,click,waitForResult}) {
  const claim=p.locator('button').filter({hasText:allow[9][0]});
  await claim.waitFor(); await hold(1250); await start(claim);
  focus(allow[9][0],await point(claim),1.6);
  await glide(await point(claim,.29,.67),800); await hold(700);
  await click(claim,allow[9][0],.91,.89);
  await waitForResult(text(p,/About 480 Paris visits|some completed work never reaches/i));
  focus('Are we billing everything? / Verdict',await point(text(p,/some completed work never reaches/i)),1.8);
  await glide([1030,362],630); await hold(1250);
  await p.goBack({waitUntil:'domcontentloaded'});
  await waitForResult(claim);
  focus('Everything billed / visits with no invoice / excl. VAT',await point(claim,.53,.45),1.9);
  await glide(await point(claim,.80,.70),820); await hold(990);
}

async function employee({p,id,ask,focus,glide,waitForResult}) {
  await ask();
  const answer=text(p,id===5 ? /\d+\s+overdue invoices/i : /technicians free/i);
  await waitForResult(answer);
  const [x,y]=await point(answer,.35,.5);
  console.log(id,await p.locator('body').innerText(),x,y);
  const b=await answer.boundingBox();
  const top=b.y+Math.min(26,b.height/2);
  focus(id===5?'overdue invoices':'technicians free',[Math.max(530,x),top+55],1.85);
  await glide([Math.min(900,b.x+435),top+22],820); await hold(id===5?1300:1150);
  if(id===5) {
    focus('top customers',[Math.max(510,x),Math.min(900,top+165)],1.9);
    await glide([b.x+386,Math.min(950,top+147)],660);
    await hold(580);
  }
}
async function waiting({p,start,focus,glide,click,waitForResult}) {
  const counter=text(p,/quotes were drafted and never sent/i);
  const price=text(p,/\b8,242\.09\b/);
  const row=p.locator('tr').filter({has:price});
  const button=row.getByRole('button',{name:allow[8][0],exact:true});
  await start(button);
  const [x,y]=await point(counter,.35);
  focus('quotes were drafted and never sent / face value',[x,y],1.72);
  await glide([x+75,y+26],920); await hold(1570);
  const [u,v]=await point(price);
  focus('8,242.09 / Let Tom work this one',[u-140,v],1.53);
  await glide([u+15,v+18],870); await hold(1070);
  await click(button,allow[8][0]);
  const next=text(p,/Send this \d+-day-old quote|It has waited \d+ days/i);
  await waitForResult(next,500);
  await center(next);
  const [cx,cy]=await point(next);
  focus(await next.innerText(),[cx,cy+80],1.85);
  await glide([cx+305,cy+56],820);
  await hold(1400);
  if(/It has waited/i.test(await next.innerText())) {
    const quote=text(p,/ready for your OK|ready for review/i);
    const [,qy]=await point(quote);
    focus('Quote / ready for your OK / excl. VAT',[cx,qy-185],1.42);
    await glide([cx+410,qy-54],720); await hold(600);
  }
}

async function email({p,start,focus,glide,click,waitForResult,take,now,cdp,dir}) {
  const recent=p.locator('button').filter({hasText:emailTitle});
  await start(recent);
  focus('Recents / '+emailTitle,await point(recent),1.55);
  await click(recent,emailTitle);
  const first=text(p,/Our ice machine in the bar/i);
  const sent=text(p,/Sent by email/i);
  const pdf=p.getByRole('link',{name:'Open the quote PDF',exact:true});
  const opened=now();
  await waitForResult(sent);
  await first.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  await hold(240);
  // The case opens scrolled to the end. Start at the incoming message.
  if(!take.cuts.length && now()-opened>460) take.cuts.push([opened+145,now()-80]);
  const [x,y]=await point(first);
  focus('Customer / email to Tom',[x,y+70],1.75);
  await glide([x+135,y+35],940); await hold(1020);
  await center(sent);
  const [u,v]=await point(sent);
  focus('Tom to Customer / Sent by email',[Math.max(u,1100),v+40],1.85);
  await glide([u+200,v+125],690); await hold(1380);
  const link=await pdf.getAttribute('href');
  const url=new URL(link,p.url());
  assert(url.origin===origin && url.pathname.endsWith('/pdf'));
  const download=new Promise(resolve=>{
    p.once('download',resolve);
    p.context().once('page',tab=>tab.once('download',resolve));
  });
  focus('Open the quote PDF',await point(pdf),1.63);
  await click(pdf,allow[4][1]);
  const from=now();
  const file=path.join(dir,'quote.pdf');
  const dl=await Promise.race([download,hold(2500)]);
  if(dl) await dl.saveAs(file);
  else {
    const res=await p.context().request.get(url.href);
    assert(res.ok() && res.headers()['content-type'].includes('application/pdf'));
    fs.writeFileSync(file,await res.body());
  }
  // Headless Chromium downloads the PDF. Use its actual first page, no reader chrome.
  await cdp.send('Page.stopScreencast');
  execFileSync('pdftoppm',['-png','-singlefile','-scale-to-x','1920','-scale-to-y','-1',
    '-y','100','-W','1920','-H','1080',file,path.join(dir,String(take.frames.length))]);
  take.pdfAt=now();
  if(take.pdfAt-from>600) take.cuts.push([from+360,take.pdfAt]);
  take.frames.push(take.start+take.pdfAt);
  await glide([1280,420],780);
  await hold(710);
}

async function chat(ctx) {
  await ctx.ask();
  await ctx.waitForResult(text(ctx.p,allow[ctx.id][1]));
  await (ctx.id===3?quote:hire)(ctx,{hold,point,text,allow,center,work});
}
const flows = {1:overview,2:org,3:chat,4:email,5:employee,6:employee,7:chat,8:waiting,9:contradiction};

async function main(ids) {
  fs.mkdirSync(work,{recursive:true});
  const browser=await launch();
  try {
    for(const id of ids) {
      try {
        const dir=await shoot(browser,id,flows[id]);
        execFileSync('python3',[path.join(root,'render.py'),dir],{stdio:'inherit'});
      } catch(e) {
        console.error(`Clip ${id} failed. No automatic repeat.`,e);
        process.exitCode=1;
      }
    }
  } finally {await browser.close();}
  if(!process.exitCode && Object.keys(flows).every(n=>fs.existsSync(path.join(work,n+'.json')))) {
    execFileSync('python3',[path.join(root,'review.py')],{stdio:'inherit'});
  }
}
if(require.main===module) main(process.argv.length>2 ? process.argv.slice(2).map(Number) : Object.keys(flows).map(Number))
  .catch(e=>{console.error(e);process.exitCode=1;});
