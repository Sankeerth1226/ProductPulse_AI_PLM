// PAGE 9 — AI INSIGHTS ASSISTANT (Route: /ai-assistant)
window.PPPages = window.PPPages || {};
window.PPPages.aiAssistant = function (container, activeDs) {
  if (!window.__ppChatMessages) {
    window.__ppChatMessages = [
      {
        role: 'assistant',
        text: 'Welcome to the ProductPulse Local Statistical Insights Assistant. Ask about data quality, anomalies, normalization, Pearson correlations, Householder QR regression, or product lifecycle stages for the active dataset.'
      }
    ];
  }

  const prompts = [
    'How does data noise impact lifecycle prediction accuracy?',
    'Why are normalized datasets important for model reliability?',
    'How can regression help forecast future sales or defects?',
    'In what ways can outlier detection improve design quality?',
    'Explain strongest correlations in this dataset',
    'Summarize product lifecycle stages and risk'
  ];

  container.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="font-display text-2xl font-bold text-white">AI Insights Assistant</h1>
        <p class="text-sm text-slate-400 mt-0.5">Grounded statistical explanations computed directly from <strong>${PPAnalytics.escHtml(activeDs ? activeDs.name : 'None')}</strong>.</p>
      </div>
      <div class="flex items-center gap-2">
        <span class="px-3 py-1 rounded-full text-xs font-mono-code bg-cyan-500/15 border border-cyan-400/40 text-cyan-300">
          Mode: Deterministic Local Statistical Engine (No External LLM API)
        </span>
        <button id="ai-gen-brief" class="btn-primary-neon text-xs">✨ Generate Structured Brief</button>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div class="lg:col-span-4 glass-card p-5 space-y-4">
        <div>
          <label class="block text-xs text-slate-400 mb-1">Active Analysis Dataset</label>
          <select id="ai-ds-select" class="pp-select w-full">
            ${PPStore.state.datasets.map(d => `<option value="${d.id}" ${activeDs && d.id === activeDs.id ? 'selected' : ''}>${PPAnalytics.escHtml(d.name)}</option>`).join('')}
          </select>
        </div>
        <div>
          <div class="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Suggested Questions (Incl. Session 3 HOTQs)</div>
          <div class="space-y-1.5">
            ${prompts.map(p => `
              <button data-ai-prompt="${PPAnalytics.escHtml(p)}" class="w-full text-left p-2.5 rounded-xl bg-slate-900/75 border border-slate-800 hover:border-cyan-400/45 text-xs text-slate-200 transition-all cursor-pointer">
                💬 ${PPAnalytics.escHtml(p)}
              </button>
            `).join('')}
          </div>
        </div>
      </div>

      <div class="lg:col-span-8 glass-card p-5 flex flex-col h-[520px]">
        <div id="ai-chat-feed" class="flex-1 overflow-y-auto space-y-3 pr-1 mb-4">
          ${window.__ppChatMessages.map(m => `
            <div class="flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}">
              <div class="max-w-[85%] p-3.5 rounded-2xl text-xs leading-relaxed whitespace-pre-line ${m.role === 'user' ? 'bg-cyan-500/20 border border-cyan-400/40 text-white' : 'bg-slate-900/90 border border-slate-800 text-slate-200'}">
                ${PPAnalytics.escHtml(m.text)}
              </div>
            </div>
          `).join('')}
        </div>
        <form id="ai-chat-form" class="flex gap-2">
          <input id="ai-chat-input" class="pp-input flex-1" placeholder="Ask about quality, anomalies, correlation, regression, or lifecycle..." autocomplete="off" />
          <button type="submit" class="btn-primary-neon">Send</button>
        </form>
      </div>
    </div>
  `;

  const feed = document.getElementById('ai-chat-feed');
  feed.scrollTop = feed.scrollHeight;

  const sendQuery = (q) => {
    const ds = PPStore.getActive();
    if (!q.trim() || !ds) return;
    window.__ppChatMessages.push({ role: 'user', text: q.trim() });
    const inp = document.getElementById('ai-chat-input');
    if (inp) inp.value = '';
    const feedEl = document.getElementById('ai-chat-feed');
    // Append user bubble + genuine short computing indicator while evaluating statistics
    if (feedEl) {
      const uDiv = document.createElement('div');
      uDiv.className = 'flex justify-end';
      uDiv.innerHTML = `<div class="max-w-[85%] p-3.5 rounded-2xl text-xs bg-cyan-500/20 border border-cyan-400/40 text-white">${PPAnalytics.escHtml(q.trim())}</div>`;
      feedEl.appendChild(uDiv);
      const tDiv = document.createElement('div');
      tDiv.id = 'ai-typing-row';
      tDiv.className = 'flex justify-start';
      tDiv.innerHTML = `<div class="px-4 py-3 rounded-2xl bg-slate-900/90 border border-cyan-400/30 flex items-center gap-1.5"><span class="pp-typing-dot"></span><span class="pp-typing-dot"></span><span class="pp-typing-dot"></span><span class="text-[11px] text-cyan-300 ml-1.5 font-mono-code">Computing statistics...</span></div>`;
      feedEl.appendChild(tDiv);
      feedEl.scrollTop = feedEl.scrollHeight;
    }
    const waitMs = PPMotion.getMode() === 'reduced' ? 40 : 280;
    setTimeout(() => {
      const reply = PPAnalytics.answerLocalInsight(q.trim(), ds, PPStore.getCache(ds.id));
      window.__ppChatMessages.push({ role: 'assistant', text: reply });
      const tRow = document.getElementById('ai-typing-row');
      if (tRow) tRow.remove();
      if (feedEl) {
        const aDiv = document.createElement('div');
        aDiv.className = 'flex justify-start';
        const bubble = document.createElement('div');
        bubble.className = 'max-w-[85%] p-3.5 rounded-2xl text-xs leading-relaxed whitespace-pre-line bg-slate-900/90 border border-slate-800 text-slate-200';
        aDiv.appendChild(bubble);
        feedEl.appendChild(aDiv);
        PPMotion.typewriter(bubble, reply, 12, () => { feedEl.scrollTop = feedEl.scrollHeight; });
        feedEl.scrollTop = feedEl.scrollHeight;
      }
    }, waitMs);
  };

  document.getElementById('ai-ds-select').onchange = (e) => PPStore.setActive(e.target.value);
  document.getElementById('ai-chat-form').onsubmit = (e) => {
    e.preventDefault();
    const inp = document.getElementById('ai-chat-input');
    sendQuery(inp.value);
  };
  container.querySelectorAll('[data-ai-prompt]').forEach(btn => {
    btn.onclick = () => sendQuery(btn.getAttribute('data-ai-prompt'));
  });
  document.getElementById('ai-gen-brief').onclick = () => {
    const ds = PPStore.getActive();
    if (!ds) return;
    const cache = PPStore.getCache(ds.id);
    const brief = [
      PPAnalytics.answerLocalInsight('quality', ds, cache),
      PPAnalytics.answerLocalInsight('anomalies', ds, cache),
      PPAnalytics.answerLocalInsight('correlation', ds, cache),
      PPAnalytics.answerLocalInsight('regression', ds, cache),
      PPAnalytics.answerLocalInsight('lifecycle', ds, cache)
    ].join('\n\n');
    window.__ppChatMessages.push({ role: 'assistant', text: brief });
    PPRouter.renderCurrent();
    PPUI.toast('Generated structured analytical brief');
  };
};
