#!/bin/bash

# Auto-configure Claude Desktop for HubSpot Intelligence MCP Server
# This script automatically sets up the MCP server in Claude Desktop configuration

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}🔧 Configuring Claude Desktop for HubSpot Intelligence MCP Server${NC}"
echo

# Get the absolute path to this project
PROJECT_PATH="$(cd "$(dirname "$0")" && pwd)"
echo -e "${BLUE}Project path: ${PROJECT_PATH}${NC}"

# Determine Claude Desktop config path based on OS
if [[ "$OSTYPE" == "darwin"* ]]; then
    # macOS
    CLAUDE_CONFIG_DIR="$HOME/Library/Application Support/Claude"
    CLAUDE_CONFIG_FILE="$CLAUDE_CONFIG_DIR/claude_desktop_config.json"
elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
    # Linux
    CLAUDE_CONFIG_DIR="$HOME/.config/Claude"
    CLAUDE_CONFIG_FILE="$CLAUDE_CONFIG_DIR/claude_desktop_config.json"
elif [[ "$OSTYPE" == "msys" ]] || [[ "$OSTYPE" == "win32" ]]; then
    # Windows
    CLAUDE_CONFIG_DIR="$APPDATA/Claude"
    CLAUDE_CONFIG_FILE="$CLAUDE_CONFIG_DIR/claude_desktop_config.json"
else
    echo -e "${RED}❌ Unsupported operating system: $OSTYPE${NC}"
    exit 1
fi

echo -e "${BLUE}Claude config file: ${CLAUDE_CONFIG_FILE}${NC}"

# Create Claude config directory if it doesn't exist
if [ ! -d "$CLAUDE_CONFIG_DIR" ]; then
    echo -e "${YELLOW}📁 Creating Claude config directory...${NC}"
    mkdir -p "$CLAUDE_CONFIG_DIR"
fi

# Check if build directory exists
if [ ! -d "$PROJECT_PATH/build" ]; then
    echo -e "${YELLOW}🔨 Build directory not found. Running npm run build...${NC}"
    npm run build
fi

# Check if build/index.js exists
if [ ! -f "$PROJECT_PATH/build/index.js" ]; then
    echo -e "${RED}❌ Build failed. build/index.js not found.${NC}"
    exit 1
fi

# Get the full path to node executable
NODE_PATH=$(which node)
if [ -z "$NODE_PATH" ]; then
    echo -e "${RED}❌ Node.js not found in PATH. Please install Node.js.${NC}"
    exit 1
fi
echo -e "${BLUE}Using Node.js at: ${NODE_PATH}${NC}"

# Check if .env file exists
if [ ! -f "$PROJECT_PATH/.env" ]; then
    echo -e "${RED}❌ .env file not found. Please run 'node get-tokens.js' first.${NC}"
    exit 1
fi

# Create the MCP server configuration
MCP_CONFIG='{
  "mcpServers": {
    "hubspot-intelligence": {
      "command": "'$NODE_PATH'",
      "args": ["'$PROJECT_PATH'/build/index.js"],
      "cwd": "'$PROJECT_PATH'"
    }
  }
}'

# If config file doesn't exist, create it with our MCP server
if [ ! -f "$CLAUDE_CONFIG_FILE" ]; then
    echo -e "${YELLOW}📝 Creating new Claude Desktop configuration...${NC}"
    echo "$MCP_CONFIG" > "$CLAUDE_CONFIG_FILE"
else
    # Config file exists, need to merge
    echo -e "${YELLOW}📝 Updating existing Claude Desktop configuration...${NC}"
    
    # Check if the file contains valid JSON using Node.js
    if ! node -e "JSON.parse(require('fs').readFileSync('$CLAUDE_CONFIG_FILE', 'utf8'))" 2>/dev/null; then
        echo -e "${RED}❌ Existing config file is not valid JSON. Please fix or delete: $CLAUDE_CONFIG_FILE${NC}"
        exit 1
    fi
    
    # Use Node.js to merge the configurations
    node -e "
const fs = require('fs');

// Read existing config
let config = {};
try {
    config = JSON.parse(fs.readFileSync('$CLAUDE_CONFIG_FILE', 'utf8'));
} catch (e) {
    config = {};
}

// Ensure mcpServers exists
if (!config.mcpServers) {
    config.mcpServers = {};
}

// Add or update our server
config.mcpServers['hubspot-intelligence'] = {
    'command': '$NODE_PATH',
    'args': ['$PROJECT_PATH/build/index.js'],
    'cwd': '$PROJECT_PATH'
};

// Write back
fs.writeFileSync('$CLAUDE_CONFIG_FILE', JSON.stringify(config, null, 2));

console.log('✅ Configuration updated successfully');
"
fi

# Verify the configuration was written correctly
echo -e "${BLUE}🔍 Verifying configuration...${NC}"
if node -e "JSON.parse(require('fs').readFileSync('$CLAUDE_CONFIG_FILE', 'utf8'))" 2>/dev/null; then
    echo -e "${GREEN}✅ Configuration file is valid JSON${NC}"
else
    echo -e "${RED}❌ Configuration file is invalid JSON${NC}"
    exit 1
fi

# Show the current configuration
echo -e "${BLUE}📋 Current Claude Desktop configuration:${NC}"
node -e "console.log(JSON.stringify(JSON.parse(require('fs').readFileSync('$CLAUDE_CONFIG_FILE', 'utf8')), null, 2))"

echo
echo -e "${GREEN}✅ Claude Desktop configuration completed successfully!${NC}"
echo
echo -e "${YELLOW}Next steps:${NC}"
echo -e "1. ${BLUE}Restart Claude Desktop${NC} (quit completely and reopen)"
echo -e "2. Test with a query like: ${BLUE}'Find information about our top customers'${NC}"
echo
echo -e "${YELLOW}If you need to troubleshoot:${NC}"
echo -e "- Check Claude Desktop logs in the application"
echo -e "- Verify your .env file contains valid tokens"
echo -e "- Ensure the MCP server starts: ${BLUE}timeout 5 node $PROJECT_PATH/build/index.js${NC}"
echo