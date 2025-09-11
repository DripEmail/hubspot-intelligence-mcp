#!/bin/bash

# Complete automated setup for HubSpot Intelligence MCP Server
# One script to rule them all!

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
BOLD='\033[1m'
NC='\033[0m' # No Color

echo -e "${BOLD}${BLUE}"
echo "🚀 HubSpot Intelligence MCP Server - Complete Setup"
echo "=================================================="
echo -e "${NC}"

echo -e "${BLUE}This will:${NC}"
echo -e "${BLUE}1. Deploy your HubSpot OAuth app${NC}"
echo -e "${BLUE}2. Extract and save OAuth credentials${NC}"  
echo -e "${BLUE}3. Get access tokens via browser OAuth flow${NC}"
echo -e "${BLUE}4. Build the MCP server${NC}"
echo -e "${BLUE}5. Configure Claude Desktop${NC}"
echo

read -p "$(echo -e ${YELLOW}Continue with complete setup? [y/N]: ${NC})" -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo -e "${YELLOW}Setup cancelled.${NC}"
    exit 0
fi

echo -e "${BLUE}📦 Installing dependencies...${NC}"
npm install

echo -e "${BLUE}🔑 Setting up OAuth integration...${NC}"
./setup-oauth.sh

# Check if .env has real credentials now
if grep -q "your_client_id_here" .env 2>/dev/null; then
    echo -e "${RED}❌ OAuth setup incomplete - credentials not updated${NC}"
    echo -e "${YELLOW}Please check the OAuth app deployment and manually update .env${NC}"
    exit 1
fi

# Wait for user to complete OAuth flow if get-tokens.js is still running
echo -e "${YELLOW}⏳ Waiting for OAuth token flow to complete...${NC}"
echo -e "${YELLOW}   (Check your browser for authorization)${NC}"

# Wait up to 120 seconds for tokens to appear
TIMEOUT=120
COUNTER=0
while [ $COUNTER -lt $TIMEOUT ]; do
    if grep -q "CLyL\|CL[a-zA-Z0-9]" .env 2>/dev/null; then
        echo -e "${GREEN}✅ OAuth tokens detected in .env file!${NC}"
        break
    fi
    
    sleep 2
    COUNTER=$((COUNTER + 2))
    
    if [ $((COUNTER % 20)) -eq 0 ]; then
        echo -e "${YELLOW}   Still waiting for tokens... (${COUNTER}s elapsed)${NC}"
    fi
done

if [ $COUNTER -ge $TIMEOUT ]; then
    echo -e "${RED}⏰ Timeout waiting for OAuth tokens${NC}"
    echo -e "${YELLOW}Please complete the OAuth flow and run ./configure-claude.sh manually${NC}"
    exit 1
fi

echo -e "${BLUE}🔧 Configuring Claude Desktop...${NC}"
./configure-claude.sh

echo -e "${BOLD}${GREEN}"
echo "🎉 Complete Setup Finished!"
echo "========================="
echo -e "${NC}"

echo -e "${GREEN}✅ HubSpot OAuth app deployed${NC}"
echo -e "${GREEN}✅ OAuth credentials configured${NC}"
echo -e "${GREEN}✅ Access tokens obtained${NC}"
echo -e "${GREEN}✅ MCP server built${NC}"
echo -e "${GREEN}✅ Claude Desktop configured${NC}"

echo
echo -e "${BOLD}${YELLOW}🚨 FINAL STEP: Restart Claude Desktop${NC}"
echo
echo -e "${BLUE}Test with queries like:${NC}"
echo -e "  💡 ${BLUE}\"Find information about our top customers\"${NC}"
echo -e "  💡 ${BLUE}\"Show me deals for TheFeed\"${NC}"
echo -e "  💡 ${BLUE}\"Get executive summary for Levels Health\"${NC}"
echo

echo -e "${GREEN}🎯 Your HubSpot Intelligence MCP server is ready!${NC}"