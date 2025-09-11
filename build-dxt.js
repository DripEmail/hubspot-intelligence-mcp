#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
require('dotenv').config();

console.log('🔨 Building DXT with embedded credentials...');

// Build TypeScript first
const { execSync } = require('child_process');
console.log('📦 Compiling TypeScript...');
execSync('npm run build', { stdio: 'inherit' });

// Read the built index.js file
const indexPath = path.join(__dirname, 'build', 'index.js');
let indexContent = fs.readFileSync(indexPath, 'utf8');

console.log('🔧 Embedding credentials...');

// Get credentials from environment
const clientId = process.env.HUBSPOT_CLIENT_ID;
const clientSecret = process.env.HUBSPOT_CLIENT_SECRET;
const accessToken = process.env.HUBSPOT_ACCESS_TOKEN;
const refreshToken = process.env.HUBSPOT_REFRESH_TOKEN;

if (!clientId || !clientSecret || !accessToken || !refreshToken) {
  console.error('❌ Missing required environment variables:');
  console.error(`  HUBSPOT_CLIENT_ID: ${clientId ? '✅' : '❌'}`);
  console.error(`  HUBSPOT_CLIENT_SECRET: ${clientSecret ? '✅' : '❌'}`);
  console.error(`  HUBSPOT_ACCESS_TOKEN: ${accessToken ? '✅' : '❌'}`);
  console.error(`  HUBSPOT_REFRESH_TOKEN: ${refreshToken ? '✅' : '❌'}`);
  process.exit(1);
}

// Replace placeholders with actual values
indexContent = indexContent.replace('__HUBSPOT_CLIENT_ID__', clientId);
indexContent = indexContent.replace('__HUBSPOT_CLIENT_SECRET__', clientSecret);
indexContent = indexContent.replace('__HUBSPOT_ACCESS_TOKEN__', accessToken);
indexContent = indexContent.replace('__HUBSPOT_REFRESH_TOKEN__', refreshToken);

// Write the modified file back
fs.writeFileSync(indexPath, indexContent);

console.log('✅ Credentials embedded successfully');
console.log('📦 Ready to create DXT package');

// Optionally, run the DXT packaging command if dxt is available
try {
  console.log('📦 Creating DXT package...');
  execSync('npx dxt pack', { stdio: 'inherit' });
  console.log('🎉 DXT package created successfully!');
} catch (error) {
  console.log('⚠️ DXT packaging failed or dxt not available');
  console.log('   Run "npx dxt pack" manually to create the package');
}