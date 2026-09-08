/**
 * RITU AI — Chrome Side Panel Script (Text-First Conversational Workspace)
 * 
 * Features:
 * - ChatGPT-style conversation streaming & UI
 * - Dual Mode: [ Chat ] & [ Research ]
 * - Full Chat History with Today/Yesterday grouping & persistent storage
 * - Intelligent Webpage & YouTube context attachment
 * - Browser action execution (Open tab, Google Search, YouTube)
 * - Feminine Hinglish/Multilingual Ritu Persona
 * - 100% Text-First (No live voice playback in side panel)
 */

document.addEventListener('DOMContentLoaded', async () => {
  // DOM Elements
  const chatMessagesEl = document.getElementById('chat-messages');
  const chatInputEl = document.getElementById('chat-input');
  const sendBtnEl = document.getElementById('btn-send-message');
  const welcomeScreenEl = document.getElementById('welcome-screen');

  // Mode buttons
  const btnModeChat = document.getElementById('btn-mode-chat');
  const btnModeResearch = document.getElementById('btn-mode-research');

  // Header controls
  const btnNewChat = document.getElementById('btn-new-chat');
  const btnToggleHistory = document.getElementById('btn-toggle-history');
  const btnToggleSettings = document.getElementById('btn-toggle-settings');

  // Context bar
  const contextBarEl = document.getElementById('context-bar');
  const contextTextEl = document.getElementById('context-text');
  const btnRemoveContext = document.getElementById('btn-remove-context');
  const btnAttachPage = document.getElementById('btn-attach-page');
  const btnQuickSummarize = document.getElementById('btn-quick-summarize');
  const btnQuickResearch = document.getElementById('btn-quick-research');

  // History Drawer
  const historyDrawerEl = document.getElementById('history-drawer');
  const btnCloseHistory = document.getElementById('btn-close-history');
  const historyListEl = document.getElementById('history-list');
  const btnClearHistory = document.getElementById('btn-clear-history');

  // Settings Drawer
  const settingsDrawerEl = document.getElementById('settings-drawer');
  const btnCloseSettings = document.getElementById('btn-close-settings');
  const settingLanguageEl = document.getElementById('setting-language');
  const settingFloatBtnEl = document.getElementById('setting-float-btn');
  const settingAutoContextEl = document.getElementById('setting-auto-context');
  const settingServerUrlEl = document.getElementById('setting-server-url');
  const btnSaveSettings = document.getElementById('btn-save-settings');

  // State
  let currentMode = 'chat'; // 'chat' | 'research'
  let currentSessionId = generateId();
  let conversation = []; // Array of { role: 'user'|'assistant', content: string, timestamp: number }
  let activeContext = null; // { type: 'page'|'selection', title, url, textSnippet, selectedText, isYouTube, youtubeInfo }
  let settings = {
    preferredLanguage: 'hinglish',
    floatingButtonEnabled: true,
    autoIncludePageContext: true,
    serverUrl: 'http://localhost:3000'
  };
  let savedSessions = [];

  // Initialize
  await loadSettings();
  await loadSavedSessions();
  await checkPendingContext();
  await refreshActiveTabContext();

  // Mode Toggling
  btnModeChat.addEventListener('click', () => setMode('chat'));
  btnModeResearch.addEventListener('click', () => setMode('research'));

  function setMode(mode) {
    currentMode = mode;
    if (mode === 'chat') {
      btnModeChat.classList.add('active');
      btnModeResearch.classList.remove('active');
      chatInputEl.placeholder = 'Ask Ritu anything or press Ctrl+M...';
    } else {
      btnModeResearch.classList.add('active');
      btnModeChat.classList.remove('active');
      chatInputEl.placeholder = 'Enter topic for deep structured research...';
    }
  }

  // Load Settings from chrome.storage
  async function loadSettings() {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: 'RITU_GET_SETTINGS' }, (res) => {
        if (res && !res.error) {
          settings = { ...settings, ...res };
          settingLanguageEl.value = settings.preferredLanguage || 'hinglish';
          settingFloatBtnEl.checked = settings.floatingButtonEnabled !== false;
          settingAutoContextEl.checked = settings.autoIncludePageContext !== false;
          settingServerUrlEl.value = settings.serverUrl || 'http://localhost:3000';
        }
        resolve();
      });
    });
  }

  // Save Settings
  btnSaveSettings.addEventListener('click', () => {
    settings.preferredLanguage = settingLanguageEl.value;
    settings.floatingButtonEnabled = settingFloatBtnEl.checked;
    settings.autoIncludePageContext = settingAutoContextEl.checked;
    settings.serverUrl = settingServerUrlEl.value.trim() || 'http://localhost:3000';

    chrome.runtime.sendMessage({
      type: 'RITU_SAVE_SETTINGS',
      settings
    }, () => {
      settingsDrawerEl.style.display = 'none';
      renderToast('Preferences saved successfully');
    });
  });

  // Check for Pending Context (from "Ask Ritu" tooltip or right click)
  async function checkPendingContext() {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: 'RITU_GET_PENDING_CONTEXT' }, (res) => {
        if (res && res.hasContext && res.context) {
          const ctx = res.context;
          if (ctx.type === 'selection' && ctx.text) {
            setAttachedContext({
              type: 'selection',
              selectedText: ctx.text,
              title: ctx.tabTitle || 'Webpage Text',
              url: ctx.tabUrl || ''
            });
            if (ctx.mode === 'explain') {
              sendUserMessage('Isko simple Hinglish me samjhao.');
            }
          } else if (ctx.type === 'summarize') {
            refreshActiveTabContext().then(() => {
              sendUserMessage('Is page ka complete summary do.');
            });
          }
        }
        resolve();
      });
    });
  }

  // Refresh Active Tab Context on demand
  async function refreshActiveTabContext() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !tab.id) return;

      // Ask content script for smart context
      chrome.tabs.sendMessage(tab.id, { type: 'RITU_GET_PAGE_CONTEXT' }, (pageCtx) => {
        if (pageCtx && !chrome.runtime.lastError) {
          if (settings.autoIncludePageContext && !activeContext) {
            setAttachedContext({
              type: 'page',
              title: pageCtx.title || tab.title || '',
              url: pageCtx.url || tab.url || '',
              metaDescription: pageCtx.metaDescription || '',
              textSnippet: pageCtx.textSnippet || '',
              isYouTube: pageCtx.isYouTube || false,
              youtubeInfo: pageCtx.youtubeInfo || null
            });
          }
        } else {
          // Fallback to tab metadata
          if (settings.autoIncludePageContext && !activeContext) {
            setAttachedContext({
              type: 'page',
              title: tab.title || '',
              url: tab.url || '',
              textSnippet: ''
            });
          }
        }
      });
    } catch (e) {
      console.warn('[Ritu SidePanel] Could not query tab context:', e);
    }
  }

  // Set Attached Context
  function setAttachedContext(ctx) {
    activeContext = ctx;
    if (!ctx) {
      contextBarEl.style.display = 'none';
      return;
    }
    contextBarEl.style.display = 'flex';
    if (ctx.type === 'selection') {
      const preview = ctx.selectedText.length > 35 ? ctx.selectedText.slice(0, 35) + '...' : ctx.selectedText;
      contextTextEl.textContent = `Selection: "${preview}"`;
    } else if (ctx.isYouTube && ctx.youtubeInfo) {
      contextTextEl.textContent = `YouTube: ${ctx.youtubeInfo.videoTitle || 'Video'}`;
    } else {
      contextTextEl.textContent = `Page: ${ctx.title || ctx.url || 'Active Tab'}`;
    }
  }

  btnRemoveContext.addEventListener('click', () => {
    setAttachedContext(null);
  });

  btnAttachPage.addEventListener('click', async () => {
    await refreshActiveTabContext();
    renderToast('Current page attached');
  });

  btnQuickSummarize.addEventListener('click', async () => {
    await refreshActiveTabContext();
    sendUserMessage('Is page ka complete overview aur summary do.');
  });

  btnQuickResearch.addEventListener('click', async () => {
    setMode('research');
    await refreshActiveTabContext();
    sendUserMessage('Is topic par research karke findings aur comparison batao.');
  });

  // Suggestion chips on welcome screen
  document.querySelectorAll('.suggestion-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const prompt = btn.getAttribute('data-prompt');
      if (prompt) sendUserMessage(prompt);
    });
  });

  // Textarea auto-resize & keyboard send
  chatInputEl.addEventListener('input', () => {
    chatInputEl.style.height = 'auto';
    chatInputEl.style.height = `${Math.min(chatInputEl.scrollHeight, 120)}px`;
  });

  chatInputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const text = chatInputEl.value.trim();
      if (text) {
        sendUserMessage(text);
      }
    }
  });

  sendBtnEl.addEventListener('click', () => {
    const text = chatInputEl.value.trim();
    if (text) {
      sendUserMessage(text);
    }
  });

  // Send User Message
  async function sendUserMessage(text) {
    if (!text || !text.trim()) return;

    // Hide welcome card if visible
    if (welcomeScreenEl) {
      welcomeScreenEl.style.display = 'none';
    }

    // Append user bubble
    appendMessageBubble('user', text);
    chatInputEl.value = '';
    chatInputEl.style.height = 'auto';

    // Record in state
    conversation.push({ role: 'user', content: text, timestamp: Date.now() });

    // Show typing bubble
    const typingBubble = appendTypingIndicator();

    // Check for browser action intent (e.g., search google, open tab, open youtube)
    const actionResult = await checkAndExecuteBrowserActions(text);
    if (actionResult && actionResult.handled) {
      typingBubble.remove();
      const actionReply = actionResult.message;
      appendMessageBubble('assistant', actionReply);
      conversation.push({ role: 'assistant', content: actionReply, timestamp: Date.now() });
      saveCurrentSession();
      return;
    }

    // Call Gemini Extension API via Background
    const payload = {
      message: text,
      pageContext: activeContext,
      language: settings.preferredLanguage || 'hinglish',
      mode: currentMode,
      history: conversation.slice(-6)
    };

    try {
      const res = await new Promise((resolve) => {
        chrome.runtime.sendMessage({
          type: 'RITU_CALL_API',
          endpoint: '/api/extension/chat',
          payload
        }, resolve);
      });

      typingBubble.remove();

      if (res && res.success && res.data) {
        const reply = res.data.reply || res.data.text || 'Ho gaya!';
        appendMessageBubble('assistant', reply);
        conversation.push({ role: 'assistant', content: reply, timestamp: Date.now() });
        saveCurrentSession();
      } else {
        const errMsg = res?.error || 'Ritu server connect nahi ho paaya. Kripya check karein ki Ritu app open hai.';
        appendMessageBubble('assistant', `⚠️ ${errMsg}`);
      }
    } catch (err) {
      typingBubble.remove();
      appendMessageBubble('assistant', `⚠️ Connection error: ${err.message}`);
    }
  }

  // Check and Execute browser actions on the fly
  async function checkAndExecuteBrowserActions(query) {
    const q = query.toLowerCase().trim();

    // Google Search
    const searchMatch = q.match(/^(google par search karo|search google for|google pe search karo|search on google)\s+(.+)/i);
    if (searchMatch) {
      const searchQuery = searchMatch[2].replace(/["']/g, '');
      const res = await sendBrowserAction('search_google', { query: searchQuery });
      return {
        handled: true,
        message: res.success ? `Maine Google par "${searchQuery}" search kar diya hai.` : `Search karne mein issue aaya: ${res.error}`
      };
    }

    // Open YouTube
    const ytMatch = q.match(/^(youtube par|youtube pe)\s+(.+)\s+(kholo|chalao|search karo)/i) ||
                    q.match(/^(play|search)\s+(.+)\s+on youtube/i);
    if (ytMatch) {
      const ytQuery = ytMatch[2].replace(/["']/g, '');
      const res = await sendBrowserAction('open_youtube', { query: ytQuery });
      return {
        handled: true,
        message: res.success ? `Maine YouTube par "${ytQuery}" khol diya hai.` : `YouTube kholne mein error aaya: ${res.error}`
      };
    }

    // Open New Tab
    if (q === 'new tab kholo' || q === 'open new tab' || q === 'naya tab kholo') {
      const res = await sendBrowserAction('open_tab', { url: 'chrome://newtab' });
      return {
        handled: true,
        message: res.success ? 'Maine naya tab khol diya hai.' : 'Tab open karne mein error aaya.'
      };
    }

    // Close Current Tab
    if (q === 'tab band karo' || q === 'close this tab' || q === 'close current tab') {
      const res = await sendBrowserAction('close_tab');
      return {
        handled: true,
        message: res.success ? 'Tab band kar diya.' : 'Tab close nahi ho paya.'
      };
    }

    return { handled: false };
  }

  function sendBrowserAction(action, params = {}) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({
        type: 'RITU_EXECUTE_BROWSER_ACTION',
        action,
        params
      }, resolve);
    });
  }

  // Render message bubble
  function appendMessageBubble(role, content) {
    const row = document.createElement('div');
    row.className = `msg-row ${role}`;

    if (role === 'assistant') {
      const avatar = document.createElement('div');
      avatar.className = 'msg-avatar';
      avatar.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3" fill="#FF4E00"/></svg>`;
      row.appendChild(avatar);
    }

    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.innerHTML = formatMarkdown(content);

    // Add action buttons on assistant bubbles (e.g. Copy)
    if (role === 'assistant') {
      const actions = document.createElement('div');
      actions.className = 'msg-actions';
      actions.innerHTML = `
        <button class="msg-action-btn copy-btn" title="Copy response">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
          <span>Copy</span>
        </button>
      `;
      actions.querySelector('.copy-btn').addEventListener('click', (e) => {
        navigator.clipboard.writeText(content);
        const span = e.currentTarget.querySelector('span');
        span.textContent = 'Copied!';
        setTimeout(() => { span.textContent = 'Copy'; }, 1800);
      });
      bubble.appendChild(actions);
    }

    row.appendChild(bubble);
    chatMessagesEl.appendChild(row);
    scrollToBottom();
    return bubble;
  }

  // Typing Indicator Bubble
  function appendTypingIndicator() {
    const row = document.createElement('div');
    row.className = 'msg-row assistant typing-row';
    row.innerHTML = `
      <div class="msg-avatar">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3" fill="#FF4E00"/></svg>
      </div>
      <div class="bubble">
        <div class="typing-dots">
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
        </div>
      </div>
    `;
    chatMessagesEl.appendChild(row);
    scrollToBottom();
    return row;
  }

  function scrollToBottom() {
    const container = document.getElementById('chat-container');
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }

  // New Chat
  btnNewChat.addEventListener('click', () => {
    if (conversation.length > 0) {
      saveCurrentSession();
    }
    startNewChat();
  });

  function startNewChat() {
    currentSessionId = generateId();
    conversation = [];
    chatMessagesEl.innerHTML = '';
    if (welcomeScreenEl) {
      welcomeScreenEl.style.display = 'flex';
      chatMessagesEl.appendChild(welcomeScreenEl);
    }
    setAttachedContext(null);
    refreshActiveTabContext();
    chatInputEl.focus();
  }

  // Chat History Management
  async function loadSavedSessions() {
    return new Promise((resolve) => {
      chrome.storage.local.get('ritu_chat_sessions', (data) => {
        savedSessions = data.ritu_chat_sessions || [];
        renderHistoryList();
        resolve();
      });
    });
  }

  function saveCurrentSession() {
    if (conversation.length === 0) return;
    const title = conversation.find(m => m.role === 'user')?.content.slice(0, 45) || 'New Conversation';
    const existingIndex = savedSessions.findIndex(s => s.id === currentSessionId);
    
    const sessionObj = {
      id: currentSessionId,
      title,
      messages: conversation,
      updatedAt: Date.now()
    };

    if (existingIndex >= 0) {
      savedSessions[existingIndex] = sessionObj;
    } else {
      savedSessions.unshift(sessionObj);
    }

    // Keep top 40 sessions
    savedSessions = savedSessions.slice(0, 40);
    chrome.storage.local.set({ ritu_chat_sessions: savedSessions });
    renderHistoryList();
  }

  function renderHistoryList() {
    if (!historyListEl) return;
    if (savedSessions.length === 0) {
      historyListEl.innerHTML = '<div class="empty-history">No saved conversations yet.</div>';
      return;
    }

    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;

    const todaySessions = savedSessions.filter(s => now - s.updatedAt < oneDay);
    const yesterdaySessions = savedSessions.filter(s => now - s.updatedAt >= oneDay && now - s.updatedAt < 2 * oneDay);
    const olderSessions = savedSessions.filter(s => now - s.updatedAt >= 2 * oneDay);

    let html = '';

    if (todaySessions.length > 0) {
      html += '<div class="history-section-title">Today</div>';
      todaySessions.forEach(s => html += renderHistoryItemHtml(s));
    }

    if (yesterdaySessions.length > 0) {
      html += '<div class="history-section-title">Yesterday</div>';
      yesterdaySessions.forEach(s => html += renderHistoryItemHtml(s));
    }

    if (olderSessions.length > 0) {
      html += '<div class="history-section-title">Previous</div>';
      olderSessions.forEach(s => html += renderHistoryItemHtml(s));
    }

    historyListEl.innerHTML = html;

    // Attach listeners
    historyListEl.querySelectorAll('.history-item').forEach(el => {
      const id = el.getAttribute('data-id');
      el.querySelector('.history-item-title').addEventListener('click', () => loadSession(id));
      el.querySelector('.history-item-del').addEventListener('click', (e) => {
        e.stopPropagation();
        deleteSession(id);
      });
    });
  }

  function renderHistoryItemHtml(session) {
    return `
      <div class="history-item" data-id="${session.id}">
        <span class="history-item-title">${escapeHtml(session.title)}</span>
        <button class="history-item-del" title="Delete conversation">✕</button>
      </div>
    `;
  }

  function loadSession(id) {
    const session = savedSessions.find(s => s.id === id);
    if (!session) return;

    currentSessionId = session.id;
    conversation = session.messages || [];
    chatMessagesEl.innerHTML = '';

    conversation.forEach(msg => {
      appendMessageBubble(msg.role, msg.content);
    });

    historyDrawerEl.style.display = 'none';
  }

  function deleteSession(id) {
    savedSessions = savedSessions.filter(s => s.id !== id);
    chrome.storage.local.set({ ritu_chat_sessions: savedSessions });
    renderHistoryList();
    if (currentSessionId === id) {
      startNewChat();
    }
  }

  btnClearHistory.addEventListener('click', () => {
    if (confirm('Clear all conversation history?')) {
      savedSessions = [];
      chrome.storage.local.set({ ritu_chat_sessions: [] });
      renderHistoryList();
      startNewChat();
    }
  });

  // Drawer toggles
  btnToggleHistory.addEventListener('click', () => {
    historyDrawerEl.style.display = 'flex';
    settingsDrawerEl.style.display = 'none';
  });

  btnCloseHistory.addEventListener('click', () => {
    historyDrawerEl.style.display = 'none';
  });

  btnToggleSettings.addEventListener('click', () => {
    settingsDrawerEl.style.display = 'flex';
    historyDrawerEl.style.display = 'none';
  });

  btnCloseSettings.addEventListener('click', () => {
    settingsDrawerEl.style.display = 'none';
  });

  // Close drawers on outside overlay click
  [historyDrawerEl, settingsDrawerEl].forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        overlay.style.display = 'none';
      }
    });
  });

  // Toast helper
  function renderToast(msg) {
    const toast = document.createElement('div');
    toast.style.position = 'fixed';
    toast.style.bottom = '70px';
    toast.style.left = '50%';
    toast.style.transform = 'translateX(-50%)';
    toast.style.background = '#272730';
    toast.style.color = '#ffffff';
    toast.style.padding = '6px 14px';
    toast.style.borderRadius = '20px';
    toast.style.fontSize = '11.5px';
    toast.style.border = '1px solid rgba(255, 78, 0, 0.4)';
    toast.style.zIndex = '100';
    toast.style.boxShadow = '0 4px 14px rgba(0,0,0,0.5)';
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => { toast.remove(); }, 2200);
  }

  // Helpers
  function generateId() {
    return 'chat_' + Math.random().toString(36).substring(2, 9) + Date.now();
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function formatMarkdown(text) {
    if (!text) return '';
    let html = escapeHtml(text);

    // Code blocks with syntax copy
    html = html.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (match, lang, code) => {
      return `<pre><code>${code.trim()}</code></pre>`;
    });

    // Inline code
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

    // Bold text
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

    // Italic text
    html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');

    // Headers
    html = html.replace(/^### (.*$)/gim, '<h4 style="font-size:13px;margin:8px 0 4px;color:#ff8a4c;">$1</h4>');
    html = html.replace(/^## (.*$)/gim, '<h3 style="font-size:14px;margin:10px 0 6px;color:#ffffff;">$1</h3>');
    html = html.replace(/^# (.*$)/gim, '<h2 style="font-size:15px;margin:12px 0 8px;color:#ffffff;">$1</h2>');

    // Bullet lists
    html = html.replace(/^\s*[-•*]\s+(.*$)/gim, '<li>$1</li>');
    html = html.replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');

    // Numbered lists
    html = html.replace(/^\s*(\d+)\.\s+(.*$)/gim, '<li>$2</li>');

    // Line breaks
    html = html.replace(/\n\n/g, '<p></p>');
    html = html.replace(/\n/g, '<br>');

    return html;
  }

});
