#!/bin/bash

# Auto-setup OAuth credentials for HubSpot Intelligence MCP Server
# This script deploys the OAuth app and extracts credentials automatically

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}🚀 Setting up HubSpot OAuth integration${NC}"
echo

# Check if we're in the right directory
if [ ! -f "hubspot-oauth-app/app/app-hsmeta.json" ]; then
    echo -e "${RED}❌ Could not find hubspot-oauth-app/app/app-hsmeta.json${NC}"
    echo -e "${RED}   Please run this script from the project root directory${NC}"
    exit 1
fi

# Check for HubSpot CLI
if ! command -v hs &> /dev/null; then
    echo -e "${RED}❌ HubSpot CLI not found${NC}"
    echo -e "${YELLOW}📥 Installing HubSpot CLI...${NC}"
    npm install -g @hubspot/cli
fi

echo -e "${BLUE}🏗️  Deploying HubSpot OAuth app...${NC}"
cd hubspot-oauth-app

# Deploy the app and capture output
echo -e "${YELLOW}📤 Running deployment...${NC}"
DEPLOY_OUTPUT=$(./deploy.sh 2>&1)
echo "$DEPLOY_OUTPUT"

# Extract credentials from deploy output
CLIENT_ID=$(echo "$DEPLOY_OUTPUT" | grep -o "Client ID: [a-f0-9-]\{36\}" | cut -d' ' -f3)
CLIENT_SECRET=$(echo "$DEPLOY_OUTPUT" | grep -o "Client secret: [a-f0-9-]\{36\}" | cut -d' ' -f3)

if [ -z "$CLIENT_ID" ] || [ -z "$CLIENT_SECRET" ]; then
    echo -e "${YELLOW}⚠️  Could not automatically extract credentials from deploy output${NC}"
    echo -e "${YELLOW}📋 Please check the deploy output above and manually copy credentials${NC}"
    
    # Try alternative method - check if app exists and get details
    echo -e "${BLUE}🔍 Trying to get app details...${NC}"
    APP_INFO=$(hs project open --json 2>/dev/null || echo "")
    
    if [ ! -z "$APP_INFO" ]; then
        CLIENT_ID=$(echo "$APP_INFO" | grep -o '"clientId":"[^"]*"' | cut -d'"' -f4)
        CLIENT_SECRET=$(echo "$APP_INFO" | grep -o '"clientSecret":"[^"]*"' | cut -d'"' -f4)
    fi
fi

cd ..

# Create .env file from template
if [ ! -f ".env" ]; then
    echo -e "${BLUE}📝 Creating .env file from template...${NC}"
    cp .env.example .env
fi

# Update .env file with credentials if we got them
if [ ! -z "$CLIENT_ID" ] && [ ! -z "$CLIENT_SECRET" ]; then
    echo -e "${GREEN}✅ Successfully extracted OAuth credentials!${NC}"
    
    # Update .env file
    sed -i.bak "s/your_client_id_here/$CLIENT_ID/g" .env
    sed -i.bak "s/your_client_secret_here/$CLIENT_SECRET/g" .env
    rm .env.bak 2>/dev/null || true
    
    echo -e "${BLUE}📄 Updated .env file with OAuth credentials${NC}"
    echo -e "${BLUE}Client ID: ${CLIENT_ID}${NC}"
    echo -e "${BLUE}Client Secret: ${CLIENT_SECRET:0:8}...${NC}"
    
    echo
    echo -e "${YELLOW}🔑 Now getting OAuth tokens...${NC}"
    
    # Install dependencies if needed
    if [ ! -d "node_modules" ]; then
        echo -e "${BLUE}📦 Installing dependencies...${NC}"
        npm install
    fi
    
    # Get tokens automatically
    echo -e "${BLUE}🎯 Starting OAuth token flow...${NC}"
    node get-tokens.js &
    TOKEN_PID=$!
    
    # Wait a moment for server to start
    sleep 2
    
    echo -e "${GREEN}✅ OAuth setup complete!${NC}"
    echo
    echo -e "${YELLOW}Next steps:${NC}"
    echo -e "1. ${BLUE}Authorize the app${NC} in the browser window that opened"
    echo -e "2. Wait for tokens to be saved automatically"
    echo -e "3. Run ${BLUE}./configure-claude.sh${NC} to set up Claude Desktop"
    echo -e "4. ${BLUE}Restart Claude Desktop${NC} and test!"
    
else
    echo -e "${YELLOW}⚠️  Could not automatically extract OAuth credentials${NC}"
    echo
    echo -e "${YELLOW}📋 Manual setup required:${NC}"
    echo -e "1. Check the HubSpot app deployment output above"
    echo -e "2. Copy the Client ID and Client Secret"
    echo -e "3. Update your .env file with these credentials:"
    echo -e "   ${BLUE}HUBSPOT_CLIENT_ID=your-client-id${NC}"
    echo -e "   ${BLUE}HUBSPOT_CLIENT_SECRET=your-client-secret${NC}"
    echo -e "4. Run ${BLUE}node get-tokens.js${NC} to get access tokens"
    echo
fi

echo -e "${BLUE}🎉 OAuth app deployment complete!${NC}"