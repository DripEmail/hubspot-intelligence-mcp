import { HubSpotClient } from './hubspot-client.js';
import { CustomerIntelligence, HubSpotCompany, HubSpotContact, HubSpotDeal, HubSpotTicket, HubSpotEmail, HubSpotCustomObject, HubSpotObjectSchema } from './types.js';

export class IntelligenceService {
  constructor(private hubspotClient: HubSpotClient) {}

  async getCustomerOverview(customerName: string): Promise<CustomerIntelligence> {
    try {
      const companies = await this.hubspotClient.searchCompanies(customerName, 1);
      
      if (!companies.length) {
        throw new Error(`No company found with name: ${customerName}`);
      }

      const company = companies[0];
      const companyId = company.id;

      const [contacts, deals, tickets, associatedEmails] = await Promise.all([
        this.hubspotClient.getCompanyContacts(companyId),
        this.hubspotClient.getCompanyDeals(companyId),
        this.hubspotClient.getCompanyTickets(companyId),
        this.hubspotClient.getCompanyEmails(companyId)
      ]);

      // Try to get recent emails associated with this company using search API
      const recentCompanyEmails = await this.hubspotClient.searchCompanyEmails(companyId);
      
      console.log(`Company: ${company.properties.name}`);
      console.log(`Found ${associatedEmails.length} old associated emails, ${recentCompanyEmails.length} from search API`);

      // Combine and deduplicate emails
      const emailMap = new Map<string, any>();
      associatedEmails.forEach(email => emailMap.set(email.id, email));
      recentCompanyEmails.forEach(email => emailMap.set(email.id, email));
      
      const emails = Array.from(emailMap.values()).sort((a, b) => {
        const aTime = new Date(a.properties?.hs_timestamp || 0).getTime();
        const bTime = new Date(b.properties?.hs_timestamp || 0).getTime();
        return bTime - aTime;
      });

      // Debug: Combined ${emails.length} total emails, newest: ${emails[0]?.properties?.hs_timestamp}

      const totalRevenue = this.calculateTotalRevenue(deals);
      const lastActivity = this.getLastActivityDate(contacts, deals, tickets, emails);

      return {
        company,
        contacts,
        deals,
        tickets,
        emails,
        totalRevenue,
        dealCount: deals.length,
        ticketCount: tickets.length,
        emailCount: emails.length,
        lastActivity
      };
    } catch (error) {
      console.error('Error getting customer overview:', error);
      throw error;
    }
  }

  async searchCustomers(query: string): Promise<{ companies: HubSpotCompany[]; contacts: HubSpotContact[] }> {
    try {
      const [companies, contacts] = await Promise.all([
        this.hubspotClient.searchCompanies(query, 10),
        this.hubspotClient.searchContacts(query, 10)
      ]);

      return { companies, contacts };
    } catch (error) {
      console.error('Error searching customers:', error);
      throw error;
    }
  }

  async getCustomerDeals(customerName: string): Promise<HubSpotDeal[]> {
    try {
      const companies = await this.hubspotClient.searchCompanies(customerName, 1);
      
      if (!companies.length) {
        throw new Error(`No company found with name: ${customerName}`);
      }

      return await this.hubspotClient.getCompanyDeals(companies[0].id);
    } catch (error) {
      console.error('Error getting customer deals:', error);
      throw error;
    }
  }

  async getCustomerTickets(customerName: string): Promise<HubSpotTicket[]> {
    try {
      const companies = await this.hubspotClient.searchCompanies(customerName, 1);
      
      if (!companies.length) {
        throw new Error(`No company found with name: ${customerName}`);
      }

      return await this.hubspotClient.getCompanyTickets(companies[0].id);
    } catch (error) {
      console.error('Error getting customer tickets:', error);
      throw error;
    }
  }

  async getCustomerContacts(customerName: string): Promise<HubSpotContact[]> {
    try {
      const companies = await this.hubspotClient.searchCompanies(customerName, 1);
      
      if (!companies.length) {
        throw new Error(`No company found with name: ${customerName}`);
      }

      return await this.hubspotClient.getCompanyContacts(companies[0].id);
    } catch (error) {
      console.error('Error getting customer contacts:', error);
      throw error;
    }
  }

  async getCustomerEmails(customerName: string): Promise<HubSpotEmail[]> {
    try {
      const companies = await this.hubspotClient.searchCompanies(customerName, 1);
      
      if (!companies.length) {
        throw new Error(`No company found with name: ${customerName}`);
      }

      const company = companies[0];
      const companyId = company.id;
      
      // Get emails using both association API and search API
      const [associatedEmails, searchEmails] = await Promise.all([
        this.hubspotClient.getCompanyEmails(companyId),
        this.hubspotClient.searchCompanyEmails(companyId)
      ]);

      // Combine and deduplicate emails
      const emailMap = new Map<string, any>();
      associatedEmails.forEach(email => emailMap.set(email.id, email));
      searchEmails.forEach(email => emailMap.set(email.id, email));
      
      const emails = Array.from(emailMap.values()).sort((a, b) => {
        const aTime = new Date(a.properties?.hs_timestamp || 0).getTime();
        const bTime = new Date(b.properties?.hs_timestamp || 0).getTime();
        return bTime - aTime;
      });

      console.log(`Found ${associatedEmails.length} associated emails, ${searchEmails.length} from search API, total: ${emails.length}`);
      return emails;
    } catch (error) {
      console.error('Error getting customer emails:', error);
      throw error;
    }
  }

  async getRecentEmails(limit: number = 20): Promise<HubSpotEmail[]> {
    try {
      return await this.hubspotClient.getRecentEmails(limit);
    } catch (error) {
      console.error('Error getting recent emails:', error);
      throw error;
    }
  }

  async getTopAccounts(limit: number = 10): Promise<CustomerIntelligence[]> {
    try {
      const deals = await this.hubspotClient.getRecentDeals(100);
      
      const companyRevenue = new Map<string, { company: string; revenue: number; dealCount: number }>();
      
      for (const deal of deals) {
        if (deal.associations?.companies?.results?.length) {
          const companyId = deal.associations.companies.results[0].id;
          const amount = parseFloat(deal.properties.amount || '0');
          
          if (companyRevenue.has(companyId)) {
            const existing = companyRevenue.get(companyId)!;
            existing.revenue += amount;
            existing.dealCount += 1;
          } else {
            companyRevenue.set(companyId, {
              company: companyId,
              revenue: amount,
              dealCount: 1
            });
          }
        }
      }

      const topCompanyIds = Array.from(companyRevenue.entries())
        .sort(([,a], [,b]) => b.revenue - a.revenue)
        .slice(0, limit)
        .map(([companyId]) => companyId);

      const results: CustomerIntelligence[] = [];
      
      for (const companyId of topCompanyIds) {
        try {
          const company = await this.hubspotClient.getCompany(companyId);
          const [contacts, companyDeals, tickets, emails] = await Promise.all([
            this.hubspotClient.getCompanyContacts(companyId),
            this.hubspotClient.getCompanyDeals(companyId),
            this.hubspotClient.getCompanyTickets(companyId),
            this.hubspotClient.getCompanyEmails(companyId)
          ]);

          const totalRevenue = this.calculateTotalRevenue(companyDeals);
          const lastActivity = this.getLastActivityDate(contacts, companyDeals, tickets, emails);

          results.push({
            company,
            contacts,
            deals: companyDeals,
            tickets,
            emails,
            totalRevenue,
            dealCount: companyDeals.length,
            ticketCount: tickets.length,
            emailCount: emails.length,
            lastActivity
          });
        } catch (error) {
          console.warn(`Failed to get details for company ${companyId}:`, error);
        }
      }

      return results;
    } catch (error) {
      console.error('Error getting top accounts:', error);
      throw error;
    }
  }

  private calculateTotalRevenue(deals: HubSpotDeal[]): number {
    return deals.reduce((total, deal) => {
      const amount = parseFloat(deal.properties.amount || '0');
      return total + amount;
    }, 0);
  }


  // Custom Objects methods

  async getCustomObjectSchemas(): Promise<HubSpotObjectSchema[]> {
    try {
      return await this.hubspotClient.getCustomObjectSchemas();
    } catch (error) {
      console.error('Error getting custom object schemas:', error);
      throw error;
    }
  }

  async searchCustomObjects(objectTypeId: string, query?: string, properties?: string[], limit: number = 50): Promise<HubSpotCustomObject[]> {
    try {
      return await this.hubspotClient.searchCustomObjects(objectTypeId, query, properties, limit);
    } catch (error) {
      console.error(`Error searching custom objects for type ${objectTypeId}:`, error);
      throw error;
    }
  }

  async getCustomObjectsByCustomer(customerName: string, objectTypeId: string, properties?: string[]): Promise<HubSpotCustomObject[]> {
    try {
      const companies = await this.hubspotClient.searchCompanies(customerName, 1);
      
      if (!companies.length) {
        throw new Error(`No company found with name: ${customerName}`);
      }

      return await this.hubspotClient.getCustomObjectsByCompany(objectTypeId, companies[0].id, properties);
    } catch (error) {
      console.error(`Error getting custom objects of type ${objectTypeId} for customer ${customerName}:`, error);
      throw error;
    }
  }

  async getDripAccountsForCustomer(customerName: string): Promise<HubSpotCustomObject[]> {
    try {
      const schemas = await this.hubspotClient.getCustomObjectSchemas();
      const dripAccountSchema = schemas.find(schema => 
        schema.name.toLowerCase().includes('drip') && 
        schema.name.toLowerCase().includes('account')
      );

      if (!dripAccountSchema) {
        throw new Error('Drip Accounts custom object schema not found');
      }

      return await this.getCustomObjectsByCustomer(customerName, dripAccountSchema.objectTypeId);
    } catch (error) {
      console.error(`Error getting Drip Accounts for customer ${customerName}:`, error);
      throw error;
    }
  }

  async getDripSubscriptionsForCustomer(customerName: string): Promise<HubSpotCustomObject[]> {
    try {
      const schemas = await this.hubspotClient.getCustomObjectSchemas();
      const dripSubscriptionSchema = schemas.find(schema => 
        schema.name.toLowerCase().includes('drip') && 
        schema.name.toLowerCase().includes('subscription')
      );

      if (!dripSubscriptionSchema) {
        throw new Error('Drip Subscriptions custom object schema not found');
      }

      return await this.getCustomObjectsByCustomer(customerName, dripSubscriptionSchema.objectTypeId);
    } catch (error) {
      console.error(`Error getting Drip Subscriptions for customer ${customerName}:`, error);
      throw error;
    }
  }

  private getLastActivityDate(contacts: HubSpotContact[], deals: HubSpotDeal[], tickets: HubSpotTicket[], emails?: HubSpotEmail[]): string {
    const dates: string[] = [];

    contacts.forEach(contact => {
      if (contact.properties.lastmodifieddate) {
        dates.push(contact.properties.lastmodifieddate);
      }
    });

    deals.forEach(deal => {
      if (deal.properties.createdate) {
        dates.push(deal.properties.createdate);
      }
    });

    tickets.forEach(ticket => {
      if (ticket.properties.createdate) {
        dates.push(ticket.properties.createdate);
      }
    });

    emails?.forEach(email => {
      if (email.properties.hs_timestamp) {
        dates.push(email.properties.hs_timestamp);
      }
    });

    if (!dates.length) return 'No activity found';

    dates.sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
    return dates[0];
  }
}