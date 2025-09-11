# Enhanced Executive Summary MCP Function

## Problem Analysis
Your current system requires 8+ function calls and lacks intelligent company selection, leading to wrong companies being selected (e.g., $39/month vs $7,028/month subscription for "Levels Health").

## Solution: Single-Function Executive Summary

### 1. New Type Definitions
- `ExecutiveSummaryOptions` interface for configuration
- `ExecutiveSummary` interface with comprehensive structured data
- `CompanyScore` interface for intelligent selection logic

### 2. Core Function: `get_customer_executive_summary(identifier, options)`

**Smart Identifier Resolution:**
- **Company Name**: "Levels Health" → search all matches, score and select primary
- **Company ID**: "18727308096" → direct lookup
- **Subscription ID**: "976246878" → find associated companies, score and select primary

**Primary Company Selection Logic (when multiple matches):**
1. **MRR Priority**: Highest monthly recurring revenue from Drip subscriptions
2. **Annual Revenue**: Highest HubSpot annual revenue
3. **Activity Recency**: Most recent deals, tickets, emails
4. **Relationship Depth**: Most contacts, deals, support interactions

### 3. Comprehensive Data Aggregation
Single API call returns complete executive summary:
```json
{
  "company": { "id", "name", "domain", "revenue", "employees", "industry" },
  "subscription": { "mrr_usd", "mrr_trend", "payment_history", "plan_type" },
  "deals": { "total_value", "recent_deals", "pipeline_status", "growth_trend" },
  "support": { "ticket_count", "recent_incidents", "health_score", "satisfaction" },
  "communications": { "last_contact", "key_contacts", "recent_emails", "engagement" },
  "strategic_assessment": { "value_score", "expansion_opportunity", "churn_risk", "priority" }
}
```

### 4. Implementation Details
- **Parallel Data Fetching**: All API calls executed concurrently
- **Smart Caching**: Avoid duplicate calls during company scoring
- **Error Resilience**: Graceful fallbacks when data sources unavailable
- **Performance Optimized**: Single response, ~2-3s execution time

### 5. Files to Modify
1. `src/types.ts` - Add new interfaces
2. `src/intelligence-service.ts` - Add core logic and scoring algorithms
3. `src/index.ts` - Add new MCP tool handler
4. `src/hubspot-client.ts` - Add helper methods for reverse lookups

### 6. Strategic Assessment Logic
- **Value Score**: Revenue × engagement × support health
- **Expansion Opportunity**: Based on plan usage, industry benchmarks
- **Churn Risk**: Support ticket patterns, payment history, communication gaps
- **Priority Ranking**: A/B/C tier classification for account management

This eliminates the 8+ function call workflow and provides intelligent company selection with comprehensive business context in a single API call.

## Current Problem Example
```
User: "Give me executive summary for Levels Health"
Current: 8+ API calls → Wrong company selection ($39/month instead of $7,028/month)
Enhanced: 1 API call → Smart company selection → Complete executive summary
```

## Benefits
- **Efficiency**: 8+ calls → 1 call
- **Accuracy**: Intelligent company selection based on business value
- **Completeness**: All strategic data in single response
- **Performance**: Parallel execution, ~2-3s response time
- **User Experience**: One simple function call for complete analysis