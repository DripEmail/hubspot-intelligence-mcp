#!/bin/bash

# HubSpot Intelligence MCP Server - Executive Setup Script
# This script provides one-click setup for non-technical users

set -e  # Exit on any error

echo "🚀 Setting up HubSpot Intelligence for Claude Desktop..."
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Node.js is not installed.${NC}"
    echo "Please install Node.js from https://nodejs.org/"
    echo "Choose the LTS version and follow the installer instructions."
    echo ""
    echo "After installing Node.js, run this script again."
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo -e "${RED}❌ Node.js version 18 or higher required. Current version: $(node -v)${NC}"
    echo "Please update Node.js from https://nodejs.org/"
    exit 1
fi

echo -e "${GREEN}✅ Node.js $(node -v) found${NC}"

# Get the directory where this script is located
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" &> /dev/null && pwd )"
echo -e "${BLUE}📁 Installing from: $SCRIPT_DIR${NC}"

# Check if .env file exists
if [ ! -f "$SCRIPT_DIR/.env" ]; then
    echo -e "${RED}❌ No .env file found${NC}"
    echo "Please create a .env file with your HubSpot credentials:"
    echo "cp .env.example .env"
    echo "Then edit .env with your actual tokens and run this script again."
    exit 1
fi

# Load environment variables from .env file
export $(cat "$SCRIPT_DIR/.env" | grep -v '^#' | xargs)

# Install dependencies
echo -e "${YELLOW}📦 Installing dependencies...${NC}"
cd "$SCRIPT_DIR"
npm install --silent

# Build the project
echo -e "${YELLOW}🔨 Building project...${NC}"
npm run build --silent

# Check if build was successful
if [ ! -f "$SCRIPT_DIR/build/index.js" ]; then
    echo -e "${RED}❌ Build failed. Missing build/index.js${NC}"
    exit 1
fi

# Get Claude Desktop config path
if [[ "$OSTYPE" == "darwin"* ]]; then
    # macOS
    CLAUDE_CONFIG_DIR="$HOME/Library/Application Support/Claude"
elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
    # Linux
    CLAUDE_CONFIG_DIR="$HOME/.config/Claude"
elif [[ "$OSTYPE" == "msys" || "$OSTYPE" == "win32" ]]; then
    # Windows
    CLAUDE_CONFIG_DIR="$APPDATA/Claude"
else
    echo -e "${RED}❌ Unsupported operating system: $OSTYPE${NC}"
    exit 1
fi

CLAUDE_CONFIG_FILE="$CLAUDE_CONFIG_DIR/claude_desktop_config.json"

# Create Claude config directory if it doesn't exist
mkdir -p "$CLAUDE_CONFIG_DIR"

# Check if Claude Desktop config exists
if [ ! -f "$CLAUDE_CONFIG_FILE" ]; then
    echo -e "${YELLOW}📝 Creating new Claude Desktop configuration...${NC}"
    cat > "$CLAUDE_CONFIG_FILE" << EOF
{
  "mcpServers": {}
}
EOF
fi

# Backup existing config
cp "$CLAUDE_CONFIG_FILE" "$CLAUDE_CONFIG_FILE.backup"
echo -e "${GREEN}✅ Backed up existing Claude config${NC}"

# Update Claude Desktop config
echo -e "${YELLOW}⚙️  Configuring Claude Desktop...${NC}"

# Create temporary file with updated config
python3 - << EOF
import json
import os

config_file = "$CLAUDE_CONFIG_FILE"
script_dir = "$SCRIPT_DIR"

# Read existing config
try:
    with open(config_file, 'r') as f:
        config = json.load(f)
except:
    config = {}

# Ensure mcpServers exists
if 'mcpServers' not in config:
    config['mcpServers'] = {}

# Add or update HubSpot Intelligence server
config['mcpServers']['hubspot-intelligence'] = {
    "command": "node",
    "args": [f"{script_dir}/build/index.js"],
    "env": {
        "HUBSPOT_ACCESS_TOKEN": "$HUBSPOT_ACCESS_TOKEN",
        "HUBSPOT_REFRESH_TOKEN": "$HUBSPOT_REFRESH_TOKEN",
        "HUBSPOT_CLIENT_ID": "$HUBSPOT_CLIENT_ID",
        "HUBSPOT_CLIENT_SECRET": "$HUBSPOT_CLIENT_SECRET"
    }
}

# Write updated config
with open(config_file, 'w') as f:
    json.dump(config, f, indent=2)

print("Claude Desktop configuration updated successfully!")
EOF

echo ""
echo -e "${GREEN}🎉 Setup Complete!${NC}"
echo ""
echo -e "${BLUE}📋 What happens next:${NC}"
echo "1. Restart Claude Desktop if it's currently running"
echo "2. Open Claude Desktop"
echo "3. Try asking: 'Search for customers in HubSpot'"
echo "4. Or: 'Tell me about our relationship with [Customer Name]'"
echo ""
echo -e "${YELLOW}💡 Test Commands:${NC}"
echo "• 'Find information about TheFeed customer'"
echo "• 'Show me our top 5 accounts by revenue'"
echo "• 'Get support ticket history for [Company]'"
echo ""
echo -e "${GREEN}✨ You now have executive customer intelligence at your fingertips!${NC}"
echo ""
echo -e "${BLUE}📞 Support:${NC}"
echo "If you encounter any issues, contact your development team."
echo "Config backup saved to: $CLAUDE_CONFIG_FILE.backup"