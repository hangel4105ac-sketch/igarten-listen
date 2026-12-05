import sys, json, base64
sys.path.insert(0, '.')
import data
def uri(p): return 'data:image/png;base64,' + base64.b64encode(open(p,'rb').read()).decode()
t = open('template.html', encoding='utf-8').read()
t = t.replace('html,body{margin:0}', 'html,body{margin:0;height:100%}').replace('min-height:100vh', 'min-height:100%')
t = t.replace('__HERO__', 'data:image/jpeg;base64,' + base64.b64encode(open('brand/night-login.jpg','rb').read()).decode())
svg=lambda f:'data:image/svg+xml;base64,'+base64.b64encode(open(f,'rb').read()).decode()
t = t.replace('__LOGOW__', svg('brand/igarten-signature-kr-horizontal-white.svg')).replace('__LOGO__', svg('brand/igarten-signature-kr-horizontal-color.svg'))
t = t.replace('__MEALDATA__', open('meal.json', encoding='utf-8').read().replace('</', '<\\/'))
t = t.replace('__DATA__', open('berkeley.json', encoding='utf-8').read().replace('</', '<\\/'))
for k,f in (('__PH_AM__','ph_am.jpg'),('__PH_LUNCH__','ph_lunch.jpg'),('__PH_PM__','ph_pm.jpg')):
    t = t.replace(k, 'data:image/jpeg;base64,' + base64.b64encode(open(f,'rb').read()).decode())
import os
API='https://script.google.com/macros/s/AKfycbxWsuZ7ewiVXAizE8wFEArN7uq4rs5cFJPIBfxXf0iXuKfKSyWVlw3_rTe9r-QZ102J3g/exec'
demo = t.replace('__LINKS__', open('links.json',encoding='utf-8').read())
open('index.html', 'w', encoding='utf-8').write(demo)
live = t.replace('__LINKS__', '{}').replace('API_URL: ""', 'API_URL: "%s"' % API)
i = live.index('const DEMO = '); j = live.index('\nconst MEAL = ')
live = live[:i] + 'const DEMO = {"ok":true,"className":CONFIG.CLASS_NAME,"month":12,"baseYear":2026,"weeks":[]};' + live[j:]
os.makedirs('site', exist_ok=True)
pub = t.replace('__LINKS__', '{}').replace('DEMO_TODAY: "", PUBLIC_DEMO: false', 'DEMO_TODAY: "2026-12-08", PUBLIC_DEMO: true').replace('<title>iGarten 학부모 포털 시험판</title>','<title>아이가르텐 학부모 포털 시연</title>').replace('<link rel="manifest" href="portal.webmanifest">\n','')
assert 'photos.app' not in pub and 'drive.google' not in pub and 'PUBLIC_DEMO: true' in pub
open('site/portal-demo.html','w',encoding='utf-8').write(pub)
open('site/index.html', 'w', encoding='utf-8').write(live)
print('live', len(live), 'photos' in live, 'photos.app' in live, 'drive.google' in live)
print(len(t))
