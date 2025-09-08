// content.js - Simplified content script for email detection
class EmailDetector {
    constructor() {
      this.emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
      this.dismissedEmails = new Map();
      this.isProcessing = false;
      this.init();
    }

  
    async init() {
      console.log("EmailDetector")
      await this.loadDismissedEmails();
      this.observeDOM();
      this.cleanupExpiredDismissals();
    }
  
    async loadDismissedEmails() {

      try {
        const result = await chrome.storage.local.get(['dismissedEmails']);
        if (result.dismissedEmails) {
          this.dismissedEmails = new Map(Object.entries(result.dismissedEmails));
        }
        console.log({result})
      } catch (error) {
        console.error('Error loading dismissed emails:', error);
      }
    }
  
    async saveDismissedEmails() {
      try {
        const obj = Object.fromEntries(this.dismissedEmails);
        await chrome.storage.local.set({ dismissedEmails: obj });
      } catch (error) {
        console.error('Error saving dismissed emails:', error);
      }
    }
  
    cleanupExpiredDismissals() {
      const now = Date.now();
      const updated = new Map();
      
      for (const [email, timestamp] of this.dismissedEmails) {
        if (now - timestamp < 24 * 60 * 60 * 1000) { // 24 hours
          updated.set(email, timestamp);
        }
      }
      
      this.dismissedEmails = updated;
      this.saveDismissedEmails();
    }
  
    observeDOM() {
      // Enhanced selectors for different ChatGPT versions
      const submitSelectors = [
        '[data-testid="send-button"]',
        'button[aria-label*="Send"]',
        'button[type="submit"]',
        '.btn-primary',
        '[data-testid*="send"]',
        '#composer-submit-button'
      ];
  
      // Use MutationObserver for dynamic content
      const observer = new MutationObserver((mutations) => {
        let shouldAttach = false;
        
        mutations.forEach((mutation) => {
          mutation.addedNodes.forEach((node) => {
            if (node.nodeType === Node.ELEMENT_NODE) {
              if (this.containsSubmitButton(node, submitSelectors)) {
                shouldAttach = true;
              }
            }
          });
        });
  
        if (shouldAttach) {
          setTimeout(() => this.attachSubmitListeners(), 100);
        }
      });
  
      observer.observe(document.body, {
        childList: true,
        subtree: true
      });
  
      // Initial attachment
      this.attachSubmitListeners();
    }
  
    containsSubmitButton(element, selectors) {
      if (!element.querySelectorAll) return false;
      
      return selectors.some(selector => {
        try {
          return element.querySelectorAll(selector).length > 0;
        } catch (e) {
          return false;
        }
      });
    }
  
    attachSubmitListeners() {
      const submitSelectors = [
        '[data-testid="send-button"]',
        'button[aria-label*="Send"]',
        'button[type="submit"]',
        '.btn-primary',
        '[data-testid*="send"]',
        '#composer-submit-button'
      ];
  
      submitSelectors.forEach(selector => {
        try {
          const buttons = document.querySelectorAll(selector);
          buttons.forEach(button => {
            if (!button.dataset.emailDetectorAttached && !button.disabled) {
              button.dataset.emailDetectorAttached = 'true';
              
              button.addEventListener('click', (e) => this.handleSubmit(e), { 
                capture: true,
                passive: false
              });
            }
          });
        } catch (error) {
          console.error(`Error attaching listeners for ${selector}:`, error);
        }
      });
    }
  
    async handleSubmit(event) {
      console.log('here')

      if (this.isProcessing) return;
      
      const promptText = this.extractPromptText();
      
      if (promptText && promptText.trim().length > 0) {
        const emails = this.detectEmails(promptText);
        const nonDismissedEmails = this.filterNonDismissedEmails(emails);
        
        console.log({promptText})

        if (nonDismissedEmails.length > 0) {
          this.isProcessing = true;
          
          // Prevent submission
          event.preventDefault();
          event.stopPropagation();
          event.stopImmediatePropagation();
          
          // Show modal
          await this.showEmailModal(nonDismissedEmails, promptText);
          
          // Store detected emails
          await this.storeDetectedEmails(emails, promptText);
          
          this.isProcessing = false;
        }
      }
    }
  
    extractPromptText() {
      const selectors = [
        '#prompt-textarea',
        'textarea[placeholder*="message"]',
        'textarea[data-testid*="textbox"]',
        'div[contenteditable="true"]',
        '[role="textbox"]'
      ];
  
      for (const selector of selectors) {
        try {
          const elements = document.querySelectorAll(selector);
          for (const element of elements) {
            const text = element.value || element.textContent || element.innerText;
            if (text && text.trim().length > 0) {
              return text.trim();
            }
          }
        } catch (error) {
          console.error(`Error extracting text with selector ${selector}:`, error);
        }
      }
  
      return '';
    }
  
    detectEmails(text) {
      try {
        const matches = text.match(this.emailRegex);
        return matches ? [...new Set(matches)] : [];
      } catch (error) {
        console.error('Error detecting emails:', error);
        return [];
      }
    }
  
    filterNonDismissedEmails(emails) {
      const now = Date.now();
      return emails.filter(email => {
        const dismissedAt = this.dismissedEmails.get(email);
        if (!dismissedAt) return true;
        
        const elapsed = now - dismissedAt;
        const twentyFourHours = 24 * 60 * 60 * 1000;
        
        if (elapsed >= twentyFourHours) {
          this.dismissedEmails.delete(email);
          this.saveDismissedEmails();
          return true;
        }
        
        return false;
      });
    }
  
    async storeDetectedEmails(emails, promptText) {
      try {
        const timestamp = new Date().toISOString();
        const issue = {
          id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
          emails,
          promptText: promptText.substring(0, 200) + (promptText.length > 200 ? '...' : ''),
          timestamp,
          dismissed: false
        };
  
        const result = await chrome.storage.local.get(['detectedIssues']);
        const issues = result.detectedIssues || [];
        issues.unshift(issue);
        
        // Keep only last 100 issues
        if (issues.length > 100) {
          issues.splice(100);
        }
        
        await chrome.storage.local.set({ detectedIssues: issues });
      } catch (error) {
        console.error('Error storing detected emails:', error);
      }
    }
  
    async showEmailModal(emails, promptText) {
      return new Promise((resolve) => {
        // Remove existing modal if present
        const existingModal = document.getElementById('email-detector-modal');
        if (existingModal) {
          existingModal.remove();
        }
  
        // Create modal
        const modal = this.createModal(emails, promptText);
        document.body.appendChild(modal);
        
        // Show modal with animation
        setTimeout(() => {
          modal.style.opacity = '1';
        }, 10);
  
        // Resolve promise when modal is closed
        modal.addEventListener('modal-closed', () => {
          resolve();
        });
      });
    }
  
    createModal(emails, promptText) {
      const modal = document.createElement('div');
      modal.id = 'email-detector-modal';
      modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.7);
        z-index: 999999;
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: 0;
        transition: opacity 0.3s ease;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      `;
  
      const modalContent = document.createElement('div');
      modalContent.style.cssText = `
        background: white;
        border-radius: 16px;
        padding: 24px;
        max-width: 500px;
        width: 90%;
        max-height: 80vh;
        overflow-y: auto;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
        transform: scale(0.9);
        transition: transform 0.3s ease;
      `;
  
      modalContent.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; padding-bottom: 16px; border-bottom: 1px solid #e5e7eb;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 24px;">⚠️</span>
            <h2 style="margin: 0; color: #dc2626; font-size: 20px; font-weight: 600;">Email Addresses Detected</h2>
          </div>
          <button id="close-modal" style="background: none; border: none; font-size: 24px; cursor: pointer; padding: 4px; border-radius: 50%; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; color: #6b7280; hover: color: #374151;">×</button>
        </div>
        
        <p style="color: #6b7280; margin-bottom: 16px; line-height: 1.5;">The following email addresses were detected in your prompt. You can dismiss them for 24 hours to avoid future alerts:</p>
        
        <div style="background: #f9fafb; border-radius: 8px; padding: 16px; margin-bottom: 24px; max-height: 200px; overflow-y: auto;">
          ${emails.map(email => `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px 0; border-bottom: 1px solid #e5e7eb;">
              <code style="background: #3b82f6; color: white; padding: 6px 12px; border-radius: 6px; font-family: monospace; font-size: 13px;">${email}</code>
              <button class="dismiss-email" data-email="${email}" style="background: #6b7280; color: white; border: none; padding: 6px 12px; border-radius: 4px; cursor: pointer; font-size: 12px; font-weight: 500; transition: background 0.2s;">Dismiss 24h</button>
            </div>
          `).join('')}
        </div>
        
        <div style="background: #fef3c7; border: 1px solid #fbbf24; border-radius: 8px; padding: 12px; margin-bottom: 24px;">
          <div style="font-size: 12px; font-weight: 600; color: #92400e; margin-bottom: 8px;">Prompt Preview:</div>
          <div style="font-size: 13px; color: #451a03; line-height: 1.4; max-height: 100px; overflow-y: auto;">${promptText.length > 150 ? promptText.substring(0, 150) + '...' : promptText}</div>
        </div>
        
        <div style="display: flex; gap: 12px; justify-content: flex-end;">
          <button id="cancel-submit" style="background: #6b7280; color: white; border: none; padding: 12px 24px; border-radius: 8px; cursor: pointer; font-weight: 500; font-size: 14px; transition: background 0.2s;">Cancel</button>
          <button id="continue-submit" style="background: #dc2626; color: white; border: none; padding: 12px 24px; border-radius: 8px; cursor: pointer; font-weight: 500; font-size: 14px; transition: background 0.2s;">Continue Anyway</button>
        </div>
      `;
  
      modal.appendChild(modalContent);
  
      // Show modal with animation after a brief delay
      setTimeout(() => {
        modalContent.style.transform = 'scale(1)';
      }, 10);
  
      // Event listeners
      modal.querySelector('#close-modal').addEventListener('click', () => this.closeModal(modal));
      modal.querySelector('#cancel-submit').addEventListener('click', () => this.closeModal(modal));
      modal.querySelector('#continue-submit').addEventListener('click', () => this.continueSubmit(modal));
      
      // Dismiss email buttons
      modal.querySelectorAll('.dismiss-email').forEach(button => {
        button.addEventListener('click', async (e) => {
          const email = e.target.dataset.email;
          await this.dismissEmail(email);
          
          e.target.textContent = 'Dismissed ✓';
          e.target.disabled = true;
          e.target.style.background = '#059669';
        });
      });
  
      // Close on outside click
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          this.closeModal(modal);
        }
      });
  
      return modal;
    }
  
    async dismissEmail(email) {
      this.dismissedEmails.set(email, Date.now());
      await this.saveDismissedEmails();
    }
  
    closeModal(modal) {
      modal.style.opacity = '0';
      modal.querySelector('div').style.transform = 'scale(0.9)';
      
      setTimeout(() => {
        if (modal.parentNode) {
          modal.parentNode.removeChild(modal);
        }
        // Dispatch custom event to resolve promise
        modal.dispatchEvent(new CustomEvent('modal-closed'));
      }, 300);
    }
  
    continueSubmit(modal) {
      this.closeModal(modal);
      
      // Find and click the submit button again
      const submitSelectors = [
        '[data-testid="send-button"]',
        'button[aria-label*="Send"]',
        'button[type="submit"]',
        '.btn-primary',
        '[data-testid*="send"]'
      ];
  
      setTimeout(() => {
        for (const selector of submitSelectors) {
          try {
            const button = document.querySelector(selector);
            if (button && !button.disabled) {
              // Temporarily mark to avoid re-triggering our listener
              button.dataset.bypassEmailDetector = 'true';
              
              // Create and dispatch click event
              const event = new MouseEvent('click', {
                view: window,
                bubbles: true,
                cancelable: true
              });
              
              button.dispatchEvent(event);
              
              // Clean up the bypass flag
              setTimeout(() => {
                delete button.dataset.bypassEmailDetector;
              }, 100);
              
              break;
            }
          } catch (error) {
            console.error(`Error clicking submit button with selector ${selector}:`, error);
          }
        }
      }, 100);
    }
  }
  
  // Initialize the email detector only on ChatGPT domains
  if (window.location.hostname.includes('openai.com') || 
      window.location.hostname.includes('chatgpt.com')) {
    
    // Wait for page to be ready
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        setTimeout(() => new EmailDetector(), 1000);
      });
    } else {
      setTimeout(() => new EmailDetector(), 1000);
    }
  }