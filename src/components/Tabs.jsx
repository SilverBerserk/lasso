// src/components/Tabs.jsx - Tab Components and Main App
import React, { useState } from 'react';
import { 
  useAppState, 
  useAppActions, 
  useAppStats 
} from '../contexts/AppContext';
import { 
  StatsCards, 
  IssueItem, 
  EmptyState, 
  ActionButton, 
  SettingsPanel,
  LoadingSpinner 
} from './index';

// Issues Found Tab Component
export const IssuesFoundTab = () => {
  const { currentSessionIssues } = useAppState();
  const stats = useAppStats();

  return (
    <div className="space-y-6">
      <StatsCards />
      
      {/* Current session summary */}
      {stats.currentSessionIssues > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
          <div className="flex items-center space-x-2 mb-2">
            <span className="text-amber-600">⚠️</span>
            <h3 className="font-semibold text-amber-800">Session Alert</h3>
          </div>
          <p className="text-sm text-amber-700">
            {stats.currentSessionIssues} email detection{stats.currentSessionIssues !== 1 ? 's' : ''} in this session. 
            Review and dismiss emails to avoid future alerts.
          </p>
        </div>
      )}
      
      {/* Issues list */}
      <div className="space-y-1">
        {currentSessionIssues.length === 0 ? (
          <EmptyState type="issues" />
        ) : (
          <>
            <h3 className="text-lg font-semibold text-gray-800 mb-4">
              Recent Detections ({currentSessionIssues.length})
            </h3>
            <div className="max-h-80 overflow-y-auto space-y-3">
              {currentSessionIssues.map(issue => (
                <IssueItem key={issue.id} issue={issue} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

// History Tab Component
export const HistoryTab = () => {
  const { issues } = useAppState();
  const { clearHistory, exportData } = useAppActions();
  const stats = useAppStats();
  const [showSettings, setShowSettings] = useState(false);

  return (
    <div className="space-y-6">
      {/* History summary stats */}
      {issues.length > 0 && (
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
            <div className="text-2xl font-bold text-blue-600">{stats.uniqueEmailsDetected}</div>
            <div className="text-sm text-blue-700">Unique Emails</div>
          </div>
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
            <div className="text-2xl font-bold text-green-600">{stats.activeDismissals}</div>
            <div className="text-sm text-green-700">Active Dismissals</div>
          </div>
        </div>
      )}

      {/* History list */}
      <div className="space-y-1">
        {issues.length === 0 ? (
          <EmptyState 
            type="history" 
            action={
              <ActionButton 
                variant="primary" 
                icon="⚙️"
                onClick={() => setShowSettings(true)}
              >
                Open Settings
              </ActionButton>
            }
          />
        ) : (
          <>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-gray-800">
                All Detections ({issues.length})
              </h3>
              <ActionButton 
                variant="secondary" 
                size="small"
                icon="⚙️"
                onClick={() => setShowSettings(true)}
              >
                Settings
              </ActionButton>
            </div>
            
            <div className="max-h-80 overflow-y-auto space-y-3">
              {issues.map(issue => (
                <IssueItem key={issue.id} issue={issue} showDismissalInfo={true} />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Action buttons */}
      {issues.length > 0 && (
        <div className="border-t border-gray-200 pt-6 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <ActionButton
              variant="success"
              icon="📊"
              onClick={exportData}
            >
              Export Data
            </ActionButton>
            <ActionButton
              variant="danger"
              icon="🗑️"
              onClick={clearHistory}
            >
              Clear History
            </ActionButton>
          </div>
          
          {/* Additional info */}
          <div className="text-xs text-gray-500 text-center">
            Data is stored locally and never sent to external servers
          </div>
        </div>
      )}

      {/* Settings Modal */}
      <SettingsPanel isOpen={showSettings} onClose={() => setShowSettings(false)} />
    </div>
  );
};

// Main App Component
export const App = () => {
  const { currentTab, loading } = useAppState();
  const { Header, TabNavigation } = require('./index');

  if (loading) {
    return (
      <div className="w-full min-h-full bg-gray-50">
        <Header />
        <div className="p-6">
          <LoadingSpinner />
        </div>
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