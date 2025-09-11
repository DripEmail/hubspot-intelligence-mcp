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
echo -e "${BLUE}1. Install dependencies${NC}"  
echo -e "${BLUE}2. Get OAuth tokens via browser${NC}"
echo -e "${BLUE}3. Build the MCP server${NC}"
echo -e "${BLUE}4. Configure Claude Desktop${NC}"
echo

# Check if .env exists and has OAuth credentials
if [ ! -f ".env" ] || grep -q "your_client_id_here" .env 2>/dev/null; then
    echo -e "${RED}❌ OAuth app credentials not found${NC}"
    echo -e "${YELLOW}📋 You need to set up OAuth credentials first:${NC}"
    echo -e "   1. Run ${BLUE}./setup-oauth.sh${NC} to deploy OAuth app"
    echo -e "   2. Or manually update .env with CLIENT_ID and CLIENT_SECRET"
    echo -e "   3. Then run this script again"
    echo
    exit 1
fi

read -p "$(echo -e ${YELLOW}Continue with setup? [y/N]: ${NC})" -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo -e "${YELLOW}Setup cancelled.${NC}"
    exit 0
fi

echo -e "${BLUE}📦 Installing dependencies...${NC}"
npm install

echo -e "${BLUE}🔑 Getting OAuth tokens...${NC}"
node get-tokens.js

echo -e "${BLUE}🔧 Configuring Claude Desktop...${NC}"
./configure-claude.sh

echo -e "${BOLD}${GREEN}"
echo "🎉 Complete Setup Finished!"
echo "========================="
echo -e "${NC}"

echo -e "${GREEN}✅ Dependencies installed${NC}"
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