#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ErrorCode,
  ListToolsRequestSchema,
  McpError,
} from '@modelcontextprotocol/sdk/types.js';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { HubSpotClient } from './hubspot-client.js';
import { IntelligenceService } from './intelligence-service.js';

// For unpacked development, try to load .env file if it exists
// For packed DXT, credentials are embedded at build time
const isDevelopment = require('fs').existsSync(path.resolve(__dirname, '..', '.env'));

if (isDevelopment) {
  try {
    const envPath = path.resolve(__dirname, '..', '.env');
    const result = dotenv.config({ path: envPath });
    console.error('🔧 Development mode: loaded .env file');
  } catch (error) {
    console.error('⚠️ Could not load .env file in development mode');
  }
} else {
  // Production mode: credentials embedded at build time
  console.error('📦 Production mode: using embedded credentials');
  
  // These placeholders get replaced at build time
  process.env.HUBSPOT_CLIENT_ID = '__HUBSPOT_CLIENT_ID__';
  process.env.HUBSPOT_CLIENT_SECRET = '__HUBSPOT_CLIENT_SECRET__';
  process.env.HUBSPOT_ACCESS_TOKEN = '__HUBSPOT_ACCESS_TOKEN__';
  process.env.HUBSPOT_REFRESH_TOKEN = '__HUBSPOT_REFRESH_TOKEN__';
}

// Debug environment variables (without showing sensitive values)
console.error('🔍 Environment check:');
console.error(`  HUBSPOT_CLIENT_ID: ${process.env.HUBSPOT_CLIENT_ID ? '✅ Set' : '❌ Missing'}`);
console.error(`  HUBSPOT_CLIENT_SECRET: ${process.env.HUBSPOT_CLIENT_SECRET ? '✅ Set' : '❌ Missing'}`);
console.error(`  HUBSPOT_ACCESS_TOKEN: ${process.env.HUBSPOT_ACCESS_TOKEN ? '✅ Set' : '❌ Missing'}`);
console.error(`  HUBSPOT_REFRESH_TOKEN: ${process.env.HUBSPOT_REFRESH_TOKEN ? '✅ Set' : '❌ Missing'}`);

class HubSpotIntelligenceMCPServer {
  private server: Server;
  private hubspotClient: HubSpotClient;
  private intelligenceService: IntelligenceService;

  constructor() {
    const accessToken = process.env.HUBSPOT_ACCESS_TOKEN;
    const refreshToken = process.env.HUBSPOT_REFRESH_TOKEN;
    const clientId = process.env.HUBSPOT_CLIENT_ID;
    const clientSecret = process.env.HUBSPOT_CLIENT_SECRET;

    if (!accessToken || !refreshToken) {
      throw new Error('HUBSPOT_ACCESS_TOKEN and HUBSPOT_REFRESH_TOKEN are required. Please run: node get-tokens.js');
    }

    if (!clientId || !clientSecret) {
      console.warn('HUBSPOT_CLIENT_ID and HUBSPOT_CLIENT_SECRET not provided - token refresh will not work');
    }

    this.hubspotClient = new HubSpotClient(accessToken, refreshToken, clientId, clientSecret);
    this.intelligenceService = new IntelligenceService(this.hubspotClient);

    this.server = new Server(
      {
        name: 'hubspot-intelligence-mcp-server',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.setupToolHandlers();
  }

  async initialize(): Promise<void> {
    try {
      // Validate and refresh tokens on startup
      await this.hubspotClient.validateAndRefreshTokens();
      console.error('HubSpot Intelligence MCP Server initialized successfully');
    } catch (error) {
      console.error('Failed to initialize HubSpot Intelligence MCP Server:', (error as Error).message);
      throw error;
    }
  }

  private setupToolHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: 'search_customers',
            description: 'Search for companies and contacts in HubSpot by name or keyword',
            inputSchema: {
              type: 'object',
              properties: {
                query: {
                  type: 'string',
                  description: 'Search query (company name, contact name, or keyword)',
                },
              },
              required: ['query'],
            },
          },
          {
            name: 'get_customer_overview',
            description: 'Get comprehensive customer intelligence including company info, contacts, deals, and support tickets',
            inputSchema: {
              type: 'object',
              properties: {
                customerName: {
                  type: 'string',
                  description: 'Name of the customer/company to analyze',
                },
              },
              required: ['customerName'],
            },
          },
          {
            name: 'get_customer_deals',
            description: 'Get all deals associated with a specific customer',
            inputSchema: {
              type: 'object',
              properties: {
                customerName: {
                  type: 'string',
                  description: 'Name of the customer/company',
                },
              },
              required: ['customerName'],
            },
          },
          {
            name: 'get_customer_tickets',
            description: 'Get all support tickets for a specific customer',
            inputSchema: {
              type: 'object',
              properties: {
                customerName: {
                  type: 'string',
                  description: 'Name of the customer/company',
                },
              },
              required: ['customerName'],
            },
          },
          {
            name: 'get_customer_contacts',
            description: 'Get all contacts associated with a specific customer',
            inputSchema: {
              type: 'object',
              properties: {
                customerName: {
                  type: 'string',
                  description: 'Name of the customer/company',
                },
              },
              required: ['customerName'],
            },
          },
          {
            name: 'get_customer_emails',
            description: 'Get all email communications for a specific customer',
            inputSchema: {
              type: 'object',
              properties: {
                customerName: {
                  type: 'string',
                  description: 'Name of the customer/company',
                },
              },
              required: ['customerName'],
            },
          },
          {
            name: 'get_recent_emails',
            description: 'Get the most recent emails across all customers (useful for seeing latest communication activity)',
            inputSchema: {
              type: 'object',
              properties: {
                limit: {
                  type: 'number',
                  description: 'Number of recent emails to return (default: 20)',
                  default: 20,
                },
              },
            },
          },
          {
            name: 'get_top_accounts',
            description: 'Get top customer accounts ranked by revenue with comprehensive intelligence',
            inputSchema: {
              type: 'object',
              properties: {
                limit: {
                  type: 'number',
                  description: 'Number of top accounts to return (default: 10)',
                  default: 10,
                },
              },
            },
          },
          {
            name: 'get_custom_object_schemas',
            description: 'Get available custom object schemas in HubSpot (useful for discovering Drip Accounts, Drip Subscriptions, etc.)',
            inputSchema: {
              type: 'object',
              properties: {},
            },
          },
          {
            name: 'search_custom_objects',
            description: 'Search custom objects by type and optional query',
            inputSchema: {
              type: 'object',
              properties: {
                objectTypeId: {
                  type: 'string',
                  description: 'Custom object type ID (e.g., "2-123456" for Drip Accounts)',
                },
                query: {
                  type: 'string',
                  description: 'Optional search query to filter results',
                },
                properties: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Optional list of properties to retrieve',
                },
                limit: {
                  type: 'number',
                  description: 'Number of records to return (default: 50)',
                  default: 50,
                },
              },
              required: ['objectTypeId'],
            },
          },
          {
            name: 'get_drip_accounts',
            description: 'Get Drip Accounts associated with a specific customer',
            inputSchema: {
              type: 'object',
              properties: {
                customerName: {
                  type: 'string',
                  description: 'Name of the customer/company',
                },
              },
              required: ['customerName'],
            },
          },
          {
            name: 'get_drip_subscriptions',
            description: 'Get Drip Subscriptions associated with a specific customer',
            inputSchema: {
              type: 'object',
              properties: {
                customerName: {
                  type: 'string',
                  description: 'Name of the customer/company',
                },
              },
              required: ['customerName'],
            },
          },
          {
            name: 'get_customer_executive_summary',
            description: '📊 Generate comprehensive executive summary with intelligent entity consolidation and automatic primary company selection. Searches across all related companies and subscriptions to provide complete business analysis. Automatically consolidates related entities (domain variations, subsidiaries, etc.) and prioritizes by active subscription revenue. Includes complete Drip subscription portfolio analysis.',
            inputSchema: {
              type: 'object',
              properties: {
                identifier: {
                  type: 'string',
                  description: 'Company name (e.g., "Levels Health"), company ID (e.g., "18727308096"), or subscription ID (e.g., "976246878")',
                },
                options: {
                  type: 'object',
                  properties: {
                    includeFinancials: {
                      type: 'boolean',
                      description: 'Include financial metrics and revenue data (default: true)',
                      default: true,
                    },
                    includeSupport: {
                      type: 'boolean',
                      description: 'Include support ticket analysis (default: true)',
                      default: true,
                    },
                    includeCommunications: {
                      type: 'boolean',
                      description: 'Include email and communication metrics (default: true)',
                      default: true,
                    },
                    includeStrategicAssessment: {
                      type: 'boolean',
                      description: 'Include strategic assessment and recommendations (default: true)',
                      default: true,
                    },
                    lookbackDays: {
                      type: 'number',
                      description: 'How far back to look for activity trends (default: 180)',
                      default: 180,
                    },
                  },
                },
              },
              required: ['identifier'],
            },
          },
        ],
      };
    });

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case 'search_customers': {
            const { query } = args as { query: string };
            const results = await this.intelligenceService.searchCustomers(query);
            
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({
                    query,
                    results: {
                      companies: results.companies.length,
                      contacts: results.contacts.length
                    },
                    companies: results.companies.map(company => ({
                      id: company.id,
                      name: company.properties.name,
                      domain: company.properties.domain,
                      industry: company.properties.industry,
                      location: [company.properties.city, company.properties.state, company.properties.country]
                        .filter(Boolean).join(', '),
                      employees: company.properties.numberofemployees,
                      revenue: company.properties.annualrevenue
                    })),
                    contacts: results.contacts.map(contact => ({
                      id: contact.id,
                      name: [contact.properties.firstname, contact.properties.lastname]
                        .filter(Boolean).join(' '),
                      email: contact.properties.email,
                      phone: contact.properties.phone,
                      title: contact.properties.jobtitle,
                      stage: contact.properties.lifecyclestage
                    }))
                  }, null, 2),
                },
              ],
            };
          }

          case 'get_customer_overview': {
            const { customerName } = args as { customerName: string };
            const overview = await this.intelligenceService.getCustomerOverview(customerName);
            
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({
                    customer: customerName,
                    summary: {
                      totalRevenue: overview.totalRevenue,
                      dealCount: overview.dealCount,
                      ticketCount: overview.ticketCount,
                      emailCount: overview.emailCount || 0,
                      lastActivity: overview.lastActivity,
                      contactCount: overview.contacts?.length || 0
                    },
                    company: {
                      id: overview.company?.id,
                      name: overview.company?.properties.name,
                      domain: overview.company?.properties.domain,
                      industry: overview.company?.properties.industry,
                      location: [
                        overview.company?.properties.city,
                        overview.company?.properties.state,
                        overview.company?.properties.country
                      ].filter(Boolean).join(', '),
                      employees: overview.company?.properties.numberofemployees,
                      annualRevenue: overview.company?.properties.annualrevenue
                    },
                    recentDeals: overview.deals?.slice(0, 5).map(deal => ({
                      id: deal.id,
                      name: deal.properties.dealname,
                      amount: deal.properties.amount,
                      stage: deal.properties.dealstage,
                      closeDate: deal.properties.closedate,
                      created: deal.properties.createdate
                    })),
                    keyContacts: overview.contacts?.slice(0, 5).map(contact => ({
                      id: contact.id,
                      name: [contact.properties.firstname, contact.properties.lastname]
                        .filter(Boolean).join(' '),
                      email: contact.properties.email,
                      title: contact.properties.jobtitle,
                      stage: contact.properties.lifecyclestage
                    })),
                    recentTickets: overview.tickets?.slice(0, 5).map(ticket => ({
                      id: ticket.id,
                      subject: ticket.properties.subject,
                      priority: ticket.properties.hs_ticket_priority,
                      category: ticket.properties.hs_ticket_category,
                      stage: ticket.properties.hs_pipeline_stage,
                      created: ticket.properties.createdate,
                      closed: ticket.properties.closed_date
                    })),
                    recentEmails: overview.emails?.slice(0, 5).map(email => ({
                      id: email.id,
                      subject: email.properties.hs_email_subject,
                      direction: email.properties.hs_email_direction,
                      from: email.properties.hs_email_from_email,
                      to: email.properties.hs_email_to_email,
                      timestamp: email.properties.hs_timestamp,
                      status: email.properties.hs_email_status,
                      created: email.properties.createdate
                    }))
                  }, null, 2),
                },
              ],
            };
          }

          case 'get_customer_deals': {
            const { customerName } = args as { customerName: string };
            const deals = await this.intelligenceService.getCustomerDeals(customerName);
            
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({
                    customer: customerName,
                    dealCount: deals.length,
                    totalValue: deals.reduce((sum, deal) => sum + parseFloat(deal.properties.amount || '0'), 0),
                    deals: deals.map(deal => ({
                      id: deal.id,
                      name: deal.properties.dealname,
                      amount: deal.properties.amount,
                      stage: deal.properties.dealstage,
                      pipeline: deal.properties.pipeline,
                      closeDate: deal.properties.closedate,
                      created: deal.properties.createdate,
                      type: deal.properties.dealtype,
                      description: deal.properties.description
                    }))
                  }, null, 2),
                },
              ],
            };
          }

          case 'get_customer_tickets': {
            const { customerName } = args as { customerName: string };
            const tickets = await this.intelligenceService.getCustomerTickets(customerName);
            
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({
                    customer: customerName,
                    ticketCount: tickets.length,
                    tickets: tickets.map(ticket => ({
                      id: ticket.id,
                      subject: ticket.properties.subject,
                      content: ticket.properties.content?.substring(0, 200),
                      priority: ticket.properties.hs_ticket_priority,
                      category: ticket.properties.hs_ticket_category,
                      stage: ticket.properties.hs_pipeline_stage,
                      created: ticket.properties.createdate,
                      closed: ticket.properties.closed_date
                    }))
                  }, null, 2),
                },
              ],
            };
          }

          case 'get_customer_contacts': {
            const { customerName } = args as { customerName: string };
            const contacts = await this.intelligenceService.getCustomerContacts(customerName);
            
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({
                    customer: customerName,
                    contactCount: contacts.length,
                    contacts: contacts.map(contact => ({
                      id: contact.id,
                      name: [contact.properties.firstname, contact.properties.lastname]
                        .filter(Boolean).join(' '),
                      email: contact.properties.email,
                      phone: contact.properties.phone,
                      title: contact.properties.jobtitle,
                      stage: contact.properties.lifecyclestage,
                      created: contact.properties.createdate,
                      lastModified: contact.properties.lastmodifieddate
                    }))
                  }, null, 2),
                },
              ],
            };
          }

          case 'get_customer_emails': {
            const { customerName } = args as { customerName: string };
            const emails = await this.intelligenceService.getCustomerEmails(customerName);
            
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({
                    customer: customerName,
                    emailCount: emails.length,
                    emails: emails.map(email => ({
                      id: email.id,
                      subject: email.properties.hs_email_subject,
                      direction: email.properties.hs_email_direction,
                      status: email.properties.hs_email_status,
                      from: {
                        email: email.properties.hs_email_from_email,
                        name: [email.properties.hs_email_from_firstname, email.properties.hs_email_from_lastname]
                          .filter(Boolean).join(' ')
                      },
                      to: {
                        email: email.properties.hs_email_to_email,
                        name: [email.properties.hs_email_to_firstname, email.properties.hs_email_to_lastname]
                          .filter(Boolean).join(' ')
                      },
                      timestamp: email.properties.hs_timestamp,
                      content: email.properties.hs_email_text?.substring(0, 500),
                      created: email.properties.createdate
                    }))
                  }, null, 2),
                },
              ],
            };
          }

          case 'get_recent_emails': {
            const { limit = 20 } = args as { limit?: number };
            const recentEmails = await this.intelligenceService.getRecentEmails(limit);
            
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({
                    summary: `Found ${recentEmails.length} recent emails`,
                    emails: recentEmails.map(email => ({
                      id: email.id,
                      subject: email.properties.hs_email_subject,
                      direction: email.properties.hs_email_direction,
                      status: email.properties.hs_email_status,
                      from: {
                        email: email.properties.hs_email_from_email,
                        name: [email.properties.hs_email_from_firstname, email.properties.hs_email_from_lastname]
                          .filter(Boolean).join(' ')
                      },
                      to: {
                        email: email.properties.hs_email_to_email,
                        name: [email.properties.hs_email_to_firstname, email.properties.hs_email_to_lastname]
                          .filter(Boolean).join(' ')
                      },
                      timestamp: email.properties.hs_timestamp,
                      content: email.properties.hs_email_text?.substring(0, 300),
                      created: email.properties.createdate
                    }))
                  }, null, 2),
                },
              ],
            };
          }

          case 'get_top_accounts': {
            const { limit = 10 } = args as { limit?: number };
            const topAccounts = await this.intelligenceService.getTopAccounts(limit);
            
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({
                    accountCount: topAccounts.length,
                    totalRevenue: topAccounts.reduce((sum, account) => sum + (account.totalRevenue || 0), 0),
                    accounts: topAccounts.map(account => ({
                      company: {
                        id: account.company?.id,
                        name: account.company?.properties.name,
                        domain: account.company?.properties.domain,
                        industry: account.company?.properties.industry
                      },
                      metrics: {
                        totalRevenue: account.totalRevenue,
                        dealCount: account.dealCount,
                        ticketCount: account.ticketCount,
                        emailCount: account.emailCount || 0,
                        contactCount: account.contacts?.length || 0,
                        lastActivity: account.lastActivity
                      }
                    }))
                  }, null, 2),
                },
              ],
            };
          }

          case 'get_custom_object_schemas': {
            const schemas = await this.intelligenceService.getCustomObjectSchemas();
            
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({
                    schemaCount: schemas.length,
                    schemas: schemas.map(schema => ({
                      id: schema.id,
                      name: schema.name,
                      objectTypeId: schema.objectTypeId,
                      labels: schema.labels,
                      fullyQualifiedName: schema.fullyQualifiedName,
                      properties: schema.properties?.map(prop => ({
                        name: prop.name,
                        label: prop.label,
                        type: prop.type,
                        fieldType: prop.fieldType
                      }))
                    }))
                  }, null, 2),
                },
              ],
            };
          }

          case 'search_custom_objects': {
            const { objectTypeId, query, properties, limit = 50 } = args as { 
              objectTypeId: string; 
              query?: string; 
              properties?: string[]; 
              limit?: number 
            };
            const objects = await this.intelligenceService.searchCustomObjects(objectTypeId, query, properties, limit);
            
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({
                    objectTypeId,
                    query: query || 'all',
                    count: objects.length,
                    objects: objects.map(obj => ({
                      id: obj.id,
                      properties: obj.properties
                    }))
                  }, null, 2),
                },
              ],
            };
          }

          case 'get_drip_accounts': {
            const { customerName } = args as { customerName: string };
            const dripAccounts = await this.intelligenceService.getDripAccountsForCustomer(customerName);
            
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({
                    customer: customerName,
                    dripAccountCount: dripAccounts.length,
                    dripAccounts: dripAccounts.map(account => ({
                      id: account.id,
                      properties: account.properties
                    }))
                  }, null, 2),
                },
              ],
            };
          }

          case 'get_drip_subscriptions': {
            const { customerName } = args as { customerName: string };
            const dripSubscriptions = await this.intelligenceService.getDripSubscriptionsForCustomer(customerName);
            
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({
                    customer: customerName,
                    dripSubscriptionCount: dripSubscriptions.length,
                    dripSubscriptions: dripSubscriptions.map(subscription => ({
                      id: subscription.id,
                      properties: subscription.properties
                    }))
                  }, null, 2),
                },
              ],
            };
          }

          case 'get_customer_executive_summary': {
            const { identifier, options = {} } = args as { 
              identifier: string; 
              options?: {
                includeFinancials?: boolean;
                includeSupport?: boolean;
                includeCommunications?: boolean;
                includeStrategicAssessment?: boolean;
                lookbackDays?: number;
              }
            };
            
            const executiveSummary = await this.intelligenceService.getCustomerExecutiveSummary(identifier, {
              includeFinancials: options.includeFinancials ?? true,
              includeSupport: options.includeSupport ?? true,
              includeCommunications: options.includeCommunications ?? true,
              includeStrategicAssessment: options.includeStrategicAssessment ?? true,
              lookbackDays: options.lookbackDays ?? 180
            });
            
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(executiveSummary, null, 2),
                },
              ],
            };
          }

          default:
            throw new McpError(
              ErrorCode.MethodNotFound,
              `Unknown tool: ${name}`
            );
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
        console.error(`Error in tool ${name}:`, error);
        
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                error: errorMessage,
                tool: name,
                arguments: args
              }, null, 2),
            },
          ],
        };
      }
    });
  }

  async run() {
    // Initialize and validate tokens before starting server
    await this.initialize();
    
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    
    // HubSpot Intelligence MCP server running on stdio
  }
}

const server = new HubSpotIntelligenceMCPServer();
server.run().catch(console.error);