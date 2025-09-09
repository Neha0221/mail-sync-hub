/**
 * Email Management API Usage Examples
 * 
 * This file demonstrates how to use the Email Management API
 * Run this script after starting the server
 */

const API_BASE_URL = 'http://localhost:3000/api/v1';

// Helper function to make API requests
async function apiRequest(endpoint, method = 'GET', data = null) {
  const url = `${API_BASE_URL}${endpoint}`;
  const options = {
    method,
    headers: {
      'Content-Type': 'application/json',
    },
  };

  if (data) {
    options.body = JSON.stringify(data);
  }

  try {
    const response = await fetch(url, options);
    const result = await response.json();
    
    if (!response.ok) {
      throw new Error(`API Error: ${result.message || response.statusText}`);
    }
    
    return result;
  } catch (error) {
    console.error(`Request failed: ${error.message}`);
    throw error;
  }
}

// Example 1: Create an email account
async function createEmailAccount() {
  console.log('\n📧 Creating email account...');
  
  const accountData = {
    name: 'My Gmail Account',
    email: 'user@gmail.com',
    imapHost: 'imap.gmail.com',
    imapPort: 993,
    useSsl: true,
    username: 'user@gmail.com',
    password: 'your-app-password', // Use app-specific password for Gmail
    authMethod: 'PLAIN'
  };

  try {
    const account = await apiRequest('/email-accounts', 'POST', accountData);
    console.log('✅ Account created:', account.email);
    return account._id;
  } catch (error) {
    console.error('❌ Failed to create account:', error.message);
    return null;
  }
}

// Example 2: Test connection
async function testConnection(accountId) {
  console.log('\n🔗 Testing connection...');
  
  try {
    const result = await apiRequest(`/email-accounts/${accountId}/test-connection`, 'POST');
    console.log('✅ Connection test:', result.message);
    return result.success;
  } catch (error) {
    console.error('❌ Connection test failed:', error.message);
    return false;
  }
}

// Example 3: Start email synchronization
async function startEmailSync(accountId) {
  console.log('\n🔄 Starting email sync...');
  
  const syncConfig = {
    folders: ['INBOX', 'Sent'], // Sync specific folders
    includeAttachments: true,
    preserveFlags: true,
    batchSize: 50,
    skipDuplicates: true
  };

  try {
    const session = await apiRequest(`/email-sync/accounts/${accountId}/start`, 'POST', syncConfig);
    console.log('✅ Sync started:', session.sessionId);
    return session.sessionId;
  } catch (error) {
    console.error('❌ Failed to start sync:', error.message);
    return null;
  }
}

// Example 4: Monitor sync progress
async function monitorSyncProgress(sessionId) {
  console.log('\n📊 Monitoring sync progress...');
  
  try {
    const session = await apiRequest(`/email-sync/sessions/${sessionId}`);
    console.log('📈 Sync Status:', session.status);
    console.log('📁 Progress:', `${session.progress.completedFolders}/${session.progress.totalFolders} folders`);
    console.log('📧 Emails:', `${session.progress.processedEmails}/${session.progress.totalEmails} processed`);
    return session;
  } catch (error) {
    console.error('❌ Failed to get sync status:', error.message);
    return null;
  }
}

// Example 5: Search emails
async function searchEmails() {
  console.log('\n🔍 Searching emails...');
  
  const searchQuery = {
    query: 'important meeting',
    limit: 10,
    sortBy: 'relevance'
  };

  try {
    const results = await apiRequest('/email-search/search', 'POST', searchQuery);
    console.log('✅ Search results:', results.total, 'emails found');
    
    if (results.emails.length > 0) {
      console.log('📧 First result:', {
        subject: results.emails[0].subject,
        from: results.emails[0].from.email,
        date: results.emails[0].date
      });
    }
    
    return results;
  } catch (error) {
    console.error('❌ Search failed:', error.message);
    return null;
  }
}

// Example 6: Advanced search with filters
async function advancedSearch() {
  console.log('\n🔍 Advanced search...');
  
  const criteria = {
    sender: 'gmail.com',
    hasAttachments: true,
    dateRange: {
      from: new Date('2024-01-01'),
      to: new Date('2024-12-31')
    },
    tlsSupported: true
  };

  try {
    const results = await apiRequest('/email-search/advanced-search', 'POST', criteria);
    console.log('✅ Advanced search results:', results.length, 'emails found');
    return results;
  } catch (error) {
    console.error('❌ Advanced search failed:', error.message);
    return null;
  }
}

// Example 7: Get search statistics
async function getSearchStats() {
  console.log('\n📊 Getting search statistics...');
  
  try {
    const stats = await apiRequest('/email-search/stats');
    console.log('✅ Search statistics:', {
      totalEmails: stats.totalEmails,
      uniqueSenders: stats.uniqueSenders,
      uniqueDomains: stats.uniqueDomains,
      dateRange: stats.dateRange
    });
    return stats;
  } catch (error) {
    console.error('❌ Failed to get stats:', error.message);
    return null;
  }
}

// Example 8: Get account statistics
async function getAccountStats(accountId) {
  console.log('\n📊 Getting account statistics...');
  
  try {
    const stats = await apiRequest(`/email-accounts/${accountId}/stats`);
    console.log('✅ Account statistics:', {
      totalEmails: stats.totalEmails,
      syncedEmails: stats.syncedEmails,
      lastSync: stats.lastSyncAt,
      connectionStatus: stats.connectionStatus
    });
    return stats;
  } catch (error) {
    console.error('❌ Failed to get account stats:', error.message);
    return null;
  }
}

// Main execution function
async function main() {
  console.log('🚀 Email Management API Examples');
  console.log('================================');
  
  try {
    // Step 1: Create email account
    const accountId = await createEmailAccount();
    if (!accountId) {
      console.log('❌ Cannot proceed without a valid account');
      return;
    }

    // Step 2: Test connection
    const connectionOk = await testConnection(accountId);
    if (!connectionOk) {
      console.log('❌ Cannot proceed without a working connection');
      return;
    }

    // Step 3: Start sync (optional - only if you want to sync emails)
    // const sessionId = await startEmailSync(accountId);
    // if (sessionId) {
    //   // Monitor progress for a few seconds
    //   setTimeout(async () => {
    //     await monitorSyncProgress(sessionId);
    //   }, 5000);
    // }

    // Step 4: Search emails
    await searchEmails();
    
    // Step 5: Advanced search
    await advancedSearch();
    
    // Step 6: Get statistics
    await getSearchStats();
    await getAccountStats(accountId);

    console.log('\n✅ All examples completed successfully!');
    
  } catch (error) {
    console.error('❌ Example execution failed:', error.message);
  }
}

// Run examples if this file is executed directly
if (typeof window === 'undefined' && require.main === module) {
  // Node.js environment
  const fetch = require('node-fetch');
  global.fetch = fetch;
  main();
} else {
  // Browser environment
  console.log('Run this script in Node.js or use the functions in your application');
}

// Export functions for use in other modules
module.exports = {
  createEmailAccount,
  testConnection,
  startEmailSync,
  monitorSyncProgress,
  searchEmails,
  advancedSearch,
  getSearchStats,
  getAccountStats,
  apiRequest
};
