# HubSpot Intelligence MCP Server - Deployment Guide

This guide provides step-by-step instructions for deploying the HubSpot Intelligence MCP server in different environments.

## 🎯 Quick Start for Your CEO

### Option 1: One-Click Setup (Recommended for Executives)

1. **Download the project** to your computer
2. **Open Terminal** (on Mac: Press `Cmd + Space`, type "Terminal", press Enter)
3. **Navigate to the project folder:**
   ```bash
   cd path/to/hubspot-intelligence-mcp
   ```
4. **Run the setup script:**
   ```bash
   ./setup-for-ceo.sh
   ```
5. **Restart Claude Desktop**
6. **Test with:** "Find information about our top customers"

That's it! The setup script handles everything automatically.

## 👩‍💻 For Developers

### GitHub Repository Distribution

1. **Create a public GitHub repository**
2. **Push your code:**
   ```bash
   git init
   git add .
   git commit -m "Add HubSpot Intelligence MCP Server"
   git remote add origin https://github.com/yourusername/hubspot-intelligence-mcp.git
   git push -u origin main
   ```

3. **Share the repository** with other developers
4. **They can clone and set up:**
   ```bash
   git clone https://github.com/yourusername/hubspot-intelligence-mcp.git
   cd hubspot-intelligence-mcp
   npm install
   npm run build
   # Configure Claude Desktop with their own OAuth tokens
   ```

### NPM Package Distribution

1. **Prepare for npm publishing:**
   ```bash
   # Update package.json with your details
   npm login  # If you haven't already
   ```

2. **Publish to npm:**
   ```bash
   npm publish
   ```

3. **Others can install globally:**
   ```bash
   npm install -g @yourcompany/hubspot-intelligence-mcp
   ```

## 🏢 Enterprise Deployment

### Docker Deployment

1. **Build Docker image:**
   ```bash
   docker build -t hubspot-intelligence-mcp .
   ```

2. **Run with Docker Compose:**
   ```bash
   # Create .env file with your HubSpot credentials
   cp .env.example .env
   # Edit .env with your tokens
   
   # Start the service
   docker-compose up -d
   ```

3. **Configure Claude Desktop** to connect to Docker container:
   ```json
   {
     "mcpServers": {
       "hubspot-intelligence": {
         "command": "docker",
         "args": ["exec", "hubspot-intelligence-mcp", "node", "build/index.js"]
       }
     }
   }
   ```

### Internal Package Registry

For companies with private npm registries:

1. **Configure registry:**
   ```bash
   npm config set registry https://your-internal-registry.com
   ```

2. **Publish internally:**
   ```bash
   npm publish --registry https://your-internal-registry.com
   ```

## 🔐 Security Configuration

### For CEO/Executive Distribution

**Pre-configured OAuth App:**
- Use your company's OAuth app credentials
- CEO only needs to authorize their HubSpot account
- Tokens stored securely on their machine

### For Developer Distribution

**Individual OAuth Apps:**
- Each developer creates their own HubSpot OAuth app
- Full control over permissions and data access
- Isolated credentials and testing

### Environment Variables

Required for all deployments:

```bash
HUBSPOT_ACCESS_TOKEN=your_access_token_here
HUBSPOT_REFRESH_TOKEN=your_refresh_token_here
HUBSPOT_CLIENT_ID=your_client_id_here
HUBSPOT_CLIENT_SECRET=your_client_secret_here
```

## 📋 Deployment Checklist

### For Your CEO (Executive Setup)
- [ ] Node.js 18+ installed
- [ ] Run `./setup-for-ceo.sh`
- [ ] Restart Claude Desktop
- [ ] Test with customer intelligence queries

### For Developers (Technical Setup)
- [ ] Clone or download repository
- [ ] Create HubSpot OAuth app or get credentials
- [ ] Configure environment variables
- [ ] Run `npm install && npm run build`
- [ ] Configure Claude Desktop manually
- [ ] Test all MCP tools

### For Enterprise (Scalable Deployment)
- [ ] Docker environment ready
- [ ] Internal registry access (if needed)
- [ ] Security review completed
- [ ] Access controls configured
- [ ] Monitoring and logging set up

## 🚨 Troubleshooting

### Common Issues

**"Node.js not found"**
- Install Node.js 18+ from https://nodejs.org/

**"Permission denied"**
- Make setup script executable: `chmod +x setup-for-ceo.sh`

**"OAuth token invalid"**
- Check tokens are correctly copied
- Ensure tokens haven't expired
- Verify HubSpot app permissions

**"MCP server not connecting"**
- Restart Claude Desktop completely
- Check Claude Desktop logs
- Verify file paths in configuration

### Support

- **For your CEO:** Provide this deployment guide and the setup script
- **For developers:** Share the GitHub repository with full documentation
- **For enterprise:** Consider professional deployment services

## 📈 Next Steps

1. **Choose your deployment method** based on your audience
2. **Test thoroughly** with your specific HubSpot data
3. **Document any customizations** for your organization
4. **Train users** on available customer intelligence queries
5. **Monitor usage** and gather feedback for improvements

---

*Your HubSpot Intelligence MCP server is now ready for any deployment scenario!*