# Email Management System

A robust Node.js application built with NestJS that provides centralized email management across multiple IMAP servers. This system allows you to connect, sync, and process emails from various email accounts with advanced analytics and search capabilities.

## 🚀 Features

### Email Connection Management
- **Multi-Server Support**: Connect to multiple IMAP servers simultaneously
- **Connection Pooling**: Efficient handling of multiple concurrent operations
- **Authentication Methods**: Support for PLAIN, LOGIN, and OAuth2 authentication
- **Connection Management**: Automatic reconnection, timeout handling, and graceful error recovery
- **Real-time Status**: Monitor connection status and health

### Email Synchronization
- **Folder Hierarchy**: Detect and recreate folder structures with special character handling
- **Message Preservation**: Maintain all message flags (Read, Answered, Flagged, Deleted, Draft)
- **Metadata Integrity**: Preserve original message dates, headers, and attachments
- **Pause/Resume**: Control sync operations with pause and resume capabilities
- **Batch Processing**: Efficient processing of large email volumes
- **Progress Tracking**: Real-time sync progress and statistics

### Email Analytics
- **Sender Analysis**: Extract sender information and sending domains
- **ESP Detection**: Identify underlying Email Service Providers (Gmail, Outlook, SendGrid, etc.)
- **Time Analysis**: Calculate time delta between sent and received timestamps
- **Security Checks**: 
  - Open relay detection
  - TLS support validation
  - Certificate verification
- **Domain Intelligence**: Analyze sending patterns and server configurations

### Full-Text Search
- **Advanced Search**: Search across email content, subjects, senders, and metadata
- **Filtering Options**: Filter by date range, folders, accounts, flags, and more
- **Search Suggestions**: Auto-complete and suggestion system
- **Index Management**: Rebuildable search indexes for optimal performance
- **Analytics Search**: Search based on ESP providers, security status, and time deltas

## 🏗️ Architecture

### Backend Stack
- **Framework**: NestJS (Node.js)
- **Database**: MongoDB with Mongoose ODM
- **Email Protocol**: IMAP with connection pooling
- **Authentication**: JWT-based authentication
- **Validation**: Class-validator with DTOs
- **Configuration**: Environment-based configuration management

### Project Structure
```
src/
├── config/                 # Configuration files
│   ├── app.config.ts      # Application settings
│   ├── database.config.ts # MongoDB configuration
│   └── jwt.config.ts      # JWT configuration
├── email/                 # Email management module
│   ├── controllers/       # HTTP controllers
│   ├── services/          # Business logic services
│   ├── schemas/           # MongoDB schemas
│   ├── dto/              # Data Transfer Objects
│   └── email.module.ts   # Email module definition
├── auth/                  # Authentication module
├── users/                 # User management
├── common/                # Shared utilities
└── main.ts               # Application entry point
```

## 🛠️ Installation & Setup

### Prerequisites
- Node.js (v18 or higher)
- MongoDB (v5 or higher)
- npm or yarn

### Installation Steps

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd LucidGrowth/server
   ```

2. **Install dependencies**
```bash
   npm install
   ```

3. **Environment Configuration**
   Create a `.env` file in the server directory:
   ```env
   # Database Configuration
   MONGODB_URI=mongodb://localhost:27017/email-manager
   MONGODB_DATABASE=email-manager

   # Application Configuration
   PORT=3000
   NODE_ENV=development

   # JWT Configuration
   JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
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
   ```

4. **Start MongoDB**
   ```bash
   # Using Docker
   docker run -d -p 27017:27017 --name mongodb mongo:latest

   # Or start your local MongoDB service
   mongod
   ```

5. **Run the application**
```bash
   # Development mode
   npm run start:dev

   # Production mode
   npm run build
   npm run start:prod
   ```

## 📡 API Endpoints

### Email Accounts Management
```
POST   /api/v1/email-accounts              # Create new email account
GET    /api/v1/email-accounts              # Get all accounts
GET    /api/v1/email-accounts/:id          # Get account by ID
PATCH  /api/v1/email-accounts/:id          # Update account
DELETE /api/v1/email-accounts/:id          # Delete account
POST   /api/v1/email-accounts/:id/connect  # Connect to account
POST   /api/v1/email-accounts/:id/disconnect # Disconnect from account
POST   /api/v1/email-accounts/:id/test-connection # Test connection
GET    /api/v1/email-accounts/:id/stats    # Get account statistics
```

### Email Synchronization
```
POST   /api/v1/email-sync/accounts/:id/start     # Start sync
POST   /api/v1/email-sync/sessions/:id/pause     # Pause sync
POST   /api/v1/email-sync/sessions/:id/resume    # Resume sync
POST   /api/v1/email-sync/sessions/:id/cancel    # Cancel sync
GET    /api/v1/email-sync/sessions/:id           # Get sync status
GET    /api/v1/email-sync/accounts/:id/sessions  # Get account sync sessions
```

### Email Search
```
POST   /api/v1/email-search/search         # Full-text search
POST   /api/v1/email-search/advanced-search # Advanced search
GET    /api/v1/email-search/suggestions    # Get search suggestions
GET    /api/v1/email-search/stats          # Get search statistics
POST   /api/v1/email-search/rebuild-index  # Rebuild search index
GET    /api/v1/email-search/quick          # Quick search
```

## 📝 Usage Examples

### Creating an Email Account
```bash
curl -X POST http://localhost:3000/api/v1/email-accounts \
  -H "Content-Type: application/json" \
  -d '{
    "name": "My Gmail Account",
    "email": "user@gmail.com",
    "imapHost": "imap.gmail.com",
    "imapPort": 993,
    "useSsl": true,
    "username": "user@gmail.com",
    "password": "your-app-password",
    "authMethod": "PLAIN"
  }'
```

### Starting Email Sync
```bash
curl -X POST http://localhost:3000/api/v1/email-sync/accounts/{accountId}/start \
  -H "Content-Type: application/json" \
  -d '{
    "folders": ["INBOX", "Sent"],
    "includeAttachments": true,
    "preserveFlags": true,
    "batchSize": 100
  }'
```

### Searching Emails
```bash
curl -X POST http://localhost:3000/api/v1/email-search/search \
  -H "Content-Type: application/json" \
  -d '{
    "query": "important meeting",
    "fromDate": "2024-01-01",
    "toDate": "2024-12-31",
    "limit": 20,
    "sortBy": "relevance"
  }'
```

## 🔧 Configuration Options

### Email Processing
- `EMAIL_BATCH_SIZE`: Number of emails to process in each batch (default: 100)
- `EMAIL_PROCESSING_INTERVAL`: Interval between processing cycles in ms (default: 5000)
- `MAX_CONCURRENT_CONNECTIONS`: Maximum concurrent IMAP connections per account (default: 10)
- `CONNECTION_TIMEOUT`: IMAP connection timeout in ms (default: 30000)
- `RECONNECT_DELAY`: Delay before reconnection attempts in ms (default: 5000)

### Security Features
- `ENABLE_TLS_VALIDATION`: Enable TLS certificate validation (default: true)
- `ENABLE_OPEN_RELAY_CHECK`: Enable open relay detection (default: true)
- `DNS_TIMEOUT`: DNS lookup timeout in ms (default: 5000)

### Search Configuration
- `SEARCH_INDEX_NAME`: Name of the search index (default: "emails")
- `SEARCH_RESULTS_LIMIT`: Default limit for search results (default: 50)

## 🧪 Testing

```bash
# Run unit tests
npm run test

# Run e2e tests
npm run test:e2e

# Run tests with coverage
npm run test:cov

# Run tests in watch mode
npm run test:watch
```

## 📊 Monitoring & Logging

The application provides comprehensive logging for:
- Connection status and errors
- Sync progress and statistics
- Search performance metrics
- Security analysis results
- System health and performance

## 🔒 Security Considerations

- **Credential Storage**: Email credentials are stored securely in MongoDB
- **TLS Validation**: Automatic validation of TLS certificates
- **Open Relay Detection**: Identifies potentially compromised mail servers
- **Connection Security**: All IMAP connections use TLS/SSL encryption
- **Input Validation**: Comprehensive validation of all API inputs

## 🚀 Performance Optimization

- **Connection Pooling**: Efficient reuse of IMAP connections
- **Batch Processing**: Process emails in configurable batches
- **Indexed Search**: MongoDB indexes for fast search operations
- **Async Processing**: Non-blocking email processing
- **Memory Management**: Efficient memory usage for large email volumes

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Check the documentation
- Review the API examples

## 🔮 Future Enhancements

- Webhook support for real-time email notifications
- Advanced email filtering and rules
- Email template management
- Integration with external email services
- Machine learning-based email classification
- Advanced analytics dashboard
- Multi-tenant support
- Email backup and restore functionality