# HubSpot Intelligence MCP Server

This is a **custom MCP (Model Context Protocol) server** that connects Claude to HubSpot's CRM for executive customer intelligence. It's part of a **multi-platform customer intelligence system** that aggregates data from HubSpot, JIRA, Zendesk, and other business systems.

## 🎯 What This Enables

Transform natural language questions into comprehensive customer intelligence:

### Executive Queries → Real Data
- *"Tell me about our relationship with TheFeed"* → Complete customer overview with $6,195 in deals, 33 contacts, support history
- *"What's our deal pipeline status?"* → Live revenue data and sales stages  
- *"Show me support ticket trends"* → Customer service metrics and issue patterns
- *"Who are our top accounts by revenue?"* → Ranked customer analysis with engagement data

### The Magic: One Question = Multiple Systems
- **HubSpot** (this server) → CRM data, deals, contacts, support tickets
- **JIRA MCP** → Development tickets, feature requests  
- **Zendesk MCP** → Support interactions, satisfaction scores
- **AI Synthesis** → Executive-ready insights combining all sources

## 🏗️ How It Works

### The Complete Flow
```
1. Executive asks: "Tell me about TheFeed"
                     ↓
2. Claude Code identifies this needs customer data
                     ↓  
3. Claude calls HubSpot MCP server tools:
   → search_customers("TheFeed")
   → get_customer_overview("TheFeed.com")  
                     ↓
4. MCP server uses OAuth tokens to query:
   → HubSpot Companies API
   → HubSpot Contacts API  
   → HubSpot Deals API
   → HubSpot Tickets API
                     ↓
5. Real customer data returned:
   → Company: TheFeed.com, Boulder CO, 50 employees
   → Revenue: $6,195 in active deals
   → Contacts: 33 people including Matt Johnson (CTO)
   → Last activity: Sept 10, 2025
                     ↓
6. Claude synthesizes into executive summary
```

### Technical Architecture
```
Claude Desktop ←→ MCP Protocol ←→ HubSpot Intelligence Server ←→ OAuth 2.0 ←→ HubSpot APIs
                                           ↓
                               ┌─ Companies API
                               ├─ Contacts API  
                               ├─ Deals API
                               ├─ Tickets API
                               └─ Associations API
```

## Key Components

### 1. MCP Protocol Handler
- Implements MCP server specification
- Provides tools that Claude can call
- Handles JSON-RPC communication

### 2. HubSpot API Client  
- Manages OAuth 2.0 tokens (access + refresh)
- Makes authenticated requests to HubSpot APIs
- Handles rate limiting and error responses

### 3. Customer Intelligence Tools
- `search_customers` - Find companies/contacts by name
- `get_customer_overview` - Complete relationship summary  
- `get_deals` - Sales pipeline and deal history
- `get_support_tickets` - Support interactions
- `get_contacts` - Contact information and activities

### 4. Data Aggregation
- Combines data from multiple HubSpot objects
- Calculates metrics (total revenue, ticket counts, etc.)
- Formats data for executive consumption

## 🚀 Quick Start Guide

### Prerequisites (✅ Already Complete)
- **HubSpot OAuth App**: Deployed at https://github.com/DripEmail/hubspot-customer-intelligence-oauth
- **OAuth Tokens**: Access + refresh tokens obtained via OAuth flow
- **Required Scopes**: All CRM read permissions (`crm.objects.*`, `tickets`, `sales-email-read`)

### Current Status: ✅ WORKING
The server is **live and functional**! Recent successful test queries:
- ✅ Found 10+ companies matching "customers"  
- ✅ Retrieved complete TheFeed.com profile ($6,195 deals, 33 contacts)
- ✅ Pulled detailed contact lists and deal pipelines
- ✅ All 6 customer intelligence tools operational

## Setup Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
# Edit .env with your OAuth tokens from app installation
```

### 3. Build and Run
```bash
npm run build
npm start
```

### 4. Configure Claude Desktop
Add to `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "hubspot-intelligence": {
      "command": "node",
      "args": ["build/index.js"],
      "cwd": "/path/to/hubspot-intelligence-mcp",
      "env": {
        "HUBSPOT_ACCESS_TOKEN": "your_token_here",
        "HUBSPOT_REFRESH_TOKEN": "your_refresh_token_here"
      }
    }
  }
}
```

## Usage Examples

Once configured, you can ask Claude:

### Basic Customer Search
```
"Find information about TheFeed customer"
```

### Comprehensive Overview  
```
"Tell me about our relationship with Customer X - include deals, contacts, and support history"
```

### Executive Summary
```
"Give me a business summary of our top 5 accounts"
```

## Multi-Platform Integration

This HubSpot MCP server works alongside other MCP servers for complete customer intelligence:

- **HubSpot MCP** (this server) → CRM data, deals, support tickets
- **JIRA MCP** → Development tickets, feature requests  
- **Zendesk MCP** → Support interactions, satisfaction scores

Claude can query all systems simultaneously and provide unified insights.

## Technical Details

### OAuth Token Management
- Automatically refreshes expired access tokens
- Stores refresh tokens securely via environment variables
- Follows OAuth 2.0 best practices

### API Coverage
- **Companies API** - Customer accounts and metadata
- **Contacts API** - Individual contacts and their activities
- **Deals API** - Sales pipeline, revenue, deal stages
- **Tickets API** - Support interactions and status
- **Associations API** - Links between objects

### Rate Limiting
- Respects HubSpot API rate limits (10 requests/second)
- Implements exponential backoff for errors
- Batches requests where possible

## Troubleshooting

### Common Issues

1. **"Invalid access token"**
   - Check that tokens in `.env` are correct
   - Verify app installation completed successfully
   - Ensure refresh token is valid

2. **"Insufficient permissions"**
   - Verify OAuth app has required scopes
   - Check user has access to requested HubSpot objects
   - Confirm account-level (not user-level) app installation

3. **"MCP server not connecting"**
   - Verify Claude Desktop config path is correct
   - Check that `build/index.js` exists after running `npm run build`
   - Review Claude Desktop logs for connection errors

### Debug Mode
Set `NODE_ENV=development` in `.env` for detailed logging.

## Development Status

- ✅ OAuth App (deployed)
- 🔄 MCP Server (in development) 
- ⏳ Testing & Integration
- ⏳ Production Deployment

## Related Projects

- **OAuth App**: https://github.com/DripEmail/hubspot-customer-intelligence-oauth
- **JIRA Integration**: Docker MCP server (existing)
- **Zendesk Integration**: reminia/zendesk-mcp-server (existing)

## 🔧 Customer Intelligence Tools

### Core Tools (All Live & Tested)
1. **`search_customers`** - Find companies and contacts by name or keyword
   - *Example*: `"TheFeed"` → 5 companies, 10 contacts with full contact details

2. **`get_customer_overview`** - Complete customer relationship analysis  
   - *Example*: `"TheFeed.com"` → $6,195 revenue, 33 contacts, deal stages, last activity

3. **`get_customer_deals`** - Sales pipeline and revenue analysis
   - *Input*: Customer name → *Returns*: All deals with amounts, stages, close dates

4. **`get_customer_tickets`** - Support ticket history and trends
   - *Input*: Customer name → *Returns*: All support interactions, priorities, resolution status

5. **`get_customer_contacts`** - Contact directory and org chart
   - *Input*: Customer name → *Returns*: All contacts with roles, emails, phone numbers

6. **`get_top_accounts`** - Revenue-ranked customer intelligence  
   - *Input*: Limit (default: 10) → *Returns*: Top customers by revenue with full profiles

### Data Coverage
- **Companies**: Name, domain, industry, location, employee count, revenue
- **Contacts**: Names, emails, phones, job titles, lifecycle stages  
- **Deals**: Values, stages, close dates, pipelines, descriptions
- **Tickets**: Subjects, priorities, categories, resolution status
- **Emails**: Communications history, directions, timestamps *(enhanced!)*

## 📊 Live Test Results

### Verified Working Queries
```
✅ "search_customers thefeed"
   → Found TheFeed.com (Boulder, CO) + 4 similar companies
   → 33 contacts including Matt Johnson (CTO), Riley (Dev Director)

✅ "get_customer_overview TheFeed.com"  
   → $6,195 in active deals, 33 contacts, 1 deal pipeline
   → Industry: RETAIL, 50 employees, $1M annual revenue
   → Last activity: Sept 10, 2025

✅ "get_customer_contacts TheFeed.com"
   → Complete contact directory with emails, phones, titles
   → Key contacts: Dennis Dorrell, Eli Kranefuss, Celeste Lorenzo

✅ All MCP tools responding with real HubSpot data
```

## 🎯 Hackathon Demo Ready

Your HubSpot Intelligence MCP server is **fully operational** and ready for executive customer intelligence demos. The system successfully:

- ✅ **Authenticates** with HubSpot via OAuth 2.0
- ✅ **Queries** all major CRM objects (companies, contacts, deals, tickets)  
- ✅ **Aggregates** data into executive-ready insights
- ✅ **Integrates** with Claude Desktop for natural language queries
- ✅ **Works** alongside other MCP servers (JIRA, Zendesk) for complete customer intelligence

Perfect for demonstrating **"One question → Multiple business systems → Executive insights"**

---

*Part of AI Jam 2025 hackathon - Executive Customer Intelligence Platform*