/**
 * RITU AI — Content Script (Injected into Webpages)
 * 
 * Features:
 * 1. Small, elegant floating Ritu Icon on right side (draggable, position-remembering, opens Side Panel on click).
 * 2. Global Ctrl+M keyboard shortcut listener to open Side Panel.
 * 3. Selected Text "Ask Ritu" tooltip to send highlighted text into Side Panel.
 * 4. On-demand Webpage Context extraction (no continuous scraping).
 */

(function () {
  // Prevent duplicate injection
  if (window.__RITU_EXTENSION_INITIALIZED__) return;
  window.__RITU_EXTENSION_INITIALIZED__ = true;

  const ICONS = {
    rituLogo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/><circle cx="12" cy="12" r="3" fill="#FF4E00" stroke="none"/></svg>`,
    sparkle: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>`,
    chat: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`
  };

  // Create isolated Host & Shadow Root
  const host = document.createElement('div');
  host.id = 'ritu-ai-extension-root';
  document.documentElement.appendChild(host);
  const shadow = host.attachShadow({ mode: 'open' });

  // Inject Stylesheet
  const styleLink = document.createElement('link');
  styleLink.rel = 'stylesheet';
  styleLink.href = chrome.runtime.getURL('floating-widget.css');
  shadow.appendChild(styleLink);

  // Container
  const container = document.createElement('div');
  container.className = 'ritu-extension-wrapper';
  shadow.appendChild(container);

  // State
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let initialTop = 0;
  let hasMoved = false;

  // Floating Trigger Button
  const triggerBtn = document.createElement('div');
  triggerBtn.className = 'ritu-float-trigger';
  triggerBtn.title = 'Open Ritu AI Side Panel (Ctrl + M)';
  triggerBtn.innerHTML = `
    <div class="ritu-trigger-inner">
      <div class="ritu-avatar-glow"></div>
      <div class="ritu-logo-icon">${ICONS.sparkle}</div>
      <div class="ritu-badge-online"></div>
    </div>
  `;
  container.appendChild(triggerBtn);

  // Restore saved position
  chrome.storage.local.get(['ritu_btn_position', 'ritu_settings'], (data) => {
    if (data.ritu_settings && data.ritu_settings.floatingButtonEnabled === false) {
      triggerBtn.style.display = 'none';
    }
    if (data.ritu_btn_position && data.ritu_btn_position.top) {
      triggerBtn.style.top = data.ritu_btn_position.top;
      triggerBtn.style.bottom = 'auto';
    }
  });

  // Dragging support
  triggerBtn.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return; // Only left click
    isDragging = true;
    hasMoved = false;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    const rect = triggerBtn.getBoundingClientRect();
    initialTop = rect.top;
    e.preventDefault();
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const deltaY = e.clientY - dragStartY;
    if (Math.abs(deltaY) > 4) {
      hasMoved = true;
    }
    const newTop = Math.max(20, Math.min(window.innerHeight - 70, initialTop + deltaY));
    triggerBtn.style.top = `${newTop}px`;
    triggerBtn.style.bottom = 'auto';
  });

  window.addEventListener('mouseup', () => {
    if (!isDragging) return;
    isDragging = false;
    if (hasMoved) {
      const topPos = triggerBtn.style.top;
      chrome.storage.local.set({ ritu_btn_position: { top: topPos } });
    }
  });

  // Click on floating trigger -> Open Side Panel
  triggerBtn.addEventListener('click', (e) => {
    if (hasMoved) {
      hasMoved = false;
      return;
    }
    openRituSidePanel();
  });

  // Selected Text Tooltip
  const selectionTooltip = document.createElement('div');
  selectionTooltip.className = 'ritu-selection-tooltip';
  selectionTooltip.style.display = 'none';
  selectionTooltip.innerHTML = `${ICONS.sparkle} <span>Ask Ritu</span>`;
  container.appendChild(selectionTooltip);

  let currentSelectedText = '';

  document.addEventListener('mouseup', (e) => {
    setTimeout(() => {
      const selection = window.getSelection();
      const text = selection ? selection.toString().trim() : '';

      if (text && text.length > 2 && text.length < 5000) {
        currentSelectedText = text;
        try {
          const range = selection.getRangeAt(0);
          const rect = range.getBoundingClientRect();
          
          if (rect.width > 0 && rect.height > 0) {
            selectionTooltip.style.top = `${Math.max(10, rect.top + window.scrollY - 44)}px`;
            selectionTooltip.style.left = `${Math.max(10, rect.left + window.scrollX + (rect.width / 2) - 50)}px`;
            selectionTooltip.style.display = 'flex';
            selectionTooltip.style.opacity = '1';
            return;
          }
        } catch (err) {}
      }
      
      selectionTooltip.style.opacity = '0';
      setTimeout(() => {
        if (selectionTooltip.style.opacity === '0') {
          selectionTooltip.style.display = 'none';
        }
      }, 150);
    }, 50);
  });

  selectionTooltip.addEventListener('mousedown', (e) => {
    e.stopPropagation();
  });

  selectionTooltip.addEventListener('click', (e) => {
    e.stopPropagation();
    if (currentSelectedText) {
      openRituSidePanel({
        type: 'selection',
        text: currentSelectedText,
        mode: 'chat',
        tabTitle: document.title,
        tabUrl: window.location.href
      });
      selectionTooltip.style.display = 'none';
    }
  });

  // Global Ctrl + M Shortcut Listener
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'm') {
      // Avoid intercepting if user is inside an input unless intended
      e.preventDefault();
      openRituSidePanel();
    }
  });

  // Open Side Panel Helper
  function openRituSidePanel(contextData = null) {
    chrome.runtime.sendMessage({
      type: 'RITU_OPEN_SIDEPANEL',
      context: contextData || {
        type: 'page',
        tabTitle: document.title,
        tabUrl: window.location.href
      }
    });
  }

  // Listen for context extract requests from Side Panel or Background
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'RITU_GET_PAGE_CONTEXT') {
      const pageContext = extractPageContext();
      sendResponse(pageContext);
      return true;
    }
    
    if (request.type === 'RITU_TRIGGER_ACTION') {
      if (request.action === 'ask_selection' || request.action === 'explain_hinglish') {
        openRituSidePanel({
          type: 'selection',
          text: request.selectedText || window.getSelection()?.toString() || '',
          mode: request.action === 'explain_hinglish' ? 'explain' : 'chat',
          tabTitle: document.title,
          tabUrl: window.location.href
        });
      } else if (request.action === 'summarize_page') {
        openRituSidePanel({
          type: 'summarize',
          tabTitle: document.title,
          tabUrl: window.location.href
        });
      }
    }
  });

  /**
   * On-Demand Smart Page Context Extractor
   */
  function extractPageContext() {
    const isYouTube = window.location.hostname.includes('youtube.com');
    let youtubeInfo = null;

    if (isYouTube) {
      const titleEl = document.querySelector('h1.ytd-watch-metadata, #title h1, yt-formatted-string.ytd-watch-metadata');
      const channelEl = document.querySelector('#owner #channel-name, ytd-channel-name a');
      youtubeInfo = {
        videoTitle: titleEl ? titleEl.innerText.trim() : document.title.replace('- YouTube', '').trim(),
        channel: channelEl ? channelEl.innerText.trim() : 'Unknown Creator',
        url: window.location.href
      };
    }

    // Extract meta description
    const metaDesc = document.querySelector('meta[name="description"]')?.getAttribute('content') ||
                     document.querySelector('meta[property="og:description"]')?.getAttribute('content') || '';

    // Extract main text (sample headings and paragraphs, capped to avoid huge payloads)
    let bodyText = '';
    const mainEl = document.querySelector('article, main, #content, .post-content, #bodyContent') || document.body;
    if (mainEl) {
      const textNodes = [];
      const walker = document.createTreeWalker(mainEl, NodeFilter.SHOW_TEXT, {
        acceptNode: (node) => {
          const parent = node.parentElement;
          if (!parent) return NodeFilter.FILTER_REJECT;
          const tag = parent.tagName.toLowerCase();
          if (['script', 'style', 'noscript', 'svg', 'button', 'nav', 'footer'].includes(tag)) {
            return NodeFilter.FILTER_REJECT;
          }
          if (parent.closest('#ritu-ai-extension-root')) {
            return NodeFilter.FILTER_REJECT;
          }
          return node.nodeValue.trim().length > 20 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
        }
      });

      while (walker.nextNode() && textNodes.length < 25) {
        textNodes.push(walker.currentNode.nodeValue.trim());
      }
      bodyText = textNodes.join('\n\n').slice(0, 4000);
    }

    return {
      title: document.title,
      url: window.location.href,
      metaDescription: metaDesc,
      textSnippet: bodyText,
      isYouTube,
      youtubeInfo,
      selectedText: window.getSelection() ? window.getSelection().toString().trim() : ''
    };
  }

})();
