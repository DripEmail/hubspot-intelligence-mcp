const express = require('express');
const axios = require('axios');

const app = express();
const PORT = 3000;

// REPLACE THESE WITH YOUR ACTUAL OAUTH APP CREDENTIALS
const CLIENT_ID = 'your-hubspot-client-id-here'; 
const CLIENT_SECRET = 'your-hubspot-client-secret-here';
const REDIRECT_URI = `http://localhost:${PORT}/oauth/callback`;

// Step 1: Start the authorization flow
app.get('/auth', (req, res) => {
  const scopes = [
    'crm.objects.companies.read',
    'crm.objects.contacts.read',
    'crm.objects.deals.read',
    'tickets',
    'sales-email-read'
  ].join(' ');

  const authUrl = `https://app.hubspot.com/oauth/authorize?` +
    `client_id=${CLIENT_ID}&` +
    `redirect_uri=${encodeURIComponent(REDIRECT_URI)}&` +
    `scope=${encodeURIComponent(scopes)}&` +
    `response_type=code`;

  console.log('\n🚀 Click this link to authorize the app:');
  console.log(authUrl);
  console.log('\nAfter authorization, you\'ll be redirected back here.\n');

  res.send(`
    <h1>HubSpot OAuth Authorization</h1>
    <p><a href="${authUrl}" target="_blank">Click here to authorize the app</a></p>
    <p>After clicking, you'll be redirected back to this page with tokens.</p>
  `);
});

// Step 2: Handle the callback and exchange code for tokens
app.get('/oauth/callback', async (req, res) => {
  const { code } = req.query;

  if (!code) {
    return res.status(400).send('Authorization code not found');
  }

  try {
    const response = await axios.post('https://api.hubapi.com/oauth/v1/token', 
      new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        redirect_uri: REDIRECT_URI,
        code: code
      }),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      }
    );

    const { access_token, refresh_token, expires_in } = response.data;

    console.log('\n🎉 SUCCESS! Here are your tokens:');
    console.log('=====================================');
    console.log('Access Token:', access_token);
    console.log('Refresh Token:', refresh_token);
    console.log('Expires in:', expires_in, 'seconds');
    console.log('=====================================\n');

    res.send(`
      <h1>✅ Authorization Successful!</h1>
      <h2>Your Tokens (save these securely):</h2>
      <p><strong>Access Token:</strong><br><code>${access_token}</code></p>
      <p><strong>Refresh Token:</strong><br><code>${refresh_token}</code></p>
      <p><strong>Expires in:</strong> ${expires_in} seconds</p>
      <hr>
      <p>Copy these tokens to your .env file and restart your MCP server.</p>
    `);

    // Automatically shutdown after successful token exchange
    setTimeout(() => {
      console.log('Shutting down OAuth server...');
      process.exit(0);
    }, 5000);

  } catch (error) {
    console.error('Token exchange failed:', error.response?.data || error.message);
    res.status(500).send(`Token exchange failed: ${error.response?.data?.error || error.message}`);
  }
});

app.listen(PORT, () => {
  console.log(`🔗 OAuth server running on http://localhost:${PORT}`);
  console.log(`📋 Visit http://localhost:${PORT}/auth to start authorization`);
});