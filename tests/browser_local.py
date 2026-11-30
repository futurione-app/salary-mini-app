from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os, sys
html=Path(__file__).resolve().parents[1].joinpath('dist/index.html').read_text().replace('<script src="https://telegram.org/js/telegram-web-app.js"></script>','')
# Local smoke test for constrained environments where Chromium navigation is blocked.
# CSP remains active. Storage and external Telegram SDK are simulated; no real HTTPS context here.
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox'])
    def load(page):
        page.evaluate("Object.defineProperty(window,'localStorage',{value:{data:{},getItem(k){return this.data[k]??null},setItem(k,v){this.data[k]=String(v)}}})")
        page.set_content(html)
    for w,h in [(320,640),(360,780),(390,844),(430,932),(768,1024),(1440,900)]:
        for theme in ['light','dark']:
            c=browser.new_context(viewport={'width':w,'height':h},color_scheme=theme,reduced_motion='reduce')
            p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));load(p)
            assert p.locator('#grand').text_content()=='0 ₽'
            assert p.locator('html').get_attribute('data-theme')==('neon' if theme=='dark' else 'light')
            for tab in ['shifts','settings','overview']:p.locator(f'.nav [data-tab="{tab}"]').click()
            p.locator('[data-add]').filter(visible=True).first.click();assert p.locator('#editor').is_visible();p.locator('#close').click()
            p.locator('.nav [data-tab="settings"]').click();assert p.locator('#encryptedBackup').count()==0;assert p.locator('#backup').is_visible();assert p.locator('#restore').is_visible();assert not errors,errors
            c.close()
    print('12 theme / viewport cases: navigation, editor, simplified backup controls passed')
    c=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce',accept_downloads=True);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));load(p);p.on('dialog',lambda d:d.accept())
    p.locator('[data-import]').filter(visible=True).first.click();p.locator('#importYear').fill('2026');p.locator('#importText').fill('График декабрь <svg onload=alert(1)>\n3.12 10-16\n3.12 17-22\n3.12 ночь');p.locator('#importParse').click();assert p.locator('#importResult').is_visible();assert p.locator('#importSummary svg').count()==0;p.locator('#importSave').click();p.locator('.nav [data-tab="overview"]').click();assert '6 009' in p.locator('#grand').text_content(),p.locator('#grand').text_content()
    p.evaluate("window.cspTest=0;const script=document.createElement('script');script.textContent='window.cspTest=1';document.body.appendChild(script)");assert p.evaluate('window.cspTest')==0
    p.locator('.nav [data-tab="settings"]').click();original=p.evaluate("localStorage.getItem('salary-mini-v1-local')");bad=json.loads(original);first=bad['records']['2026-12-03'];bad['records']['2026-12-03#99']=first
    def upload(data):p.locator('#file').set_input_files({'name':'test.json','mimeType':'application/json','buffer':data})
    upload(json.dumps(bad).encode());p.wait_for_function("document.getElementById('toast').textContent.includes('Пересечение')");assert p.evaluate("localStorage.getItem('salary-mini-v1-local')")==original
    p.locator('[data-percent="30"]').click();assert json.loads(p.evaluate("localStorage.getItem('salary-mini-v1-local')"))['bonuses']['2026-12']==30
    upload(original.encode());p.wait_for_function("JSON.parse(localStorage.getItem('salary-mini-v1-local')).bonuses['2026-12']!==30");assert '6 009' in p.locator('#grand').text_content();assert not errors,errors
    print('UI: import, XSS rendered as text, CSP inline script rejection, overlapping backup rejection, plain restore passed')
    browser.close()
