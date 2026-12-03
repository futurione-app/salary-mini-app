from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import json, os, sys, subprocess
html=Path(__file__).resolve().parents[1].joinpath('dist/index.html').read_text()
# Route to a synthetic HTTPS origin, so the real Web Crypto API and storage are available without network access.
# External Telegram SDK is intentionally stubbed out. Real Telegram device testing is separate.
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox'])
    for w,h in [(320,640),(360,780),(390,844),(430,932),(768,1024),(1440,900)]:
        for theme in ['light','dark']:
            context=browser.new_context(viewport={'width':w,'height':h},color_scheme=theme,reduced_motion='reduce',accept_downloads=True)
            page=context.new_page(); errors=[]
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.route('https://futurione.test/**',lambda r:r.fulfill(status=200,content_type='text/html',body=html))
            page.route('https://telegram.org/**',lambda r:r.fulfill(status=200,content_type='application/javascript',body=''))
            page.goto('https://futurione.test/',wait_until='load',timeout=8000)
            assert page.evaluate('isSecureContext && !!crypto.subtle')
            assert page.locator('#grand').text_content()=='0 ₽'
            assert page.locator('html').get_attribute('data-theme')==('neon' if theme=='dark' else 'light')
            page.locator('.nav [data-tab="settings"]').click()
            assert page.locator('#encryptedBackup').count()==0; assert page.locator('#backup').is_visible(); assert page.locator('#restore').is_visible()
            assert not page.locator('#cryptoDialog').is_visible(); assert not errors,errors
            context.close()
    print('12 theme / viewport cases passed')
    ctx=browser.new_context(viewport={'width':390,'height':844},accept_downloads=True,reduced_motion='reduce')
    p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('https://futurione.test/**',lambda r:r.fulfill(status=200,content_type='text/html',body=html));p.route('https://telegram.org/**',lambda r:r.fulfill(status=200,content_type='application/javascript',body=''))
    p.goto('https://futurione.test/',wait_until='load');p.on('dialog',lambda d:d.accept())
    p.locator('[data-import]').filter(visible=True).first.click();p.locator('#importYear').fill('2026');p.locator('#importText').fill('График декабрь <svg onload=alert(1)>\n3.12 10-16\n3.12 17-22\n3.12 ночь');p.locator('#importParse').click();assert p.locator('#importResult').is_visible();assert p.locator('#importSummary svg').count()==0;p.locator('#importSave').click();p.locator('.nav [data-tab="overview"]').click();assert '6 009' in p.locator('#grand').text_content()
    # CSP must stop an injected inline script (evaluate itself is not a CSP test).
    p.evaluate("window.cspTest=0;const script=document.createElement('script');script.textContent='window.cspTest=1';document.body.appendChild(script)");assert p.evaluate('window.cspTest')==0
    p.locator('.nav [data-tab="settings"]').click();password='A test-only long password 52'
    state=p.evaluate("localStorage.getItem('salary-mini-v1-local')")
    encrypted=subprocess.check_output(['node','--input-type=module','-e',"import {encryptBackup} from './src/infrastructure/crypto.js'; import {readFileSync} from 'node:fs'; console.log(await encryptBackup(JSON.parse(readFileSync(0,'utf8')),process.argv[1]));",password],input=state.encode(),cwd=Path(__file__).resolve().parents[1]);assert json.loads(encrypted)['format']=='futurione-encrypted-backup';assert b'2026-12-03' not in encrypted
    p.locator('[data-percent="30"]').click();old=p.evaluate("localStorage.getItem('salary-mini-v1-local')")
    def upload(data):p.locator('#file').set_input_files({'name':'test.json','mimeType':'application/json','buffer':data})
    upload(encrypted);p.locator('#cryptoPassword').fill('Wrong password');p.locator('#cryptoSubmit').click();expect(p.locator('#cryptoError')).to_contain_text('Неверный пароль', timeout=15000);assert p.evaluate("localStorage.getItem('salary-mini-v1-local')")==old
    p.locator('#cryptoPassword').fill(password);p.locator('#cryptoSubmit').click();expect(p.locator('#cryptoDialog')).to_be_hidden(timeout=15000);expect(p.locator('#toast')).to_contain_text('Резервная копия восстановлена', timeout=15000);assert json.loads(p.evaluate("localStorage.getItem('salary-mini-v1-local')"))['bonuses'].get('2026-12')!=30;assert '6 009' in p.locator('#grand').text_content()
    original=p.evaluate("localStorage.getItem('salary-mini-v1-local')");bad=json.loads(original);first=bad['records']['2026-12-03'];bad['records']['2026-12-03#99']=first;upload(json.dumps(bad).encode());expect(p.locator('#toast')).to_contain_text('Пересечение', timeout=15000);assert p.evaluate("localStorage.getItem('salary-mini-v1-local')")==original
    assert not errors,errors
    print('UI: import, CSP inline injection rejection, legacy encrypted restore, wrong password, valid restore, overlapping backup rejection passed')
    # New bonus uses one source only and is included in the monthly PDF.
    p.locator('.nav [data-tab="overview"]').click()
    p.locator('#openMonthly').click()
    p.locator('#mode-month-foreigners').click()
    p.locator('#monthly-foreigners').fill('6')
    p.locator('#monthlyForm button[type=submit]').click()
    expect(p.locator('#source-foreigners')).to_contain_text('390 ₽')
    expect(p.locator('#grand')).to_have_text('6 399 ₽')
    p.locator('.nav [data-tab="settings"]').click()
    with p.expect_download() as downloaded:
        p.locator('#exportReport').click()
    report=downloaded.value
    assert report.suggested_filename=='salary-2026-12.pdf'
    data=Path(report.path()).read_bytes()
    assert data.startswith(b'%PDF-1.4') and data.endswith(b'%%EOF\n')
    assert len(data)>10000
    assert not errors,errors
    print('UI: foreigners bonus and PDF download passed')
    browser.close()
