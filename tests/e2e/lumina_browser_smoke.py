"""Rendered UX smoke on production dist, with isolated, synthetic browser-only API fixtures.

Run after `pnpm build`: python tests/e2e/lumina_browser_smoke.py --browser chromium
No deployed URL, remote account, real workspace, or OAuth credential is used.
"""
import argparse
import json
import os
import threading
from datetime import datetime, timedelta, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
DIST = ROOT / 'dist'
USER_ID = '00000000-0000-4000-8000-000000000001'
WORKSPACE_ID = '00000000-0000-4000-8000-000000000002'
CLIENT_ID = '00000000-0000-4000-8000-000000000003'
PROJECT_ID = '00000000-0000-4000-8000-000000000004'
SECOND_PROJECT_ID = '00000000-0000-4000-8000-000000000005'
SHARE_TOKEN = '0123456789abcdef0123456789abcdef'
# Exercise a device-local calendar day that differs from the UTC day.
DEVICE_TIMEZONE = 'Asia/Jakarta'
NOW = datetime(2026, 12, 26, 17, 30, tzinfo=timezone.utc)
DEVICE_DATE = NOW.astimezone(ZoneInfo(DEVICE_TIMEZONE)).date()
DATE = DEVICE_DATE.isoformat()
assert NOW.date().isoformat() == '2026-12-26' and DATE == '2026-12-27'
STAMP = NOW.isoformat().replace('+00:00', 'Z')
SESSION = {'user': {'id': USER_ID, 'email': 'fixture@example.invalid',
                    'user_metadata': {'full_name': 'Fixture owner'}},
           'expiresAt': (NOW + timedelta(hours=2)).isoformat().replace('+00:00', 'Z'), 'isDevAdmin': True}
WORKSPACE = {'id': WORKSPACE_ID, 'name': 'Sample Editorial Studio', 'role': 'owner'}
CLIENT = {'id': CLIENT_ID, 'display_name': 'Sample Creative Collective',
          'client_type': 'business', 'email': None, 'phone': None}


def project(project_id, title, number, status):
    return {'id': project_id, 'workspace_id': WORKSPACE_ID, 'client_id': CLIENT_ID,
            'title': title, 'project_number': number, 'status': status, 'currency': 'IDR',
            'client_approved_at': None, 'closed_at': None, 'force_closed_at': None,
            'force_close_reason': None, 'reopened_at': None, 'created_at': STAMP,
            'updated_at': STAMP, 'client': CLIENT}


PROJECTS = [project(PROJECT_ID, 'Editorial portrait session', 'LM-0048', 'active'),
            project(SECOND_PROJECT_ID, 'Autumn campaign photography and studio production', 'LM-0049', 'draft')]
DASHBOARD = {
    'activeProjects': PROJECTS[:1],
    'attentionItems': [
        {'id': 'payment-fixture', 'type': 'overdue_payment', 'title': 'Second instalment',
         'subtitle': 'Payment overdue', 'dueDate': (DEVICE_DATE - timedelta(days=2)).isoformat(),
         'projectId': PROJECT_ID, 'projectTitle': PROJECTS[0]['title'], 'amount': 1750000, 'severity': 'high'},
        {'id': 'revision-fixture', 'type': 'revision_requested', 'title': 'Cover image selection',
         'subtitle': 'Awaiting revision', 'dueDate': DATE, 'projectId': PROJECT_ID,
         'projectTitle': PROJECTS[0]['title'], 'severity': 'medium'}],
    'todayItems': [{'id': 'agenda-fixture', 'type': 'session', 'title': 'Studio portrait shoot',
                    'subtitle': CLIENT['display_name'], 'timeOrStatus': '09:00–12:00',
                    'projectId': PROJECT_ID, 'projectTitle': PROJECTS[0]['title'], 'location': 'Studio 2'}],
    'upcomingSessions': [{'id': 'shoot-fixture', 'project_id': PROJECT_ID, 'date': DATE,
                          'type': 'shoot', 'title': 'Autumn campaign lighting test',
                          'start_time': '09:00', 'location': 'Studio 2', 'project': {'title': PROJECTS[0]['title']}}],
    'metrics': {'activeProjectsCount': 1, 'unpaidReceivablesTotal': 123456789012,
                'receivedRevenueTotal': 8750000, 'sessionsScheduledThisMonth': 3},
}


class SpaHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        url_path = urlparse(self.path).path
        if url_path.startswith('/api/'):
            self.send_error(404, 'Fixture must be intercepted by browser test')
            return
        if not Path(self.translate_path(url_path)).exists() and '.' not in url_path.rsplit('/', 1)[-1]:
            self.path = '/index.html'
        super().do_GET()

    def log_message(self, *_args):
        pass


def setup_fixture(context, origin, authenticated, unexpected):
    admissions = []
    def handle(route):
        u = urlparse(route.request.url)
        if f'{u.scheme}://{u.netloc}' != origin:
            unexpected.append(f'External request: {u.scheme}://{u.netloc}{u.path}')
            route.abort()
            return
        if not u.path.startswith('/api/'):
            route.continue_()
            return
        if u.path == '/api/auth/session' and route.request.method == 'GET':
            data = SESSION if authenticated else None
        elif authenticated and u.path == '/api/auth/workspace' and route.request.method == 'POST':
            data = WORKSPACE
        elif not authenticated and u.path == '/api/domain/getPublicProjectStatusRpc' and route.request.method == 'POST':
            assert route.request.post_data_json['args'] == [SHARE_TOKEN]
            data = {'items': [{'kind': 'file', 'id': 'file-fixture', 'label': 'Raw photo gallery', 'href': 'https://example.test/raw-gallery'}, {'kind': 'stage', 'id': 'stage-fixture', 'label': 'Editing', 'status': 'active'}]}
        elif authenticated and u.path == '/api/admin/admissions' and route.request.method == 'GET':
            data = admissions
        elif authenticated and u.path == '/api/admin/admissions' and route.request.method == 'POST':
            payload = route.request.post_data_json
            assert payload in [{'action': 'grant', 'email': 'staff@example.test'}, {'action': 'revoke', 'email': 'staff@example.test'}]
            if payload['action'] == 'grant':
                admissions[:] = [{'email': payload['email'], 'granted_at': STAMP, 'revoked_at': None}]
            else:
                assert len(admissions) == 1 and admissions[0]['email'] == payload['email']
                admissions[0]['revoked_at'] = STAMP
            data = admissions
        elif authenticated and u.path == '/api/domain/fetchWorkspaceDashboardData' and route.request.method == 'POST':
            assert route.request.post_data_json['args'] == [WORKSPACE_ID, DATE], 'Dashboard must send the exact workspace and device-local date (not the UTC day)'
            data = DASHBOARD
        elif authenticated and u.path == '/api/domain/fetchProjects' and route.request.method == 'POST':
            args = route.request.post_data_json['args']
            assert args[0] == WORKSPACE_ID
            selected = args[1] if len(args) > 1 else 'all'
            data = PROJECTS if selected == 'all' else [p for p in PROJECTS if p['status'] == selected]
        else:
            unexpected.append(f'Unmodeled API: {route.request.method} {u.path}')
            route.fulfill(status=404, content_type='application/json', body=json.dumps({'error': {'code': 'UNMODELED_TEST_ROUTE', 'message': 'Unexpected fixture operation'}}))
            return
        route.fulfill(status=200, content_type='application/json', body=json.dumps({'data': data}))
    context.route('**/*', handle)


def check_fit(page, label):
    geometry = page.evaluate('''() => ({width: document.documentElement.clientWidth,
        scroll: document.documentElement.scrollWidth, height: innerHeight})''')
    assert geometry['scroll'] <= geometry['width'] + 1, f'{label}: horizontal page overflow {geometry}'


def check_tap_target(locator, label):
    box = locator.bounding_box()
    assert box and box['height'] >= 43.5 and box['width'] >= 43.5, f'{label}: touch target {box}'


def capture(page, output, name):
    page.screenshot(path=str(output / f'{name}.png'), full_page=True, animations='disabled')


def verify_screens(browser, browser_name, origin, output, width, height, reduced):
    name = f'{browser_name}-{width}x{height}' + ('-reduced' if reduced else '')
    is_touch = width <= 430
    common = {'viewport': {'width': width, 'height': height}, 'device_scale_factor': 1,
              'has_touch': is_touch, 'is_mobile': is_touch, 'service_workers': 'block',
              'reduced_motion': 'reduce' if reduced else 'no-preference',
              'timezone_id': DEVICE_TIMEZONE}
    errors = []
    unexpected = []
    context = browser.new_context(**common)
    try:
        setup_fixture(context, origin, False, unexpected)
        page = context.new_page()
        page.clock.set_fixed_time(NOW)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(origin + '/login', wait_until='domcontentloaded')
        expect(page.get_by_role('heading', name='Lumina', exact=True)).to_be_visible()
        expect(page.get_by_role('button', name='Continue with Google')).to_be_visible()
        check_fit(page, name + ' login')
        if is_touch:
            check_tap_target(page.get_by_role('button', name='Continue with Google'), 'Google sign-in')
        capture(page, output, name + '-login')
        page.goto(origin + '/share/' + SHARE_TOKEN, wait_until='domcontentloaded')
        expect(page.get_by_role('heading', name='Shared items', exact=True)).to_be_visible()
        expect(page.get_by_text('Raw photo gallery', exact=True)).to_be_visible()
        expect(page.get_by_text('Editing', exact=True)).to_be_visible()
        file_link = page.get_by_test_id('public-file-download-file-fixture')
        expect(file_link).to_have_attribute('href', 'https://example.test/raw-gallery')
        expect(file_link).to_have_attribute('rel', 'noopener noreferrer')
        expect(page.get_by_text(PROJECTS[0]['title'], exact=True)).to_have_count(0)
        expect(page.get_by_text(CLIENT['display_name'], exact=True)).to_have_count(0)
        expect(page.locator('meta[name=robots]')).to_have_attribute('content', 'noindex,nofollow')
        expect(page.locator('meta[name=referrer]')).to_have_attribute('content', 'no-referrer')
        check_fit(page, name + ' selected share')
        capture(page, output, name + '-selected-share')
    finally:
        context.close()

    context = browser.new_context(**common)
    try:
        setup_fixture(context, origin, True, unexpected)
        page = context.new_page()
        page.clock.set_fixed_time(NOW)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(origin + '/', wait_until='domcontentloaded')
        expect(page.get_by_role('heading', name='Overview', exact=True)).to_be_visible()
        receivables = page.get_by_test_id('metric-unpaid-receivables')
        expect(receivables).to_have_text('Rp 123.456.789.012')
        if width <= 359:
            assert receivables.evaluate('el => el.getBoundingClientRect().height <= 2 * parseFloat(getComputedStyle(el).lineHeight) + 1'), 'Large currency amount breaks into more than two lines at 320px'
        expect(page.get_by_text('Second instalment', exact=True)).to_be_visible()
        expect(page.get_by_text('Autumn campaign lighting test', exact=True)).to_be_visible()
        check_fit(page, name + ' overview')
        desktop = page.get_by_role('navigation', name='Primary navigation')
        dock = page.get_by_role('navigation', name='Main navigation')
        nav = dock if width < 1024 else desktop
        other = desktop if width < 1024 else dock
        expect(nav).to_be_visible()
        expect(other).to_be_hidden()
        expect(nav.get_by_role('link', name='Overview')).to_have_attribute('aria-current', 'page')
        trigger = page.get_by_test_id('header-create-trigger')
        if is_touch:
            check_tap_target(trigger, 'New button')
            for link in nav.get_by_role('link').all():
                check_tap_target(link, link.get_attribute('aria-label') or 'Navigation link')
        capture(page, output, name + '-overview')
        trigger.focus()
        trigger.press('Enter')
        menu = page.get_by_role('menu', name='Create new')
        expect(menu).to_be_visible()
        expect(menu.get_by_role('menuitem', name='New Project')).to_be_focused()
        page.keyboard.press('ArrowDown')
        expect(menu.get_by_role('menuitem', name='Add Client')).to_be_focused()
        page.keyboard.press('Escape')
        expect(menu).to_be_hidden()
        expect(trigger).to_be_focused()
        if reduced:
            # The dock indicator must stay horizontally centered even with reduced motion.
            indicator = nav.get_by_role('link', name='Overview').locator('span[aria-hidden=true]').first
            box = indicator.bounding_box()
            link_box = nav.get_by_role('link', name='Overview').bounding_box()
            if width < 1024:
                assert box and link_box and abs((box['x'] + box['width']/2) - (link_box['x'] + link_box['width']/2)) <= 2, 'Reduced motion displaced dock indicator'
            durations = indicator.evaluate('(e) => getComputedStyle(e).transitionDuration').split(',')
            for duration in durations:
                assert float(duration.strip().rstrip('s')) <= 0.001, f'Reduced motion duration: {duration}'
        projects_link = nav.get_by_role('link', name='Projects')
        if is_touch:
            projects_link.tap()
        else:
            projects_link.click()
        expect(page.get_by_role('heading', name='Projects', exact=True)).to_be_visible()
        expect(page.get_by_test_id(f'project-card-{PROJECT_ID}')).to_be_visible()
        expect(page.get_by_test_id(f'project-card-{SECOND_PROJECT_ID}')).to_be_visible()
        expect(projects_link).to_have_attribute('aria-current', 'page')
        check_fit(page, name + ' projects')
        capture(page, output, name + '-projects')
        search = page.get_by_role('textbox', name='Search projects by title, client, or number')
        search.fill('LM-0048')
        expect(page.get_by_test_id(f'project-card-{PROJECT_ID}')).to_be_visible()
        expect(page.get_by_test_id(f'project-card-{SECOND_PROJECT_ID}')).to_be_hidden()
        search.fill('')
        page.get_by_test_id('filter-draft').click()
        expect(page.get_by_test_id(f'project-card-{SECOND_PROJECT_ID}')).to_be_visible()
        expect(page.get_by_test_id(f'project-card-{PROJECT_ID}')).to_be_hidden()
        check_fit(page, name + ' filtered projects')
        # Mobile bottom dock never hides last project card when page scrolls to the end.
        if is_touch:
            card = page.get_by_test_id(f'project-card-{SECOND_PROJECT_ID}')
            card.scroll_into_view_if_needed()
            page.evaluate("window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'})")
            card_box, dock_box = card.bounding_box(), dock.bounding_box()
            assert card_box and dock_box and card_box['y'] + card_box['height'] <= dock_box['y'] + 1, 'Bottom dock overlaps final project card'
        nav.get_by_role('link', name='Settings').click()
        page.get_by_test_id('settings-card-access-admissions').click()
        expect(page.get_by_role('heading', name='Access admissions', exact=True)).to_be_visible()
        expect(page.get_by_text('No accounts approved yet.', exact=False)).to_be_visible()
        page.get_by_label('Google account email').fill('staff@example.test')
        page.get_by_role('button', name='Approve access').click()
        expect(page.get_by_text('staff@example.test', exact=True)).to_be_visible()
        page.get_by_role('button', name='Revoke access').click()
        expect(page.get_by_role('button', name='Confirm revoke')).to_be_visible()
        page.get_by_role('button', name='Confirm revoke').click()
        expect(page.get_by_role('button', name='Restore access')).to_be_visible()
        check_fit(page, name + ' admissions')
        capture(page, output, name + '-admissions')
    except Exception:
        capture(page, output, name + '-failure')
        raise
    finally:
        context.close()
    assert not errors, f'{name}: browser errors {errors}'
    assert not unexpected, f'{name}: unmodeled requests {unexpected}'
    print(f'PASS {name}: login, overview, projects, layout, navigation, keyboard, filters, admissions, touch/reduced-motion as applicable', flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--browser', choices=['chromium', 'webkit'], required=True)
    parser.add_argument('--output', default='browser-artifacts')
    args = parser.parse_args()
    if not (DIST / 'index.html').exists():
        raise RuntimeError('Build production dist before running browser smoke')
    output = Path(args.output).resolve()
    output.mkdir(parents=True, exist_ok=True)
    handler = partial(SpaHandler, directory=str(DIST))
    server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    origin = f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as playwright:
            engine = getattr(playwright, args.browser)
            launch_options = {'headless': True}
            if os.environ.get('LUMINA_BROWSER_EXECUTABLE'):
                launch_options['executable_path'] = os.environ['LUMINA_BROWSER_EXECUTABLE']
            browser = engine.launch(**launch_options)
            try:
                for width, height, reduced in [(1440, 900, False), (1024, 768, False), (1023, 768, False), (390, 844, False), (320, 750, True)]:
                    verify_screens(browser, args.browser, origin, output, width, height, reduced)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=5)


if __name__ == '__main__':
    main()
