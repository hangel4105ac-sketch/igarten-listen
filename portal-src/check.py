"""성적표 화면 점검: python3 build.py 뒤에 실행. 다섯 반 x 9~11월을 넘기며 오류와 화면 넘침(폭 400)을 확인한다."""
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 400, 'height': 820})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        import os; await pg.goto('file://' + os.path.abspath('site/portal-demo.html'))
        await pg.click('#login-btn'); await pg.evaluate("goto('v-grade')")
        for a in ['i5', 'i6-1', 'i6-2', 'i7-2', 'i7-3']:
            await pg.click(f"#g-age button[data-a='{a}']")
            for m in range(3):
                await pg.click(f"#g-mon button[data-i='{m}']")
                w = await pg.evaluate("document.documentElement.scrollWidth")
                order = await pg.evaluate("[...document.querySelectorAll('#grade-body h3')].map(e=>e.innerText.split('\\n')[0].slice(0,14)).join(' > ')")
                print(a, m, '넘침' if w > 400 else 'ok', order)
        print('오류:', errs or '없음'); await b.close()
asyncio.run(main())
