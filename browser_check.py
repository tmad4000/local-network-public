"""Optional Playwright test. Intercept every request and use a temporary SQLite database."""
import json
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright
from editions.test_dashboard import Dashboard


def main():
    test = Dashboard('test_render_and_reload')
    test.setUp()
    try:
        def respond(route):
            request = route.request
            path = urlsplit(request.url).path
            if path == '/entry-status':
                code, data = test.status(request.post_data_json if request.method == 'POST' else None)
                route.fulfill(status=code, content_type='application/json', body=json.dumps(data))
            elif path == '/Network.html':
                route.fulfill(content_type='text/html; charset=utf-8', body=test.render())
            else:
                route.abort()

        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            tab = browser.new_page(service_workers='block')
            errors = []
            tab.on('pageerror', lambda error: errors.append(str(error)))
            tab.route('**/*', respond)
            url = 'http://network.invalid/Network.html#view='
            tab.goto(url+'list')
            status = tab.locator('[data-id="a1"] select').first
            expect(status).to_have_value('open')
            tab.goto(url+'magnetize')
            tab.locator('#wish').fill('Find a telescope <example>')
            tab.locator('[data-save]').click()
            expect(tab.locator('[data-match]')).to_have_text('Find a telescope <example>')
            tab.reload()
            tab.locator('[data-match]').click()
            expect(tab.locator('#result')).to_contain_text('Shared words')
            status.select_option('waiting')
            expect(tab.locator('#notice')).to_contain_text('Saved')
            for view in ['board','people&pid=p1','home','list','magnetize']:
                tab.goto(url+view)
                tab.reload()
                expect(status).to_have_value('waiting')
                if view == 'board':
                    expect(tab.locator('[data-drop="waiting"] [data-id="a1"]')).to_have_count(1)
            browser.close()
            if errors:
                raise AssertionError(errors)
            print('Fictional ask persisted in board, person, dashboard and list after reload.')
    finally:
        test.doCleanups()


if __name__ == '__main__':
    main()
