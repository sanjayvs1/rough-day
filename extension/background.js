// The page is only touched when the person clicks the toolbar button (activeTab).
chrome.action.onClicked.addListener(async tab => {
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['engine.js', 'panel.js'] });
    await chrome.action.setBadgeText({ tabId: tab.id, text: '' });
  } catch {
    // Browser pages, the extension store and PDF views don't allow extensions.
    await chrome.action.setBadgeText({ tabId: tab.id, text: '!' });
    await chrome.action.setTitle({ tabId: tab.id, title: "Rough Day can't run on this page. Try an ordinary website." });
  }
});
