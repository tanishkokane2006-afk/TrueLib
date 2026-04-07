import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import { store } from './store/index.js';
import DashboardApp from './components/DashboardApp';

import { initTheme } from './helpers.js';
initTheme();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <DashboardApp />
    </Provider>
  </React.StrictMode>
);
