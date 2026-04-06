import React from 'react';
import ReactDOM from 'react-dom/client';
import AdminApp from './components/AdminApp';

import { initTheme } from './helpers.js';
initTheme();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AdminApp />
  </React.StrictMode>
);
