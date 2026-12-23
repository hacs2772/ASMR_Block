import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import '@fontsource/gowun-dodum/400.css';
import './styles/global.css';
import './styles/blocks.css';
import './locales';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
