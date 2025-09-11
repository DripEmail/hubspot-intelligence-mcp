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