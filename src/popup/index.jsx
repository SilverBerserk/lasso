import React from 'react';
import { createRoot } from 'react-dom/client';
import { AppProvider } from '../contexts/AppContext';
import { App } from '../components/Tabs';
import './styles.css';

const AppWithProvider = () => {
  return (
    <AppProvider>
      <App />
    </AppProvider>
  );
};

// Initialize React App
const container = document.getElementById('root');
const root = createRoot(container);
root.render(<AppWithProvider />);

// Export for potential testing
export default AppWithProvider;