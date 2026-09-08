/**
 * RITU AI — Extension Popup Script
 */

document.addEventListener('DOMContentLoaded', async () => {
  const toggleFloatBtn = document.getElementById('toggle-float-btn');
  const toggleSelectionTip = document.getElementById('toggle-selection-tip');
  const selectLanguage = document.getElementById('select-language');
  const inputServerUrl = document.getElementById('input-server-url');
  const btnSaveSettings = document.getElementById('btn-save-settings');
  const statusIndicator = document.getElementById('status-indicator');

  const btnSummarize = document.getElementById('btn-summarize-current');
  const btnSidepanel = document.getElementById('btn-open-sidepanel');
  const btnResearch = document.getElementById('btn-deep-research');
  const btnOpenApp = document.getElementById('btn-open-app');

  // Load existing settings
  chrome.runtime.sendMessage({ type: 'RITU_GET_SETTINGS' }, (settings) => {
    if (settings) {
      toggleFloatBtn.checked = settings.floatingButtonEnabled !== false;
      toggleSelectionTip.checked = settings.selectionTooltipEnabled !== false;
      selectLanguage.value = settings.preferredLanguage || 'hinglish';
      inputServerUrl.value = settings.serverUrl || 'http://localhost:3000';
    }
  });

  // Save Settings
  btnSaveSettings.addEventListener('click', () => {
    const newSettings = {
      floatingButtonEnabled: toggleFloatBtn.checked,
      selectionTooltipEnabled: toggleSelectionTip.checked,
      preferredLanguage: selectLanguage.value,
      serverUrl: inputServerUrl.value.trim()
    };

    chrome.runtime.sendMessage({
      type: 'RITU_SAVE_SETTINGS',
      settings: newSettings
    }, (res) => {
      btnSaveSettings.textContent = 'Saved! ✓';
      setTimeout(() => {
        btnSaveSettings.textContent = 'Save Settings';
      }, 1500);
    });
  });

  // Quick Action: Summarize Current Tab
  btnSummarize.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.id) {
      try {
        await chrome.tabs.sendMessage(tab.id, {
          type: 'RITU_TRIGGER_ACTION',
          action: 'summarize_page'
        });
        window.close();
      } catch (e) {
        alert('Could not inject into this tab (e.g. Chrome Web Store or internal page).');
      }
    }
  });

  // Quick Action: Open Side Panel
  btnSidepanel.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.id && chrome.sidePanel && chrome.sidePanel.open) {
      await chrome.sidePanel.open({ tabId: tab.id });
      window.close();
    }
  });

  // Quick Action: Deep Research
  btnResearch.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.id) {
      try {
        await chrome.tabs.sendMessage(tab.id, {
          type: 'RITU_TRIGGER_ACTION',
          action: 'explain_hinglish',
          selectedText: tab.title || ''
        });
        window.close();
      } catch (e) {}
    }
  });

  // Quick Action: Launch Full Ritu Web App
  btnOpenApp.addEventListener('click', () => {
    const url = inputServerUrl.value.trim() || 'http://localhost:3000';
    chrome.tabs.create({ url });
  });
});
