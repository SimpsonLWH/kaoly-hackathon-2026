# Records the provisional master: one continuous screen capture of the live app.
import json, time, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
Z = 1920/1536  # viewport 1536x864 scaled to 1920x1080 video = 125 % zoom
log = {"zoom": Z, "events": {}, "boxes": {}, "text": {}}
JS_BOX = """([pat, sub]) => {
  const all=[...document.querySelectorAll('main *, .threads-main *')];
  const el = all.filter(e => e.children.length===0 || [...e.childNodes].some(n=>n.nodeType===3 && n.textContent.trim()))
     .find(e => e.textContent.includes(pat));
  if(!el) return null;
  let r;
  if(sub){ const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT); let n;
    while((n=w.nextNode())){ const i=n.textContent.indexOf(sub); if(i>=0){ const rg=document.createRange(); rg.setStart(n,i); rg.setEnd(n,i+sub.length); r=rg.getBoundingClientRect(); break; } } }
  if(!r){ const c = el.closest('td,th,p,button') || el; r=c.getBoundingClientRect(); }
  return [r.x,r.y,r.width,r.height];
}"""
with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width":1536,"height":864}, record_video_dir=str(OUT), record_video_size={"width":1536,"height":864}, device_scale_factor=2)
    T0 = time.time()
    p = ctx.new_page()
    def now(): return time.time()-T0
    def box(key, pat, sub=None):
        bx = p.evaluate(JS_BOX, [pat, sub])
        if bx: log["boxes"][key] = [round(v*Z,1) for v in bx]
        return bx
    def until(c): 
        d = CLICK + c - now()
        if d>0: p.wait_for_timeout(d*1000)
    p.goto("https://kaoly-brevane.vercel.app/assistant", wait_until="networkidle")
    p.wait_for_timeout(3600)
    cta = p.get_by_role("button", name="Try a repair quote")
    bb = cta.bounding_box(); log["boxes"]["clk1"] = [round(v*Z,1) for v in (bb["x"],bb["y"],bb["width"],bb["height"])]
    p.mouse.move(bb["x"]+bb["width"]/2, bb["y"]+bb["height"]/2)
    CLICK = now(); log["events"]["clk1"] = CLICK
    p.mouse.down(); p.mouse.up()
    p.wait_for_url(lambda u: "/job/" in u, timeout=90000)
    p.get_by_role("button", name="Approve the quote").wait_for(timeout=90000)
    log["events"]["ready"] = now(); log["url"] = p.url
    p.wait_for_timeout(600)
    cb = p.locator('.bubble-row', has_text='Customer to Tom').first
    cb.screenshot(path=str(OUT/'crop_customer.png'))
    log["text"]["customer"] = cb.inner_text()
    p.wait_for_timeout(800)
    # S03: scroll to the internal question and technician reply
    until(7.6)
    p.evaluate("""() => { const el=[...document.querySelectorAll('.bubble-row')].find(e=>e.textContent.includes('Internal question'));
      el.scrollIntoView({behavior:'smooth', block:'start'}); }""")
    p.wait_for_timeout(1200)
    log["events"]["scroll1_done"] = now()
    box("l03a", "Internal question"); box("l03b", "Reply from"); box("part_code", "Reply from")
    log["text"]["l03a"] = p.evaluate("() => [...document.querySelectorAll('.bubble-row')].map(e=>e.innerText)")
    # S04: scroll to the quote block
    until(18.5)
    p.evaluate("""() => { const el=[...document.querySelectorAll('.bubble-row')].find(e=>e.textContent.includes('Quote ·'));
      el.scrollIntoView({behavior:'smooth', block:'start'}); }""")
    p.wait_for_timeout(1200)
    log["events"]["scroll2_done"] = now()
    rows = p.evaluate("() => [...document.querySelectorAll('.table-scroll tr')].map(r=>[...r.children].map(c=>c.innerText))")
    log["text"]["table"] = rows
    log["text"]["quote_head"] = p.evaluate("() => [...document.querySelectorAll('.bubble-row')].find(e=>e.textContent.includes('Quote ·')).innerText")
    cells = p.evaluate("""() => [...document.querySelectorAll('.table-scroll td')].map(c=>{const r=c.getBoundingClientRect();return [c.innerText,r.x,r.y,r.width,r.height]})""")
    log["boxes"]["cells"] = [[c[0]]+[round(v*Z,1) for v in c[1:]] for c in cells]
    import re
    lab = next((c[0] for c in cells if "similar visits" in c[0]), "")
    m = re.search(r"over \d[\d,]* similar visits", lab)
    if m:
        log["text"]["visits"] = m.group(0)
        rr = p.evaluate('''(sub)=>{const td=[...document.querySelectorAll('.table-scroll td')].find(c=>c.innerText.includes(sub));const w=document.createTreeWalker(td,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode())){const i=n.textContent.indexOf(sub);if(i>=0){const rg=document.createRange();rg.setStart(n,i);rg.setEnd(n,i+sub.length);return [...rg.getClientRects()].map(r=>[r.x,r.y,r.width,r.height]);}}return []}''', m.group(0))
        log["boxes"]["visits_rects"] = [[round(v*Z,1) for v in r] for r in rr]
    box("head_amount", "Quote ·")
    ap = p.get_by_role("button", name="Approve the quote"); bb = ap.bounding_box()
    log["boxes"]["clk2"] = [round(v*Z,1) for v in (bb["x"],bb["y"],bb["width"],bb["height"])]
    # S05: human approval
    until(36.0)
    p.mouse.move(bb["x"]+bb["width"]/2, bb["y"]+bb["height"]/2); log["events"]["clk2"] = now(); p.mouse.down(); p.mouse.up()
    p.wait_for_timeout(2500)
    log["events"]["approved"] = now()
    log["text"]["after_approve"] = p.evaluate("() => [...document.querySelectorAll('.bubble-row')].find(e=>e.textContent.includes('Quote ·')).innerText")
    box("approval_line", "Approval:")
    log["text"]["timeline"] = p.evaluate("() => document.body.innerText.split('Timeline').pop().slice(0,1500)")
    # S06: reload
    until(43.8)
    log["events"]["reload"] = now()
    p.reload(wait_until="networkidle")
    p.evaluate("""() => { const el=[...document.querySelectorAll('.bubble-row')].find(e=>e.textContent.includes('Quote ·'));
      el.scrollIntoView({block:'start'}); }""")
    log["events"]["returned"] = now()
    log["text"]["after_reload"] = p.evaluate("() => [...document.querySelectorAll('.bubble-row')].find(e=>e.textContent.includes('Quote ·')).innerText")
    box("approval_line_reload", "Approval:")
    p.screenshot(path=str(OUT/"after_reload.png"))
    until(53.6)
    log["events"]["end"] = now()
    ctx.close(); b.close()
(OUT/"record-log.json").write_text(json.dumps(log, indent=1, ensure_ascii=False))
print(json.dumps(log["events"]))
