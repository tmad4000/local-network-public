"""Exercise the packaged synthetic viewer without network access."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect


def check():
    site = Path(__file__).resolve().parents[1] / 'site'
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for width in (1300, 390):
            tab = browser.new_page(viewport={'width': width, 'height': 880})
            tab.set_default_timeout(8000)
            errors = []
            tab.on('pageerror', lambda exc: errors.append(str(exc)))
            tab.on('requestfailed', lambda req: errors.append(req.url))
            tab.route('https://**/*', lambda route: route.abort())
            tab.route('http://**/*', lambda route: route.abort())
            for name in ('People', 'Requests', 'Lists', 'Memberships', 'Networks',
                         'wiki/index', 'Review', 'Goals', 'Projects', 'Integration'):
                tab.goto((site / (name+'.html')).as_uri())
                assert tab.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), name
                if name == 'People':
                    tab.locator('a[href^="wiki/demo-person"]').first.click()
                    expect(tab.locator('h1').first).to_be_visible()
                if name == 'Requests':
                    tab.locator('[data-tab="all"]').click()
                if name in ('Memberships', 'Networks'):
                    tab.locator('#collection-rows a').first.click()
                    expect(tab.locator('#member-rows tr').first).to_be_visible()
                    tab.reload()
                    expect(tab.locator('#member-rows tr').first).to_be_visible()
                    link = tab.locator('#member-rows a[href*="wiki/"]').first
                    link.click()
                    back = tab.locator('#back-to-results')
                    expect(back).to_have_text('← Back to results')
                    back.click()
                    assert name+'.html#' in tab.url
                    expect(tab.locator('#member-rows tr').first).to_be_visible()
            assert not errors, errors
            print('Combined viewer verified at', width)
            tab.close()
        browser.close()


if __name__ == '__main__':
    check()
