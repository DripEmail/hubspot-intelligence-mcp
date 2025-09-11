import axios, { AxiosInstance, AxiosError } from 'axios';
import { HubSpotContact, HubSpotCompany, HubSpotDeal, HubSpotTicket, HubSpotEmail, HubSpotCustomObject, HubSpotObjectSchema } from './types.js';
import * as fs from 'fs';
import * as path from 'path';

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

  /**
   * Validates tokens on startup and refreshes if necessary
   * Should be called after client initialization
   */
  async validateAndRefreshTokens(): Promise<void> {
    try {
      // Validating HubSpot tokens...
      
      // Test current access token with a simple API call
      await this.client.get('/account-info/v3/details');
      
      // HubSpot tokens are valid
    } catch (error: any) {
      if (error.response?.status === 401) {
        console.error('Access token expired, attempting refresh...');
        
        if (!this.refreshToken || !this.clientId || !this.clientSecret) {
          console.error('Cannot refresh token: missing refresh token or client credentials');
          throw new Error('Cannot refresh token: missing refresh token or client credentials. Please run: node get-tokens.js');
        }
        
        try {
          await this.refreshAccessToken();
        } catch (refreshError) {
          throw new Error('Token refresh failed. Please run: node get-tokens.js to get fresh tokens');
        }
      } else {
        console.error('Token validation failed with unexpected error:', error.message);
        throw error;
      }
    }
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
      const response = await axios.post('https://api.hubapi.com/oauth/v1/token', 
        `grant_type=refresh_token&client_id=${this.clientId}&client_secret=${this.clientSecret}&refresh_token=${this.refreshToken}`,
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          }
        }
      );

      const newAccessToken = response.data.access_token;
      const newRefreshToken = response.data.refresh_token;

      // Update tokens in memory
      this.accessToken = newAccessToken;
      this.refreshToken = newRefreshToken;
      this.client.defaults.headers['Authorization'] = `Bearer ${this.accessToken}`;

      // Persist updated tokens to .env file
      await this.saveTokensToEnvFile(newAccessToken, newRefreshToken);

      console.error('Successfully refreshed and saved HubSpot access token');
    } catch (error) {
      console.error('Failed to refresh HubSpot access token:', error);
      throw error;
    }
  }

  private async saveTokensToEnvFile(accessToken: string, refreshToken: string): Promise<void> {
    try {
      // Find the .env file (should be in project root)
      const envPath = path.resolve(process.cwd(), '.env');

      if (!fs.existsSync(envPath)) {
        console.warn('No .env file found, tokens not persisted');
        return;
      }

      // Read current .env file
      const envContent = fs.readFileSync(envPath, 'utf8');

      // Update access and refresh token lines
      let updatedContent = envContent
        .replace(/^HUBSPOT_ACCESS_TOKEN=.*$/m, `HUBSPOT_ACCESS_TOKEN=${accessToken}`)
        .replace(/^HUBSPOT_REFRESH_TOKEN=.*$/m, `HUBSPOT_REFRESH_TOKEN=${refreshToken}`);

      // Write updated content back to .env file
      fs.writeFileSync(envPath, updatedContent, 'utf8');

      console.log('Updated tokens saved to .env file');
    } catch (error) {
      console.error('Failed to save tokens to .env file:', error);
      // Don't throw - token refresh succeeded, saving is just convenience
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

  async searchCompanyEmails(companyId: string): Promise<HubSpotEmail[]> {
    try {
      // Search for emails associated with this specific company
      const response = await this.client.post('/crm/v3/objects/emails/search', {
        filterGroups: [
          {
            filters: [
              {
                propertyName: 'associations.company',
                operator: 'EQ',
                value: companyId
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
        limit: 50
      });

      return response.data.results || [];
    } catch (error) {
      console.error(`Error searching emails for company ${companyId}:`, error);
      return []; // Return empty array if search fails
    }
  }

  // Custom Objects API methods

  async getCustomObjectSchemas(): Promise<HubSpotObjectSchema[]> {
    try {
      const response = await this.client.get('/crm/v3/schemas');
      return response.data.results || [];
    } catch (error) {
      console.error('Error getting custom object schemas:', error);
      throw error;
    }
  }

  async getCustomObjectSchema(objectTypeId: string): Promise<HubSpotObjectSchema> {
    try {
      const response = await this.client.get(`/crm/v3/schemas/${objectTypeId}`);
      return response.data;
    } catch (error) {
      console.error(`Error getting custom object schema for ${objectTypeId}:`, error);
      throw error;
    }
  }

  async searchCustomObjects(objectTypeId: string, query?: string, properties?: string[], limit: number = 50): Promise<HubSpotCustomObject[]> {
    try {
      const searchBody: any = {
        limit,
        properties: properties || [],
      };

      // Add query filter if provided
      if (query) {
        searchBody.query = query;
      }

      const response = await this.client.post(`/crm/v3/objects/${objectTypeId}/search`, searchBody);
      return response.data.results || [];
    } catch (error) {
      console.error(`Error searching custom objects for type ${objectTypeId}:`, error);
      throw error;
    }
  }

  async getCustomObject(objectTypeId: string, recordId: string, properties?: string[]): Promise<HubSpotCustomObject> {
    try {
      const params: any = {};
      if (properties?.length) {
        params.properties = properties.join(',');
      }

      const response = await this.client.get(`/crm/v3/objects/${objectTypeId}/${recordId}`, { params });
      return response.data;
    } catch (error) {
      console.error(`Error getting custom object ${recordId} of type ${objectTypeId}:`, error);
      throw error;
    }
  }

  async getCustomObjectsByCompany(objectTypeId: string, companyId: string, properties?: string[], limit: number = 50): Promise<HubSpotCustomObject[]> {
    try {
      // First get associations between company and custom objects
      const associationsResponse = await this.client.get(`/crm/v4/objects/companies/${companyId}/associations/${objectTypeId}`, {
        params: { limit }
      });

      if (!associationsResponse.data.results?.length) return [];

      // Get the actual custom object records
      const objectIds = associationsResponse.data.results.map((item: any) => item.toObjectId);
      const batchResponse = await this.client.post(`/crm/v3/objects/${objectTypeId}/batch/read`, {
        inputs: objectIds.map((id: string) => ({ id })),
        properties: properties || []
      });

      return batchResponse.data.results || [];
    } catch (error) {
      console.error(`Error getting custom objects of type ${objectTypeId} for company ${companyId}:`, error);
      return []; // Return empty array if no associations found
    }
  }

  async searchCustomObjectsByProperty(objectTypeId: string, propertyName: string, value: string, properties?: string[], limit: number = 50): Promise<HubSpotCustomObject[]> {
    try {
      const response = await this.client.post(`/crm/v3/objects/${objectTypeId}/search`, {
        filterGroups: [
          {
            filters: [
              {
                propertyName,
                operator: 'EQ',
                value
              }
            ]
          }
        ],
        properties: properties || [],
        limit
      });

      return response.data.results || [];
    } catch (error) {
      console.error(`Error searching custom objects by property ${propertyName}=${value}:`, error);
      return [];
    }
  }

  // Executive Summary Helper Methods

  async findCompaniesBySubscriptionId(subscriptionId: string): Promise<HubSpotCompany[]> {
    try {
      // First get custom object schemas to find Drip subscription type
      const schemas = await this.getCustomObjectSchemas();
      const dripSubscriptionSchema = schemas.find(schema => 
        schema.name.toLowerCase().includes('drip') && 
        schema.name.toLowerCase().includes('subscription')
      );

      if (!dripSubscriptionSchema) {
        console.warn('Drip Subscriptions custom object schema not found');
        return [];
      }

      // Find subscription by ID
      let subscription: HubSpotCustomObject;
      try {
        subscription = await this.getCustomObject(dripSubscriptionSchema.objectTypeId, subscriptionId);
      } catch (error) {
        // Try searching by subscription ID as a property
        const subscriptions = await this.searchCustomObjectsByProperty(
          dripSubscriptionSchema.objectTypeId, 
          'subscription_id', 
          subscriptionId
        );
        if (!subscriptions.length) {
          console.warn(`No subscription found with ID: ${subscriptionId}`);
          return [];
        }
        subscription = subscriptions[0];
      }

      // Get associated companies
      if (!subscription.associations?.companies?.results?.length) {
        console.warn(`No companies associated with subscription: ${subscriptionId}`);
        return [];
      }

      // Fetch full company details
      const companyIds = subscription.associations.companies.results.map(c => c.id);
      const companies: HubSpotCompany[] = [];

      for (const companyId of companyIds) {
        try {
          const company = await this.getCompany(companyId);
          companies.push(company);
        } catch (error) {
          console.warn(`Failed to fetch company ${companyId}:`, error);
        }
      }

      return companies;
    } catch (error) {
      console.error(`Error finding companies by subscription ID ${subscriptionId}:`, error);
      return [];
    }
  }

  async searchCompaniesWithLimit(query: string, limit: number = 20): Promise<HubSpotCompany[]> {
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
      console.error('Error searching companies with limit:', error);
      throw error;
    }
  }

  async getCompanyByDomain(domain: string): Promise<HubSpotCompany | null> {
    try {
      const response = await this.client.post('/crm/v3/objects/companies/search', {
        filterGroups: [
          {
            filters: [
              {
                propertyName: 'domain',
                operator: 'EQ',
                value: domain
              }
            ]
          }
        ],
        properties: ['name', 'domain', 'industry', 'phone', 'city', 'state', 'country',
                     'numberofemployees', 'annualrevenue', 'lifecyclestage', 'createdate',
                     'lastmodifieddate', 'hs_object_id'],
        limit: 1
      });
      
      const results = response.data.results || [];
      return results.length > 0 ? results[0] : null;
    } catch (error) {
      console.error(`Error finding company by domain ${domain}:`, error);
      return null;
    }
  }

  async getCompanyDripSubscriptions(companyId: string): Promise<HubSpotCustomObject[]> {
    try {
      const schemas = await this.getCustomObjectSchemas();
      const dripSubscriptionSchema = schemas.find(schema => 
        schema.name.toLowerCase().includes('drip') && 
        schema.name.toLowerCase().includes('subscription')
      );

      if (!dripSubscriptionSchema) {
        return [];
      }

      return await this.getCustomObjectsByCompany(dripSubscriptionSchema.objectTypeId, companyId);
    } catch (error) {
      console.error(`Error getting Drip subscriptions for company ${companyId}:`, error);
      return [];
    }
  }

  async getCompanyDripAccounts(companyId: string): Promise<HubSpotCustomObject[]> {
    try {
      const schemas = await this.getCustomObjectSchemas();
      const dripAccountSchema = schemas.find(schema => 
        schema.name.toLowerCase().includes('drip') && 
        schema.name.toLowerCase().includes('account')
      );

      if (!dripAccountSchema) {
        return [];
      }

      return await this.getCustomObjectsByCompany(dripAccountSchema.objectTypeId, companyId);
    } catch (error) {
      console.error(`Error getting Drip accounts for company ${companyId}:`, error);
      return [];
    }
  }
}
