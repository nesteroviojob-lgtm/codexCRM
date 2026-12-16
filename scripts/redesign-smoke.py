"""Test a same-origin upgrade with synthetic financial records and a previous build.

After npm run build, set CRM_PREVIOUS_DIST to the old dist/ directory to exercise
both versions. Without it this checks a stored v1 workspace against the new build.
"""
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright, expect

KEY = 'dolya-crm-v1'
COPY = 'dolya-crm-before-redesign-v1'
ORIGIN = 'http://localhost:4998/'
CURRENT = Path(__file__).resolve().parents[1] / 'dist'
PREVIOUS = os.environ.get('CRM_PREVIOUS_DIST')
OUT = Path('test-results')
OUT.mkdir(exist_ok=True)


def project(key, name, client, code, color, archived=False):
    return dict(id=key, name=name, client=client, code=code, color=color,
                sheetUrl='', note='', archived=archived, stages=[])


def fixture():
    projects = [
        project('north', 'Личный кабинет', 'Студия Север', 'ЛК', '#dae9ee'),
        project('mayak', 'Мобильный банк', 'Маяк', 'МБ', '#f2e4d7'),
        project('forma', 'Интернет-магазин', 'Форма', 'ИМ', '#e4e4f0'),
        project('atlas', 'Сайт агентства', 'Атлас', 'СА', '#dce9df'),
        project('old', 'Брендинг', 'Линия', 'БР', '#eee4e8', archived=True),
    ]
    payments = []

    def pay(entry, value, date, note=''):
        payments.append(dict(id=f'p{len(payments)}', entryId=entry, date=date,
                             amount=value, note=note))

    def stage(idx, key, title, bonus, date, closed=True):
        projects[idx]['stages'].append(dict(id=key, name=title, amount=bonus * 10,
            rate=10, dueDate=date, closedDate=date if closed else '',
            status='closed' if closed else 'active'))

    for idx, value in enumerate([12500, 32600, 7400, 24850, 48700]):
        month = f'2026-{idx + 6:02d}'
        for day in ('01', '15'):
            date = month + '-' + day
            pay('salary-' + date, 20000, date)
        stage(idx, 'old' + month, 'Концепция', value, month + '-05')
        pay('old' + month, value, month + '-15')
    pay('salary-2026-11-01', 20000, '2026-11-01')
    stage(0, 'ui', 'Интерфейс', 18600, '2026-10-28')
    pay('ui', 18600, '2026-11-06', 'Полная выплата')
    stage(1, 'app', 'Разработка', 26800, '2026-11-08')
    pay('app', 12100.25, '2026-11-09', 'Первая часть')
    pay('app', 4199.75, '2026-11-11', 'Вторая часть')
    stage(2, 'store', 'Каталог', 14500, '2026-11-12', False)
    stage(3, 'front', 'Вёрстка', 9400, '2026-10-25')
    pay('front', 9400, '2026-11-03')
    stage(0, 'tests', 'Тестирование', 11500, '2026-12-09', False)
    stage(1, 'build', 'Запуск', 16000, '2026-12-10', False)
    stage(1, 'post', 'Поддержка', 7500, '2027-01-15', False)
    return dict(version=1, demo=False, projects=projects, payments=payments,
                settings=dict(name='Личное пространство', rate=10, startMonth='2026-06',
                              salaryPlans=[dict(first=20000, second=20000, **{'from': '2026-06'})]))


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CRM_BROWSER_PATH', '/usr/bin/chromium'),
                                 args=['--no-sandbox'])
    page = browser.new_page(viewport=dict(width=1440, height=920), locale='ru-RU',
                            timezone_id='Asia/Tomsk', reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.clock.set_fixed_time(datetime(2026, 11, 12, 6, tzinfo=timezone.utc))
    data = fixture()
    root = Path(PREVIOUS).resolve() if PREVIOUS else CURRENT

    def serve(route):
        path = (root / (urlparse(route.request.url).path.lstrip('/') or 'index.html')).resolve()
        if path.is_relative_to(root) and path.is_file():
            route.fulfill(path=path)
        elif path.name == 'seed':
            route.fulfill(body='<html></html>', content_type='text/html')
        else:
            route.abort()

    page.route(ORIGIN + '**', serve)
    page.goto(ORIGIN + 'seed')
    page.evaluate('args=>localStorage.setItem(...args)', [KEY, json.dumps(data)])

    def stored(key):
        return page.evaluate('k=>localStorage.getItem(k)', key)

    if PREVIOUS:
        page.goto(ORIGIN)
        expect(page.get_by_role('heading', name='Обзор доходов')).to_be_visible()
        assert stored(COPY) is None
    original = stored(KEY)
    assert json.loads(original) == data
    root = CURRENT
    page.goto(ORIGIN)
    expect(page.locator('.hero-amount')).to_contain_text('109 300 ₽')
    expect(page.locator('.progress')).to_contain_text('64 300 ₽')
    assert stored(KEY) == original == stored(COPY)

    def capture(name, widths):
        page.evaluate('document.fonts.ready')
        for width in widths:
            page.set_viewport_size(dict(width=width, height=900))
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (name, width)
            if width in (390, 768, 1440, 1024):
                page.screenshot(path=OUT / f'{name}-{width}.png', full_page=True)
        page.set_viewport_size(dict(width=1440, height=920))

    capture('dashboard', (320, 360, 390, 430, 520, 670, 768, 900, 1024, 1152, 1280, 1440))
    page.get_by_role('button', name='План', exact=True).click()
    page.locator('.column').nth(3).click()
    expect(page.get_by_label('Выбрать месяц')).to_have_value('2026-09')
    page.get_by_role('button', name='Текущий месяц').click()
    page.keyboard.press('Control+k')
    page.get_by_role('searchbox').fill('Север')
    page.locator('.search-popover a').click()
    expect(page.locator('h1')).to_have_text('Личный кабинет')
    capture('project', (320, 390, 768, 1440))
    page.get_by_role('link', name='Настройки').click()
    capture('settings', (320, 390, 768, 1440))
    for label in ('Скачать копию', 'Копия до редизайна'):
        with page.expect_download() as download:
            page.get_by_role('button', name=label, exact=True).click()
        assert json.loads(download.value.path().read_text()) == data
    assert stored(KEY) == original == stored(COPY)
    page.get_by_label('Название пространства').fill('Обновлено')
    page.locator('.settings-section').first.locator('button.primary').click()
    page.reload()
    expect(page.get_by_label('Название пространства')).to_have_value('Обновлено')
    assert json.loads(stored(KEY))['payments'] == data['payments']
    assert stored(COPY) == original
    # A full store must not prevent opening or exporting the original data.
    page.evaluate('args=>{localStorage.removeItem(args[0]); localStorage.setItem(args[1], args[2])}',
                  [COPY, KEY, original])
    page.add_init_script("""const realSet = Storage.prototype.setItem;
        Storage.prototype.setItem = function(key, value) {
          if (key === 'dolya-crm-before-redesign-v1') throw new DOMException('Full','QuotaExceededError');
          return realSet.call(this, key, value);
        };""")
    page.goto(ORIGIN)
    expect(page.get_by_role('alert')).to_contain_text('дополнительную копию')
    with page.expect_download() as download:
        page.get_by_role('alert').get_by_role('button', name='Скачать копию').click()
    assert json.loads(download.value.path().read_text()) == data
    assert stored(KEY) == original and stored(COPY) is None
    # Malformed storage must stay available for recovery, even after reloading.
    page.evaluate("k=>localStorage.setItem(k, 'invalid')", KEY)
    page.reload()
    expect(page.get_by_role('alert')).to_contain_text('Не удалось прочитать')
    assert stored(KEY) == 'invalid'
    assert not errors, errors
    print(f"PASS: {len(data['payments'])} payments, {len(data['projects'])} projects, current and original downloads, edit/reload, layouts. Previous build: {bool(PREVIOUS)}")
    browser.close()
