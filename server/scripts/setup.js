#!/usr/bin/env node

/**
 * Setup script for Email Management System
 * This script helps users set up the application quickly
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🚀 Email Management System Setup');
console.log('================================\n');

// Check if .env file exists
const envPath = path.join(__dirname, '..', '.env');
const envExamplePath = path.join(__dirname, '..', '.env.example');

if (!fs.existsSync(envPath)) {
  console.log('📝 Creating .env file...');
  
  const envContent = `# Database Configuration
MONGODB_URI=mongodb://localhost:27017/email-manager
MONGODB_DATABASE=email-manager

# Application Configuration
PORT=3000
NODE_ENV=development

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production-${Date.now()}
JWT_EXPIRES_IN=24h

# Email Processing Configuration
EMAIL_BATCH_SIZE=100
EMAIL_PROCESSING_INTERVAL=5000
MAX_CONCURRENT_CONNECTIONS=10
CONNECTION_TIMEOUT=30000
RECONNECT_DELAY=5000

# Search Configuration
SEARCH_INDEX_NAME=emails
SEARCH_RESULTS_LIMIT=50

# Security Configuration
ENABLE_TLS_VALIDATION=true
ENABLE_OPEN_RELAY_CHECK=true
DNS_TIMEOUT=5000
`;

  fs.writeFileSync(envPath, envContent);
  console.log('✅ .env file created successfully');
} else {
  console.log('✅ .env file already exists');
}

// Check if MongoDB is running
console.log('\n🔍 Checking MongoDB connection...');
try {
  execSync('mongosh --eval "db.runCommand({ping: 1})" --quiet', { stdio: 'pipe' });
  console.log('✅ MongoDB is running');
} catch (error) {
  console.log('❌ MongoDB is not running or not accessible');
  console.log('   Please start MongoDB before running the application');
  console.log('   You can use Docker: docker run -d -p 27017:27017 --name mongodb mongo:latest');
}

// Check if dependencies are installed
console.log('\n📦 Checking dependencies...');
const nodeModulesPath = path.join(__dirname, '..', 'node_modules');
if (fs.existsSync(nodeModulesPath)) {
  console.log('✅ Dependencies are installed');
} else {
  console.log('📦 Installing dependencies...');
  try {
    execSync('npm install', { stdio: 'inherit', cwd: path.join(__dirname, '..') });
    console.log('✅ Dependencies installed successfully');
  } catch (error) {
    console.log('❌ Failed to install dependencies');
    console.log('   Please run: npm install');
  }
}

// Create examples directory if it doesn't exist
const examplesPath = path.join(__dirname, '..', 'examples');
if (!fs.existsSync(examplesPath)) {
  fs.mkdirSync(examplesPath, { recursive: true });
  console.log('✅ Examples directory created');
}

console.log('\n🎉 Setup completed!');
console.log('\nNext steps:');
console.log('1. Make sure MongoDB is running');
console.log('2. Update the .env file with your configuration');
console.log('3. Run: npm run start:dev');
console.log('4. Visit: http://localhost:3000/api/v1');
console.log('\n📚 Check the README.md for detailed usage instructions');
