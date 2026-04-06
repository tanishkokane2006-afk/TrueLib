import React from 'react';
import ReactDOM from 'react-dom/client';
import AuthApp from './components/AuthApp';

// Initialize global theme from helpers if needed, or handle in component.
import { initTheme } from './helpers.js';
initTheme();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthApp />
  </React.StrictMode>
);
