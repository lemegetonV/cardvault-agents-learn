// Small enhancements. Every page reads fully without this script.
(function () {
  // Header menu on small screens
  const menu = document.querySelector('.menu-btn');
  const nav = document.querySelector('.site-nav');
  if (menu && nav) {
    menu.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      menu.setAttribute('aria-expanded', String(open));
    });
  }

  // Light/dark switch. Starts from the browser's setting; a click is remembered.
  const themeBtn = document.querySelector('.theme-btn');
  if (themeBtn) {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const current = () => root.dataset.theme || (media.matches ? 'dark' : 'light');
    const label = () => {
      const next = current() === 'dark' ? 'light' : 'dark';
      themeBtn.setAttribute('aria-label', `Switch to ${next} mode`);
      themeBtn.title = `Switch to ${next} mode`;
    };
    themeBtn.addEventListener('click', () => {
      const next = current() === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      try { localStorage.setItem('theme', next); } catch (e) { /* private mode: not remembered */ }
      label();
    });
    media.addEventListener('change', label);
    label();
  }

  // Step-through sequence diagrams
  document.querySelectorAll('.stepper').forEach((fig) => {
    const data = JSON.parse(fig.querySelector('.steps-data').textContent);
    const msgs = [...fig.querySelectorAll('.msg')];
    const note = fig.querySelector('.note');
    const count = fig.querySelector('.count');
    const next = fig.querySelector('[data-act="next"]');
    const prev = fig.querySelector('[data-act="prev"]');
    const all = fig.querySelector('[data-act="all"]');
    let i = -1;
    fig.classList.add('enhanced');
    const render = () => {
      if (i < 0) {
        fig.classList.remove('active');
        msgs.forEach((m) => m.classList.remove('now', 'past'));
        note.innerHTML = `<b>How to use this</b>Press Start to walk through the ${data.length} messages one at a time. Each step explains what travels and why.`;
        count.textContent = `${data.length} steps`;
        next.textContent = 'Start';
        prev.disabled = true;
        next.disabled = false;
        return;
      }
      fig.classList.add('active');
      msgs.forEach((m, k) => {
        m.classList.toggle('now', k === i);
        m.classList.toggle('past', k < i);
      });
      note.innerHTML = `<b>Step ${i + 1} · ${escapeHtml(data[i].label)}</b>${data[i].note}`;
      count.textContent = `Step ${i + 1} of ${data.length}`;
      next.textContent = i === data.length - 1 ? 'Finished' : 'Next';
      next.disabled = i === data.length - 1;
      prev.disabled = false;
    };
    next.addEventListener('click', () => { if (i < data.length - 1) { i += 1; render(); } });
    prev.addEventListener('click', () => { i -= 1; render(); });
    all.addEventListener('click', () => { i = -1; render(); });
    fig.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' && i < data.length - 1) { i += 1; render(); }
      if (e.key === 'ArrowLeft' && i >= 0) { i -= 1; render(); }
    });
  });

  // Check-yourself questions
  document.querySelectorAll('.check').forEach((box) => {
    const answer = Number(box.dataset.answer);
    const why = box.querySelector('.why');
    box.querySelectorAll('.opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        const picked = Number(btn.dataset.i);
        box.querySelectorAll('.opt').forEach((b) => {
          b.disabled = true;
          if (Number(b.dataset.i) === answer) b.classList.add('right');
        });
        if (picked !== answer) btn.classList.add('wrong');
        why.hidden = false;
        why.insertAdjacentHTML('afterbegin', `<strong>${picked === answer ? 'Right.' : 'Not quite.'}</strong> `);
      });
    });
  });

  // Interactive service map
  const map = document.querySelector('svg.map.interactive');
  const panel = document.querySelector('.panel');
  const infoEl = document.getElementById('map-data');
  if (map && panel && infoEl) {
    const info = JSON.parse(infoEl.textContent);
    const overview = panel.innerHTML;
    const nodes = [...map.querySelectorAll('.map-node')];
    const edges = [...map.querySelectorAll('.edge')];
    const select = (id) => {
      if (!id) {
        map.classList.remove('has-sel');
        nodes.forEach((n) => n.classList.remove('sel', 'near'));
        edges.forEach((e) => e.classList.remove('on'));
        panel.innerHTML = overview;
        bindPick();
        history.replaceState(null, '', location.pathname);
        return;
      }
      map.classList.add('has-sel');
      const near = new Set([id]);
      edges.forEach((e) => {
        const on = e.dataset.a === id || e.dataset.b === id;
        e.classList.toggle('on', on);
        if (on) { near.add(e.dataset.a); near.add(e.dataset.b); }
      });
      nodes.forEach((n) => {
        n.classList.toggle('sel', n.dataset.id === id);
        n.classList.toggle('near', near.has(n.dataset.id));
      });
      panel.innerHTML = info[id] || overview;
      const back = panel.querySelector('[data-clear]');
      if (back) back.addEventListener('click', () => select(null));
      history.replaceState(null, '', '#' + id);
    };
    const bindPick = () => panel.querySelectorAll('[data-pick]').forEach((b) =>
      b.addEventListener('click', () => select(b.dataset.pick)));
    bindPick();
    nodes.forEach((n) => {
      n.addEventListener('click', () => select(n.classList.contains('sel') ? null : n.dataset.id));
      n.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(n.dataset.id); }
        if (e.key === 'Escape') select(null);
      });
    });
    const start = location.hash.slice(1);
    if (start && info[start]) select(start);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  // Framework explorer: highlight the line or range in the address (#L12 or #L12-L30)
  const lines = document.querySelector('.ex-lines');
  if (lines) {
    const mark = () => {
      lines.querySelectorAll('tr.hit').forEach((r) => r.classList.remove('hit'));
      const m = location.hash.match(/^#L(\d+)(?:-L(\d+))?$/);
      if (!m) return;
      const from = Number(m[1]), to = Number(m[2] || m[1]);
      for (let n = from; n <= to; n += 1) document.getElementById(`L${n}`)?.classList.add('hit');
      document.getElementById(`L${from}`)?.scrollIntoView({ block: 'start' });
    };
    mark();
    window.addEventListener('hashchange', mark);
  }

  // "On this page": highlight the section being read.
  const tocLinks = [...document.querySelectorAll('.toc a')];
  if (tocLinks.length) {
    const heads = tocLinks.map((a) => document.getElementById(a.getAttribute('href').slice(1)));
    let queued = false;
    const update = () => {
      queued = false;
      let current = -1;
      heads.forEach((h, k) => { if (h && h.getBoundingClientRect().top < window.innerHeight * 0.35) current = k; });
      tocLinks.forEach((a, k) => a.classList.toggle('here', k === current));
    };
    window.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  // Screenshots: click or tap to see one full size; click again or press Escape to close.
  document.addEventListener('click', (e) => {
    const img = e.target.closest && e.target.closest('.shot img');
    if (!img) return;
    const layer = document.createElement('div');
    layer.className = 'zoom';
    layer.setAttribute('role', 'dialog');
    layer.setAttribute('aria-label', img.alt || 'Screenshot');
    const big = document.createElement('img');
    big.src = img.currentSrc || img.src;
    big.alt = img.alt;
    layer.appendChild(big);
    const close = () => { layer.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (k) => { if (k.key === 'Escape') close(); };
    layer.addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    document.body.appendChild(layer);
  });
  // A moment in the chat: messages appear one at a time.
  document.querySelectorAll('.chat.play').forEach((fig) => {
    const items = [...fig.querySelectorAll('.chat-body > *')];
    const next = fig.querySelector('[data-chat="next"]');
    const all = fig.querySelector('[data-chat="all"]');
    let shown = 1;
    const update = () => {
      items.forEach((el, i) => { el.hidden = i >= shown; });
      const done = shown >= items.length;
      next.disabled = done; all.disabled = done;
      next.textContent = done ? 'That is the whole chat' : 'Next message';
    };
    next.addEventListener('click', () => { shown += 1; update(); items[shown - 1].classList.add('arrive'); });
    all.addEventListener('click', () => { shown = items.length; update(); });
    update();
  });

  // The idea in one picture: build a diagram one step at a time.
  document.querySelectorAll('.walk').forEach((fig) => {
    const steps = JSON.parse(fig.querySelector('.walk-data').textContent);
    const parts = [...fig.querySelectorAll('.ws')];
    const dots = [...fig.querySelectorAll('.walk-dots i')];
    const note = fig.querySelector('.walk-note');
    const next = fig.querySelector('[data-walk="next"]');
    const prev = fig.querySelector('[data-walk="prev"]');
    let at = 0; // 0 = everything shown, before Start
    fig.classList.add('enhanced');
    const show = () => {
      fig.classList.toggle('active', at > 0);
      parts.forEach((p) => {
        const s = Number(p.dataset.s);
        p.classList.toggle('later', at > 0 && s > at);
        p.classList.toggle('now', at > 0 && s === at);
      });
      dots.forEach((d, i) => { d.className = at === 0 ? '' : i + 1 < at ? 'done' : i + 1 === at ? 'now' : ''; });
      if (at > 0) note.innerHTML = `<b>Step ${at} of ${steps.length} · ${steps[at - 1].title}</b>${steps[at - 1].note}`;
      next.textContent = at === 0 ? 'Start' : at === steps.length ? 'Start again' : 'Next';
      prev.disabled = at <= 1;
    };
    next.addEventListener('click', () => { at = at >= steps.length ? 1 : at + 1; show(); });
    prev.addEventListener('click', () => { if (at > 1) { at -= 1; show(); } });
    show();
  });

  // Try it small: run a toy in the page with Pyodide, loaded only when someone presses Run.
  const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.29.5/full/';
  let pyReady = null;
  const loadPython = () => {
    if (!pyReady) {
      pyReady = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = PYODIDE + 'pyodide.js';
        s.onload = () => window.loadPyodide({ indexURL: PYODIDE }).then(resolve, reject);
        s.onerror = () => reject(new Error('Python could not be downloaded.'));
        document.head.appendChild(s);
      });
      pyReady.catch(() => { pyReady = null; });
    }
    return pyReady;
  };
  // Edit in place: the highlighted code becomes the editor. A see-through textarea lies exactly over
  // the code, and every keystroke repaints the colours underneath. "Restore original" puts it back.
  let hlReady = null;
  const loadHighlighter = () => {
    if (!hlReady) {
      hlReady = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = '/assets/highlight.min.js';
        s.onload = resolve;
        s.onerror = () => { hlReady = null; reject(new Error('highlighter')); };
        document.head.append(s);
      });
    }
    return hlReady;
  };
  const escHtml = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const codeEditor = (box, lang, indent, status, hint) => {
    const view = box.querySelector('.rp-view');
    const code = view.querySelector('code');
    const edit = box.querySelector('.rp-edit');
    const change = box.querySelector('.rp-change');
    const reset = box.querySelector('.rp-reset');
    const orig = box.querySelector('.rp-orig').value;
    const origHtml = code.innerHTML;
    const fit = () => { edit.style.width = `${view.offsetWidth}px`; edit.style.height = `${view.offsetHeight}px`; };
    const paint = () => {
      const v = edit.value;
      if (v === orig) code.innerHTML = origHtml;
      else code.innerHTML = (window.cvHighlight ? window.cvHighlight(v, lang) : escHtml(v)) + (v.endsWith('\n') ? ' ' : '');
      reset.disabled = v === orig;
      fit();
    };
    change.disabled = false;
    change.addEventListener('click', () => {
      box.classList.add('editing');
      edit.hidden = false; change.hidden = true; reset.hidden = false;
      status.textContent = hint;
      paint();
      loadHighlighter().then(paint, () => {});
      edit.focus();
      edit.setSelectionRange(0, 0);
    });
    edit.addEventListener('input', paint);
    edit.addEventListener('keydown', (e) => {
      if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); edit.setRangeText(indent, edit.selectionStart, edit.selectionEnd, 'end'); paint(); }
    });
    reset.addEventListener('click', () => { edit.value = orig; paint(); edit.focus(); });
    window.addEventListener('resize', () => { if (!edit.hidden) fit(); });
    return () => edit.value;
  };
  document.querySelectorAll('.runpy:not(.local)').forEach((box) => {
    const run = box.querySelector('.rp-run');
    const status = box.querySelector('.rp-status');
    const out = box.querySelector('.rp-out pre');
    const outBox = box.querySelector('.rp-out');
    const getCode = codeEditor(box, 'python', '    ', status, 'Type straight into the code above, then press Run. Restore original undoes every change.');
    run.disabled = false;
    outBox.classList.add('empty');
    out.textContent = 'Press Run to see what this program prints.';
    run.addEventListener('click', async () => {
      run.disabled = true;
      status.textContent = pyReady ? 'Running…' : 'Downloading Python, a few seconds the first time…';
      try {
        const py = await loadPython();
        const lines = [];
        py.setStdout({ batched: (t) => lines.push(t) });
        py.setStderr({ batched: (t) => lines.push(t) });
        const ns = py.globals.get('dict')();
        outBox.classList.remove('empty', 'error');
        const code = getCode();
        try {
          // Libraries that ship with Pyodide (fastapi, pydantic, httpx, sqlite3) load on first import.
          status.textContent = 'Loading the libraries this program imports…';
          await py.loadPackagesFromImports(code, { messageCallback: () => {} });  // keep "Loading…" lines out of the output
          status.textContent = 'Running…';
          await py.runPythonAsync(code, { globals: ns });
        } catch (err) {
          const msg = String(err.message || err).trim().split('\n');
          // Keep the useful end of the traceback: the line in the reader's code and the error.
          const start = msg.findIndex((l) => l.includes('File "<exec>"'));
          lines.push((start >= 0 ? msg.slice(start) : msg.slice(-3)).join('\n'));
          outBox.classList.add('error');
        } finally { ns.destroy(); }
        out.textContent = lines.join('\n') || '(the program printed nothing)';
        status.textContent = outBox.classList.contains('error') ? 'Python stopped with an error. Read the last line.' : 'Done. Change something and run it again.';
      } catch (err) {
        status.textContent = `${err.message} Download the file and run it with python3 instead.`;
      }
      run.disabled = false;
    });
  });

  // See it in CardVault: step through the numbered lines of real code.
  document.querySelectorAll('.codewalk').forEach((box) => {
    const notes = [...box.querySelectorAll('.cw-list li')].map((li) => li.innerHTML);
    const lines = [...box.querySelectorAll('.cw-line.stop')];
    const note = box.querySelector('.cw-note');
    const next = box.querySelector('[data-cw="next"]');
    const prev = box.querySelector('[data-cw="prev"]');
    let k = -1;
    box.classList.add('enhanced');
    const go = (n, scroll) => {
      k = n;
      lines.forEach((l) => l.classList.toggle('now', Number(l.dataset.k) === k));
      note.innerHTML = `<b>Stop ${k + 1} of ${notes.length}</b>${notes[k]}`;
      prev.disabled = k <= 0;
      next.textContent = k >= notes.length - 1 ? 'Start again' : 'Next';
      if (scroll) {
        const cur = lines.find((l) => Number(l.dataset.k) === k);
        const pre = box.querySelector('pre');
        if (cur) pre.scrollTo({ top: Math.max(0, cur.offsetTop - pre.clientHeight / 3), behavior: 'smooth' });
      }
    };
    box.querySelectorAll('.cw-n').forEach((b) => b.addEventListener('click', () => go(Number(b.dataset.k), false)));
    next.addEventListener('click', () => go(k >= notes.length - 1 ? 0 : k + 1, true));
    prev.addEventListener('click', () => go(Math.max(0, k - 1), true));
  });

  // Words defined once: tap a dotted word to see what it means.
  const closeWords = (except) => document.querySelectorAll('.wd-btn[aria-expanded="true"]').forEach((b) => {
    if (b === except) return;
    b.setAttribute('aria-expanded', 'false');
    b.nextElementSibling.hidden = true;
  });
  document.addEventListener('click', (e) => {
    const btn = e.target.closest && e.target.closest('.wd-btn');
    if (!btn) { if (!(e.target.closest && e.target.closest('.wd-pop'))) closeWords(null); return; }
    const pop = btn.nextElementSibling;
    const open = btn.getAttribute('aria-expanded') !== 'true';
    closeWords(btn);
    btn.setAttribute('aria-expanded', String(open));
    pop.hidden = !open;
    if (open) {
      // Keep the popup inside the screen.
      pop.style.left = '0px';
      const r = pop.getBoundingClientRect();
      const over = r.right - (document.documentElement.clientWidth - 12);
      if (over > 0) pop.style.left = `${-over}px`;
      const r2 = pop.getBoundingClientRect();
      if (r2.left < 12) pop.style.left = `${parseFloat(pop.style.left) + (12 - r2.left)}px`;
    }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeWords(null); });
})();
