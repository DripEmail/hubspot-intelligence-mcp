export interface HubSpotContact {
  id: string;
  properties: {
    firstname?: string;
    lastname?: string;
    email?: string;
    phone?: string;
    jobtitle?: string;
    lifecyclestage?: string;
    createdate?: string;
    lastmodifieddate?: string;
    hs_object_id?: string;
  };
  associations?: {
    companies?: { results: Array<{ id: string }> };
    deals?: { results: Array<{ id: string }> };
  };
}

export interface HubSpotCompany {
  id: string;
  properties: {
    name?: string;
    domain?: string;
    industry?: string;
    phone?: string;
    city?: string;
    state?: string;
    country?: string;
    numberofemployees?: string;
    annualrevenue?: string;
    lifecyclestage?: string;
    createdate?: string;
    lastmodifieddate?: string;
    hs_object_id?: string;
  };
  associations?: {
    contacts?: { results: Array<{ id: string }> };
    deals?: { results: Array<{ id: string }> };
  };
}

export interface HubSpotDeal {
  id: string;
  properties: {
    dealname?: string;
    amount?: string;
    dealstage?: string;
    pipeline?: string;
    closedate?: string;
    createdate?: string;
    dealtype?: string;
    description?: string;
    hs_object_id?: string;
  };
  associations?: {
    companies?: { results: Array<{ id: string }> };
    contacts?: { results: Array<{ id: string }> };
  };
}

export interface HubSpotTicket {
  id: string;
  properties: {
    subject?: string;
    content?: string;
    hs_ticket_priority?: string;
    hs_ticket_category?: string;
    hs_pipeline_stage?: string;
    createdate?: string;
    closed_date?: string;
    hs_object_id?: string;
  };
  associations?: {
    companies?: { results: Array<{ id: string }> };
    contacts?: { results: Array<{ id: string }> };
  };
}

export interface HubSpotEmail {
  id: string;
  properties: {
    hs_timestamp?: string;
    hs_email_direction?: string;
    hs_email_subject?: string;
    hs_email_text?: string;
    hs_email_html?: string;
    hs_email_status?: string;
    hs_email_from_email?: string;
    hs_email_from_firstname?: string;
    hs_email_from_lastname?: string;
    hs_email_to_email?: string;
    hs_email_to_firstname?: string;
    hs_email_to_lastname?: string;
    hubspot_owner_id?: string;
    createdate?: string;
    hs_object_id?: string;
  };
  associations?: {
    companies?: { results: Array<{ id: string }> };
    contacts?: { results: Array<{ id: string }> };
  };
}

export interface HubSpotCustomObject {
  id: string;
  properties: {
    [key: string]: string | undefined;
    createdate?: string;
    lastmodifieddate?: string;
    hs_object_id?: string;
  };
  associations?: {
    [objectType: string]: { results: Array<{ id: string }> };
  };
}

export interface HubSpotObjectSchema {
  id: string;
  name: string;
  labels: {
    singular: string;
    plural: string;
  };
  fullyQualifiedName: string;
  objectTypeId: string;
  properties: Array<{
    name: string;
    label: string;
    type: string;
    fieldType: string;
    options?: Array<{ label: string; value: string }>;
  }>;
}

export interface CustomerIntelligence {
  company?: HubSpotCompany;
  contacts?: HubSpotContact[];
  deals?: HubSpotDeal[];
  tickets?: HubSpotTicket[];
  emails?: HubSpotEmail[];
  customObjects?: { [objectType: string]: HubSpotCustomObject[] };
  totalRevenue?: number;
  dealCount?: number;
  ticketCount?: number;
  emailCount?: number;
  lastActivity?: string;
}

// Executive Summary Enhancement Types

export interface ExecutiveSummaryOptions {
  includeFinancials?: boolean;
  includeSupport?: boolean;
  includeCommunications?: boolean;
  includeStrategicAssessment?: boolean;
  lookbackDays?: number; // How far back to look for activity/trends
}

export interface CompanyScore {
  companyId: string;
  company: HubSpotCompany;
  mrrScore: number;        // MRR from Drip subscriptions
  revenueScore: number;    // HubSpot annual revenue
  activityScore: number;   // Recent activity recency
  relationshipScore: number; // Depth of relationship
  totalScore: number;      // Weighted total
  reasoning: string;       // Why this company was selected
}

export interface SubscriptionPortfolio {
  total_subscriptions: number;
  active_subscriptions: number;
  total_active_mrr: number;
  primary_subscription?: {
    id: string;
    company_name: string;
    mrr_usd: number;
    mrr_final_usd?: number;
    plan: string;
    status: string;
    success_managed: boolean;
    success_manager?: string;
    churn_date?: string;
    last_payment_date?: string;
    created_date: string;
  };
  subscription_breakdown: Array<{
    id: string;
    mrr_usd: number;
    mrr_final_usd?: number;
    status: string;
    plan: string;
    churn_date?: string;
    success_managed: boolean;
  }>;
}

export interface SubscriptionMetrics {
  mrr_usd: number;
  mrr_trend: 'up' | 'down' | 'stable' | 'unknown';
  plan_type: string;
  subscription_count: number;
  payment_history: {
    total_payments: number;
    last_payment_date: string;
    payment_failures: number;
  };
  subscription_health: 'healthy' | 'at_risk' | 'churned' | 'unknown';
}

export interface DealsMetrics {
  total_value: number;
  growth_trend: 'up' | 'down' | 'stable' | 'unknown';
  pipeline_status: {
    open_deals: number;
    closed_won: number;
    closed_lost: number;
    total_pipeline_value: number;
  };
  recent_deals: Array<{
    id: string;
    name: string;
    amount: number;
    stage: string;
    close_date: string;
  }>;
}

export interface SupportMetrics {
  ticket_count: number;
  health_score: 'excellent' | 'good' | 'fair' | 'poor' | 'unknown';
  recent_incidents: Array<{
    id: string;
    subject: string;
    priority: string;
    status: string;
    created: string;
  }>;
  satisfaction_score?: number; // 1-5 if available
  avg_resolution_time?: number; // hours
}

export interface CommunicationMetrics {
  last_contact: string;
  engagement_level: 'high' | 'medium' | 'low' | 'none';
  key_contacts: Array<{
    id: string;
    name: string;
    email: string;
    title: string;
    last_interaction: string;
  }>;
  recent_emails: Array<{
    id: string;
    subject: string;
    direction: string;
    timestamp: string;
  }>;
  communication_frequency: number; // emails per month
}

export interface StrategicAssessment {
  value_score: number;        // 1-100 based on revenue × engagement × support health
  expansion_opportunity: 'high' | 'medium' | 'low' | 'none';
  churn_risk: 'high' | 'medium' | 'low' | 'minimal';
  priority_tier: 'A' | 'B' | 'C' | 'D';
  account_health: 'healthy' | 'stable' | 'at_risk' | 'critical';
  subscription_tier?: 'enterprise' | 'business' | 'starter' | 'trial' | 'unknown';
  recommended_actions: string[];
  key_insights: string[];
}

export interface ExecutiveSummary {
  identifier: string;
  resolution_method: 'company_name' | 'company_id' | 'subscription_id' | 'company_name_with_subscription_analysis';
  primary_company: HubSpotCompany;
  selection_reasoning?: string; // Why this company was selected from multiple matches
  
  // Enhanced subscription analysis
  subscription_portfolio: SubscriptionPortfolio;
  
  // Core metrics (subscription now derived from portfolio)
  subscription: SubscriptionMetrics;
  deals: DealsMetrics;
  support: SupportMetrics;
  communications: CommunicationMetrics;
  strategic_assessment: StrategicAssessment;
  
  // Supporting data
  contacts_summary: {
    total_contacts: number;
    key_contacts: number;
    decision_makers: number;
  };
  
  // Metadata
  generated_at: string;
  data_freshness: {
    hubspot_data: string;
    drip_data: string;
  };
}

// Customer Identification Types

export interface CustomerMatch {
  company_id: string;
  company_name: string;
  domain?: string;
  primary_subscription?: {
    subscription_id: string;
    mrr_usd: number;
    plan: string;
    status: string;
  };
  total_subscriptions: number;
  active_subscriptions: number;
  total_active_mrr: number;
  business_summary: string;
  match_confidence: 'exact' | 'high' | 'medium' | 'low';
}

export interface CustomerIdentificationResponse {
  query: string;
  total_matches: number;
  companies: CustomerMatch[];
  disambiguation_needed: boolean;
  recommendation?: string;
  search_method: 'company_name' | 'domain' | 'subscription_search';
}