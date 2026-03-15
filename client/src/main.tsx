import React from 'react';
import ReactDOM from 'react-dom/client';
import { Toaster } from 'react-hot-toast';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
    <Toaster
      position="top-right"
      toastOptions={{
        duration: 4000,
        style: {
          background: '#FFFFFFF5',
          color: '#111827',
          boxShadow: '0 20px 50px -30px rgba(17, 24, 39, 0.55), 0 4px 10px rgba(17, 24, 39, 0.08)',
          borderRadius: '16px',
          border: '1px solid #E5E7EB',
          padding: '14px 16px',
          fontWeight: '600',
        },
        success: {
          iconTheme: {
            primary: '#10B981',
            secondary: '#fff',
          },
        },
        error: {
          iconTheme: {
            primary: '#EF4444',
            secondary: '#fff',
          },
        },
      }}
    />
  </React.StrictMode>
);
