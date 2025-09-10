# HubSpot MCP Integration for Executive Customer Intelligence

## Hackathon Context

**Project**: AI-powered executive customer intelligence platform  
**Goal**: Prove feasibility of multi-platform customer data aggregation using MCP protocol  
**Target Use Case**: "Tell me about our relationship with [Customer X]" → Get insights from all business systems  

**Current Status**:
- ✅ JIRA integration (via Docker MCP server)
- ✅ Zendesk integration (via reminia/zendesk-mcp-server)  
- ✅ HubSpot OAuth app (deployed at github.com/DripEmail/hubspot-customer-intelligence-oauth)
- 🔄 HubSpot MCP server (needs custom implementation)
- ⏳ Future: Notion, Google Docs, Slack integrations

## Executive Problem Statement

Executives need complete customer intelligence but data is scattered across:
- **HubSpot**: CRM data, deals, contacts, support tickets
- **JIRA**: Development tickets, feature requests  
- **Zendesk**: Support interactions, satisfaction scores
- **Notion**: Internal notes, strategy docs
- **Google Docs**: Contracts, proposals, meeting notes
- **Slack**: Internal discussions, customer mentions

**Solution**: One natural language query → Aggregated insights from all systems

## HubSpot MCP Server Requirements Analysis

### Technical Prerequisites

**Platform Requirements**:
- HubSpot Developer Platform version `2025.2` or higher
- User must join HubSpot MCP server beta program
- HubSpot CLI version `7.6.0` or later

**OAuth App Configuration** (✅ COMPLETED - Available at github.com/DripEmail/hubspot-customer-intelligence-oauth):
```json
{
  "distribution": "marketplace",
  "auth": {
    "type": "oauth",
    "redirectUrls": ["http://localhost:3000/oauth-callback"],
    "requiredScopes": [
      "oauth",
      "crm.objects.contacts.read",
      "crm.objects.companies.read", 
      "crm.objects.deals.read",
      "tickets",
      "sales-email-read",
      "crm.objects.users.read",
      "crm.objects.owners.read"
    ]
  }
}
```

**⚠️ CRITICAL SCOPE CORRECTIONS**:
- ✅ Use `sales-email-read` (not `crm.objects.emails.read`)
- ✅ Use `tickets` (not `crm.objects.tickets.read`)
- ❌ `isUserLevel: true` blocks access to emails/tickets - use account-level app
- ❌ `crm.objects.calls.read` and `crm.objects.meetings.read` don't exist
```

### Key Technical Findings

1. **Universal OAuth App**: Same app works for both Claude Code and Claude Chat
2. **User-Level Installation**: Each user must install the app individually
3. **Marketplace Distribution Required**: Even for private use, must be configured as marketplace app
4. **OAuth 2.1 Coming**: Future requirement for PKCE and refresh token rotation

## Implementation Plan

### Phase 1: OAuth App Setup ✅ COMPLETED

**✅ OAuth App Deployed**: Available at https://github.com/DripEmail/hubspot-customer-intelligence-oauth

**Next Steps for Installation**:
```bash
# Clone and deploy (if needed)
git clone https://github.com/DripEmail/hubspot-customer-intelligence-oauth
cd hubspot-customer-intelligence-oauth
hs project upload
hs project open  # Get installation URL
```

**Installation Process**:
1. Navigate to Install tab in opened browser
2. Copy OAuth installation URL  
3. Install app in your HubSpot account
4. Complete OAuth flow to get access/refresh tokens
5. Store tokens securely for MCP server use

**⚠️ No HubSpot MCP Server Available**: Must build custom MCP server (see Phase 2)

### Phase 2: Custom MCP Server Development 🔄 IN PROGRESS

**⚠️ CRITICAL UPDATE**: HubSpot does NOT provide a ready-made MCP server at `https://mcp.hubspot.com/`

**Required Approach**: Build custom MCP server that:
1. Uses OAuth tokens from Phase 1
2. Implements HubSpot API calls
3. Provides MCP protocol interface
4. Runs locally or on your infrastructure

**MCP Server Directory**: `/Users/joshuajorenby/code/hubspot-intelligence-mcp`

**Implementation Steps**:
```bash
cd /Users/joshuajorenby/code/hubspot-intelligence-mcp
# Build TypeScript MCP server with HubSpot API integration
# Configure with OAuth tokens from deployed app
# Implement customer intelligence tools
```

**Claude Desktop Configuration**:
```json
{
  "mcpServers": {
    "hubspot-intelligence": {
      "command": "node",
      "args": ["build/index.js"],
      "env": {
        "HUBSPOT_ACCESS_TOKEN": "your_token_here",
        "HUBSPOT_REFRESH_TOKEN": "your_refresh_token_here"
      }
    }
  }
}
```

### Phase 3: Customer Intelligence Testing

**Test Queries to Validate**:
1. "Find all interactions with customer TheFeed in the past 12 months"
2. "What's the deal pipeline status for our top 5 accounts?"  
3. "Show me support ticket trends by customer segment"
4. "Which customers have mentioned pricing concerns recently?"

**Multi-Platform Integration**:
1. Query HubSpot for customer CRM data
2. Cross-reference with JIRA tickets (existing integration)
3. Include Zendesk support history (existing integration)
4. Generate executive summary combining all sources

## Expected Customer Intelligence Workflow

### Input
```
"Tell me about our relationship with Customer TheFeed"
```

### System Processing
1. **HubSpot MCP**: Query companies, contacts, deals, support tickets
2. **JIRA MCP**: Find development tickets, feature requests
3. **Zendesk MCP**: Retrieve support interactions, satisfaction scores
4. **AI Synthesis**: Combine data into executive summary

### Output
```
# Customer TheFeed - Relationship Summary

## Account Overview
- **Revenue**: $50K ARR, 12-month deal in progress
- **Health Score**: 8.5/10 (strong relationship)
- **Key Contacts**: John Smith (CTO), Jane Doe (Product Manager)

## Recent Activity
- **Sales**: Contract renewal discussion started (HubSpot)
- **Support**: 3 tickets resolved this month, 95% satisfaction (Zendesk)  
- **Development**: 2 feature requests in progress (JIRA)

## Executive Insights
- Strong technical relationship, expansion opportunity identified
- Minor integration concerns resolved quickly
- Recommend prioritizing their feature requests for retention
```

## Feasibility Assessment

### ✅ Confirmed Feasible
- **Technical Architecture**: MCP protocol supports multi-platform aggregation
- **Authentication**: OAuth provides secure, granular access control
- **Data Access**: HubSpot MCP server supports all required CRM objects
- **Scalability**: Same pattern applies to other business systems
- **User Experience**: Natural language queries work across platforms

### ⚠️ Implementation Considerations
- **OAuth Setup Required**: No shortcuts around app creation and installation
- **User-Level Authentication**: Each executive needs individual app installation
- **Token Management**: Need refresh token handling for production use
- **Data Permissions**: Limited by user's HubSpot permissions and app scopes

## Hackathon Demo Strategy

### Demo Flow
1. **Setup Demonstration**: Show OAuth app and MCP connection
2. **Single Platform Query**: "Show me TheFeed customer in HubSpot"
3. **Multi-Platform Magic**: "Tell me everything about TheFeed customer"
4. **Executive Value**: Present synthesized insights and recommendations

### Key Selling Points
- **One Question, Multiple Systems**: Break down data silos instantly
- **Executive-Ready Insights**: AI synthesizes technical details into business insights
- **Secure & Granular**: OAuth ensures proper access control
- **Extensible Architecture**: Easy to add more business systems

## Next Steps & Action Items

### Immediate (Continue Implementation)
1. [x] ✅ Create HubSpot OAuth app with required configuration
2. [ ] Install app and generate access tokens  
3. [ ] Build custom MCP server with HubSpot API integration
4. [ ] Configure Claude Desktop MCP connection
5. [ ] Test basic HubSpot queries

### Integration Testing
1. [ ] Validate customer data retrieval from HubSpot
2. [ ] Test multi-platform queries (HubSpot + JIRA + Zendesk)
3. [ ] Refine AI synthesis for executive summaries
4. [ ] Prepare demo scenarios with real customer data

### Production Considerations
1. [ ] Plan OAuth 2.1 migration (future requirement)
2. [ ] Implement token refresh handling
3. [ ] Design user onboarding for app installation
4. [ ] Consider Claude Chat integration approach

## Technical Reference

**✅ Completed OAuth App**: https://github.com/DripEmail/hubspot-customer-intelligence-oauth  
**🔄 Custom MCP Server**: `/Users/joshuajorenby/code/hubspot-intelligence-mcp` (in development)  
**HubSpot API Docs**: https://developers.hubspot.com/docs/guides/crm/understanding-the-crm  
**MCP Protocol**: https://github.com/modelcontextprotocol/specification  

**Working Scopes**: `oauth`, `crm.objects.contacts.read`, `crm.objects.companies.read`, `crm.objects.deals.read`, `tickets`, `sales-email-read`, `crm.objects.users.read`, `crm.objects.owners.read`

---

*Document created for AI Jam 2025 hackathon - Executive Customer Intelligence Platform*  
*Generated: 2025-01-09*