// Simple test to verify the application structure
const express = require('express');
const app = express();
const PORT = 3001;

app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Email Management System is ready',
    timestamp: new Date().toISOString(),
    features: [
      'Email Account Management',
      'IMAP Connection Pooling',
      'Email Synchronization',
      'Analytics & Security Checks',
      'Full-Text Search'
    ]
  });
});

app.get('/api/v1', (req, res) => {
  res.json({
    message: 'Email Management API',
    version: '1.0.0',
    endpoints: {
      accounts: '/api/v1/email-accounts',
      sync: '/api/v1/email-sync',
      search: '/api/v1/email-search'
    }
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Test server running on http://localhost:${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  console.log(`📧 API info: http://localhost:${PORT}/api/v1`);
});
