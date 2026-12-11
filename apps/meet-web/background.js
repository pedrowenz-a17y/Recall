chrome.action.onClicked.addListener(async tab => {
  if (!tab.id) return
  if (!/^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}\/?(?:[?#].*)?$/.test(tab.url || '')) {
    await chrome.action.setBadgeText({ tabId: tab.id, text: 'Meet' })
    await chrome.action.setTitle({ tabId: tab.id, title: 'Abra uma reunião do Google Meet para capturar legendas' })
    return
  }
  await chrome.scripting.executeScript({target: {tabId: tab.id}, files: ['capture.js']})
})
