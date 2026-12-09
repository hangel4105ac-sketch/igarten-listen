import json
import sys, json, base64
sys.path.insert(0, '.')
import data
def uri(p): return 'data:image/png;base64,' + base64.b64encode(open(p,'rb').read()).decode()
t = open('template.html', encoding='utf-8').read()
t = t.replace('html,body{margin:0}', 'html,body{margin:0;height:100%}').replace('min-height:100vh', 'min-height:100%')
t = t.replace('__HERO__', 'data:image/jpeg;base64,' + base64.b64encode(open('brand/night-login.jpg','rb').read()).decode())
svg=lambda f:'data:image/svg+xml;base64,'+base64.b64encode(open(f,'rb').read()).decode()
t = t.replace('__LOGOW__', svg('brand/igarten-signature-kr-horizontal-white.svg')).replace('__LOGO__', svg('brand/igarten-signature-kr-horizontal-color.svg'))
# Words to Know: 학년·주차별 첫 쪽을 듣기 페이지 자료에서 뽑는다 (저장소에서는 ../index.html)
import re, os
_lp = next(x for x in ['../index.html', '/home/claude/igarten-listen/index.html'] if os.path.exists(x))
_ls = open(_lp, encoding='utf-8').read()
_P = json.loads(re.search(r'const PAGES = (\[.*?\]);\n', _ls, re.S).group(1))
_S = json.loads(re.search(r'const SINGLES = (\[.*?\]);\n', _ls, re.S).group(1))
_wtk = {}
for _src in ([x for x in _S if x.get('hgroup')], _P, [x for x in _S if x.get('vocab')], _S):
    for x in _src:
        _wtk.setdefault(str(x['grade']), {}).setdefault(str(x['week']), x['id'])
WTK_READY = ['1.1', '1.3', '1.4', '1.6']   # 완성되어 학부모에게 열어도 되는 학년만. Grade 2는 샘플 검토 중이라 뺀다(2026-12-05 원장 확인)
_wtk = {g: dict(sorted(w.items())) for g, w in sorted(_wtk.items()) if g in WTK_READY}
assert _wtk.get('1.6', {}).get('1', '').startswith('h16-'), _wtk.get('1.6')   # 쪽 id는 듣기 페이지가 바꿀 수 있어 값은 고정하지 않는다
t = t.replace('__WTK__', json.dumps(_wtk, ensure_ascii=False))
t = t.replace('__MEALDATA__', open('meal.json', encoding='utf-8').read().replace('</', '<\\/'))
t = t.replace('__DATA__', open('berkeley.json', encoding='utf-8').read().replace('</', '<\\/'))
for n in (100,200,300,400,600,800,1000):
    t = t.replace('__B_%d__'%n, 'data:image/jpeg;base64,' + base64.b64encode(open('badges/b_%d.jpg'%n,'rb').read()).decode())
for k,f in (('__PH_AM__','ph_am.jpg'),('__PH_LUNCH__','ph_lunch.jpg'),('__PH_PM__','ph_pm.jpg'),('__K_AM__','meal_1208_am.jpg'),('__K_LUNCH__','meal_1208_lunch.jpg'),('__K_PM__','meal_1208_pm.jpg')):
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
