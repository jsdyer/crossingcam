"""Exercise the same game and evidence links at a project subpath on two screens."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(page, url, width, screenshots):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url)
    page.locator('#picks button').first.wait_for()
    page.evaluate('document.fonts.ready')
    assert page.locator('#where').inner_text() == 'TCH Beehive East · Lake Louise'
    assert page.locator('#picks button').first.inner_text() == 'Grizzly bears'
    assert page.locator('#picks svg').first.evaluate('e => e.getBBox().width > 40')

    def fits(name):
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        if screenshots:
            page.screenshot(path=str(screenshots / f'{name}-{width}.png'), full_page=True)

    fits('quiz')
    for i, pick in enumerate([0, 1, 1, 0, 0]):
        page.locator('#picks button').nth(pick).press('Enter')
        assert page.locator('#points').text_content() == f'Score {i+1}/5'
        assert page.locator('#picks button:disabled').count() == 2
        assert page.locator('#evidence a').last.get_attribute('href').endswith('_data.csv')
        if i == 0:
            assert page.locator('#picks strong').all_text_contents() == ['13', '11']
            page.locator('#open').click()
            assert page.url.endswith('#record=11')
            assert '44' in page.locator('.bar').first.inner_text()
            assert page.locator('.bar.absent').count() == 2
            page.locator('.bar').filter(has_text='Grizzly bears').click()
            assert 'Column K' in page.locator('#cell').inner_text()
            assert '13' in page.locator('#cell').inner_text()
            page.locator('#play').click()
            assert page.locator('#feedback').is_visible()
        if i == 4:
            assert 'Final score 5 of 5.' in page.locator('#result').inner_text()
        page.locator('#next').click()
    assert page.locator('#points').text_content() == 'Score 0/5'
    page.locator('#browse').click()
    assert page.locator('#record option').count() == 181
    page.locator('#subject').select_option('lynx')
    assert page.locator('#record option').count() == 8
    with page.expect_download() as action:
        page.locator('#export').click()
    assert len(action.value.path().read_text().splitlines()) == 9
    page.locator('#region').select_option('Lake Louise')
    page.locator('#phrase').fill('Beehive')
    assert page.locator('#record option').count() == 1
    page.locator('#year').select_option('2014')
    assert page.locator('#records').is_hidden()
    assert 'No matches' in page.locator('#matches').inner_text()
    page.locator('#reset').click()
    page.locator('#examples button').nth(2).click()
    assert page.url.endswith('#record=44')
    assert 'Jan 4, 2017 only' in page.locator('#range').inner_text()
    assert page.locator('.bar.absent').count() == 6
    assert page.locator('.bar').filter(has_text='Deer').locator('b').inner_text() == '0'
    page.locator('#same button').filter(has_text='2016').click()
    assert page.url.endswith('#record=43')
    page.locator('#record').select_option('24')
    assert page.url.endswith('#record=24')
    assert page.locator('.bar').first.locator('b').inner_text() == '2,166'
    page.locator('#share').click()
    page.locator('#copied').wait_for()
    assert page.locator('#copied').inner_text() == 'Record link copied.' or page.locator('#copied input').count()
    with page.expect_download() as action:
        page.locator('#save').click()
    assert '"425","331","8","2166"' in action.value.path().read_text()
    page.reload()
    page.locator('#record').wait_for()
    assert page.locator('#record').input_value() == '24'
    assert page.locator('#original a').get_attribute('href') == page.locator('#source').get_attribute('href')
    assert page.locator('#edition').inner_text().endswith('2026-12-23')
    page.locator('#forward').click()
    assert page.url.endswith('#record=25')
    page.locator('#prev').click()
    assert page.url.endswith('#record=24')
    fits('records')
    assert not errors, errors


def main():
    screenshots = ROOT / 'browser-checks'
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temp:
        shutil.copytree(ROOT / 'dist', Path(temp) / 'crossingcam')
        server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=temp))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch()
                for width in (320, 1280):
                    page = browser.new_page(viewport={'width':width, 'height':850})
                    check(page, f'http://127.0.0.1:{server.server_port}/crossingcam/', width, screenshots)
                    page.close()
                browser.close()
        finally:
            server.shutdown()
    print('Game, replay, source records, filters, links and CSV downloads passed on phone and desktop.')


if __name__ == '__main__':
    main()
