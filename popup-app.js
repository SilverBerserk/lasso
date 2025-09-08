// popup-app.js - Main React Application with Context API
const { useState, useEffect, useContext, createContext, useCallback, useMemo } = React;

// Context for managing application state
const AppContext = createContext();

// Custom hook to use app context
const useAppContext = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
};

// App State Provider Component
const AppProvider = ({ children }) => {
  const [state, setState] = useState({
    issues: [],
    dismissedEmails: {},
    currentSessionIssues: [],
    currentTab: 'issues',
    loading: true,
    sessionStart: Date.now()
  });

  // Load data from Chrome storage
  const loadData = useCallback(async () => {
    try {
      const result = await chrome.storage.local.get([
        'detectedIssues',
        'dismissedEmails',
        'sessionStart'
      ]);

      const issues = result.detectedIssues || [];
      const dismissedEmails = result.dismissedEmails || {};
      const sessionStart = result.sessionStart || Date.now();

      // Filter current session issues
      const currentSessionIssues = issues.filter(
        issue => new Date(issue.timestamp).getTime() > sessionStart
      );

      setState(prev => ({
        ...prev,
        issues,
        dismissedEmails,
        currentSessionIssues,
        sessionStart,
        loading: false
      }));

      // Set session start if not exists
      if (!result.sessionStart) {
        await chrome.storage.local.set({ sessionStart });
      }
    } catch (error) {
      console.error('Error loading data:', error);
      setState(prev => ({ ...prev, loading: false }));
    }
  }, []);

  // Update state
  const updateState = useCallback((updates) => {
    setState(prev => ({ ...prev, ...updates }));
  }, []);

  // Switch tabs
  const switchTab = useCallback((tabName) => {
    updateState({ currentTab: tabName });
  }, [updateState]);

  // Check if email is dismissed
  const isEmailDismissed = useCallback((email) => {
    const dismissedAt = state.dismissedEmails[email];
    if (!dismissedAt) return false;
    
    const elapsed = Date.now() - dismissedAt;
    const twentyFourHours = 24 * 60 * 60 * 1000;
    
    return elapsed < twentyFourHours;
  }, [state.dismissedEmails]);

  // Dismiss email
  const dismissEmail = useCallback(async (email) => {
    const newDismissedEmails = {
      ...state.dismissedEmails,
      [email]: Date.now()
    };
    
    await chrome.storage.local.set({ dismissedEmails: newDismissedEmails });
    updateState({ dismissedEmails: newDismissedEmails });
  }, [state.dismissedEmails, updateState]);

  // Clear history
  const clearHistory = useCallback(async () => {
    if (confirm('Are you sure you want to clear all history?')) {
      await chrome.storage.local.remove(['detectedIssues', 'dismissedEmails']);
      updateState({
        issues: [],
        dismissedEmails: {},
        currentSessionIssues: []
      });
    }
  }, [updateState]);

  // Export data
  const exportData = useCallback(() => {
    const data = {
      issues: state.issues,
      dismissedEmails: state.dismissedEmails,
      exportedAt: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chatgpt-monitor-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [state.issues, state.dismissedEmails]);

  // Listen for storage changes
  useEffect(() => {
    const handleStorageChange = (changes, namespace) => {
      if (namespace === 'local' && changes.detectedIssues) {
        loadData();
      }
    };

    chrome.storage.onChanged.addListener(handleStorageChange);
    return () => chrome.storage.onChanged.removeListener(handleStorageChange);
  }, [loadData]);

  // Initial data load
  useEffect(() => {
    loadData();
  }, [loadData]);

  const contextValue = useMemo(() => ({
    ...state,
    switchTab,
    isEmailDismissed,
    dismissEmail,
    clearHistory,
    exportData,
    updateState
  }), [state, switchTab, isEmailDismissed, dismissEmail, clearHistory, exportData, updateState]);

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
};

// Header Component
const Header = () => {
  return (
    <div className="bg-gradient-primary text-white p-6 text-center">
      <h1 className="text-xl font-bold mb-2 flex items-center justify-center gap-2">
        <span>🛡️</span>
        <span>Prompt Monitor</span>
      </h1>
      <p className="text-sm opacity-90">ChatGPT Email Detection System</p>
    </div>
  );
};

// Tab Navigation Component
const TabNavigation = () => {
  const { currentTab, switchTab } = useAppContext();

  const tabs = [
    { id: 'issues', label: 'Issues Found', icon: '⚠️' },
    { id: 'history', label: 'History', icon: '📝' }
  ];

  return (
    <div className="flex bg-gray-50 border-b border-gray-200">
      {tabs.map(tab => (
        <button
          key={tab.id}
          onClick={() => switchTab(tab.id)}
          className={`flex-1 px-4 py-3 text-sm font-medium transition-all relative ${
            currentTab === tab.id
              ? 'bg-white text-blue-600 shadow-sm'
              : 'text-gray-600 hover:text-gray-800 hover:bg-gray-100'
          }`}
        >
          <span className="mr-2">{tab.icon}</span>
          {tab.label}
          {currentTab === tab.id && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600"></div>
          )}
        </button>
      ))}
    </div>
  );
};

// Statistics Cards Component
const StatsCards = () => {
  const { currentSessionIssues, issues } = useAppContext();

  const stats = [
    {
      label: 'Current Session',
      value: currentSessionIssues.length,
      gradient: 'bg-gradient-danger',
      icon: '🚨'
    },
    {
      label: 'Total Issues',
      value: issues.length,
      gradient: 'bg-gradient-primary',
      icon: '📊'
    }
  ];

  return (
    <div className="grid grid-cols-2 gap-4 mb-6">
      {stats.map((stat, index) => (
        <div
          key={index}
          className={`${stat.gradient} text-white p-4 rounded-xl shadow-lg hover-scale transition-all`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-2xl">{stat.icon}</span>
            <span className="text-2xl font-bold">{stat.value}</span>
          </div>
          <div className="text-xs opacity-90">{stat.label}</div>
        </div>
      ))}
    </div>
  );
};

// Email Tag Component
const EmailTag = ({ email, isDismissed, onDismiss, showDismissButton = false }) => {
  return (
    <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono ${
      isDismissed ? 'bg-gray-400 text-white' : 'bg-blue-500 text-white'
    }`}>
      <span>{email}</span>
      {showDismissButton && !isDismissed && (
        <button
          onClick={() => onDismiss(email)}
          className="ml-1 text-white hover:text-gray-200 transition-colors"
          title="Dismiss for 24 hours"
        >
          ✕
        </button>
      )}
    </div>
  );
};

// Issue Item Component
const IssueItem = ({ issue, showDismissalInfo = false }) => {
  const { isEmailDismissed, dismissEmail } = useAppContext();

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getDismissalInfo = (issue) => {
    const dismissedEmails = issue.emails.filter(email => isEmailDismissed(email));
    if (dismissedEmails.length === 0) return null;
    
    const timeRemaining = 24 * 60 * 60 * 1000 - (Date.now() - Math.max(...dismissedEmails.map(email => 
      new Date().getTime() // This would need the actual dismissed timestamp
    )));
    
    const hoursRemaining = Math.ceil(timeRemaining / (60 * 60 * 1000));
    return `${dismissedEmails.length} email(s) dismissed (${hoursRemaining}h remaining)`;
  };

  const hasDismissedEmails = issue.emails.some(email => isEmailDismissed(email));
  const dismissalInfo = getDismissalInfo(issue);

  return (
    <div className={`bg-white rounded-lg p-4 shadow-sm border border-gray-200 mb-3 animate-fade-in ${
      hasDismissedEmails ? 'opacity-70' : ''
    }`}>
      <div className="flex flex-wrap gap-2 mb-3">
        {issue.emails.map(email => (
          <EmailTag
            key={email}
            email={email}
            isDismissed={isEmailDismissed(email)}
            onDismiss={dismissEmail}
            showDismissButton={!showDismissalInfo}
          />
        ))}
      </div>
      
      <div className="text-sm text-gray-600 mb-3 line-height-relaxed">
        {issue.promptText}
      </div>
      
      <div className="flex justify-between items-center text-xs text-gray-500">
        <span>{formatDate(issue.timestamp)}</span>
        {showDismissalInfo && dismissalInfo && (
          <span className="text-green-600 font-medium">{dismissalInfo}</span>
        )}
      </div>
    </div>
  );
};

// Empty State Component
const EmptyState = ({ type }) => {
  const configs = {
    issues: {
      icon: '✅',
      title: 'No issues detected',
      subtitle: 'Continue using ChatGPT safely!'
    },
    history: {
      icon: '📝',
      title: 'No history available',
      subtitle: 'Past detections will appear here'
    }
  };

  const config = configs[type];

  return (
    <div className="text-center py-12 px-6">
      <div className="text-5xl mb-4 opacity-50">{config.icon}</div>
      <h3 className="text-lg font-semibold text-gray-800 mb-2">{config.title}</h3>
      <p className="text-gray-600">{config.subtitle}</p>
    </div>
  );
};

// Issues Found Tab Component
const IssuesFoundTab = () => {
  const { currentSessionIssues } = useAppContext();

  return (
    <div>
      <StatsCards />
      <div className="max-h-80 overflow-y-auto">
        {currentSessionIssues.length === 0 ? (
          <EmptyState type="issues" />
        ) : (
          currentSessionIssues.map(issue => (
            <IssueItem key={issue.id} issue={issue} />
          ))
        )}
      </div>
    </div>
  );
};

// History Tab Component
const HistoryTab = () => {
  const { issues, clearHistory, exportData } = useAppContext();

  return (
    <div>
      <div className="max-h-80 overflow-y-auto mb-6">
        {issues.length === 0 ? (
          <EmptyState type="history" />
        ) : (
          issues.map(issue => (
            <IssueItem key={issue.id} issue={issue} showDismissalInfo={true} />
          ))
        )}
      </div>
      
      {issues.length > 0 && (
        <div className="border-t border-gray-200 pt-4 space-y-3">
          <button
            onClick={exportData}
            className="w-full bg-green-500 hover:bg-green-600 text-white py-2 px-4 rounded-lg font-medium transition-all hover-scale flex items-center justify-center gap-2"
          >
            <span>📊</span>
            Export Data
          </button>
          <button
            onClick={clearHistory}
            className="w-full bg-red-500 hover:bg-red-600 text-white py-2 px-4 rounded-lg font-medium transition-all hover-scale flex items-center justify-center gap-2"
          >
            <span>🗑️</span>
            Clear History
          </button>
        </div>
      )}
    </div>
  );
};

// Loading Component
const Loading = () => {
  return (
    <div className="flex justify-center items-center py-20">
      <div className="loading-spinner">
        <div className="spinner"></div>
      </div>
      <span className="ml-3 text-gray-600">Loading data...</span>
    </div>
  );
};

// Main App Component
const App = () => {
  const { currentTab, loading } = useAppContext();

  if (loading) {
    return (
      <div className="w-full h-full">
        <Header />
        <Loading />
      </div>
    );
  }

  return (
    <div className="w-full min-h-full bg-gray-50">
      <Header />
      <TabNavigation />
      <div className="p-6">
        {currentTab === 'issues' ? <IssuesFoundTab /> : <HistoryTab />}
      </div>
    </div>
  );
};

// Root App with Provider
const AppWithProvider = () => {
  return (
    <AppProvider>
      <App />
    </AppProvider>
  );
};

// Initialize React App
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<AppWithProvider />);