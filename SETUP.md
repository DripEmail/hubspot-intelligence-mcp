# HubSpot Intelligence MCP Server - Setup Guide

## Quick Setup

### 1. Install Dependencies
```bash
npm install
npm run build
```

### 2. Get HubSpot OAuth Tokens

**Option A: Install the Pre-built OAuth App**
1. Go to: https://github.com/DripEmail/hubspot-customer-intelligence-oauth
2. Follow installation instructions to get your tokens

**Option B: Use Existing HubSpot App**
If you already have a HubSpot app with the required scopes:
- `oauth`
- `crm.objects.contacts.read`
- `crm.objects.companies.read` 
- `crm.objects.deals.read`
- `tickets`
- `sales-email-read`
- `crm.objects.users.read`
- `crm.objects.owners.read`

### 3. Configure Environment
```bash
cp .env.example .env
# Edit .env with your tokens:
HUBSPOT_ACCESS_TOKEN=pat-na1-your-access-token
HUBSPOT_REFRESH_TOKEN=your-refresh-token
HUBSPOT_CLIENT_ID=your-client-id
HUBSPOT_CLIENT_SECRET=your-client-secret
```

### 4. Test the Server
```bash
# Test that the server starts without errors
npm start
# Press Ctrl+C to stop
```

### 5. Configure Claude Desktop

Add this to `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "hubspot-intelligence": {
      "command": "node",
      "args": ["build/index.js"],
      "cwd": "/Users/joshuajorenby/code/hubspot-intelligence-mcp",
      "env": {
        "HUBSPOT_ACCESS_TOKEN": "your_actual_access_token",
        "HUBSPOT_REFRESH_TOKEN": "your_actual_refresh_token",
        "HUBSPOT_CLIENT_ID": "your_actual_client_id",
        "HUBSPOT_CLIENT_SECRET": "your_actual_client_secret"
      }
    }
  }
}
```

**⚠️ Important:** Update the `cwd` path to match your actual directory path!

### 6. Restart Claude Desktop
- Quit Claude Desktop completely
- Restart Claude Desktop 
- The HubSpot Intelligence MCP server will be available

## Testing Queries

Once configured, you can ask Claude:

### Basic Search
```
"Search for customers named 'Acme Corporation'"
```

### Customer Overview  
```
"Give me a complete overview of our relationship with TheFeed"
```

### Deal Analysis
```
"Show me all deals for Customer X"
```

### Support Analysis
```
"What support tickets do we have for Customer Y?"
```

### Executive Summary
```
"Give me our top 10 customer accounts by revenue"
```

## Troubleshooting

### "Invalid access token"
- Verify tokens in `.env` are correct and not expired
- Check that OAuth app installation was successful
- Try refreshing tokens through OAuth flow

### "Insufficient permissions"  
- Verify OAuth app has all required scopes
- Check that user has access to requested HubSpot objects
- Ensure account-level app installation (not user-level)

### "MCP server not connecting"
- Verify `cwd` path in Claude Desktop config is correct
- Check that `build/index.js` exists after running `npm run build`
- Look at Claude Desktop logs for connection errors

### Debug Mode
Set `NODE_ENV=development` in your environment for detailed logging.

## Multi-Platform Intelligence

This server works with other MCP servers for complete customer intelligence:

- **HubSpot** (this server) → CRM, deals, support
- **JIRA MCP** → Development tickets  
- **Zendesk MCP** → Support interactions

Ask Claude: *"Tell me everything about Customer X across all our systems"*

## Development

### File Structure
```
src/
├── index.ts              # Main MCP server
├── hubspot-client.ts     # HubSpot API client
├── intelligence-service.ts # Business logic
└── types.ts              # TypeScript types
```

### Adding New Tools
1. Add method to `IntelligenceService`
2. Add tool definition in `setupToolHandlers()`
3. Add case handler in `CallToolRequestSchema`
4. Rebuild: `npm run build`

### API Rate Limits
- HubSpot: 10 requests/second
- Automatic retry with exponential backoff
- Token refresh handled automatically