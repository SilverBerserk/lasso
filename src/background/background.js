// background.js - Minimal background script with only essential features
console.log('Background script starting...');

// Simple installation handler
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('Extension installed:', details.reason);
  
  if (details.reason === 'install') {
    try {
      await chrome.storage.local.set({ 
        sessionStart: Date.now(),
        detectedIssues: [],
        dismissedEmails: {}
      });
      console.log('Initial data set');
    } catch (error) {
      console.error('Error setting initial data:', error);
    }
  }
});

// Simple storage change listener for badge updates
chrome.storage.onChanged.addListener(async (changes, namespace) => {
  if (namespace === 'local' && changes.detectedIssues) {
    try {
      const issues = changes.detectedIssues.newValue || [];
      
      // Count recent issues (last 24 hours)
      const now = Date.now();
      const recentIssues = issues.filter(issue => {
        try {
          const issueTime = new Date(issue.timestamp).getTime();
          return (now - issueTime) < (24 * 60 * 60 * 1000);
        } catch {
          return false;
        }
      });
      
      // Update badge
      const count = recentIssues.length;
      if (count > 0) {
        await chrome.action.setBadgeText({ text: count.toString() });
        await chrome.action.setBadgeBackgroundColor({ color: '#dc2626' });
      } else {
        await chrome.action.setBadgeText({ text: '' });
      }
      
      console.log('Badge updated:', count);
    } catch (error) {
      console.error('Error updating badge:', error);
    }
  }
});

// Simple message handler
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Message received:', request.action);
  
  if (request.action === 'getTotalIssues') {
    chrome.storage.local.get(['detectedIssues']).then(result => {
      const count = result.detectedIssues?.length || 0;
      sendResponse({ count });
    }).catch(error => {
      sendResponse({ error: error.message });
    });
    return true;
  }
  
  if (request.action === 'clearAllData') {
    chrome.storage.local.clear().then(() => {
      sendResponse({ success: true });
    }).catch(error => {
      sendResponse({ error: error.message });
    });
    return true;
  }
  
  sendResponse({ error: 'Unknown action' });
});

// Simple cleanup function (runs once per hour using setTimeout)
let cleanupTimeout;

function scheduleCleanup() {
  if (cleanupTimeout) {
    clearTimeout(cleanupTimeout);
  }
  
  cleanupTimeout = setTimeout(async () => {
    try {
      console.log('Running cleanup...');
      
      const result = await chrome.storage.local.get(['dismissedEmails']);
      const dismissedEmails = result.dismissedEmails;
      
      if (dismissedEmails && typeof dismissedEmails === 'object') {
        const now = Date.now();
        const cleaned = {};
        let removedCount = 0;
        
        for (const [email, timestamp] of Object.entries(dismissedEmails)) {
          if (typeof timestamp === 'number' && (now - timestamp) < (24 * 60 * 60 * 1000)) {
            cleaned[email] = timestamp;
          } else {
            removedCount++;
          }
        }
        
        if (removedCount > 0) {
          await chrome.storage.local.set({ dismissedEmails: cleaned });
          console.log('Cleaned up', removedCount, 'expired emails');
        }
      }
    } catch (error) {
      console.error('Cleanup error:', error);
    }
    
    // Schedule next cleanup
    scheduleCleanup();
  }, 60 * 60 * 1000); // 1 hour
}

// Start cleanup scheduler
scheduleCleanup();

console.log('Background script initialized');