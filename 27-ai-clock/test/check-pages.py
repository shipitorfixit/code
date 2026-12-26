# opens each saved page and reads the real screen angle of its two longest drawn hands
from playwright.sync_api import sync_playwright
import glob,os,re
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for f in sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../pages/*.html'))):
        n=os.path.basename(f)[:4];h,m=int(n[:2]),int(n[2:]);p=b.new_page(viewport={'width':900,'height':700});p.goto('file://'+os.path.abspath(f));p.wait_for_timeout(500)
        r=p.evaluate('''()=>{const o=[];for(const e of document.querySelectorAll('svg line,svg rect,svg path,svg polygon,div,span')){const s=getComputedStyle(e),a=e.getAttribute('transform')||'';let g=null;const k=a.match(/rotate\\(([-\\d.]+)/);if(k)g=+k[1];else if(s.transform!='none'){const q=new DOMMatrix(s.transform);g=Math.atan2(q.b,q.a)*180/Math.PI}
          if(e.tagName=='line'&&g===null){g=0} if(g===null)continue;const L=e.tagName=='line'?Math.hypot(e.x2.baseVal.value-e.x1.baseVal.value,e.y2.baseVal.value-e.y1.baseVal.value):Math.max(e.offsetHeight||0,e.getBBox?e.getBBox().height:0);o.push([+(((g%360)+360)%360).toFixed(1),+L.toFixed(1),e.tagName,(e.className.baseVal??e.className)+'#'+e.id])}return o.filter(x=>!/number/.test(x[3])).sort((a,b)=>b[1]-a[1]).slice(0,3)}''')
        nums=p.evaluate("[...document.querySelectorAll('svg text,.number,[class*=num]')].map(e=>e.textContent.trim()).filter(x=>/^\\d+$/.test(x)).join(' ')")
        print(n,'want h',(h%12)*30+m/2,'m',m*6,'|',r,'| numbers:',nums);p.close()
