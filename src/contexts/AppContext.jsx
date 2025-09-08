// src/contexts/AppContext.jsx - Main application context with proper TypeScript-like structure
import React, { createContext, useContext, useReducer, useEffect, useCallback } from 'react';

// Action types
const ActionTypes = {
  SET_LOADING: 'SET_LOADING',
  SET_ISSUES: 'SET_ISSUES',
  SET_DISMISSED_EMAILS: 'SET_DISMISSED_EMAILS',
  SET_CURRENT_TAB: 'SET_CURRENT_TAB',
  SET_SESSION_START: 'SET_SESSION_START',
  ADD_ISSUE: 'ADD_ISSUE',
  DISMISS_EMAIL: 'DISMISS_EMAIL',
  CLEAR_HISTORY: 'CLEAR_HISTORY',
  UPDATE_SETTINGS: 'UPDATE_SETTINGS'
};

// Initial state
const initialState = {
  issues: [],
  dismissedEmails: {},
  currentSessionIssues: [],
  currentTab: 'issues',
  loading: true,
  sessionStart: Date.now(),
  settings: {
    enabled: true,
    showNotifications: true,
    autoExport: false
  }
};

// Reducer function
const appReducer = (state, action) => {
  switch (action.type) {
    case ActionTypes.SET_LOADING:
      return { ...state, loading: action.payload };
    
    case ActionTypes.SET_ISSUES:
      const sessionIssues = action.payload.filter(
        issue => new Date(issue.timestamp).getTime() > state.sessionStart
      );
      return {
        ...state,
        issues: action.payload,
        currentSessionIssues: sessionIssues
      };
    
    case ActionTypes.SET_DISMISSED_EMAILS:
      return { ...state, dismissedEmails: action.payload };
    
    case ActionTypes.SET_CURRENT_TAB:
      return { ...state, currentTab: action.payload };
    
    case ActionTypes.SET_SESSION_START:
      return { ...state, sessionStart: action.payload };
    
    case ActionTypes.ADD_ISSUE:
      const newIssues = [action.payload, ...state.issues];
      const newSessionIssues = newIssues.filter(
        issue => new Date(issue.timestamp).getTime() > state.sessionStart
      );
      return {
        ...state,
        issues: newIssues,
        currentSessionIssues: newSessionIssues
      };
    
    case ActionTypes.DISMISS_EMAIL:
      const updatedDismissed = {
        ...state.dismissedEmails,
        [action.payload]: Date.now()
      };
      return { ...state, dismissedEmails: updatedDismissed };
    
    case ActionTypes.CLEAR_HISTORY:
      return {
        ...state,
        issues: [],
        dismissedEmails: {},
        currentSessionIssues: []
      };
    
    case ActionTypes.UPDATE_SETTINGS:
      return {
        ...state,
        settings: { ...state.settings, ...action.payload }
      };
    
    default:
      return state;
  }
};

// Create contexts
const AppContext = createContext(null);
const AppDispatchContext = createContext(null);

// Custom hooks
export const useAppState = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppState must be used within an AppProvider');
  }
  return context;
};

export const useAppDispatch = () => {
  const context = useContext(AppDispatchContext);
  if (!context) {
    throw new Error('useAppDispatch must be used within an AppProvider');
  }
  return context;
};

// Custom hook for combined state and dispatch
export const useApp = () => {
  const state = useAppState();
  const dispatch = useAppDispatch();
  return { state, dispatch };
};

// Storage utility functions
const StorageUtils = {
  async get(keys) {
    try {
      return await chrome.storage.local.get(keys);
    } catch (error) {
      console.error('Storage get error:', error);
      return {};
    }
  },

  async set(data) {
    try {
      await chrome.storage.local.set(data);
    } catch (error) {
      console.error('Storage set error:', error);
    }
  },

  async remove(keys) {
    try {
      await chrome.storage.local.remove(keys);
    } catch (error) {
      console.error('Storage remove error:', error);
    }
  }
};

// App Provider Component
export const AppProvider = ({ children }) => {
  const [state, dispatch] = useReducer(appReducer, initialState);

  // Load data from Chrome storage
  const loadData = useCallback(async () => {
    dispatch({ type: ActionTypes.SET_LOADING, payload: true });
    
    try {
      const result = await StorageUtils.get([
        'detectedIssues',
        'dismissedEmails',
        'sessionStart',
        'settings'
      ]);

      if (result.detectedIssues) {
        dispatch({ type: ActionTypes.SET_ISSUES, payload: result.detectedIssues });
      }

      if (result.dismissedEmails) {
        dispatch({ type: ActionTypes.SET_DISMISSED_EMAILS, payload: result.dismissedEmails });
      }

      if (result.sessionStart) {
        dispatch({ type: ActionTypes.SET_SESSION_START, payload: result.sessionStart });
      } else {
        // Set session start if not exists
        const sessionStart = Date.now();
        await StorageUtils.set({ sessionStart });
        dispatch({ type: ActionTypes.SET_SESSION_START, payload: sessionStart });
      }

      if (result.settings) {
        dispatch({ type: ActionTypes.UPDATE_SETTINGS, payload: result.settings });
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      dispatch({ type: ActionTypes.SET_LOADING, payload: false });
    }
  }, []);

  // Storage change listener
  useEffect(() => {
    const handleStorageChange = (changes, namespace) => {
      if (namespace === 'local') {
        if (changes.detectedIssues?.newValue) {
          dispatch({ 
            type: ActionTypes.SET_ISSUES, 
            payload: changes.detectedIssues.newValue 
          });
        }
        
        if (changes.dismissedEmails?.newValue) {
          dispatch({ 
            type: ActionTypes.SET_DISMISSED_EMAILS, 
            payload: changes.dismissedEmails.newValue 
          });
        }

        if (changes.settings?.newValue) {
          dispatch({ 
            type: ActionTypes.UPDATE_SETTINGS, 
            payload: changes.settings.newValue 
          });
        }
      }
    };

    if (chrome?.storage?.onChanged) {
      chrome.storage.onChanged.addListener(handleStorageChange);
      return () => chrome.storage.onChanged.removeListener(handleStorageChange);
    }
  }, []);

  // Initial data load
  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <AppContext.Provider value={state}>
      <AppDispatchContext.Provider value={dispatch}>
        {children}
      </AppDispatchContext.Provider>
    </AppContext.Provider>
  );
};

// Action creators for common operations
export const useAppActions = () => {
  const dispatch = useAppDispatch();

  const actions = {
    switchTab: useCallback((tabName) => {
      dispatch({ type: ActionTypes.SET_CURRENT_TAB, payload: tabName });
    }, [dispatch]),

    dismissEmail: useCallback(async (email) => {
      dispatch({ type: ActionTypes.DISMISS_EMAIL, payload: email });
      
      const { dismissedEmails } = await StorageUtils.get(['dismissedEmails']);
      const updated = { ...dismissedEmails, [email]: Date.now() };
      await StorageUtils.set({ dismissedEmails: updated });
    }, [dispatch]),

    clearHistory: useCallback(async () => {
      if (confirm('Are you sure you want to clear all history?')) {
        dispatch({ type: ActionTypes.CLEAR_HISTORY });
        await StorageUtils.remove(['detectedIssues', 'dismissedEmails']);
      }
    }, [dispatch]),

    exportData: useCallback(async () => {
      try {
        const data = await StorageUtils.get(['detectedIssues', 'dismissedEmails', 'settings']);
        
        const exportData = {
          issues: data.detectedIssues || [],
          dismissedEmails: data.dismissedEmails || {},
          settings: data.settings || {},
          exportedAt: new Date().toISOString(),
          version: chrome.runtime.getManifest().version
        };

        const blob = new Blob([JSON.stringify(exportData, null, 2)], { 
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
    }, []),

    updateSettings: useCallback(async (newSettings) => {
      dispatch({ type: ActionTypes.UPDATE_SETTINGS, payload: newSettings });
      
      const { settings } = await StorageUtils.get(['settings']);
      const updated = { ...settings, ...newSettings };
      await StorageUtils.set({ settings: updated });
    }, [dispatch])
  };

  return actions;
};

// Utility hooks
export const useEmailDismissal = () => {
  const { dismissedEmails } = useAppState();

  const isEmailDismissed = useCallback((email) => {
    const dismissedAt = dismissedEmails[email];
    if (!dismissedAt) return false;
    
    const elapsed = Date.now() - dismissedAt;
    const twentyFourHours = 24 * 60 * 60 * 1000;
    
    return elapsed < twentyFourHours;
  }, [dismissedEmails]);

  const getTimeRemaining = useCallback((email) => {
    const dismissedAt = dismissedEmails[email];
    if (!dismissedAt) return null;
    
    const elapsed = Date.now() - dismissedAt;
    const twentyFourHours = 24 * 60 * 60 * 1000;
    const remaining = twentyFourHours - elapsed;wun
    
    if (remaining <= 0) return null;
    
    const hours = Math.floor(remaining / (60 * 60 * 1000));
    const minutes = Math.floor((remaining % (60 * 60 * 1000)) / (60 * 1000));
    
    return `${hours}h ${minutes}m`;
  }, [dismissedEmails]);

  return { isEmailDismissed, getTimeRemaining };
};

// Statistics hook
export const useAppStats = () => {
  const { issues, currentSessionIssues, dismissedEmails } = useAppState();

  const stats = {
    totalIssues: issues.length,
    currentSessionIssues: currentSessionIssues.length,
    totalEmailsDetected: issues.reduce((count, issue) => count + issue.emails.length, 0),
    uniqueEmailsDetected: new Set(issues.flatMap(issue => issue.emails)).size,
    dismissedEmailsCount: Object.keys(dismissedEmails).length,
    activeDismissals: Object.entries(dismissedEmails).filter(([_, timestamp]) => {
      const elapsed = Date.now() - timestamp;
      return elapsed < 24 * 60 * 60 * 1000;
    }).length
  };

  return stats;
};