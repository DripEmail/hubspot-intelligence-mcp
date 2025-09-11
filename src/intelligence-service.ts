import { HubSpotClient } from './hubspot-client.js';
import { CustomerIntelligence, HubSpotCompany, HubSpotContact, HubSpotDeal, HubSpotTicket, HubSpotEmail } from './types.js';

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

      const [contacts, deals, tickets, associatedEmails, recentEmails] = await Promise.all([
        this.hubspotClient.getCompanyContacts(companyId),
        this.hubspotClient.getCompanyDeals(companyId),
        this.hubspotClient.getCompanyTickets(companyId),
        this.hubspotClient.getCompanyEmails(companyId),
        this.hubspotClient.getRecentEmails(50) // Get more recent emails to filter
      ]);

      // Combine and deduplicate emails - supplement associations with recent emails that might mention the company
      const allEmails = this.combineEmails(associatedEmails, recentEmails, company);
      const emails = allEmails.slice(0, 20); // Limit to most relevant 20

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
      
      // Use the same approach as customer overview - combine associated + recent emails
      const [associatedEmails, recentEmails] = await Promise.all([
        this.hubspotClient.getCompanyEmails(company.id),
        this.hubspotClient.getRecentEmails(100) // Get more emails to filter from
      ]);
      
      return this.combineEmails(associatedEmails, recentEmails, company);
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

  private combineEmails(associatedEmails: HubSpotEmail[], recentEmails: HubSpotEmail[], company: HubSpotCompany): HubSpotEmail[] {
    const emailMap = new Map<string, HubSpotEmail>();
    
    // Add all associated emails first - these are definitively linked to the company
    associatedEmails.forEach(email => {
      emailMap.set(email.id, email);
    });
    
    // For recent emails, only add those that are very clearly related to this specific company
    const companyName = company.properties.name?.toLowerCase() || '';
    const companyDomain = company.properties.domain?.toLowerCase() || '';
    
    console.log(`Filtering emails for company: ${companyName}, domain: ${companyDomain}`);
    console.log(`Starting with ${associatedEmails.length} associated emails, ${recentEmails.length} recent emails to filter`);
    
    // Get contact emails for this company to match against
    const contactEmails = new Set<string>();
    
    let addedRecentEmails = 0;
    recentEmails.forEach(email => {
      // Skip if we already have this email
      if (emailMap.has(email.id)) return;
      
      const subject = email.properties.hs_email_subject?.toLowerCase() || '';
      const fromEmail = email.properties.hs_email_from_email?.toLowerCase() || '';
      const toEmail = email.properties.hs_email_to_email?.toLowerCase() || '';
      const emailText = email.properties.hs_email_text?.toLowerCase() || '';
      
      let isRelated = false;
      let matchReason = '';
      
      // Only include emails with very specific matches to avoid false positives
      if (companyDomain && (fromEmail.includes(companyDomain) || toEmail.includes(companyDomain))) {
        isRelated = true;
        matchReason = 'domain match';
      }
      // Only match company name if it's substantial (avoid single letters or common words)
      else if (companyName && companyName.length > 3) {
        const exactNameMatch = subject.includes(companyName) || emailText.includes(companyName);
        const firstWordMatch = companyName.split(' ')[0].length > 3 && 
          (subject.includes(companyName.split(' ')[0]) || emailText.includes(companyName.split(' ')[0]));
        
        if (exactNameMatch || firstWordMatch) {
          isRelated = true;
          matchReason = exactNameMatch ? 'exact company name' : 'company first word';
        }
      }
      // Always include drip.com emails as they are internal communications
      else if (fromEmail.includes('drip.com') || toEmail.includes('drip.com')) {
        isRelated = true;
        matchReason = 'drip internal email';
      }
      
      if (isRelated) {
        emailMap.set(email.id, email);
        addedRecentEmails++;
        console.log(`Added email: "${subject}" - From: ${email.properties.hs_email_from_email} - Reason: ${matchReason}`);
      }
    });
    
    console.log(`Added ${addedRecentEmails} recent emails via filtering, total: ${emailMap.size}`);
    
    // Return sorted by timestamp (newest first)
    return Array.from(emailMap.values()).sort((a, b) => {
      const aTime = new Date(a.properties?.hs_timestamp || 0).getTime();
      const bTime = new Date(b.properties?.hs_timestamp || 0).getTime();
      return bTime - aTime;
    });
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