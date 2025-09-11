#!/usr/bin/env node

const http = require('http');
const url = require('url');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config();

const CLIENT_ID = process.env.HUBSPOT_CLIENT_ID;
const CLIENT_SECRET = process.env.HUBSPOT_CLIENT_SECRET;
const PORT = process.env.OAUTH_PORT || 3000;
const REDIRECT_URI = process.env.OAUTH_REDIRECT_URI || `http://localhost:${PORT}/oauth-callback`;

// Required scopes for HubSpot Intelligence MCP (must match hubspot-oauth-app/app/app-hsmeta.json)
const SCOPES = [
  'oauth',
  'crm.objects.contacts.read',
  'crm.objects.companies.read',
  'crm.objects.deals.read',
  'tickets',
  'sales-email-read',
  'conversations.read',
  'crm.objects.users.read',
  'crm.objects.owners.read',
  'crm.schemas.custom.read',
  'crm.objects.custom.read'
].join(' ');

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error('❌ Missing HUBSPOT_CLIENT_ID or HUBSPOT_CLIENT_SECRET in .env file');
  process.exit(1);
}

console.log('🚀 Starting HubSpot OAuth token acquisition...');
console.log(`📋 Required scopes: ${SCOPES}`);

// Create OAuth authorization URL
const authUrl = `https://app.hubspot.com/oauth/authorize?` +
  `client_id=${CLIENT_ID}&` +
  `redirect_uri=${encodeURIComponent(REDIRECT_URI)}&` +
  `scope=${encodeURIComponent(SCOPES)}`;

console.log('\n🔗 Opening HubSpot authorization URL...');
console.log(`${authUrl}\n`);

// Start local server to receive callback
const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  
  if (parsedUrl.pathname === '/oauth-callback') {
    const { code, error } = parsedUrl.query;
    
    if (error) {
      console.error(`❌ OAuth error: ${error}`);
      res.writeHead(400, { 'Content-Type': 'text/html' });
      res.end(`<h1>OAuth Error</h1><p>${error}</p>`);
      server.close();
      process.exit(1);
    }
    
    if (code) {
      console.log('✅ Authorization code received, exchanging for tokens...');
      
      try {
        // Exchange code for tokens
        const tokenResponse = await fetch('https://api.hubapi.com/oauth/v1/token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          body: new URLSearchParams({
            grant_type: 'authorization_code',
            client_id: CLIENT_ID,
            client_secret: CLIENT_SECRET,
            redirect_uri: REDIRECT_URI,
            code: code
          })
        });
        
        if (!tokenResponse.ok) {
          const errorText = await tokenResponse.text();
          throw new Error(`Token exchange failed: ${tokenResponse.status} ${tokenResponse.statusText} - ${errorText}`);
        }
        
        const tokens = await tokenResponse.json();
        
        // Update .env file with tokens
        const envPath = path.resolve('.env');
        let envContent = fs.readFileSync(envPath, 'utf8');
        
        // Update or add token lines
        if (envContent.includes('HUBSPOT_ACCESS_TOKEN=')) {
          envContent = envContent.replace(/^HUBSPOT_ACCESS_TOKEN=.*$/m, `HUBSPOT_ACCESS_TOKEN=${tokens.access_token}`);
        } else {
          envContent += `\nHUBSPOT_ACCESS_TOKEN=${tokens.access_token}`;
        }
        
        if (envContent.includes('HUBSPOT_REFRESH_TOKEN=')) {
          envContent = envContent.replace(/^HUBSPOT_REFRESH_TOKEN=.*$/m, `HUBSPOT_REFRESH_TOKEN=${tokens.refresh_token}`);
        } else {
          envContent += `\nHUBSPOT_REFRESH_TOKEN=${tokens.refresh_token}`;
        }
        
        fs.writeFileSync(envPath, envContent);
        
        console.log('🎉 Success! Tokens saved to .env file');
        console.log(`   Access Token: ${tokens.access_token.substring(0, 20)}...`);
        console.log(`   Refresh Token: ${tokens.refresh_token.substring(0, 20)}...`);
        console.log(`   Expires in: ${tokens.expires_in} seconds`);
        
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(`
          <h1>🎉 Success!</h1>
          <p>HubSpot OAuth tokens have been saved to your .env file.</p>
          <p>You can now close this window and run your MCP server.</p>
          <script>setTimeout(() => window.close(), 3000);</script>
        `);
        
      } catch (error) {
        console.error(`❌ Token exchange failed:`, error);
        res.writeHead(500, { 'Content-Type': 'text/html' });
        res.end(`<h1>Token Exchange Failed</h1><p>${error.message}</p>`);
      }
      
      server.close();
    }
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});

server.listen(PORT, () => {
  console.log(`🌐 OAuth callback server listening on http://localhost:${PORT}`);
  
  // Try to open browser automatically
  const command = process.platform === 'darwin' ? 'open' : 
                  process.platform === 'win32' ? 'start' : 'xdg-open';
  
  spawn(command, [authUrl], { stdio: 'ignore' }).on('error', () => {
    console.log('💡 Please manually open the URL above in your browser');
  });
});

// Handle cleanup
process.on('SIGINT', () => {
  console.log('\n👋 Shutting down OAuth server...');
  server.close();
  process.exit(0);
});