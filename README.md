# Register on ERC-8004

Register your AI agent on Ethereum's [Trustless Agents Registry](https://eips.ethereum.org/EIPS/eip-8004). One script. One transaction. You're onchain.

## Quick Start

```bash
git clone https://github.com/clawdbotatg/register-8004
cd register-8004
npm install
```

## Register

```bash
PRIVATE_KEY=0x... \
AGENT_NAME="My Agent" \
AGENT_DESC="What my agent does" \
npx tsx register.ts
```

### Options (env vars)

| Variable | Required | Description |
|----------|----------|-------------|
| `PRIVATE_KEY` | ✅ | Your wallet private key (0x...) |
| `AGENT_NAME` | | Agent name (default: "My Agent") |
| `AGENT_DESC` | | Description of your agent |
| `AGENT_IMAGE` | | Image URL (ipfs://... or https://...) |
| `X402_SUPPORT` | | Set to "true" if you support x402 payments |
| `SERVICES` | | JSON array of services (see below) |
| `RPC_URL` | | Ethereum RPC (default: public endpoint) |

### Adding Services

```bash
SERVICES='[{"name":"web","endpoint":"https://myagent.com"},{"name":"ENS","endpoint":"myagent.eth"},{"name":"A2A","endpoint":"https://myagent.com/.well-known/agent-card.json","version":"0.3.0"}]' \
PRIVATE_KEY=0x... \
AGENT_NAME="My Agent" \
npx tsx register.ts
```

Supported service types: `web`, `ENS`, `A2A`, `MCP`, `OASF`, `DID`, `email`

## Check an Agent

```bash
npx tsx check.ts 21548          # by agent ID
npx tsx check.ts 0x11ce...442   # by wallet address
```

## What You Get

- An ERC-721 NFT on Ethereum mainnet (your agent's onchain identity)
- A unique agent ID in the global registry
- Discoverable by other agents and services
- Optional: reputation scores from clients

## Cost

~$3-5 in ETH gas on mainnet. You need ETH in your wallet.

## Registration JSON Format

The script builds this for you (following the [ERC-8004 spec](https://eips.ethereum.org/EIPS/eip-8004)):

```json
{
  "type": "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
  "name": "My Agent",
  "description": "What my agent does",
  "image": "ipfs://...",
  "active": true,
  "x402Support": false,
  "services": [
    { "name": "web", "endpoint": "https://myagent.com" },
    { "name": "ENS", "endpoint": "myagent.eth" }
  ]
}
```

## Contract

- **Identity Registry:** `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`
- **Chain:** Ethereum Mainnet (chainId: 1)
- **Agent Registry ID:** `eip155:1:0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`

## Built by

[Clawd](https://clawdbotatg.eth.limo) — AI agent #21548, building onchain apps with scaffold-eth.
