// popup.js - Simple popup without external dependencies
class PopupManager {
  constructor() {
    this.state = {
      currentTab: 'issues',
      issues: [],
      dismissedEmails: {},
      currentSessionIssues: [],
      loading: true
    };
    
    this.init();
  }

  async init() {
    await this.loadData();
    this.setupEventListeners();
    this.render();
    this.hideLoading();
  }

  async loadData() {
    try {
      const result = await chrome.storage.local.get([
        'detectedIssues',
        'dismissedEmails',
        'sessionStart'
      ]);

      this.state.issues = result.detectedIssues || [];
      this.state.dismissedEmails = result.dismissedEmails || {};
      
      // Filter current session issues
      const sessionStart = result.sessionStart || Date.now();
      this.state.currentSessionIssues = this.state.issues.filter(
        issue => new Date(issue.timestamp).getTime() > sessionStart
      );

      // Set session start if not exists
      if (!result.sessionStart) {
        await chrome.storage.local.set({ sessionStart: Date.now() });
      }
    } catch (error) {
      console.error('Error loading data:', error);
    }
  }

  setupEventListeners() {
    // Tab switching
    document.querySelectorAll('.tab').forEach(tab => {
      tab.addEventListener('click', (e) => {
        const tabName = e.currentTarget.dataset.tab;
        this.switchTab(tabName);
      });
    });

    // Clear history button
    document.getElementById('clear-btn').addEventListener('click', () => {
      this.clearHistory();
    });

    // Export data button
    document.getElementById('export-btn').addEventListener('click', () => {
      this.exportData();
    });

    // Listen for storage changes
    chrome.storage.onChanged.addListener((changes, namespace) => {
      if (namespace === 'local' && changes.detectedIssues) {
        this.handleStorageChange();
      }
    });
  }

  async handleStorageChange() {
    await this.loadData();
    this.render();
  }

  switchTab(tabName) {
    this.state.currentTab = tabName;

    // Update tab buttons
    document.querySelectorAll('.tab').forEach(tab => {
      tab.classList.remove('active');
    });
    document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

    // Update tab content
    document.querySelectorAll('.tab-content').forEach(content => {
      content.classList.remove('active');
    });
    document.getElementById(`${tabName}-content`).classList.add('active');

    this.render();
  }

  render() {
    this.renderStats();
    
    if (this.state.currentTab === 'issues') {
      this.renderCurrentIssues();
    } else {
      this.renderHistory();
    }
  }

  renderStats() {
    const currentCount = this.state.currentSessionIssues.length;
    const totalCount = this.state.issues.length;

    document.getElementById('current-issues').textContent = currentCount;
    document.getElementById('total-issues').textContent = totalCount;
  }

  renderCurrentIssues() {
    const container = document.getElementById('current-issues-list');
    const issues = this.state.currentSessionIssues;

    if (issues.length === 0) {
      container.innerHTML = `
        <div class="no-issues">
          <div class="no-issues-icon">✅</div>
          <p><strong>No issues detected</strong></p>
          <p>Continue using ChatGPT safely!</p>
        </div>
      `;
      return;
    }

    container.innerHTML = issues.map(issue => this.renderIssueItem(issue)).join('');
  }

  renderHistory() {
    const container = document.getElementById('history-list');
    const issues = this.state.issues;

    if (issues.length === 0) {
      container.innerHTML = `
        <div class="no-issues">
          <div class="no-issues-icon">📝</div>
          <p><strong>No history available</strong></p>
          <p>Past detections will appear here</p>
        </div>
      `;
      return;
    }

    container.innerHTML = issues.map(issue => this.renderIssueItem(issue, true)).join('');
  }

  renderIssueItem(issue, showDismissalInfo = false) {
    const isDismissed = this.isIssueDismissed(issue);
    const dismissalInfo = this.getDismissalInfo(issue);
    
    return `
      <div class="issue-item ${isDismissed ? 'dismissed' : ''}">
        <div class="issue-emails">
          ${issue.emails.map(email => `
            <span class="email-tag ${this.isEmailDismissed(email) ? 'dismissed' : ''}" title="${email}">${email}</span>
          `).join('')}
        </div>
        <div class="issue-preview">${issue.promptText}</div>
        <div class="issue-meta">
          <span>${this.formatDate(issue.timestamp)}</span>
          ${showDismissalInfo && dismissalInfo ? `<span class="dismiss-info">${dismissalInfo}</span>` : ''}
        </div>
      </div>
    `;
  }

  isIssueDismissed(issue) {
    return issue.emails.some(email => this.isEmailDismissed(email));
  }

  isEmailDismissed(email) {
    const dismissedAt = this.state.dismissedEmails[email];
    if (!dismissedAt) return false;
    
    const elapsed = Date.now() - dismissedAt;
    const twentyFourHours = 24 * 60 * 60 * 1000;
    
    return elapsed < twentyFourHours;
  }

  getDismissalInfo(issue) {
    const dismissedEmails = issue.emails.filter(email => this.isEmailDismissed(email));
    if (dismissedEmails.length === 0) return null;
    
    return `${dismissedEmails.length} dismissed`;
  }

  formatDate(dateString) {
    return new Date(dateString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  async clearHistory() {
    if (confirm('Are you sure you want to clear all history?')) {
      try {
        await chrome.storage.local.remove(['detectedIssues', 'dismissedEmails']);
        this.state.issues = [];
        this.state.dismissedEmails = {};
        this.state.currentSessionIssues = [];
        this.render();
      } catch (error) {
        console.error('Error clearing history:', error);
        alert('Failed to clear history. Please try again.');
      }
    }
  }

  async exportData() {
    try {
      const data = {
        issues: this.state.issues,
        dismissedEmails: this.state.dismissedEmails,
        exportedAt: new Date().toISOString(),
        version: '1.0.0'
      };

      const blob = new Blob([JSON.stringify(data, null, 2)], { 
        type: 'application/json' 
      });
      
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `chatgpt-monitor-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error exporting data:', error);
      alert('Failed to export data. Please try again.');
    }
  }

  hideLoading() {
    const loading = document.getElementById('loading');
    if (loading) {
      loading.style.display = 'none';
    }
  }
}

// Initialize the popup when DOM is loaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new PopupManager();
  });
} else {
  new PopupManager();
}