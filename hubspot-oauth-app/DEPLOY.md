# HubSpot OAuth App Deployment

This directory contains the HubSpot OAuth app configuration that enables the MCP server to access HubSpot data with proper permissions, including email communications that are typically restricted.

## Quick Deploy

```bash
cd hubspot-app
./deploy.sh
```

## Manual Deployment Steps

### 1. Install HubSpot CLI
```bash
npm install -g @hubspot/cli
```

### 2. Authenticate with HubSpot
```bash
hs auth
```
Follow the prompts to authenticate with your HubSpot developer account.

### 3. Deploy the OAuth App
```bash
cd hubspot-app
hs project upload
```

### 4. Get Client Credentials
1. Run `hs project open` to open the app in HubSpot
2. Navigate to your app settings
3. Copy the Client ID and Client Secret
4. Update your main project's `.env` file:
   ```
   HUBSPOT_CLIENT_ID=your_client_id_here
   HUBSPOT_CLIENT_SECRET=your_client_secret_here
   ```

## OAuth Scopes

This app requests these critical scopes:

- `oauth` - Required for OAuth authentication
- `crm.objects.contacts.read` - Contact data access
- `crm.objects.companies.read` - Company data access  
- `crm.objects.deals.read` - Sales pipeline data
- `tickets` - Support ticket history
- `sales-email-read` - **Email access** (the key missing piece)
- `conversations.read` - Conversation/chat history
- `crm.objects.users.read` - User information
- `crm.objects.owners.read` - Owner/assignee data

## Configuration Details

- **Distribution**: `marketplace` - Ready for HubSpot App Marketplace
- **Auth Type**: `oauth` - Supports multiple account installations
- **Redirect URL**: `http://localhost:3000/oauth-callback`

## Support Information

The app includes real support contact information:
- **Email**: support@dripcampaigns.com
- **Documentation**: [GitHub Repository](https://github.com/DripEmail/hubspot-intelligence-mcp)
- **Support**: [GitHub Issues](https://github.com/DripEmail/hubspot-intelligence-mcp/issues)

## Troubleshooting

### CLI Not Found
```bash
npm install -g @hubspot/cli
```

### Authentication Issues
```bash
hs auth --account=your-account-name
```

### Deploy Failures
1. Ensure you're in the `hubspot-app` directory
2. Check that `hsproject.json` and `app-hsmeta.json` are present
3. Verify your HubSpot CLI authentication: `hs accounts list`

## Integration with MCP Server

After deployment, the MCP server will use the client credentials to:
1. Authenticate users via OAuth flow
2. Exchange authorization codes for access tokens
3. Make authenticated API calls to HubSpot
4. Access previously restricted data like emails and conversations

This eliminates "User does not have permissions to view emails" errors by providing proper OAuth scopes.