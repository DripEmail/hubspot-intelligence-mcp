import { HubSpotClient } from './hubspot-client.js';
import { CustomerIntelligence, HubSpotCompany, HubSpotContact, HubSpotDeal, HubSpotTicket, HubSpotEmail, HubSpotCustomObject, HubSpotObjectSchema, ExecutiveSummary, ExecutiveSummaryOptions, CompanyScore, SubscriptionPortfolio, SubscriptionMetrics, DealsMetrics, SupportMetrics, CommunicationMetrics, StrategicAssessment, ConsolidatedCustomer, RelatedEntity } from './types.js';

export class IntelligenceService {
  constructor(private hubspotClient: HubSpotClient) {}

  async getCustomerOverview(customerName: string): Promise<CustomerIntelligence> {
    try {
      // Use entity consolidation for consistent primary company selection
      const consolidatedCustomer = await this.consolidateCustomerEntities(customerName);
      const company = consolidatedCustomer.primary_company;
      const companyId = company.id;

      const [contacts, deals, tickets, associatedEmails] = await Promise.all([
        this.hubspotClient.getCompanyContacts(companyId),
        this.hubspotClient.getCompanyDeals(companyId),
        this.hubspotClient.getCompanyTickets(companyId),
        this.hubspotClient.getCompanyEmails(companyId)
      ]);

      // Try to get recent emails associated with this company using search API
      const recentCompanyEmails = await this.hubspotClient.searchCompanyEmails(companyId);
      
      // Combine and deduplicate emails
      const emailMap = new Map<string, any>();
      associatedEmails.forEach(email => emailMap.set(email.id, email));
      recentCompanyEmails.forEach(email => emailMap.set(email.id, email));
      
      const emails = Array.from(emailMap.values()).sort((a, b) => {
        const aTime = new Date(a.properties?.hs_timestamp || 0).getTime();
        const bTime = new Date(b.properties?.hs_timestamp || 0).getTime();
        return bTime - aTime;
      });

      // Use consolidated revenue from all related entities
      const totalRevenue = consolidatedCustomer.consolidated_metrics.total_active_mrr * 12 + this.calculateTotalRevenue(deals);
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
      // Use entity consolidation for consistent primary company selection
      const consolidatedCustomer = await this.consolidateCustomerEntities(customerName);
      const company = consolidatedCustomer.primary_company;

      return await this.hubspotClient.getCompanyDeals(company.id);
    } catch (error) {
      console.error('Error getting customer deals:', error);
      throw error;
    }
  }

  async getCustomerTickets(customerName: string): Promise<HubSpotTicket[]> {
    try {
      // Use entity consolidation for consistent primary company selection
      const consolidatedCustomer = await this.consolidateCustomerEntities(customerName);
      const company = consolidatedCustomer.primary_company;

      return await this.hubspotClient.getCompanyTickets(company.id);
    } catch (error) {
      console.error('Error getting customer tickets:', error);
      throw error;
    }
  }

  async getCustomerContacts(customerName: string): Promise<HubSpotContact[]> {
    try {
      // Use entity consolidation for consistent primary company selection
      const consolidatedCustomer = await this.consolidateCustomerEntities(customerName);
      const company = consolidatedCustomer.primary_company;

      return await this.hubspotClient.getCompanyContacts(company.id);
    } catch (error) {
      console.error('Error getting customer contacts:', error);
      throw error;
    }
  }

  async getCustomerEmails(customerName: string): Promise<HubSpotEmail[]> {
    try {
      // Use entity consolidation for consistent primary company selection
      const consolidatedCustomer = await this.consolidateCustomerEntities(customerName);
      const company = consolidatedCustomer.primary_company;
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

  // ENTITY CONSOLIDATION ENGINE

  async consolidateCustomerEntities(query: string): Promise<ConsolidatedCustomer> {
    try {
      // Multi-source search for potential entities
      const companies = await this.hubspotClient.searchCompaniesWithLimit(query, 15);
      
      if (companies.length === 0) {
        throw new Error(`No companies found matching: ${query}`);
      }

      // Enrich each company with subscription data
      const enrichedCompanies = await this.enrichCompaniesWithSubscriptions(companies);
      
      // Group related entities using consolidation signals
      const consolidatedGroups = await this.groupRelatedEntities(enrichedCompanies, query);
      
      // Select primary entity group based on business value
      const primaryGroup = this.selectPrimaryEntityGroup(consolidatedGroups);
      
      // Build consolidated customer response
      return this.buildConsolidatedCustomer(primaryGroup, query);
    } catch (error) {
      console.error('Error consolidating customer entities:', error);
      throw error;
    }
  }

  private async enrichCompaniesWithSubscriptions(companies: HubSpotCompany[]): Promise<Array<{company: HubSpotCompany, portfolio: SubscriptionPortfolio}>> {
    const enriched = [];
    
    for (const company of companies) {
      try {
        const portfolio = await this.generateSubscriptionPortfolio(company.id, company.properties.name || 'Unknown');
        enriched.push({ company, portfolio });
      } catch (error) {
        console.warn(`Error enriching company ${company.id}:`, error);
        // Include with empty portfolio
        enriched.push({
          company,
          portfolio: {
            total_subscriptions: 0,
            active_subscriptions: 0,
            total_active_mrr: 0,
            subscription_breakdown: []
          }
        });
      }
    }
    
    return enriched;
  }

  private async groupRelatedEntities(enrichedCompanies: Array<{company: HubSpotCompany, portfolio: SubscriptionPortfolio}>, query: string): Promise<Array<{primary: {company: HubSpotCompany, portfolio: SubscriptionPortfolio}, related: Array<{company: HubSpotCompany, portfolio: SubscriptionPortfolio, relationship_type: string, relationship_strength: number}>}>> {
    // For now, implement simple grouping by domain and name similarity
    const groups = [];
    const processed = new Set<string>();
    
    for (const item of enrichedCompanies) {
      if (processed.has(item.company.id)) continue;
      
      const group = {
        primary: item,
        related: [] as Array<{company: HubSpotCompany, portfolio: SubscriptionPortfolio, relationship_type: string, relationship_strength: number}>
      };
      
      // Find related entities
      for (const other of enrichedCompanies) {
        if (other.company.id === item.company.id || processed.has(other.company.id)) continue;
        
        const relationship = this.calculateEntityRelationship(item.company, other.company);
        if (relationship.strength > 0.3) { // Threshold for related entities
          group.related.push({
            ...other,
            relationship_type: relationship.type,
            relationship_strength: relationship.strength
          });
          processed.add(other.company.id);
        }
      }
      
      groups.push(group);
      processed.add(item.company.id);
    }
    
    return groups;
  }

  private calculateEntityRelationship(company1: HubSpotCompany, company2: HubSpotCompany): {type: string, strength: number} {
    const name1 = (company1.properties.name || '').toLowerCase();
    const name2 = (company2.properties.name || '').toLowerCase();
    const domain1 = (company1.properties.domain || '').toLowerCase();
    const domain2 = (company2.properties.domain || '').toLowerCase();
    
    // Domain similarity (strongest signal)
    if (domain1 && domain2) {
      const domainCore1 = domain1.replace(/^(www\.|ext\.|app\.)/, '').split('.')[0];
      const domainCore2 = domain2.replace(/^(www\.|ext\.|app\.)/, '').split('.')[0];
      
      if (domainCore1 === domainCore2) {
        return { type: 'domain_variant', strength: 0.9 };
      }
      
      if (domainCore1.includes(domainCore2) || domainCore2.includes(domainCore1)) {
        return { type: 'domain_variant', strength: 0.7 };
      }
    }
    
    // Name similarity
    const nameWords1 = name1.split(/\s+/).filter(w => w.length > 2);
    const nameWords2 = name2.split(/\s+/).filter(w => w.length > 2);
    
    const commonWords = nameWords1.filter(w => nameWords2.includes(w));
    const similarity = commonWords.length / Math.max(nameWords1.length, nameWords2.length);
    
    if (similarity > 0.6) {
      return { type: 'name_variant', strength: similarity };
    }
    
    return { type: 'unrelated', strength: 0 };
  }

  private selectPrimaryEntityGroup(groups: Array<{primary: any, related: any[]}>): any {
    // Priority 1: Highest total active MRR across group
    return groups.sort((a, b) => {
      const aTotal = a.primary.portfolio.total_active_mrr + 
                    a.related.reduce((sum: number, r: any) => sum + r.portfolio.total_active_mrr, 0);
      const bTotal = b.primary.portfolio.total_active_mrr + 
                    b.related.reduce((sum: number, r: any) => sum + r.portfolio.total_active_mrr, 0);
      return bTotal - aTotal;
    })[0];
  }

  private buildConsolidatedCustomer(primaryGroup: any, query: string): ConsolidatedCustomer {
    const primary = primaryGroup.primary;
    const related = primaryGroup.related;
    
    // Calculate consolidated metrics
    const totalMrr = primary.portfolio.total_active_mrr + 
                    related.reduce((sum: number, r: any) => sum + r.portfolio.total_active_mrr, 0);
    const totalSubscriptions = primary.portfolio.total_subscriptions + 
                              related.reduce((sum: number, r: any) => sum + r.portfolio.total_subscriptions, 0);
    const activeSubscriptions = primary.portfolio.active_subscriptions + 
                               related.reduce((sum: number, r: any) => sum + r.portfolio.active_subscriptions, 0);
    
    // Determine selection confidence
    const confidence = totalMrr > 1000 ? 'high' : 
                      totalMrr > 100 ? 'medium' : 'low';
    
    // Selection reasoning
    const reasoning = primary.portfolio.total_active_mrr > 0 ? 
      `Selected based on highest active MRR ($${primary.portfolio.total_active_mrr.toLocaleString()}/mo)` :
      `Selected as primary entity (most complete data)`;
    
    return {
      primary_company: primary.company,
      selection_confidence: confidence,
      selection_reasoning: reasoning,
      related_entities: related.map((r: any) => ({
        company_id: r.company.id,
        company_name: r.company.properties.name || 'Unknown',
        domain: r.company.properties.domain,
        total_active_mrr: r.portfolio.total_active_mrr,
        total_subscriptions: r.portfolio.total_subscriptions,
        relationship_type: r.relationship_type,
        relationship_strength: r.relationship_strength
      })),
      consolidated_metrics: {
        total_active_mrr: totalMrr,
        total_subscriptions: totalSubscriptions,
        active_subscriptions: activeSubscriptions,
        total_companies: 1 + related.length
      },
      disambiguation_needed: confidence === 'low' && related.length > 0,
      alternative_matches: confidence === 'low' ? related.slice(0, 3).map((r: any) => ({
        company: r.company,
        mrr: r.portfolio.total_active_mrr,
        reason: `Alternative match - $${r.portfolio.total_active_mrr}/mo MRR`
      })) : undefined
    };
  }

  // EXECUTIVE SUMMARY ENHANCEMENT

  async getCustomerExecutiveSummary(identifier: string, options: ExecutiveSummaryOptions = {}): Promise<ExecutiveSummary> {
    const startTime = new Date();
    
    try {
      // 1. Smart auto-resolution with entity consolidation
      const consolidatedCustomer = await this.consolidateCustomerEntities(identifier);
      
      const primaryCompany = consolidatedCustomer.primary_company;
      const selectionReasoning = consolidatedCustomer.selection_reasoning;
      
      // 2. Build subscription portfolio from consolidated metrics
      const subscriptionPortfolio: SubscriptionPortfolio = {
        total_subscriptions: consolidatedCustomer.consolidated_metrics.total_subscriptions,
        active_subscriptions: consolidatedCustomer.consolidated_metrics.active_subscriptions,
        total_active_mrr: consolidatedCustomer.consolidated_metrics.total_active_mrr,
        // Find primary subscription from related entities (highest MRR)
        primary_subscription: consolidatedCustomer.related_entities
          .filter(entity => entity.total_active_mrr > 0)
          .sort((a, b) => b.total_active_mrr - a.total_active_mrr)[0] ? {
            id: consolidatedCustomer.related_entities[0].company_id,
            company_name: consolidatedCustomer.related_entities[0].company_name,
            mrr_usd: consolidatedCustomer.related_entities[0].total_active_mrr,
            plan: 'Consolidated',
            status: 'active',
            success_managed: false,
            created_date: new Date().toISOString()
          } : undefined,
        subscription_breakdown: consolidatedCustomer.related_entities.map(entity => ({
          id: entity.company_id,
          mrr_usd: entity.total_active_mrr,
          status: entity.total_active_mrr > 0 ? 'active' : 'inactive',
          plan: 'Unknown',
          success_managed: false
        }))
      };
      
      // 3. Parallel data aggregation for primary company
      const [
        deals,
        support,
        communications,
        contactsSummary
      ] = await Promise.all([
        this.generateDealsMetrics(primaryCompany.id),
        this.generateSupportMetrics(primaryCompany.id),
        this.generateCommunicationMetrics(primaryCompany.id),
        this.generateContactsSummary(primaryCompany.id)
      ]);
      
      // Generate subscription metrics from consolidated portfolio
      const subscription = this.deriveSubscriptionMetricsFromPortfolio(subscriptionPortfolio);

      // 4. Enhanced strategic assessment with consolidated context
      const strategicAssessment = this.generateEnhancedStrategicAssessment(
        primaryCompany,
        subscriptionPortfolio,
        subscription,
        deals,
        support,
        communications,
        consolidatedCustomer
      );

      // 5. Build enhanced executive summary with consolidation context
      const executiveSummary: ExecutiveSummary = {
        identifier,
        resolution_method: consolidatedCustomer.related_entities.length > 1 ? 'company_name_with_subscription_analysis' : 'company_name',
        primary_company: primaryCompany,
        selection_reasoning: consolidatedCustomer.related_entities.length > 1 ? 
          `Entity consolidation: ${selectionReasoning}. Found ${consolidatedCustomer.related_entities.length} related entities with $${consolidatedCustomer.consolidated_metrics.total_active_mrr.toFixed(2)} total MRR.` :
          selectionReasoning || undefined,
        subscription_portfolio: subscriptionPortfolio,
        subscription,
        deals,
        support,
        communications,
        strategic_assessment: strategicAssessment,
        contacts_summary: contactsSummary,
        generated_at: new Date().toISOString(),
        data_freshness: {
          hubspot_data: new Date().toISOString(),
          drip_data: new Date().toISOString()
        }
      };

      const duration = Date.now() - startTime.getTime();
      // Executive summary generated in ${duration}ms
      
      return executiveSummary;
    } catch (error) {
      console.error('Error generating executive summary:', error);
      throw error;
    }
  }

  private async resolveIdentifier(identifier: string): Promise<{ companies: HubSpotCompany[], method: 'company_name' | 'company_id' | 'subscription_id' }> {
    const numericPattern = /^\d+$/;
    
    // Check if it's a numeric ID (company ID or subscription ID)
    if (numericPattern.test(identifier)) {
      // Try as company ID first
      try {
        const company = await this.hubspotClient.getCompany(identifier);
        return { companies: [company], method: 'company_id' };
      } catch (error) {
        // Not a valid company ID, trying as subscription ID...
      }
      
      // Try as subscription ID
      const companies = await this.hubspotClient.findCompaniesBySubscriptionId(identifier);
      if (companies.length > 0) {
        return { companies, method: 'subscription_id' };
      }
      
      throw new Error(`No company or subscription found with ID: ${identifier}`);
    }
    
    // Treat as company name search
    const companies = await this.hubspotClient.searchCompaniesWithLimit(identifier, 10);
    if (companies.length === 0) {
      throw new Error(`No companies found matching: ${identifier}`);
    }
    
    return { companies, method: 'company_name' };
  }

  private async scoreCompanies(companies: HubSpotCompany[]): Promise<CompanyScore[]> {
    const scores: CompanyScore[] = [];
    
    for (const company of companies) {
      try {
        // Get data needed for scoring
        const [subscriptions, deals, contacts] = await Promise.all([
          this.hubspotClient.getCompanyDripSubscriptions(company.id),
          this.hubspotClient.getCompanyDeals(company.id),
          this.hubspotClient.getCompanyContacts(company.id)
        ]);

        // Calculate individual scores
        const mrrScore = this.calculateMrrScore(subscriptions);
        const revenueScore = this.calculateRevenueScore(company);
        const activityScore = this.calculateActivityScore(deals, contacts);
        const relationshipScore = this.calculateRelationshipScore(contacts, deals);

        // Weighted total score (MRR and revenue are most important)
        const totalScore = (mrrScore * 0.4) + (revenueScore * 0.3) + (activityScore * 0.2) + (relationshipScore * 0.1);

        const reasoning = this.generateScoreReasoning(company, mrrScore, revenueScore, activityScore, relationshipScore);

        scores.push({
          companyId: company.id,
          company,
          mrrScore,
          revenueScore,
          activityScore,
          relationshipScore,
          totalScore,
          reasoning
        });
      } catch (error) {
        console.warn(`Error scoring company ${company.id}:`, error);
        // Add company with minimal score
        scores.push({
          companyId: company.id,
          company,
          mrrScore: 0,
          revenueScore: 0,
          activityScore: 0,
          relationshipScore: 0,
          totalScore: 0,
          reasoning: 'Unable to score due to data access issues'
        });
      }
    }

    // Sort by total score descending
    return scores.sort((a, b) => b.totalScore - a.totalScore);
  }

  private calculateMrrScore(subscriptions: HubSpotCustomObject[]): number {
    if (!subscriptions.length) return 0;
    
    let totalMrr = 0;
    subscriptions.forEach(sub => {
      const mrr = parseFloat(sub.properties.monthly_recurring_revenue_usd || sub.properties.mrr_usd || '0');
      totalMrr += mrr;
    });
    
    // Score based on MRR tiers (0-100 scale)
    if (totalMrr >= 10000) return 100;
    if (totalMrr >= 5000) return 80;
    if (totalMrr >= 1000) return 60;
    if (totalMrr >= 500) return 40;
    if (totalMrr >= 100) return 20;
    return totalMrr > 0 ? 10 : 0;
  }

  private calculateRevenueScore(company: HubSpotCompany): number {
    const annualRevenue = parseFloat(company.properties.annualrevenue || '0');
    
    // Score based on annual revenue tiers (0-100 scale)
    if (annualRevenue >= 10000000) return 100; // $10M+
    if (annualRevenue >= 5000000) return 80;   // $5M+
    if (annualRevenue >= 1000000) return 60;   // $1M+
    if (annualRevenue >= 500000) return 40;    // $500K+
    if (annualRevenue >= 100000) return 20;    // $100K+
    return annualRevenue > 0 ? 10 : 0;
  }

  private calculateActivityScore(deals: HubSpotDeal[], contacts: HubSpotContact[]): number {
    let score = 0;
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - (30 * 24 * 60 * 60 * 1000));
    
    // Recent deals boost score
    deals.forEach(deal => {
      const createDate = new Date(deal.properties.createdate || 0);
      if (createDate > thirtyDaysAgo) {
        score += 20;
      }
    });
    
    // Recent contact activity
    contacts.forEach(contact => {
      const modifiedDate = new Date(contact.properties.lastmodifieddate || 0);
      if (modifiedDate > thirtyDaysAgo) {
        score += 10;
      }
    });
    
    return Math.min(score, 100); // Cap at 100
  }

  private calculateRelationshipScore(contacts: HubSpotContact[], deals: HubSpotDeal[]): number {
    let score = 0;
    
    // More contacts = stronger relationship
    score += Math.min(contacts.length * 10, 50);
    
    // More deals = deeper relationship
    score += Math.min(deals.length * 15, 50);
    
    return Math.min(score, 100); // Cap at 100
  }

  private generateScoreReasoning(
    company: HubSpotCompany, 
    mrrScore: number, 
    revenueScore: number, 
    activityScore: number, 
    relationshipScore: number
  ): string {
    const reasons = [];
    
    if (mrrScore >= 60) reasons.push('High MRR subscription value');
    else if (mrrScore >= 20) reasons.push('Moderate MRR subscription');
    else reasons.push('Low/no subscription revenue');
    
    if (revenueScore >= 60) reasons.push('High annual revenue');
    else if (revenueScore >= 20) reasons.push('Moderate annual revenue');
    
    if (activityScore >= 40) reasons.push('Recent high activity');
    else if (activityScore >= 20) reasons.push('Some recent activity');
    
    if (relationshipScore >= 60) reasons.push('Strong relationship depth');
    
    return reasons.join(', ');
  }

  private async generateSubscriptionMetrics(companyId: string): Promise<SubscriptionMetrics> {
    try {
      const subscriptions = await this.hubspotClient.getCompanyDripSubscriptions(companyId);
      
      if (!subscriptions.length) {
        return {
          mrr_usd: 0,
          mrr_trend: 'unknown',
          plan_type: 'None',
          subscription_count: 0,
          payment_history: {
            total_payments: 0,
            last_payment_date: '',
            payment_failures: 0
          },
          subscription_health: 'unknown'
        };
      }

      let totalMrr = 0;
      let planTypes: string[] = [];
      let totalPayments = 0;
      let lastPaymentDate = '';
      let paymentFailures = 0;

      subscriptions.forEach(sub => {
        const mrr = parseFloat(sub.properties.monthly_recurring_revenue_usd || sub.properties.mrr_usd || '0');
        totalMrr += mrr;
        
        if (sub.properties.plan_name) {
          planTypes.push(sub.properties.plan_name);
        }
        
        // Payment history (these property names may need adjustment based on your Drip schema)
        totalPayments += parseInt(sub.properties.total_payments || '0');
        if (sub.properties.last_payment_date && sub.properties.last_payment_date > lastPaymentDate) {
          lastPaymentDate = sub.properties.last_payment_date;
        }
        paymentFailures += parseInt(sub.properties.payment_failures || '0');
      });

      const subscriptionHealth = this.assessSubscriptionHealth(totalMrr, paymentFailures, lastPaymentDate);

      return {
        mrr_usd: totalMrr,
        mrr_trend: 'stable', // TODO: Calculate trend from historical data
        plan_type: planTypes.length > 0 ? planTypes.join(', ') : 'Unknown',
        subscription_count: subscriptions.length,
        payment_history: {
          total_payments: totalPayments,
          last_payment_date: lastPaymentDate,
          payment_failures: paymentFailures
        },
        subscription_health: subscriptionHealth
      };
    } catch (error) {
      console.error(`Error generating subscription metrics for company ${companyId}:`, error);
      return {
        mrr_usd: 0,
        mrr_trend: 'unknown',
        plan_type: 'Error',
        subscription_count: 0,
        payment_history: {
          total_payments: 0,
          last_payment_date: '',
          payment_failures: 0
        },
        subscription_health: 'unknown'
      };
    }
  }

  private async generateDealsMetrics(companyId: string): Promise<DealsMetrics> {
    try {
      const deals = await this.hubspotClient.getCompanyDeals(companyId);
      
      let totalValue = 0;
      let openDeals = 0;
      let closedWon = 0;
      let closedLost = 0;
      let totalPipelineValue = 0;
      const recentDeals: any[] = [];

      deals.forEach(deal => {
        const amount = parseFloat(deal.properties.amount || '0');
        totalValue += amount;

        const stage = deal.properties.dealstage?.toLowerCase() || '';
        if (stage.includes('closed') && stage.includes('won')) {
          closedWon++;
        } else if (stage.includes('closed') && stage.includes('lost')) {
          closedLost++;
        } else {
          openDeals++;
          totalPipelineValue += amount;
        }

        // Collect recent deals (last 6 months)
        const createDate = new Date(deal.properties.createdate || 0);
        const sixMonthsAgo = new Date(Date.now() - (180 * 24 * 60 * 60 * 1000));
        if (createDate > sixMonthsAgo) {
          recentDeals.push({
            id: deal.id,
            name: deal.properties.dealname || 'Unnamed Deal',
            amount: amount,
            stage: deal.properties.dealstage || 'Unknown',
            close_date: deal.properties.closedate || ''
          });
        }
      });

      // Sort recent deals by amount descending
      recentDeals.sort((a, b) => b.amount - a.amount);

      return {
        total_value: totalValue,
        growth_trend: 'stable', // TODO: Calculate from historical data
        pipeline_status: {
          open_deals: openDeals,
          closed_won: closedWon,
          closed_lost: closedLost,
          total_pipeline_value: totalPipelineValue
        },
        recent_deals: recentDeals.slice(0, 5) // Top 5 recent deals
      };
    } catch (error) {
      console.error(`Error generating deals metrics for company ${companyId}:`, error);
      return {
        total_value: 0,
        growth_trend: 'unknown',
        pipeline_status: {
          open_deals: 0,
          closed_won: 0,
          closed_lost: 0,
          total_pipeline_value: 0
        },
        recent_deals: []
      };
    }
  }

  private async generateSupportMetrics(companyId: string): Promise<SupportMetrics> {
    try {
      const tickets = await this.hubspotClient.getCompanyTickets(companyId);
      
      const recentIncidents: any[] = [];
      let totalResolutionTime = 0;
      let closedTickets = 0;

      tickets.forEach(ticket => {
        const createDate = new Date(ticket.properties.createdate || 0);
        const threeMonthsAgo = new Date(Date.now() - (90 * 24 * 60 * 60 * 1000));
        
        if (createDate > threeMonthsAgo) {
          recentIncidents.push({
            id: ticket.id,
            subject: ticket.properties.subject || 'No Subject',
            priority: ticket.properties.hs_ticket_priority || 'Unknown',
            status: ticket.properties.hs_pipeline_stage || 'Open',
            created: ticket.properties.createdate || ''
          });
        }

        // Calculate resolution time for closed tickets
        if (ticket.properties.closed_date) {
          closedTickets++;
          const closedDate = new Date(ticket.properties.closed_date);
          const resolutionTime = (closedDate.getTime() - createDate.getTime()) / (1000 * 60 * 60); // hours
          totalResolutionTime += resolutionTime;
        }
      });

      const avgResolutionTime = closedTickets > 0 ? totalResolutionTime / closedTickets : undefined;
      const healthScore = this.assessSupportHealth(tickets.length, recentIncidents.length, avgResolutionTime);

      return {
        ticket_count: tickets.length,
        health_score: healthScore,
        recent_incidents: recentIncidents.slice(0, 5),
        avg_resolution_time: avgResolutionTime
      };
    } catch (error) {
      console.error(`Error generating support metrics for company ${companyId}:`, error);
      return {
        ticket_count: 0,
        health_score: 'unknown',
        recent_incidents: []
      };
    }
  }

  private async generateCommunicationMetrics(companyId: string): Promise<CommunicationMetrics> {
    try {
      const [emails, contacts] = await Promise.all([
        this.hubspotClient.getCompanyEmails(companyId),
        this.hubspotClient.getCompanyContacts(companyId)
      ]);

      // Recent emails (last 6 months)
      const sixMonthsAgo = new Date(Date.now() - (180 * 24 * 60 * 60 * 1000));
      const recentEmails = emails.filter(email => {
        const emailDate = new Date(email.properties.hs_timestamp || 0);
        return emailDate > sixMonthsAgo;
      });

      // Communication frequency (emails per month)
      const communicationFrequency = recentEmails.length / 6;

      // Key contacts (those with recent activity)
      const keyContacts = contacts.filter(contact => {
        const lastModified = new Date(contact.properties.lastmodifieddate || 0);
        return lastModified > sixMonthsAgo;
      }).slice(0, 5);

      // Last contact date
      const allDates = [
        ...emails.map(e => e.properties.hs_timestamp),
        ...contacts.map(c => c.properties.lastmodifieddate)
      ].filter(Boolean).sort().reverse();

      const lastContact = allDates[0] || 'No contact found';
      const engagementLevel = this.assessEngagementLevel(communicationFrequency, recentEmails.length);

      return {
        last_contact: lastContact,
        engagement_level: engagementLevel,
        key_contacts: keyContacts.map(contact => ({
          id: contact.id,
          name: [contact.properties.firstname, contact.properties.lastname].filter(Boolean).join(' ') || 'Unknown',
          email: contact.properties.email || '',
          title: contact.properties.jobtitle || '',
          last_interaction: contact.properties.lastmodifieddate || ''
        })),
        recent_emails: recentEmails.slice(0, 5).map(email => ({
          id: email.id,
          subject: email.properties.hs_email_subject || 'No Subject',
          direction: email.properties.hs_email_direction || 'Unknown',
          timestamp: email.properties.hs_timestamp || ''
        })),
        communication_frequency: Math.round(communicationFrequency * 100) / 100
      };
    } catch (error) {
      console.error(`Error generating communication metrics for company ${companyId}:`, error);
      return {
        last_contact: 'Error retrieving data',
        engagement_level: 'none',
        key_contacts: [],
        recent_emails: [],
        communication_frequency: 0
      };
    }
  }

  private async generateContactsSummary(companyId: string): Promise<{ total_contacts: number, key_contacts: number, decision_makers: number }> {
    try {
      const contacts = await this.hubspotClient.getCompanyContacts(companyId);
      
      let keyContacts = 0;
      let decisionMakers = 0;

      contacts.forEach(contact => {
        const lastModified = new Date(contact.properties.lastmodifieddate || 0);
        const threeMonthsAgo = new Date(Date.now() - (90 * 24 * 60 * 60 * 1000));
        
        if (lastModified > threeMonthsAgo) {
          keyContacts++;
        }

        const title = (contact.properties.jobtitle || '').toLowerCase();
        if (title.includes('ceo') || title.includes('cto') || title.includes('founder') || 
            title.includes('president') || title.includes('director') || title.includes('vp')) {
          decisionMakers++;
        }
      });

      return {
        total_contacts: contacts.length,
        key_contacts: keyContacts,
        decision_makers: decisionMakers
      };
    } catch (error) {
      console.error(`Error generating contacts summary for company ${companyId}:`, error);
      return {
        total_contacts: 0,
        key_contacts: 0,
        decision_makers: 0
      };
    }
  }

  private generateStrategicAssessment(
    company: HubSpotCompany,
    subscription: SubscriptionMetrics,
    deals: DealsMetrics,
    support: SupportMetrics,
    communications: CommunicationMetrics
  ): StrategicAssessment {
    // This method is kept for backward compatibility
    // Executive summary now uses generateEnhancedStrategicAssessment
    // Calculate value score (1-100)
    const revenueValue = Math.min((subscription.mrr_usd * 12) / 1000, 100); // Annual value from subscription
    const engagementValue = communications.engagement_level === 'high' ? 25 : 
                           communications.engagement_level === 'medium' ? 15 : 5;
    const supportValue = support.health_score === 'excellent' ? 25 : 
                        support.health_score === 'good' ? 20 : 
                        support.health_score === 'fair' ? 10 : 5;
    
    const valueScore = Math.min(revenueValue + engagementValue + supportValue, 100);

    // Assess expansion opportunity
    const expansionOpportunity = subscription.mrr_usd > 5000 && communications.engagement_level !== 'none' ? 'high' :
                                subscription.mrr_usd > 1000 && deals.pipeline_status.open_deals > 0 ? 'medium' :
                                subscription.mrr_usd > 0 ? 'low' : 'none';

    // Assess churn risk
    const churnRisk = subscription.subscription_health === 'at_risk' || support.health_score === 'poor' ? 'high' :
                     subscription.payment_history.payment_failures > 2 || communications.engagement_level === 'none' ? 'medium' :
                     support.health_score === 'fair' ? 'low' : 'minimal';

    // Priority tier
    const priorityTier = valueScore >= 80 ? 'A' : valueScore >= 60 ? 'B' : valueScore >= 30 ? 'C' : 'D';

    // Account health
    const accountHealth = churnRisk === 'high' ? 'critical' :
                         churnRisk === 'medium' ? 'at_risk' :
                         subscription.subscription_health === 'healthy' && support.health_score !== 'poor' ? 'healthy' : 'stable';

    // Generate recommended actions
    const recommendedActions = [];
    if (churnRisk === 'high') recommendedActions.push('Immediate customer success intervention required');
    if (expansionOpportunity === 'high') recommendedActions.push('Explore upselling opportunities');
    if (communications.engagement_level === 'low') recommendedActions.push('Increase engagement through targeted outreach');
    if (support.health_score === 'poor') recommendedActions.push('Review and resolve ongoing support issues');
    if (deals.pipeline_status.open_deals === 0 && subscription.mrr_usd > 1000) {
      recommendedActions.push('Identify new sales opportunities');
    }

    // Generate key insights
    const keyInsights = [];
    keyInsights.push(`${subscription.mrr_usd > 0 ? '$' + subscription.mrr_usd.toLocaleString() : 'No'} monthly recurring revenue`);
    if (deals.total_value > 0) keyInsights.push(`$${deals.total_value.toLocaleString()} total deal value`);
    keyInsights.push(`${support.ticket_count} support tickets (${support.health_score} support health)`);
    keyInsights.push(`${communications.engagement_level} engagement level`);

    return {
      value_score: Math.round(valueScore),
      expansion_opportunity: expansionOpportunity as any,
      churn_risk: churnRisk as any,
      priority_tier: priorityTier as any,
      account_health: accountHealth as any,
      recommended_actions: recommendedActions,
      key_insights: keyInsights
    };
  }

  // SUBSCRIPTION PORTFOLIO ANALYSIS
  
  private async generateSubscriptionPortfolio(companyId: string, companyName: string): Promise<SubscriptionPortfolio> {
    try {
      const allSubscriptions = await this.hubspotClient.getCompanyDripSubscriptions(companyId);
      
      if (!allSubscriptions.length) {
        return {
          total_subscriptions: 0,
          active_subscriptions: 0,
          total_active_mrr: 0,
          subscription_breakdown: []
        };
      }
      
      // Process all subscriptions
      const subscriptionBreakdown = allSubscriptions.map(sub => ({
        id: sub.id,
        mrr_usd: parseFloat(sub.properties.monthly_recurring_revenue_usd || sub.properties.mrr_usd || '0'),
        mrr_final_usd: parseFloat(sub.properties.mrr_final_usd || '0'),
        status: sub.properties.status || 'unknown',
        plan: sub.properties.plan_name || sub.properties.plan || 'Unknown',
        churn_date: sub.properties.churn_date || undefined,
        success_managed: Boolean(sub.properties.success_managed === 'true' || sub.properties.success_managed === 'True' || sub.properties.success_managed)
      }));
      
      // Calculate totals
      const activeSubscriptions = subscriptionBreakdown.filter(sub => 
        sub.status === 'active' && sub.mrr_usd > 0
      );
      const totalActiveMrr = activeSubscriptions.reduce((sum, sub) => sum + sub.mrr_usd, 0);
      
      // Select primary subscription using intelligent logic
      const primarySubscription = this.selectPrimarySubscription(allSubscriptions);
      
      return {
        total_subscriptions: allSubscriptions.length,
        active_subscriptions: activeSubscriptions.length,
        total_active_mrr: totalActiveMrr,
        primary_subscription: primarySubscription ? {
          id: primarySubscription.id,
          company_name: companyName,
          mrr_usd: parseFloat(primarySubscription.properties.monthly_recurring_revenue_usd || primarySubscription.properties.mrr_usd || '0'),
          mrr_final_usd: parseFloat(primarySubscription.properties.mrr_final_usd || '0'),
          plan: primarySubscription.properties.plan_name || primarySubscription.properties.plan || 'Unknown',
          status: primarySubscription.properties.status || 'unknown',
          success_managed: Boolean(primarySubscription.properties.success_managed === 'true' || primarySubscription.properties.success_managed === 'True' || primarySubscription.properties.success_managed),
          success_manager: primarySubscription.properties.success_manager || undefined,
          churn_date: primarySubscription.properties.churn_date || undefined,
          last_payment_date: primarySubscription.properties.last_payment_date || undefined,
          created_date: primarySubscription.properties.createdate || new Date().toISOString()
        } : undefined,
        subscription_breakdown: subscriptionBreakdown
      };
    } catch (error) {
      console.error(`Error generating subscription portfolio for company ${companyId}:`, error);
      return {
        total_subscriptions: 0,
        active_subscriptions: 0,
        total_active_mrr: 0,
        subscription_breakdown: []
      };
    }
  }
  
  private selectPrimarySubscription(subscriptions: HubSpotCustomObject[]): HubSpotCustomObject | null {
    if (!subscriptions.length) return null;
    
    // Priority 1: Highest MRR among active subscriptions
    const activeSubscriptions = subscriptions.filter(sub => {
      const status = sub.properties.status?.toLowerCase();
      const mrr = parseFloat(sub.properties.monthly_recurring_revenue_usd || sub.properties.mrr_usd || '0');
      return status === 'active' && mrr > 0;
    });
    
    if (activeSubscriptions.length > 0) {
      return activeSubscriptions.reduce((highest, current) => {
        const currentMrr = parseFloat(current.properties.monthly_recurring_revenue_usd || current.properties.mrr_usd || '0');
        const highestMrr = parseFloat(highest.properties.monthly_recurring_revenue_usd || highest.properties.mrr_usd || '0');
        return currentMrr > highestMrr ? current : highest;
      });
    }
    
    // Priority 2: Highest final MRR among recently churned (within 90 days)
    const now = new Date();
    const ninetyDaysAgo = new Date(now.getTime() - (90 * 24 * 60 * 60 * 1000));
    
    const recentlyChurned = subscriptions.filter(sub => {
      if (!sub.properties.churn_date) return false;
      const churnDate = new Date(sub.properties.churn_date);
      const mrrFinal = parseFloat(sub.properties.mrr_final_usd || '0');
      return churnDate > ninetyDaysAgo && mrrFinal > 0;
    });
    
    if (recentlyChurned.length > 0) {
      return recentlyChurned.reduce((highest, current) => {
        const currentMrr = parseFloat(current.properties.mrr_final_usd || '0');
        const highestMrr = parseFloat(highest.properties.mrr_final_usd || '0');
        return currentMrr > highestMrr ? current : highest;
      });
    }
    
    // Priority 3: Most recently active subscription (by last payment or creation date)
    return subscriptions.reduce((mostRecent, current) => {
      const currentDate = new Date(current.properties.last_payment_date || current.properties.createdate || 0);
      const mostRecentDate = new Date(mostRecent.properties.last_payment_date || mostRecent.properties.createdate || 0);
      return currentDate > mostRecentDate ? current : mostRecent;
    });
  }
  
  private deriveSubscriptionMetricsFromPortfolio(portfolio: SubscriptionPortfolio): SubscriptionMetrics {
    const primarySub = portfolio.primary_subscription;
    
    if (!primarySub) {
      return {
        mrr_usd: 0,
        mrr_trend: 'unknown',
        plan_type: 'None',
        subscription_count: portfolio.total_subscriptions,
        payment_history: {
          total_payments: 0,
          last_payment_date: '',
          payment_failures: 0
        },
        subscription_health: 'unknown'
      };
    }
    
    // Use primary subscription data for legacy metrics
    return {
      mrr_usd: primarySub.mrr_usd,
      mrr_trend: 'stable', // TODO: Calculate from historical data
      plan_type: primarySub.plan,
      subscription_count: portfolio.total_subscriptions,
      payment_history: {
        total_payments: 0, // TODO: Calculate from subscription data
        last_payment_date: primarySub.last_payment_date || '',
        payment_failures: 0 // TODO: Calculate from subscription data
      },
      subscription_health: this.assessSubscriptionHealthFromStatus(primarySub.status, primarySub.mrr_usd)
    };
  }
  
  private assessSubscriptionHealthFromStatus(status: string, mrr: number): 'healthy' | 'at_risk' | 'churned' | 'unknown' {
    const statusLower = status.toLowerCase();
    
    if (statusLower === 'churned' || statusLower === 'canceled' || statusLower === 'cancelled') {
      return 'churned';
    }
    
    if (statusLower === 'active' && mrr > 0) {
      return 'healthy';
    }
    
    if (statusLower === 'trial' || statusLower === 'pending' || mrr === 0) {
      return 'at_risk';
    }
    
    return 'unknown';
  }
  
  private generateEnhancedStrategicAssessment(
    company: HubSpotCompany,
    subscriptionPortfolio: SubscriptionPortfolio,
    subscription: SubscriptionMetrics,
    deals: DealsMetrics,
    support: SupportMetrics,
    communications: CommunicationMetrics,
    consolidatedCustomer?: ConsolidatedCustomer
  ): StrategicAssessment {
    // Use consolidated customer data for enhanced value assessment
    const primarySub = subscriptionPortfolio.primary_subscription;
    const portfolioMrr = consolidatedCustomer ? consolidatedCustomer.consolidated_metrics.total_active_mrr : subscriptionPortfolio.total_active_mrr;
    const totalCompanies = consolidatedCustomer ? consolidatedCustomer.consolidated_metrics.total_companies : 1;
    
    // Calculate enhanced value score using consolidated metrics
    const subscriptionValue = Math.min((portfolioMrr * 12) / 1000, 100); // Annual value from all consolidated subscriptions
    
    // Bonus points for entity consolidation (indicates larger customer)
    const consolidationBonus = consolidatedCustomer && consolidatedCustomer.related_entities.length > 1 ? 
      Math.min(consolidatedCustomer.related_entities.length * 5, 20) : 0;
    const engagementValue = communications.engagement_level === 'high' ? 25 : 
                           communications.engagement_level === 'medium' ? 15 : 5;
    const supportValue = support.health_score === 'excellent' ? 25 : 
                        support.health_score === 'good' ? 20 : 
                        support.health_score === 'fair' ? 10 : 5;
    
    const valueScore = Math.min(subscriptionValue + engagementValue + supportValue + consolidationBonus, 100);

    // Enhanced expansion opportunity based on subscription tier and portfolio
    let expansionOpportunity: 'high' | 'medium' | 'low' | 'none' = 'none';
    if (primarySub) {
      const planTier = this.determineSubscriptionTier(primarySub.plan);
      if (portfolioMrr > 5000 && communications.engagement_level !== 'none') {
        expansionOpportunity = planTier === 'starter' ? 'high' : 'medium';
      } else if (portfolioMrr > 1000 && deals.pipeline_status.open_deals > 0) {
        expansionOpportunity = 'medium';
      } else if (portfolioMrr > 0) {
        expansionOpportunity = 'low';
      }
    }

    // Enhanced churn risk assessment using subscription health
    const portfolioHealth = this.assessPortfolioChurnRisk(subscriptionPortfolio, support.health_score, communications.engagement_level);
    
    // Priority tier based on portfolio value
    const priorityTier = valueScore >= 80 ? 'A' : valueScore >= 60 ? 'B' : valueScore >= 30 ? 'C' : 'D';

    // Account health incorporating subscription status
    const accountHealth = portfolioHealth === 'high' ? 'critical' :
                         portfolioHealth === 'medium' ? 'at_risk' :
                         subscriptionPortfolio.active_subscriptions > 0 && support.health_score !== 'poor' ? 'healthy' : 'stable';

    // Generate enhanced recommendations
    const recommendedActions = this.generateEnhancedRecommendations(subscriptionPortfolio, expansionOpportunity, portfolioHealth, communications, support, deals, consolidatedCustomer);

    // Generate enhanced insights
    const keyInsights = this.generateEnhancedInsights(subscriptionPortfolio, deals, support, communications, consolidatedCustomer);

    return {
      value_score: Math.round(valueScore),
      expansion_opportunity: expansionOpportunity,
      churn_risk: portfolioHealth,
      priority_tier: priorityTier as any,
      account_health: accountHealth as any,
      subscription_tier: primarySub ? this.determineSubscriptionTier(primarySub.plan) : undefined,
      recommended_actions: recommendedActions,
      key_insights: keyInsights
    };
  }
  
  private determineSubscriptionTier(planName: string): 'enterprise' | 'business' | 'starter' | 'trial' | 'unknown' {
    const plan = planName.toLowerCase();
    if (plan.includes('enterprise') || plan.includes('premium')) return 'enterprise';
    if (plan.includes('business') || plan.includes('professional') || plan.includes('pro')) return 'business';
    if (plan.includes('starter') || plan.includes('basic')) return 'starter';
    if (plan.includes('trial') || plan.includes('free')) return 'trial';
    return 'unknown';
  }
  
  private assessPortfolioChurnRisk(portfolio: SubscriptionPortfolio, supportHealth: string, engagementLevel: string): 'high' | 'medium' | 'low' | 'minimal' {
    // High risk indicators
    if (portfolio.active_subscriptions === 0) return 'high';
    if (supportHealth === 'poor') return 'high';
    if (portfolio.primary_subscription?.status === 'at_risk') return 'high';
    
    // Medium risk indicators  
    if (engagementLevel === 'none') return 'medium';
    if (supportHealth === 'fair') return 'medium';
    if (portfolio.total_active_mrr < 100) return 'medium';
    
    // Low risk
    if (supportHealth === 'fair' || engagementLevel === 'low') return 'low';
    
    return 'minimal';
  }
  
  private generateEnhancedRecommendations(portfolio: SubscriptionPortfolio, expansionOpp: string, churnRisk: string, communications: CommunicationMetrics, support: SupportMetrics, deals: DealsMetrics, consolidatedCustomer?: ConsolidatedCustomer): string[] {
    const recommendations = [];
    
    if (churnRisk === 'high') recommendations.push('🚨 Immediate customer success intervention required');
    if (expansionOpp === 'high') recommendations.push('📈 High-priority upselling opportunity identified');
    if (expansionOpp === 'medium') recommendations.push('💰 Explore expansion opportunities');
    if (communications.engagement_level === 'low') recommendations.push('📞 Increase engagement through targeted outreach');
    if (support.health_score === 'poor') recommendations.push('🔧 Urgent: Review and resolve ongoing support issues');
    
    if (portfolio.primary_subscription?.success_managed && portfolio.total_active_mrr > 1000) {
      recommendations.push('👥 Schedule success manager check-in');
    }
    
    if (deals.pipeline_status.open_deals === 0 && portfolio.total_active_mrr > 1000) {
      recommendations.push('🎯 Identify new sales opportunities with existing subscriber');
    }
    
    if (portfolio.subscription_breakdown.length > 1) {
      recommendations.push('🔍 Review subscription consolidation opportunities');
    }
    
    // Consolidation-specific recommendations
    if (consolidatedCustomer && consolidatedCustomer.related_entities.length > 1) {
      const totalConsolidatedMrr = consolidatedCustomer.consolidated_metrics.total_active_mrr;
      if (totalConsolidatedMrr > 5000) {
        recommendations.push('⭐ High-value consolidated customer - assign dedicated CSM');
      }
      if (consolidatedCustomer.related_entities.some(e => e.total_active_mrr === 0)) {
        recommendations.push('🔄 Inactive entities detected - explore re-engagement opportunities');
      }
      recommendations.push(`🏢 Enterprise customer with ${consolidatedCustomer.related_entities.length} related entities`);
    }
    
    return recommendations;
  }
  
  private generateEnhancedInsights(portfolio: SubscriptionPortfolio, deals: DealsMetrics, support: SupportMetrics, communications: CommunicationMetrics, consolidatedCustomer?: ConsolidatedCustomer): string[] {
    const insights = [];
    
    // Subscription insights
    if (portfolio.total_active_mrr > 0) {
      insights.push(`💰 $${portfolio.total_active_mrr.toLocaleString()}/mo from ${portfolio.active_subscriptions} active subscription${portfolio.active_subscriptions === 1 ? '' : 's'}`);
    } else {
      insights.push('⚠️ No active subscription revenue');
    }
    
    // Portfolio insights
    if (portfolio.total_subscriptions > portfolio.active_subscriptions) {
      const churned = portfolio.total_subscriptions - portfolio.active_subscriptions;
      insights.push(`📉 ${churned} churned subscription${churned === 1 ? '' : 's'} in portfolio`);
    }
    
    // Primary subscription insights
    if (portfolio.primary_subscription) {
      const primarySub = portfolio.primary_subscription;
      insights.push(`🎯 Primary: ${primarySub.plan} ($${primarySub.mrr_usd}/mo, ${primarySub.status})`);
      if (primarySub.success_managed) {
        insights.push(`👤 Success managed${primarySub.success_manager ? ` by ${primarySub.success_manager}` : ''}`);
      }
    }
    
    // Business insights
    if (deals.total_value > 0) insights.push(`🤝 $${deals.total_value.toLocaleString()} total deal value`);
    insights.push(`🎧 ${support.ticket_count} support tickets (${support.health_score} health)`);
    insights.push(`📧 ${communications.engagement_level} engagement level`);
    
    // Consolidation insights
    if (consolidatedCustomer && consolidatedCustomer.related_entities.length > 1) {
      const entities = consolidatedCustomer.related_entities;
      const activeEntities = entities.filter(e => e.total_active_mrr > 0).length;
      const totalMrr = consolidatedCustomer.consolidated_metrics.total_active_mrr;
      
      insights.push(`🏢 ${entities.length} related entities consolidated (${activeEntities} active)`);
      insights.push(`💎 $${totalMrr.toLocaleString()}/mo across all entities`);
      
      if (entities.some(e => e.relationship_type === 'subsidiary')) {
        insights.push('🏛️ Enterprise structure with subsidiaries detected');
      }
      
      const domainVariants = entities.filter(e => e.relationship_type === 'domain_variant').length;
      if (domainVariants > 0) {
        insights.push(`🌐 ${domainVariants} domain variant${domainVariants === 1 ? '' : 's'} found`);
      }
    }
    
    return insights;
  }

  // Helper methods for assessments
  private assessSubscriptionHealth(mrr: number, paymentFailures: number, lastPaymentDate: string): 'healthy' | 'at_risk' | 'churned' | 'unknown' {
    if (mrr === 0) return 'churned';
    if (paymentFailures > 2) return 'at_risk';
    
    if (lastPaymentDate) {
      const daysSincePayment = (Date.now() - new Date(lastPaymentDate).getTime()) / (1000 * 60 * 60 * 24);
      if (daysSincePayment > 60) return 'at_risk';
    }
    
    return mrr > 0 ? 'healthy' : 'unknown';
  }

  private assessSupportHealth(totalTickets: number, recentTickets: number, avgResolutionTime?: number): 'excellent' | 'good' | 'fair' | 'poor' | 'unknown' {
    if (totalTickets === 0) return 'excellent';
    if (recentTickets > 5) return 'poor';
    if (recentTickets > 2) return 'fair';
    if (avgResolutionTime && avgResolutionTime > 48) return 'fair';
    return recentTickets === 0 ? 'excellent' : 'good';
  }

  private assessEngagementLevel(frequencyPerMonth: number, recentEmailCount: number): 'high' | 'medium' | 'low' | 'none' {
    if (recentEmailCount === 0) return 'none';
    if (frequencyPerMonth >= 4) return 'high';
    if (frequencyPerMonth >= 2) return 'medium';
    return 'low';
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