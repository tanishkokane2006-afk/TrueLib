import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import { store } from './store/index.js';
import AdminApp from './components/AdminApp';

import { initTheme } from './helpers.js';
initTheme();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <AdminApp />
    </Provider>
  </React.StrictMode>
);
