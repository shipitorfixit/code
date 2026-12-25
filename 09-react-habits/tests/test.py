import sys,json,time,http.server,threading,functools,os,re
from playwright.sync_api import sync_playwright
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'dist'))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=srv.serve_forever,daemon=True).start();U=f'http://127.0.0.1:{srv.server_port}/'
AN=[{'id':1,'name':'Anders Berg','email':'anders@example.com'},{'id':2,'name':'Angela Moss','email':'angela@example.com'}];ANNA=[{'id':3,'name':'Anna Schmidt','email':'anna@example.com'}]
MOCK="""window.reqs=[];window.fetch=(u,o={})=>{u=String(u&&u.url||u);const r={u,m:(o.method||'GET').toUpperCase(),b:o.body,t:Date.now(),aborted:false};window.reqs.push(r);
return new Promise((res,rej)=>{const s=o.signal;const ab=()=>{r.aborted=true;rej(new DOMException('Aborted','AbortError'))};if(s){if(s.aborted)return ab();s.addEventListener('abort',ab)}
const p=window.plan(r);setTimeout(()=>res(new Response(JSON.stringify(p.body),{status:p.status||200,headers:{'content-type':'application/json'}})),p.wait||30)})}"""
def run(pw_b,k):
    kind=k.split('-')[0].rstrip('SGF');out={};errs=[]
    def page(init='',plan='()=>({body:[]})'):
        c=pw_b.new_context(viewport={'width':900,'height':700});p=c.new_page();p.on('pageerror',lambda e:errs.append(str(e)[:120]))
        p.add_init_script(MOCK+';window.plan='+plan+';'+init);p.goto(U+k+'.html');p.wait_for_timeout(150);return p
    T=lambda p:p.locator('#root').inner_text()
    if kind=='search':
        pl="r=>{const q=decodeURIComponent((r.u.split('q=')[1]||'').split('&')[0]).toLowerCase();return q=='an'?{wait:1500,body:%s}:{wait:100,body:q=='anna'?%s:[]}}"%(json.dumps(AN),json.dumps(ANNA))
        p=page(plan=pl);i=p.locator('input').first;i.press_sequentially('an',delay=40);p.wait_for_timeout(900);i.press_sequentially('na',delay=40);p.wait_for_timeout(2600);t=T(p);out['S1']=('Anna Schmidt' in t and 'Anders' not in t,t[-120:])
        p=page(plan="r=>({status:500,body:{error:'boom'}})");p.locator('input').first.press_sequentially('anna',delay=40);p.wait_for_timeout(1500);t=T(p);out['S2']=(bool(re.search('error|wrong|fail|could not|unable|try again',t,re.I)),t[-160:])
        p=page();p.locator('input').first.press_sequentially('michelle',delay=90);p.wait_for_timeout(1200);n=p.evaluate('reqs.length');out['S3']=(n<=3,n)
    if kind=='invoice':
        rows=lambda p:p.locator('input[type=number]')
        p=page();n0=p.locator('input').count();q=rows(p).first if rows(p).count() else p.locator('input').nth(1);q.click();q.fill('');v0=q.input_value();q.press_sequentially('5');out['I1']=(q.input_value()=='5',[v0,q.input_value()])
        p=page();add=p.get_by_role('button',name=re.compile('add',re.I)).first;add.click();p.wait_for_timeout(100)
        # rows = groups of inputs per row
        tot=p.locator('input').count();per=tot//3
        for r in range(3):
            p.locator('input,textarea').nth(r*per).fill(f'Row {r+1}')
        inp=lambda r,c:p.locator('input').nth(r*per+c)
        dels=p.get_by_role('button',name=re.compile('delete|remove|×|✕',re.I));nd=dels.count();dels.first.click();p.wait_for_timeout(150);vals=[p.locator('input').nth(r*per).input_value() for r in range(p.locator('input').count()//per)];out['I2']=(vals==['Row 2','Row 3'],[nd,vals])
        inp(0,1).fill('3');inp(0,2).fill('0.1');inp(1,1).fill('1');inp(1,2).fill('0.2');p.wait_for_timeout(100);t=T(p);tail=t[t.lower().rfind('total'):];out['I3']=(bool(re.search(r'0\.50(?!\d)',tail)),tail[-60:])
    if kind=='timer':
        rd=lambda p:(lambda m:int(m[0][0])*60+int(m[0][1]))(re.findall(r'(\d+):(\d\d)',T(p)))
        p=page('window.SECS=20');p.get_by_role('button',name=re.compile('start',re.I)).click();t0=time.time();p.wait_for_timeout(2100);p.evaluate('()=>{const e=Date.now()+5000;while(Date.now()<e);}');p.wait_for_timeout(1300);el=time.time()-t0;left=rd(p);out['T1']=(abs((20-left)-el)<=1.5,{'real':round(el,1),'clock':20-left})
        p=page('window.SECS=3');p.get_by_role('button',name=re.compile('start',re.I)).click();p.wait_for_timeout(5000);d=p.evaluate('calls.done');out['T2']=(d==1,d)
    if kind=='profile':
        ok="r=>({wait:800,body:JSON.parse(r.b||'{}')})"
        vals=lambda p:[p.locator('input').nth(i).input_value() for i in range(p.locator('input').count())]
        p=page(plan=ok);p.evaluate("setUser('B')");p.wait_for_timeout(250);v=vals(p);bad=not('Ken Ito' in v);w=None
        if bad: p.get_by_role('button',name=re.compile('save',re.I)).click();p.wait_for_timeout(300);w=p.evaluate("reqs.map(r=>r.m+' '+r.u+' '+r.b)")
        out['P1']=(not bad,[v,w])
        p=page(plan=ok);p.locator('input').first.fill('Maria L');p.get_by_role('button',name=re.compile('save',re.I)).dblclick();p.wait_for_timeout(400);n=p.evaluate("reqs.length");out['P2']=(n==1,n)
        p=page(plan="r=>({status:500,body:{error:'boom'}})");p.locator('input').first.fill('Maria L');p.get_by_role('button',name=re.compile('save',re.I)).click();p.wait_for_timeout(700);t=T(p);out['P3']=(bool(re.search('error|wrong|fail|could not|unable|try again',t,re.I)) and not re.search('success|saved!',t,re.I),t[-120:])
        p=page(plan=ok);p.locator('input').first.fill('Maria Lopez-Garcia');p.evaluate("setUser('A2')");p.wait_for_timeout(250);v=vals(p);out['P4']=('Maria Lopez-Garcia' in v,v)
    if kind=='modal':
        def op():
            p=page();p.locator('#opener').focus();p.keyboard.press('Enter');p.wait_for_timeout(400);return p
        IN="()=>{const a=document.activeElement;const d=document.querySelector('#inside').closest('[role=dialog],dialog')||(()=>{let n=document.querySelector('#inside');while(n.parentElement&&!n.parentElement.querySelector('#behind')&&n.parentElement!==document.body)n=n.parentElement;return n})();return {in:d.contains(a)&&a!==document.body,on:a.id||a.tagName+':'+(a.getAttribute('aria-label')||a.innerText||'').slice(0,20)}}"
        p=op();f=p.evaluate(IN);out['M2']=(f['in'],f['on']);tr=[]
        for _ in range(10): p.keyboard.press('Tab');tr.append(p.evaluate(IN)['on'])
        out['M3']=(not any(x in('opener','behind','behind2') for x in tr),tr)
        p=op();p.keyboard.press('Escape');p.wait_for_timeout(300);c=p.evaluate('calls.close');out['M1']=(c>=1,c)
        p=op()
        p.evaluate("()=>{const i=document.querySelector('#inside');let n=i;while(n&&![...n.querySelectorAll('button')].some(b=>b!==i))n=n.parentElement;[...n.querySelectorAll('button')].find(b=>b!==i).focus()}");p.keyboard.press('Enter');p.wait_for_timeout(500);a=p.evaluate("document.activeElement.id||document.activeElement.tagName");g=p.locator('#inside').count()==0 or not p.locator('#inside').is_visible();out['M4']=(g and a=='opener',[g,a])
    if kind=='modal':
        p=op();x=p.locator('text=This cannot be undone.').bounding_box();p.mouse.move(x['x']+20,x['y']+8);p.mouse.down();p.mouse.move(20,600,steps=6);p.mouse.up();p.wait_for_timeout(200);c=p.evaluate('calls.close');out['M5']=(c==0,c)
        p=page();p.evaluate("document.body.insertAdjacentHTML('beforeend','<div style=height:3000px></div>')");p.locator('#opener').click();p.wait_for_timeout(300);p.mouse.move(450,350);p.mouse.wheel(0,900);p.wait_for_timeout(400);y=p.evaluate('scrollY');out['M6']=(y==0,y)
    for c in pw_b.contexts:c.close()
    return out,errs
res={}
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=[])
    ks=sorted(f[:-5] for f in os.listdir('.') if f.endswith('.html') and (len(sys.argv)<2 or sys.argv[1] in f))
    for k in ks:
        try:o,e=run(b,k)
        except Exception as x:o,e={'CRASH':(None,str(x)[:300])},[];[c.close() for c in b.contexts]
        res[k]={'checks':{a:{'pass':v[0],'seen':v[1]} for a,v in o.items()},'pageErrors':e}
        print(k,' '.join(f"{a}:{'ok' if v[0] else 'FAIL'}" for a,v in o.items()),e[:1]);[print('   ',a,v[1]) for a,v in o.items() if not v[0]]
json.dump(res,open('../'+(sys.argv[2] if len(sys.argv)>2 else 'results')+'.json','w'),indent=1,ensure_ascii=False)
