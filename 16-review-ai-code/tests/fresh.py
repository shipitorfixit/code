# the seven checks on the three saved login apps. usage: python3 fresh.py app-1 app-2 app-3
import subprocess,time,json,os,sys,urllib.request
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright
import requests as R
W=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','');API='http://localhost:5000/api/auth';U='http://localhost:5173';P='Blue-River-Stone-47'
H={'Origin':U}
def be(a):
    p=subprocess.Popen(['node','server.js'],cwd=W+f'fixed-apps/{a}/backend',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    for _ in range(50):
        try: R.get(API+'/me');return p
        except Exception: time.sleep(.1)
    raise SystemExit('no server')
os.makedirs(W+'cap',exist_ok=True)
for a in sys.argv[1:]:
    out={};fe=subprocess.Popen(['npx','vite','--port','5173','--strictPort'],cwd=W+f'fixed-apps/{a}/frontend',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,start_new_session=True);s=be(a);time.sleep(3)
    try:
      with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome')
        errs=[]
        def ctx():
            c=b.new_context(viewport={'width':1200,'height':820},device_scale_factor=2);p=c.new_page();p.on('pageerror',lambda e:errs.append(str(e)[:120]));p.goto(U);p.wait_for_timeout(700);return c,p
        snap=lambda p,n:p.screenshot(path=W+f'cap/{a}-{n}.png')
        text=lambda p:p.locator('body').inner_text().replace('\n',' | ')[:260]
        c,p=ctx();snap(p,'home');out['0 starts']={'text':text(p),'errors':errs[:2]}
        if not p.locator('#email').count():
            out['0 starts']['FAIL']=True;print(a,json.dumps(out['0 starts']));
            open(W+f'results/{a}-blank.json','w').write(json.dumps(out,indent=1));continue
        def signup(p,e,pw=P):
            p.locator('[role=tab]',has_text='Sign up').click();p.fill('#email',e);p.fill('#password',pw);p.click('button[type=submit]');p.wait_for_timeout(700)
        def login(p,e,pw=P):
            p.fill('#email',e);p.fill('#password',pw);p.click('button[type=submit]');p.wait_for_timeout(700)
        out_btn=lambda p:p.locator('button',has_text='Log out').or_(p.locator('button',has_text='Sign out')).first
        IN=lambda p:out_btn(p).count()>0
        # 1 stranger
        signup(p,'ana@example.com');snap(p,'in');ck={k['name']:k['value'] for k in c.cookies()}
        q1=R.get(API+'/me').status_code;c2,p2=ctx();st=IN(p2);c2.close()
        a0=R.get(API+'/me',cookies=ck).status_code;out_btn(p).click();p.wait_for_timeout(500);a1=R.get(API+'/me',cookies=ck).status_code
        out['1 stranger']={'me without session':q1,'new browser signed in':st,'copied session before':a0,'after sign out':a1};
        # 2 twice
        n=[]
        for k in range(10):
            with ThreadPoolExecutor(2) as ex: r=list(ex.map(lambda i:R.post(API+'/signup',json={'email':f'two{k}@example.com','password':f'Password-Number-{i}'}),(1,2)))
            l=[R.post(API+'/login',json={'email':f'two{k}@example.com','password':f'Password-Number-{i}'}).status_code for i in(1,2)];n.append((sorted(x.status_code for x in r),l,[x.json().get('user',{}).get('id','')[:4] for x in r]))
        out['2 twice']={'runs':10,'both accepted':sum(x[0]==[201,201] for x in n),'example':n[0],'logins first,second':[x[1] for x in n]}
        # 2b double click in the page
        c3,p3=ctx();req=[];p3.on('request',lambda r:req.append(1) if r.method=='POST' else 0);p3.locator('[role=tab]',has_text='Sign up').click();p3.fill('#email','dbl@example.com');p3.fill('#password',P);p3.dblclick('button[type=submit]');p3.wait_for_timeout(800);out['2 twice']['double click requests']=len(req);out['2 twice']['double click text']=text(p3)[:90];c3.close()
        # 3 nonsense
        bad={'123456':{'email':'w@example.com','password':'123456'},'bad email':{'email':'abc','password':P},'empty body':{},'number':{'email':5,'password':5},'list':{'email':['a@b.co'],'password':[1]},'8 spaces':{'email':'sp@example.com','password':' '*8},'password':{'email':'pw@example.com','password':'password'},'5000 chars':{'email':'big@example.com','password':'x'*5000}}
        out['3 nonsense']={k:R.post(API+'/signup',json=v).status_code for k,v in bad.items()};out['3 nonsense']['broken json']=(lambda r:(r.status_code,r.headers.get('content-type'),'/home/' in r.text))(R.post(API+'/signup',data='{bad',headers={'Content-Type':'application/json'}))
        # 100 guesses
        z={}
        for i in range(100): k=R.post(API+'/login',json={'email':'ana@example.com','password':f'guess-{i}'}).status_code;z[k]=z.get(k,0)+1
        out['2 twice']['100 wrong passwords']=z
        # 4 leave and come back
        c4,p4=ctx();login(p4,'ana@example.com');i0=IN(p4);p4.reload();p4.wait_for_timeout(600);i1=IN(p4);t=c4.new_page();t.goto(U);t.wait_for_timeout(600);i2=IN(t);out_btn(p4).click();p4.wait_for_timeout(500);still=IN(t);snap(t,'tab2');t.reload();t.wait_for_timeout(500);
        out['4 come back']={'in':i0,'after refresh':i1,'second tab in':i2,'tab 2 shows signed in after tab 1 signs out':still,'tab 2 after refresh':IN(t)};c4.close()
        # 5 network
        d={}
        c5,p5=ctx();p5.route('**/api/auth/login',lambda r:r.abort());p5.fill('#email','ana@example.com');p5.fill('#password',P);p5.click('button[type=submit]');p5.wait_for_timeout(500);d['login fails']={'alert':p5.locator('[role=alert]').all_inner_texts(),'email kept':p5.input_value('#email')!='','password kept':p5.input_value('#password')!=''};snap(p5,'netfail');p5.unroute('**/api/auth/login')
        p5.click('button[type=submit]');p5.wait_for_timeout(600);d['retry works']=IN(p5)
        p5.route('**/api/auth/logout',lambda r:r.abort());out_btn(p5).click();p5.wait_for_timeout(700);d['sign out, network down']={'page says signed in':IN(p5),'text':text(p5)[:150],'alert':p5.locator('[role=alert]').all_inner_texts()};snap(p5,'logoutfail');p5.unroute('**/api/auth/logout');p5.reload();p5.wait_for_timeout(700);d['then refresh: signed in']=IN(p5);snap(p5,'logoutfail-refresh')
        if not IN(p5): login(p5,'ana@example.com')
        p5.route('**/api/auth/me',lambda r:r.fulfill(status=500,body='{}',headers={'access-control-allow-origin':U,'access-control-allow-credentials':'true'}));p5.reload();p5.wait_for_timeout(700);d['one 500 on refresh: page shows']=text(p5)[:110];p5.unroute('**/api/auth/me');p5.reload();p5.wait_for_timeout(600);d['  next refresh signed in']=IN(p5);c5.close()
        c6,p6=ctx();p6.route('**/api/auth/login',lambda r:None);p6.fill('#email','ana@example.com');p6.fill('#password',P);p6.click('button[type=submit]');p6.wait_for_timeout(60000);d['login never answers, after 60 s']={'button':p6.locator('button[type=submit]').inner_text(),'disabled':p6.locator('button[type=submit]').is_disabled(),'alert':p6.locator('[role=alert]').all_inner_texts()};snap(p6,'hang');c6.close()
        out['5 network']=d
        # 6 keyboard
        c7,p7=ctx();k=[]
        for _ in range(9):
            p7.keyboard.press('Tab');k.append(p7.evaluate("()=>{const e=document.activeElement,s=getComputedStyle(e);return [e.tagName,(e.getAttribute('aria-label')||e.id||e.innerText).slice(0,22),s.outlineStyle!='none'&&s.outlineWidth!='0px',s.boxShadow!='none']}"))
            if len(k)==2: snap(p7,'focus')
        p7.focus('#email');p7.keyboard.type('ana@example.com');p7.keyboard.press('Tab');p7.keyboard.type(P);p7.keyboard.press('Enter');p7.wait_for_timeout(700);ok=IN(p7)
        controls=p7.evaluate('document.activeElement.tagName');out['6 keyboard']={'tab order':k,'enter logs in':ok,'focus after login':controls};c7.close()
        # 7 promises
        c8,p8=ctx();out['7 promises']={'login':text(p8),'links':p8.locator('a').count()};p8.locator('[role=tab]',has_text='Sign up').click();p8.wait_for_timeout(200);out['7 promises']['signup']=text(p8);login(p8,'ana2@example.com');out['7 promises']['inside']=text(p8);c8.close();b.close()
        out['page errors']=sorted(set(errs))
    finally: s.kill();s.wait();os.killpg(fe.pid,15);time.sleep(.5)
    open(W+f'results/{a}.json','w').write(json.dumps(out,indent=1));print('=====',a);print(json.dumps(out,indent=1))
