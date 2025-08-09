// src/main.jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

const rootElement = document.getElementById('root');

if (rootElement) {
  // Read the ajax-url from the data attribute we set in PHP
  const ajaxUrl = rootElement.dataset.ajaxUrl;

  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      {/* Pass the URL as a prop to your App */}
      <App ajaxUrl={ajaxUrl} />
    </React.StrictMode>,
  );
} else {
  console.error('React root element with ID "root" not found. Make sure the shortcode is used and the div exists.');
}