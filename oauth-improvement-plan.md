# HubSpot OAuth Token Process Improvement Plan

## Current Issues

### Security Problems
1. **Hardcoded Credentials**: Client ID and secret are directly embedded in `get-tokens.js`
2. **Version Control Risk**: Credentials could be accidentally committed to git
3. **No Credential Rotation**: Hard to update credentials across environments
4. **Exposure Risk**: Anyone with file access sees sensitive credentials

### Usability Problems
1. **Manual Editing**: Users must modify source code to use their credentials
2. **Error Prone**: Easy to make mistakes when copying/pasting credentials
3. **No Validation**: No checks if credentials are valid format
4. **Poor UX**: Requires code editing for a simple setup task

## Recommended Solutions

### Option 1: Environment Variables (Recommended)
**Pros:**
- Industry standard approach
- Keeps credentials out of code
- Easy to manage across environments
- Works with existing dotenv setup

**Implementation:**
- Create `.env.example` template
- Load credentials from `process.env`
- Add validation and error messages
- Update documentation

### Option 2: Interactive CLI Prompts
**Pros:**
- No file editing required
- Can validate credentials in real-time
- Better user experience
- Can save to `.env` automatically

**Implementation:**
- Use `inquirer` or similar for prompts
- Validate format and test credentials
- Generate `.env` file automatically
- Provide clear setup instructions

### Option 3: Configuration File
**Pros:**
- Structured configuration
- Can include additional settings
- Easy to template and share
- Clear separation of concerns

**Implementation:**
- Use JSON/YAML config file
- Add to `.gitignore`
- Provide config template
- Load and validate on startup

## Recommended Approach: Hybrid Solution

Combine environment variables with interactive setup:

1. **Primary Method**: Environment variables from `.env` file
2. **Setup Helper**: Interactive CLI that generates `.env` file
3. **Fallback**: Command-line arguments for CI/automation
4. **Validation**: Check credentials and provide helpful errors

## Implementation Plan

### Phase 1: Environment Variables
- [ ] Add dotenv loading to `get-tokens.js`
- [ ] Create `.env.example` with template
- [ ] Add credential validation
- [ ] Update error messages

### Phase 2: Interactive Setup
- [ ] Create `setup.js` script for interactive credential entry
- [ ] Add credential testing/validation
- [ ] Generate `.env` file automatically
- [ ] Add to package.json scripts

### Phase 3: Enhanced UX
- [ ] Add command-line argument support
- [ ] Improve error messages and validation
- [ ] Add credential refresh workflow
- [ ] Update documentation

## File Structure

```
hubspot-intelligence-mcp/
├── .env.example              # Template with placeholder values
├── .env                      # Actual credentials (gitignored)
├── setup.js                  # Interactive credential setup
├── get-tokens.js             # Updated to use env vars
└── README.md                 # Updated setup instructions
```

## Security Best Practices

1. **Never commit credentials**: Add `.env` to `.gitignore`
2. **Use environment variables**: Standard approach for sensitive data
3. **Validate inputs**: Check format and test credentials
4. **Rotate regularly**: Make credential updates easy
5. **Minimal permissions**: Use least-privilege OAuth scopes
6. **Secure storage**: Consider credential managers for production

## User Experience Flow

### Current Flow (Poor UX)
1. User opens `get-tokens.js`
2. User manually edits CLIENT_ID and CLIENT_SECRET
3. User runs `node get-tokens.js`
4. Risk of committing credentials

### Improved Flow (Better UX)
1. User runs `npm run setup` (interactive credential entry)
2. Script validates and saves to `.env`
3. User runs `npm run get-tokens`
4. Credentials safely stored, never committed

## Success Metrics

- [ ] Zero hardcoded credentials in source files
- [ ] Setup process requires no code editing
- [ ] Clear error messages for invalid credentials
- [ ] Credentials validated before OAuth flow
- [ ] Documentation updated with new process
- [ ] `.env.example` provides clear template