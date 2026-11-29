chrome.action.onClicked.addListener(async () => {
  const url = chrome.runtime.getURL('src/ui/dashboard.html');
  const [open] = await chrome.runtime.getContexts({ contextTypes: [chrome.runtime.ContextType.TAB], documentUrls: [url] });
  if (open) await chrome.tabs.update(open.tabId, { active: true });
  else await chrome.tabs.create({ url });
});
