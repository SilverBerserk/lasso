// src/components/index.jsx - Main React Components
import React, { useState, useEffect } from 'react';
import { useAppState, useAppActions, useEmailDismissal, useAppStats } from '../contexts/AppContext';

// Utility function for formatting dates
const formatDate = (dateString) => {
  return new Date(dateString).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

// Loading Spinner Component
export const LoadingSpinner = () => (
  <div className="flex justify-center items-center py-8">
    <div className="w-8 h-8 border-3 border-gray-300 border-t-blue-500 rounded-full animate-spin"></div>
    <span className="ml-3 text-gray-600">Loading...</span>
  </div>
);

// Header Component
export const Header = () => {
  const stats = useAppStats();
  
  return (
    <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-6">
      <div className="flex items-center justify-center mb-3">
        <div className="w-8 h-8 bg-white bg-opacity-20 rounded-full flex items-center justify-center mr-3">
          <span className="text-lg">🛡️</span>
        </div>
        <h1 className="text-xl font-bold">Prompt Monitor</h1>
      </div>
      <p className="text-center text-sm opacity-90">
        ChatGPT Email Detection System
      </p>
      {stats.totalIssues > 0 && (
        <div className="text-center mt-2">
          <span className="text-xs bg-white bg-opacity-20 px-2 py-1 rounded-full">
            {stats.totalIssues} issue{stats.totalIssues !== 1 ? 's' : ''} tracked
          </span>
        </div>
      )}
    </div>
  );
};

// Tab Navigation Component
export const TabNavigation = () => {
  const { currentTab } = useAppState();
  const { switchTab } = useAppActions();
  const stats = useAppStats();

  const tabs = [
    { 
      id: 'issues', 
      label: 'Issues Found', 
      icon: '⚠️',
      badge: stats.currentSessionIssues > 0 ? stats.currentSessionIssues : null
    },
    { 
      id: 'history', 
      label: 'History', 
      icon: '📝',
      badge: stats.totalIssues > 0 ? stats.totalIssues : null
    }
  ];

  return (
    <div className="flex bg-gray-50 border-b border-gray-200">
      {tabs.map(tab => (
        <button
          key={tab.id}
          onClick={() => switchTab(tab.id)}
          className={`flex-1 px-4 py-4 text-sm font-medium transition-all duration-200 relative group ${
            currentTab === tab.id
              ? 'bg-white text-blue-600 shadow-sm'
              : 'text-gray-600 hover:text-gray-800 hover:bg-gray-100'
          }`}
        >
          <div className="flex items-center justify-center space-x-2">
            <span className="text-base">{tab.icon}</span>
            <span>{tab.label}</span>
            {tab.badge && (
              <span className={`ml-1 px-2 py-1 text-xs rounded-full ${
                currentTab === tab.id 
                  ? 'bg-blue-100 text-blue-600' 
                  : 'bg-gray-200 text-gray-600'
              }`}>
                {tab.badge}
              </span>
            )}
          </div>
          {currentTab === tab.id && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600"></div>
          )}
        </button>
      ))}
    </div>
  );
};

// Statistics Cards Component
export const StatsCards = () => {
  const stats = useAppStats();
  
  const cardData = [
    {
      label: 'Current Session',
      value: stats.currentSessionIssues,
      icon: '🚨',
      gradient: 'from-red-500 to-red-600',
      description: 'Issues this session'
    },
    {
      label: 'Total Issues',
      value: stats.totalIssues,
      icon: '📊',
      gradient: 'from-blue-500 to-blue-600',
      description: 'All time detections'
    }
  ];

  return (
    <div className="grid grid-cols-2 gap-4 mb-6">
      {cardData.map((card, index) => (
        <div
          key={index}
          className={`bg-gradient-to-r ${card.gradient} text-white p-4 rounded-xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-2xl">{card.icon}</span>
            <span className="text-2xl font-bold">{card.value}</span>
          </div>
          <div className="space-y-1">
            <div className="text-xs font-semibold opacity-90">{card.label}</div>
            <div className="text-xs opacity-75">{card.description}</div>
          </div>
        </div>
      ))}
    </div>
  );
};

// Email Tag Component with enhanced features
export const EmailTag = ({ email, isDismissed, onDismiss, showDismissButton = false, timeRemaining = null }) => {
  const [isHovered, setIsHovered] = useState(false);
  
  return (
    <div 
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-mono transition-all duration-200 ${
        isDismissed 
          ? 'bg-gray-400 text-white' 
          : 'bg-blue-500 text-white hover:bg-blue-600'
      }`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <span className="select-all">{email}</span>
      {isDismissed && timeRemaining && (
        <span className="text-xs opacity-75">({timeRemaining})</span>
      )}
      {showDismissButton && !isDismissed && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDismiss(email);
          }}
          className="ml-1 text-white hover:text-red-200 transition-colors duration-200"
          title="Dismiss for 24 hours"
        >
          ✕
        </button>
      )}
      {isHovered && !isDismissed && (
        <div className="absolute z-10 -top-8 left-1/2 transform -translate-x-1/2 bg-gray-800 text-white px-2 py-1 rounded text-xs whitespace-nowrap">
          Click to copy
        </div>
      )}
    </div>
  );
};

// Enhanced Issue Item Component
export const IssueItem = ({ issue, showDismissalInfo = false, className = "" }) => {
  const { isEmailDismissed, getTimeRemaining } = useEmailDismissal();
  const { dismissEmail } = useAppActions();
  const [isExpanded, setIsExpanded] = useState(false);

  const dismissedEmailsCount = issue.emails.filter(email => isEmailDismissed(email)).length;
  const hasDismissedEmails = dismissedEmailsCount > 0;
  
  const handleEmailClick = async (email) => {
    try {
      await navigator.clipboard.writeText(email);
      // Could add a toast notification here
    } catch (error) {
      console.error('Failed to copy email:', error);
    }
  };

  return (
    <div className={`bg-white rounded-lg shadow-sm border border-gray-200 mb-4 overflow-hidden transition-all duration-300 hover:shadow-md ${
      hasDismissedEmails ? 'opacity-75' : ''
    } ${className}`}>
      {/* Main content */}
      <div className="p-4">
        {/* Email tags */}
        <div className="flex flex-wrap gap-2 mb-3">
          {issue.emails.map(email => (
            <div key={email} onClick={() => handleEmailClick(email)}>
              <EmailTag
                email={email}
                isDismissed={isEmailDismissed(email)}
                onDismiss={dismissEmail}
                showDismissButton={!showDismissalInfo}
                timeRemaining={getTimeRemaining(email)}
              />
            </div>
          ))}
        </div>
        
        {/* Prompt preview */}
        <div className="mb-3">
          <div className="text-sm text-gray-700 leading-relaxed">
            {isExpanded ? issue.promptText : 
             (issue.promptText.length > 100 ? 
              issue.promptText.substring(0, 100) + '...' : 
              issue.promptText)
            }
          </div>
          {issue.promptText.length > 100 && (
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="text-blue-500 hover:text-blue-700 text-xs mt-1 font-medium"
            >
              {isExpanded ? 'Show less' : 'Show more'}
            </button>
          )}
        </div>
        
        {/* Meta information */}
        <div className="flex justify-between items-center text-xs text-gray-500">
          <div className="flex items-center space-x-3">
            <span>{formatDate(issue.timestamp)}</span>
            <span className="text-gray-300">•</span>
            <span>{issue.emails.length} email{issue.emails.length !== 1 ? 's' : ''}</span>
          </div>
          
          {showDismissalInfo && hasDismissedEmails && (
            <div className="flex items-center space-x-1">
              <span className="w-2 h-2 bg-green-400 rounded-full"></span>
              <span className="text-green-600 font-medium">
                {dismissedEmailsCount} dismissed
              </span>
            </div>
          )}
        </div>
      </div>
      
      {/* Additional info bar for dismissed emails */}
      {hasDismissedEmails && (
        <div className="bg-green-50 border-t border-green-100 px-4 py-2">
          <div className="text-xs text-green-700">
            {dismissedEmailsCount} of {issue.emails.length} emails dismissed for 24 hours
          </div>
        </div>
      )}
    </div>
  );
};

// Empty State Component
export const EmptyState = ({ type, icon, title, subtitle, action = null }) => {
  const emptyStates = {
    issues: {
      icon: '✅',
      title: 'No issues detected',
      subtitle: 'Continue using ChatGPT safely! We\'ll alert you if any email addresses are detected.',
    },
    history: {
      icon: '📝',
      title: 'No history available',
      subtitle: 'Past email detections will appear here. Start using ChatGPT to see your detection history.',
    }
  };

  const config = emptyStates[type] || { icon, title, subtitle };

  return (
    <div className="text-center py-12 px-6">
      <div className="text-6xl mb-4 opacity-50">{config.icon}</div>
      <h3 className="text-lg font-semibold text-gray-800 mb-2">{config.title}</h3>
      <p className="text-gray-600 mb-4 leading-relaxed max-w-sm mx-auto">{config.subtitle}</p>
      {action && (
        <div className="mt-6">
          {action}
        </div>
      )}
    </div>
  );
};

// Action Button Component
export const ActionButton = ({ 
  onClick, 
  variant = 'primary', 
  size = 'medium', 
  icon, 
  children, 
  disabled = false,
  className = "" 
}) => {
  const variants = {
    primary: 'bg-blue-500 hover:bg-blue-600 text-white',
    secondary: 'bg-gray-500 hover:bg-gray-600 text-white',
    danger: 'bg-red-500 hover:bg-red-600 text-white',
    success: 'bg-green-500 hover:bg-green-600 text-white'
  };

  const sizes = {
    small: 'px-3 py-1.5 text-sm',
    medium: 'px-4 py-2 text-sm',
    large: 'px-6 py-3 text-base'
  };

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`
        ${variants[variant]} 
        ${sizes[size]}
        font-medium rounded-lg transition-all duration-200 
        hover:shadow-md transform hover:scale-105 
        disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none
        flex items-center justify-center space-x-2
        ${className}
      `}
    >
      {icon && <span>{icon}</span>}
      <span>{children}</span>
    </button>
  );
};

// Settings Panel Component
export const SettingsPanel = ({ isOpen, onClose }) => {
  const { settings } = useAppState();
  const { updateSettings } = useAppActions();
  const [localSettings, setLocalSettings] = useState(settings);

  useEffect(() => {
    setLocalSettings(settings);
  }, [settings]);

  const handleSave = () => {
    updateSettings(localSettings);
    onClose();
  };

  const handleSettingChange = (key, value) => {
    setLocalSettings(prev => ({ ...prev, [key]: value }));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-80 max-w-sm mx-4">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold">Settings</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">✕</button>
        </div>
        
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium">Enable monitoring</label>
            <input
              type="checkbox"
              checked={localSettings.enabled}
              onChange={(e) => handleSettingChange('enabled', e.target.checked)}
              className="rounded"
            />
          </div>
          
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium">Show notifications</label>
            <input
              type="checkbox"
              checked={localSettings.showNotifications}
              onChange={(e) => handleSettingChange('showNotifications', e.target.checked)}
              className="rounded"
            />
          </div>
          
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium">Auto-export data</label>
            <input
              type="checkbox"
              checked={localSettings.autoExport}
              onChange={(e) => handleSettingChange('autoExport', e.target.checked)}
              className="rounded"
            />
          </div>
        </div>
        
        <div className="flex justify-end space-x-2 mt-6">
          <ActionButton variant="secondary" onClick={onClose}>Cancel</ActionButton>
          <ActionButton variant="primary" onClick={handleSave}>Save</ActionButton>
        </div>
      </div>
    </div>
  );
};