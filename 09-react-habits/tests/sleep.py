# T1b: the whole browser is paused for 60 s, like a closed laptop. Usage: sleep.py k1 k2 ...
import sys,os,re,time,signal,json,subprocess,http.server,threading
from playwright.sync_api import sync_playwright
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'dist'))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=srv.serve_forever,daemon=True).start();U=f'http://127.0.0.1:{srv.server_port}/'
out={}
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--w9sleep'])
    pg={}
    for k in sys.argv[1:]:
        c=b.new_context();p=c.new_page();p.add_init_script('window.SECS=300');p.goto(U+k+'.html');pg[k]=p
    t={}
    for k,p in pg.items(): p.get_by_role('button',name=re.compile('start',re.I)).click();t[k]=time.time()
    time.sleep(5)
    par=int(subprocess.check_output(['pgrep','-f','-o','w9sleep']).split()[0])
    def kids(x):
        r=[x]
        for q in subprocess.run(['pgrep','-P',str(x)],capture_output=True,text=True).stdout.split(): r+=kids(int(q))
        return r
    ks=kids(par);[os.kill(x,signal.SIGSTOP) for x in ks];time.sleep(60);[os.kill(x,signal.SIGCONT) for x in ks];time.sleep(3)
    for k,p in pg.items():
        m=re.findall(r'(\d+):(\d\d)',p.locator('#root').inner_text())[0];el=time.time()-t[k];cl=300-int(m[0])*60-int(m[1]);out[k]={'pass':abs(cl-el)<=1.5,'real':round(el,1),'clock':cl,'shows':':'.join(m)}
        print(k,out[k])
    b.close()
json.dump(out,open('../sleep-'+sys.argv[1].split('-')[0]+'.json','w'),indent=1)
