"""Check the fictional HTML, including persistence, without private data or servers."""
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from demo_dashboard import build

def check():
    demo=Path(__file__).resolve().with_name('Local-Network-Demo.html')
    assert demo.read_text(encoding='utf-8')==build(), 'Rebuild with python3 demo_dashboard.py'
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        for width in [1400,390]:
            tab=browser.new_page(viewport={'width':width,'height':840})
            errors=[]
            tab.on('pageerror',lambda e:errors.append(str(e)))
            tab.on('request',lambda r:errors.append(r.url) if not r.url.startswith('file:') else None)
            url=demo.as_uri()+'#view='
            tab.goto(url+'home')
            status=tab.locator('[data-id="a1"] select').first
            expect(status).to_have_value('open')
            status.select_option('waiting')
            for view in ['board','list','people&pid=river','home']:
                tab.goto(url+view)
                tab.reload()
                expect(status).to_have_value('waiting')
                if view=='board':
                    expect(tab.locator('[data-drop="waiting"] [data-id="a1"]')).to_have_count(1)
                    tab.locator('[data-id="a1"] [data-profile]').first.click()
                    expect(tab.locator('#person-panel')).to_contain_text('River Example')
                    tab.keyboard.press('Escape')
                assert tab.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),view
            tab.goto(url+'magnetize')
            tab.locator('#wish').fill('Find a telescope')
            tab.locator('[data-save]').click()
            tab.locator('[data-match]').click()
            expect(tab.locator('#result')).to_contain_text('Shared words')
            assert tab.locator('nav').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
            assert tab.locator('[data-toggle]').evaluate('el=>el.offsetHeight<50')
            tab.locator('[data-toggle]').click()
            tab.reload()
            expect(tab.locator('summary').first).to_have_text('Happened · 1')
            assert tab.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
            tab.goto(url+'pipelines')
            stage=tab.locator('[data-row="river"] select')
            stage.select_option('Confirmed')
            tab.reload()
            expect(stage).to_have_value('Confirmed')
            tab.locator('[data-row="vale"] select').select_option('Confirmed')
            tab.reload()
            tab.locator('[data-row="vale"] a').click()
            expect(tab.locator('.profile-links article')).to_have_count(2)
            expect(tab.locator('.profile-links')).to_contain_text('Confirmed')
            expect(tab.locator('.profile-links')).to_contain_text('Reconnect')
            expect(tab.locator('#result a[href^="People.html"]')).to_have_count(0)
            tab.locator('[data-member="visit"]').click()
            expect(tab.locator('#person-panel')).to_contain_text('return visit')
            tab.keyboard.press('Escape')
            tab.locator('.profile-links a').last.click()
            expect(tab.locator('[data-row="visit"] select')).to_have_value('Reconnect')
            tab.goto(url+'sources')
            expect(tab.locator('#result')).to_contain_text('fictional')
            tab.locator('#clear-demo').click()
            tab.goto(url+'home')
            expect(status).to_have_value('open')
            assert not errors,errors
            print('Offline demo checks passed at',width)
            tab.close()
        browser.close()

if __name__=='__main__':
    check()
