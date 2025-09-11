import axios, { AxiosInstance, AxiosError } from 'axios';
import { HubSpotContact, HubSpotCompany, HubSpotDeal, HubSpotTicket, HubSpotEmail } from './types.js';

export class HubSpotClient {
  private client: AxiosInstance;
  private accessToken: string;
  private refreshToken: string;
  private clientId?: string;
  private clientSecret?: string;

  constructor(accessToken: string, refreshToken: string, clientId?: string, clientSecret?: string) {
    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
    this.clientId = clientId;
    this.clientSecret = clientSecret;

    this.client = axios.create({
      baseURL: 'https://api.hubapi.com',
      timeout: 30000,
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json'
      }
    });

    this.client.interceptors.response.use(
      (response) => response,
      (error: AxiosError) => this.handleApiError(error)
    );
  }

  private async handleApiError(error: AxiosError): Promise<never> {
    if (error.response?.status === 401 && this.refreshToken && this.clientId && this.clientSecret) {
      try {
        await this.refreshAccessToken();
        if (error.config) {
          error.config.headers['Authorization'] = `Bearer ${this.accessToken}`;
          return this.client.request(error.config);
        }
      } catch (refreshError) {
        console.error('Failed to refresh token:', refreshError);
      }
    }
    throw error;
  }

  private async refreshAccessToken(): Promise<void> {
    try {
      const response = await axios.post('https://api.hubapi.com/oauth/v1/token', {
        grant_type: 'refresh_token',
        client_id: this.clientId,
        client_secret: this.clientSecret,
        refresh_token: this.refreshToken
      });

      this.accessToken = response.data.access_token;
      this.refreshToken = response.data.refresh_token;
      this.client.defaults.headers['Authorization'] = `Bearer ${this.accessToken}`;
      
      console.log('Successfully refreshed HubSpot access token');
    } catch (error) {
      console.error('Failed to refresh HubSpot access token:', error);
      throw error;
    }
  }

  async searchCompanies(query: string, limit: number = 10): Promise<HubSpotCompany[]> {
    try {
      const response = await this.client.post('/crm/v3/objects/companies/search', {
        query,
        limit,
        properties: ['name', 'domain', 'industry', 'phone', 'city', 'state', 'country', 
                     'numberofemployees', 'annualrevenue', 'lifecyclestage', 'createdate', 
                     'lastmodifieddate', 'hs_object_id']
      });
      return response.data.results || [];
    } catch (error) {
      console.error('Error searching companies:', error);
      throw error;
    }
  }

  async getCompany(companyId: string): Promise<HubSpotCompany> {
    try {
      const response = await this.client.get(`/crm/v3/objects/companies/${companyId}`, {
        params: {
          properties: 'name,domain,industry,phone,city,state,country,numberofemployees,annualrevenue,lifecyclestage,createdate,lastmodifieddate,hs_object_id'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Error getting company:', error);
      throw error;
    }
  }

  async getCompanyContacts(companyId: string, limit: number = 50): Promise<HubSpotContact[]> {
    try {
      const response = await this.client.get(`/crm/v3/objects/companies/${companyId}/associations/contacts`, {
        params: { limit }
      });
      
      if (!response.data.results?.length) return [];

      const contactIds = response.data.results.map((item: any) => item.id);
      const contactsResponse = await this.client.post('/crm/v3/objects/contacts/batch/read', {
        inputs: contactIds.map((id: string) => ({ id })),
        properties: ['firstname', 'lastname', 'email', 'phone', 'jobtitle', 'lifecyclestage', 
                     'createdate', 'lastmodifieddate', 'hs_object_id']
      });
      
      return contactsResponse.data.results || [];
    } catch (error) {
      console.error('Error getting company contacts:', error);
      throw error;
    }
  }

  async getCompanyDeals(companyId: string, limit: number = 50): Promise<HubSpotDeal[]> {
    try {
      const response = await this.client.get(`/crm/v3/objects/companies/${companyId}/associations/deals`, {
        params: { limit }
      });
      
      if (!response.data.results?.length) return [];

      const dealIds = response.data.results.map((item: any) => item.id);
      const dealsResponse = await this.client.post('/crm/v3/objects/deals/batch/read', {
        inputs: dealIds.map((id: string) => ({ id })),
        properties: ['dealname', 'amount', 'dealstage', 'pipeline', 'closedate', 'createdate', 
                     'dealtype', 'description', 'hs_object_id']
      });
      
      return dealsResponse.data.results || [];
    } catch (error) {
      console.error('Error getting company deals:', error);
      throw error;
    }
  }

  async getCompanyTickets(companyId: string, limit: number = 50): Promise<HubSpotTicket[]> {
    try {
      const response = await this.client.get(`/crm/v3/objects/companies/${companyId}/associations/tickets`, {
        params: { limit }
      });
      
      if (!response.data.results?.length) return [];

      const ticketIds = response.data.results.map((item: any) => item.id);
      const ticketsResponse = await this.client.post('/crm/v3/objects/tickets/batch/read', {
        inputs: ticketIds.map((id: string) => ({ id })),
        properties: ['subject', 'content', 'hs_ticket_priority', 'hs_ticket_category', 
                     'hs_pipeline_stage', 'createdate', 'closed_date', 'hs_object_id']
      });
      
      return ticketsResponse.data.results || [];
    } catch (error) {
      console.error('Error getting company tickets:', error);
      throw error;
    }
  }

  async searchContacts(query: string, limit: number = 10): Promise<HubSpotContact[]> {
    try {
      const response = await this.client.post('/crm/v3/objects/contacts/search', {
        query,
        limit,
        properties: ['firstname', 'lastname', 'email', 'phone', 'jobtitle', 'lifecyclestage', 
                     'createdate', 'lastmodifieddate', 'hs_object_id']
      });
      return response.data.results || [];
    } catch (error) {
      console.error('Error searching contacts:', error);
      throw error;
    }
  }

  async getRecentDeals(limit: number = 20): Promise<HubSpotDeal[]> {
    try {
      const response = await this.client.get('/crm/v3/objects/deals', {
        params: {
          limit,
          properties: 'dealname,amount,dealstage,pipeline,closedate,createdate,dealtype,description,hs_object_id',
          sorts: 'createdate'
        }
      });
      return response.data.results || [];
    } catch (error) {
      console.error('Error getting recent deals:', error);
      throw error;
    }
  }

  async getCompanyEmails(companyId: string, limit: number = 50): Promise<HubSpotEmail[]> {
    try {
      const response = await this.client.get(`/crm/v3/objects/companies/${companyId}/associations/emails`, {
        params: { limit }
      });
      
      if (!response.data.results?.length) return [];

      const emailIds = response.data.results.map((item: any) => item.id);
      const emailsResponse = await this.client.post('/crm/v3/objects/emails/batch/read', {
        inputs: emailIds.map((id: string) => ({ id })),
        properties: ['hs_timestamp', 'hs_email_direction', 'hs_email_subject', 'hs_email_text', 
                     'hs_email_html', 'hs_email_status', 'hs_email_from_email', 'hs_email_from_firstname',
                     'hs_email_from_lastname', 'hs_email_to_email', 'hs_email_to_firstname', 
                     'hs_email_to_lastname', 'hubspot_owner_id', 'createdate', 'hs_object_id']
      });
      
      // Sort emails by timestamp (newest first)
      const emails = emailsResponse.data.results || [];
      return emails.sort((a: any, b: any) => {
        const aTime = new Date(a.properties?.hs_timestamp || 0).getTime();
        const bTime = new Date(b.properties?.hs_timestamp || 0).getTime();
        return bTime - aTime;
      });
    } catch (error) {
      console.error('Error getting company emails:', error);
      throw error;
    }
  }

  async getRecentEmails(limit: number = 20): Promise<HubSpotEmail[]> {
    try {
      // Use search API to get recent emails from 2024
      const response = await this.client.post('/crm/v3/objects/emails/search', {
        filterGroups: [
          {
            filters: [
              {
                propertyName: 'hs_timestamp',
                operator: 'GTE',
                value: '2024-01-01T00:00:00.000Z'
              }
            ]
          }
        ],
        sorts: [
          {
            propertyName: 'hs_timestamp',
            direction: 'DESCENDING'
          }
        ],
        properties: ['hs_timestamp', 'hs_email_direction', 'hs_email_subject', 'hs_email_text', 
                     'hs_email_html', 'hs_email_status', 'hs_email_from_email', 'hs_email_from_firstname',
                     'hs_email_from_lastname', 'hs_email_to_email', 'hs_email_to_firstname', 
                     'hs_email_to_lastname', 'hubspot_owner_id', 'createdate', 'hs_object_id'],
        limit
      });
      return response.data.results || [];
    } catch (error) {
      console.error('Error getting recent emails:', error);
      throw error;
    }
  }
}