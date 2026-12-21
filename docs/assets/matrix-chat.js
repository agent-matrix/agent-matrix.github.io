(() => {
  const script = document.currentScript;
  const endpoint = new URL('/v1/chat/stream', script.dataset.api);
  const host = document.createElement('matrix-chat');
  const root = host.attachShadow({mode: 'open'});
  const css = new URL('matrix-chat.css', script.src);
  root.innerHTML = `
    <link rel="stylesheet">
    <button class="launch" aria-expanded="false" aria-controls="panel">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="1.8" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-1-2V6a2 2 0 0 1 2-2Z"/><path d="M8 9h8M8 13h5"/></svg>
      Ask Matrix AI
    </button>
    <section hidden id="panel" role="dialog" aria-label="Ask Matrix AI">
      <header>
        <div><strong>Matrix AI</strong><small>AGENT MATRIX / DOCS</small></div>
        <button class="reset">New chat</button>
        <button class="close" aria-label="Close chat">×</button>
      </header>
      <div class="history" role="log" aria-label="Chat history"></div>
      <div class="ideas">
        <button>How do I install Matrix CLI?</button>
        <button>What is Matrix Hub?</button>
        <button>What does Matrix Guardian do?</button>
      </div>
      <form>
        <input aria-label="Question" maxlength="1000" required placeholder="Ask about Agent Matrix…" autocomplete="off">
        <button class="send" aria-label="Send question">↑</button>
      </form>
      <footer>Questions may go to AI providers. Avoid personal or secret information.</footer>
    </section>`;
  const $ = selector => root.querySelector(selector);
  host.hidden = true;
  $('link').onload = () => { host.hidden = false; };
  $('link').href = css.href;
  document.body.append(host);

  const history = $('.history'), input = $('input'), panel = $('#panel');
  let session, pending;
  function show(open) {
    panel.hidden = !open;
    $('.launch').hidden = open;
    $('.launch').setAttribute('aria-expanded', String(open));
    (open ? input : $('.launch')).focus({preventScroll:true});
  }
  function bubble(text, className = '') {
    const node = document.createElement('div');
    node.className = 'bubble ' + className;
    node.textContent = text;
    history.append(node);
    history.scrollTop = history.scrollHeight;
    return node;
  }
  function reset() {
    pending?.abort();
    pending = null;
    session = crypto.randomUUID();
    history.replaceChildren();
    bubble('What would you like to build? I can search the public Agent Matrix documentation.');
    $('.ideas').hidden = false;
    $('.send').disabled = false;
    input.value = '';
    if (!panel.hidden) input.focus();
  }
  function render(node, result) {
    // All model content stays text. Only pinned GitHub source URLs become links.
    node.textContent = result.answer;
    result.sources.forEach((value, i) => {
      if (!/^https:\/\/github\.com\/(?:agent-matrix\/[\w.-]+|ruslanmv\/matrix-knowledge)\/blob\/[a-f0-9]{40}\/README\.md(?:#L\d+-L\d+)?$/.test(value)) return;
      const link = document.createElement('a');
      link.textContent = '[' + (i + 1) + '] ' + new URL(value).pathname.split('/')[2] + ' ↗';
      link.href = value;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      node.append(link);
    });
    if (navigator.clipboard) {
      const copy = document.createElement('button');
      copy.textContent = 'Copy answer';
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(result.answer);
          copy.textContent = 'Copied';
        } catch { copy.textContent = 'Select text to copy'; }
      };
      node.append(copy);
    }
  }

  async function ask(query) {
    if (!query || pending) return;
    const controller = new AbortController();
    pending = controller;
    const timer = setTimeout(() => controller.abort(), 75000);
    input.value = '';
    $('.ideas').hidden = true;
    $('.send').disabled = true;
    bubble(query, 'mine');
    const reply = bubble('Searching documentation…');
    reply.setAttribute('aria-busy', 'true');
    try {
      const response = await fetch(endpoint, {
        method:'POST', credentials:'omit', signal:controller.signal,
        headers:{'Content-Type':'application/json'},
        body: JSON.stringify({query, session_id:session})
      });
      if (response.status === 429) {
        reply.textContent = 'Too many requests. Please try again in a minute.';
        return;
      }
      if (!response.ok || !response.headers.get('content-type')?.includes('text/event-stream')) {
        throw Error('Chat unavailable');
      }
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = '', draft = '', final = false;
      while (true) {
        const {value, done} = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split('\n');
        buffer = lines.pop();
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const data = line.slice(5).trim();
          if (data === '[DONE]') continue;
          const item = JSON.parse(data);
          if (typeof item.answer === 'string' && Array.isArray(item.sources)) {
            render(reply, item);
            final = true;
          } else if (!final && typeof item.delta === 'string') {
            draft += item.delta;
            reply.textContent = draft;
          }
          if (pending === controller) history.scrollTop = history.scrollHeight;
        }
      }
      if (!final) throw Error('Incomplete stream');
    } catch {
      reply.textContent = 'Matrix AI is unavailable. Try again or browse the repositories.';
      const docs = document.createElement('a');
      docs.href = 'https://github.com/agent-matrix';
      docs.textContent = 'Agent Matrix on GitHub ↗';
      reply.append(docs);
    } finally {
      clearTimeout(timer);
      reply.removeAttribute('aria-busy');
      if (pending === controller) {
        pending = null;
        $('.send').disabled = false;
        history.scrollTop = history.scrollHeight;
      }
    }
  }
  $('.launch').onclick = () => show(true);
  $('.close').onclick = () => show(false);
  $('.reset').onclick = reset;
  root.addEventListener('keydown', e => { if (e.key === 'Escape') show(false); });
  $('form').onsubmit = e => { e.preventDefault(); ask(input.value.trim()); };
  root.querySelectorAll('.ideas button').forEach(button => {
    button.onclick = () => { input.focus(); ask(button.textContent); };
  });
  reset();
})();
