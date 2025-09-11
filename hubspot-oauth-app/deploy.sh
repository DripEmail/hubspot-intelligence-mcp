#!/bin/bash

# HubSpot OAuth App Deployment Script
# This script deploys the Customer Intelligence OAuth app to HubSpot

set -e

echo "🚀 Deploying HubSpot Customer Intelligence OAuth App..."
echo ""

# Check if HubSpot CLI is installed
if ! command -v hs &> /dev/null; then
    echo "❌ HubSpot CLI not found. Please install it first:"
    echo "npm install -g @hubspot/cli"
    exit 1
fi

echo "✅ HubSpot CLI found"

# Check if we're in the right directory
if [ ! -f "app-hsmeta.json" ]; then
    echo "❌ app-hsmeta.json not found. Make sure you're in the hubspot-app directory."
    exit 1
fi

# Get the current directory
APP_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" &> /dev/null && pwd )"
echo "📁 Deploying from: $APP_DIR"

# Deploy the app
echo "🔨 Uploading HubSpot app..."
hs project upload --account=production

echo ""
echo "✅ HubSpot OAuth app deployed successfully!"
echo ""
echo "📋 Next steps:"
echo "1. Go to your HubSpot Developer Account"
echo "2. Find the 'Customer Intelligence MCP' app"
echo "3. Install it to get your client ID and secret"
echo "4. Update your .env file with the new credentials"
echo "5. Re-run the OAuth authorization flow"
echo ""
echo "🔗 HubSpot Developer Account: https://app.hubspot.com/"