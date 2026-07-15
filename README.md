# churnzero-mcp

MCP server for the [ChurnZero](https://churnzero.com) REST API. Gives Claude Code read access to accounts, contacts, and churn scores.

## Setup

Requires Node.js.

```bash
git clone https://github.com/aaronwangj/churnzero-mcp.git ~/churnzero-mcp
cd ~/churnzero-mcp
npm ci
npm run build
```

Register with Claude Code (single quotes around the key matter - ChurnZero keys start with `1!` and the `!` breaks unquoted shell commands):

```bash
claude mcp add churnzero -s user \
  -e CHURNZERO_BASE_URL=https://yourcompany.us1app.churnzero.net \
  -e CHURNZERO_API_KEY='1!your-key-here' \
  -e CHURNZERO_USERNAME=key-owner-login@yourcompany.com \
  -- node ~/churnzero-mcp/build/index.js
```

- `CHURNZERO_BASE_URL`: your ChurnZero instance URL (no trailing slash)
- `CHURNZERO_API_KEY`: from ChurnZero Admin > API Keys. The real key starts with `1!` - the UI masks it, so the prefix is easy to drop when copying.
- `CHURNZERO_USERNAME`: the ChurnZero login email of the user who created the key. `api` does not work (returns 403).

Restart Claude Code and check `/mcp` shows churnzero as connected.

## Troubleshooting

- **401 api_key_invalid**: the `1!` prefix was dropped from the key
- **403**: `CHURNZERO_USERNAME` is not the key owner's login email
- **Server not listed in /mcp**: re-run `claude mcp add` (adding `mcpServers` to `~/.claude/settings.json` is ignored by Claude Code)
