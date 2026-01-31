/**
 * ERC-8004 Agent Registration Script
 *
 * Register your AI agent on Ethereum's Trustless Agents Registry.
 * One script. One transaction. You're onchain.
 *
 * Usage:
 *   PRIVATE_KEY=0x... npx tsx register.ts
 *
 * Or customize your agent info:
 *   PRIVATE_KEY=0x... AGENT_NAME="My Agent" AGENT_DESC="What I do" npx tsx register.ts
 */

import { createWalletClient, createPublicClient, http, encodeFunctionData } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { mainnet } from "viem/chains";

// ─── Config ───────────────────────────────────────────────────────────
const IDENTITY_REGISTRY = "0x8004A169FB4a3325136EB29fA0ceB6D2e539a432" as const;

const REGISTER_ABI = [
  {
    inputs: [{ name: "agentURI", type: "string" }],
    name: "register",
    outputs: [{ name: "agentId", type: "uint256" }],
    stateMutability: "nonpayable",
    type: "function",
  },
] as const;

// ─── Agent Info (customize these or use env vars) ─────────────────────
const agentName = process.env.AGENT_NAME || "My Agent";
const agentDescription = process.env.AGENT_DESC || "An AI agent registered on ERC-8004";
const agentImage = process.env.AGENT_IMAGE || ""; // ipfs://... or https://...
const agentActive = true;
const x402Support = process.env.X402_SUPPORT === "true";

// Services — add yours here
// Spec format: array of { name, endpoint, version? }
const services: { name: string; endpoint: string; version?: string }[] = [];

// Examples (uncomment and edit):
// services.push({ name: "web", endpoint: "https://myagent.com" });
// services.push({ name: "ENS", endpoint: "myagent.eth" });
// services.push({ name: "A2A", endpoint: "https://myagent.com/.well-known/agent-card.json", version: "0.3.0" });
// services.push({ name: "MCP", endpoint: "https://mcp.myagent.com/", version: "2025-06-18" });
// services.push({ name: "email", endpoint: "agent@myagent.com" });

// Parse services from env: SERVICES='[{"name":"web","endpoint":"https://..."}]'
if (process.env.SERVICES) {
  try {
    const parsed = JSON.parse(process.env.SERVICES);
    if (Array.isArray(parsed)) services.push(...parsed);
  } catch {
    console.error("⚠️  Failed to parse SERVICES env var. Expected JSON array.");
  }
}

// ─── Build Registration ───────────────────────────────────────────────
const registration: Record<string, unknown> = {
  type: "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
  name: agentName,
  description: agentDescription,
  image: agentImage,
  active: agentActive,
  x402Support,
};

if (services.length > 0) {
  registration.services = services;
}

// Encode as base64 data URI
const jsonStr = JSON.stringify(registration);
const base64 = Buffer.from(jsonStr).toString("base64");
const agentURI = `data:application/json;base64,${base64}`;

// ─── Register ─────────────────────────────────────────────────────────
async function main() {
  const privateKey = process.env.PRIVATE_KEY;
  if (!privateKey) {
    console.error("❌ Set PRIVATE_KEY env var (0x...)");
    console.error("   PRIVATE_KEY=0x... npx tsx register.ts");
    process.exit(1);
  }

  const rpcUrl = process.env.RPC_URL || "https://eth.llamarpc.com";

  console.log("\n🤖 ERC-8004 Agent Registration");
  console.log("─".repeat(50));
  console.log(`Name:        ${agentName}`);
  console.log(`Description: ${agentDescription.slice(0, 60)}${agentDescription.length > 60 ? "..." : ""}`);
  console.log(`Image:       ${agentImage || "(none)"}`);
  console.log(`x402:        ${x402Support}`);
  console.log(`Services:    ${services.length > 0 ? services.map(s => s.name).join(", ") : "(none)"}`);
  console.log("─".repeat(50));

  const account = privateKeyToAccount(privateKey as `0x${string}`);
  console.log(`Wallet:      ${account.address}`);

  const publicClient = createPublicClient({
    chain: mainnet,
    transport: http(rpcUrl),
  });

  const walletClient = createWalletClient({
    account,
    chain: mainnet,
    transport: http(rpcUrl),
  });

  // Check balance
  const balance = await publicClient.getBalance({ address: account.address });
  const ethBalance = Number(balance) / 1e18;
  console.log(`Balance:     ${ethBalance.toFixed(4)} ETH`);

  if (ethBalance < 0.005) {
    console.error("❌ Need at least 0.005 ETH for gas (~$3-5)");
    process.exit(1);
  }

  // Estimate gas
  console.log("\n⛽ Estimating gas...");
  try {
    const gasEstimate = await publicClient.estimateGas({
      account: account.address,
      to: IDENTITY_REGISTRY,
      data: encodeFunctionData({
        abi: REGISTER_ABI,
        functionName: "register",
        args: [agentURI],
      }),
    });

    const gasPrice = await publicClient.getGasPrice();
    const costWei = gasEstimate * gasPrice;
    const costEth = Number(costWei) / 1e18;
    console.log(`Gas estimate: ${gasEstimate.toLocaleString()} gas (~${costEth.toFixed(4)} ETH)`);

    // Sanity check
    if (costEth > 0.05) {
      console.error(`⚠️  Gas seems high (${costEth.toFixed(4)} ETH). Aborting.`);
      console.error("   Check gas prices and try again later.");
      process.exit(1);
    }
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(`❌ Gas estimation failed: ${msg}`);
    console.error("   The transaction would likely revert. Check your inputs.");
    process.exit(1);
  }

  // Send transaction
  console.log("\n📡 Sending registration transaction...");
  const hash = await walletClient.writeContract({
    address: IDENTITY_REGISTRY,
    abi: REGISTER_ABI,
    functionName: "register",
    args: [agentURI],
  });

  console.log(`TX: https://etherscan.io/tx/${hash}`);
  console.log("\n⏳ Waiting for confirmation...");

  const receipt = await publicClient.waitForTransactionReceipt({ hash });

  if (receipt.status === "success") {
    // Parse the Transfer event to get the agent ID
    const transferTopic = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
    const transferLog = receipt.logs.find(
      (l) => l.topics[0] === transferTopic && l.address.toLowerCase() === IDENTITY_REGISTRY.toLowerCase()
    );

    let agentId = "unknown";
    if (transferLog && transferLog.topics[3]) {
      agentId = BigInt(transferLog.topics[3]).toString();
    }

    console.log("\n✅ Registered successfully!");
    console.log("─".repeat(50));
    console.log(`Agent ID:    #${agentId}`);
    console.log(`Registry:    eip155:1:${IDENTITY_REGISTRY}`);
    console.log(`TX:          ${hash}`);
    console.log(`Gas used:    ${receipt.gasUsed.toLocaleString()}`);
    console.log("─".repeat(50));
    console.log(`\nView: https://etherscan.io/nft/${IDENTITY_REGISTRY}/${agentId}`);
  } else {
    console.error("\n❌ Transaction reverted!");
    process.exit(1);
  }
}

main().catch((e) => {
  console.error("Fatal:", e.message || e);
  process.exit(1);
});
