# Quick Setup Guide

## Prerequisites

### 1. Install MongoDB

**Option A: Using MongoDB Atlas (Cloud - Recommended)**
1. Go to [MongoDB Atlas](https://www.mongodb.com/atlas)
2. Create a free account
3. Create a new cluster
4. Get your connection string
5. Update the `.env` file with your MongoDB Atlas connection string

**Option B: Install MongoDB Locally**
1. Download MongoDB Community Server from [MongoDB Download Center](https://www.mongodb.com/try/download/community)
2. Install MongoDB
3. Start MongoDB service:
   ```bash
   # Windows
   net start MongoDB
   
   # Or run manually
   mongod
   ```

**Option C: Using Docker (if you have Docker installed)**
```bash
docker run -d -p 27017:27017 --name mongodb mongo:latest
```

### 2. Update Environment Variables

Update your `.env` file with the correct MongoDB connection string:

```env
# For local MongoDB
MONGODB_URI=mongodb://localhost:27017/email-manager

# For MongoDB Atlas (replace with your connection string)
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/email-manager?retryWrites=true&w=majority
```

### 3. Start the Application

```bash
npm run start:dev
```

## Quick Test

Once the application is running, you can test it by:

1. **Check if the server is running:**
   ```bash
   curl http://localhost:3000/api/v1
   ```

2. **Create an email account:**
   ```bash
   curl -X POST http://localhost:3000/api/v1/email-accounts \
     -H "Content-Type: application/json" \
     -d '{
       "name": "Test Account",
       "email": "test@gmail.com",
       "imapHost": "imap.gmail.com",
       "imapPort": 993,
       "useSsl": true,
       "username": "test@gmail.com",
       "password": "your-app-password"
     }'
   ```

## Troubleshooting

### MongoDB Connection Issues
- Make sure MongoDB is running
- Check your connection string in `.env`
- Verify firewall settings (port 27017)

### Application Issues
- Check if all dependencies are installed: `npm install`
- Verify TypeScript compilation: `npm run build`
- Check logs for specific error messages

## Next Steps

1. Set up your email accounts
2. Start email synchronization
3. Use the search functionality
4. Explore the analytics features

For detailed API documentation, see the README.md file.
