import React from 'react';
import ReactDOM from 'react-dom/client';
import DashboardApp from './components/DashboardApp';

import { initTheme } from './helpers.js';
initTheme();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <DashboardApp />
  </React.StrictMode>
);
