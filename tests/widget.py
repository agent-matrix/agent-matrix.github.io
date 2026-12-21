"""Small browser contract test. No calls to the external Space."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for width,height in [(390,780),(1280,800)]:
        page = browser.new_page(viewport=dict(width=width,height=height))
        page.set_default_timeout(7000)
        requests = []
        def intercept(route):
            request = route.request
            headers = {"Access-Control-Allow-Origin":"http://127.0.0.1:8000",
                       "Access-Control-Allow-Headers":"content-type",
                       "Access-Control-Allow-Methods":"POST"}
            if request.method == 'OPTIONS':
                route.fulfill(status=204, headers=headers)
                return
            requests.append(request.post_data_json)
            if len(requests)>1:
                route.fulfill(status=429,headers=headers)
                return
            import json
            source = 'https://github.com/agent-matrix/matrix-cli/blob/' + 'a'*40 + '/README.md#L1-L40'
            final = dict(answer='<img src=x> Try pip [1]', sources=[source,'javascript:alert(1)'])
            route.fulfill(headers=headers, content_type='text/event-stream',
                          body='data: {"delta":"Draft"}\n\ndata: '+json.dumps(final)+'\n\ndata: [DONE]\n\n')
        page.route('**/v1/chat/stream',intercept)
        page.goto('http://127.0.0.1:8000/', wait_until='domcontentloaded')
        widget = page.locator('matrix-chat')
        widget.get_by_text('Ask Matrix AI',exact=True).click()
        rect = widget.get_by_role('dialog').bounding_box()
        assert rect['x']>=0 and rect['y']>=0 and rect['x']+rect['width']<=width
        widget.get_by_text('How do I install Matrix CLI?').click()
        widget.get_by_text('Try pip',exact=False).wait_for()
        assert widget.locator('.history img').count()==0
        assert widget.locator('.history a').count()==1
        assert requests[0]['query']=='How do I install Matrix CLI?'
        widget.get_by_text('New chat').click()
        assert widget.locator('.history a').count()==0
        widget.get_by_role('textbox').fill('Test')
        widget.get_by_role('textbox').press('Enter')
        widget.get_by_text('Too many requests.',exact=False).wait_for()
        assert requests[0]['session_id']!=requests[1]['session_id']
        widget.get_by_role('textbox').press('Escape')
        assert widget.get_by_text('Ask Matrix AI',exact=True).is_visible()
        page.close()
    browser.close()
