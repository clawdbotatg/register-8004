/**
 * Check an ERC-8004 agent registration.
 *
 * Usage:
 *   npx tsx check.ts 21548           # by agent ID
 *   npx tsx check.ts 0x11ce...442    # by wallet (finds their agent)
 */

import { createPublicClient, http, parseAbiItem } from "viem";
import { mainnet } from "viem/chains";

const IDENTITY_REGISTRY = "0x8004A169FB4a3325136EB29fA0ceB6D2e539a432" as const;

const ABI = [
  {
    inputs: [{ name: "tokenId", type: "uint256" }],
    name: "tokenURI",
    outputs: [{ name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "tokenId", type: "uint256" }],
    name: "ownerOf",
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "owner", type: "address" }],
    name: "balanceOf",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

function decodeAgentURI(uri: string): Record<string, unknown> | null {
  try {
    if (uri.startsWith("data:application/json;base64,")) {
      const b64 = uri.replace("data:application/json;base64,", "");
      return JSON.parse(Buffer.from(b64, "base64").toString());
    }
    if (uri.startsWith("ipfs://")) {
      return { _raw: uri, _note: "IPFS URI — fetch separately" };
    }
    if (uri.startsWith("https://")) {
      return { _raw: uri, _note: "HTTPS URI — fetch separately" };
    }
    return JSON.parse(uri);
  } catch {
    return null;
  }
}

async function main() {
  const arg = process.argv[2];
  if (!arg) {
    console.error("Usage: npx tsx check.ts <agentId | walletAddress>");
    process.exit(1);
  }

  const rpcUrl = process.env.RPC_URL || "https://eth.llamarpc.com";
  const client = createPublicClient({ chain: mainnet, transport: http(rpcUrl) });

  // If it looks like an address, check balance first
  if (arg.startsWith("0x") && arg.length === 42) {
    const balance = await client.readContract({
      address: IDENTITY_REGISTRY,
      abi: ABI,
      functionName: "balanceOf",
      args: [arg as `0x${string}`],
    });

    if (balance === 0n) {
      console.log(`\n❌ ${arg} has no ERC-8004 registrations.`);
      process.exit(0);
    }

    console.log(`\n${arg} has ${balance} registration(s).`);
    console.log("(Use agent ID to inspect a specific one)");
    process.exit(0);
  }

  // Look up by agent ID
  const agentId = BigInt(arg);
  console.log(`\n🔍 Agent #${agentId}`);
  console.log("─".repeat(50));

  try {
    const [owner, uri] = await Promise.all([
      client.readContract({
        address: IDENTITY_REGISTRY,
        abi: ABI,
        functionName: "ownerOf",
        args: [agentId],
      }),
      client.readContract({
        address: IDENTITY_REGISTRY,
        abi: ABI,
        functionName: "tokenURI",
        args: [agentId],
      }),
    ]);

    console.log(`Owner:   ${owner}`);

    if (!uri) {
      console.log("URI:     (empty — no metadata set)");
      return;
    }

    const metadata = decodeAgentURI(uri);
    if (metadata) {
      console.log(`Name:    ${metadata.name || "(unnamed)"}`);
      console.log(`Desc:    ${metadata.description || "(none)"}`);
      console.log(`Image:   ${metadata.image || "(none)"}`);
      console.log(`Active:  ${metadata.active}`);
      console.log(`x402:    ${metadata.x402Support ?? false}`);

      const services = metadata.services;
      if (Array.isArray(services) && services.length > 0) {
        console.log(`\nServices:`);
        for (const s of services as { name: string; endpoint: string; version?: string }[]) {
          console.log(`  ${s.name}: ${s.endpoint}${s.version ? ` (v${s.version})` : ""}`);
        }
      } else if (services && typeof services === "object") {
        console.log(`\nServices (non-standard format):`);
        console.log(`  ${JSON.stringify(services)}`);
      }
    } else {
      console.log(`URI:     ${uri.slice(0, 100)}...`);
    }

    console.log("─".repeat(50));
    console.log(`Registry: eip155:1:${IDENTITY_REGISTRY}`);
    console.log(`NFT:      https://etherscan.io/nft/${IDENTITY_REGISTRY}/${agentId}`);
  } catch {
    console.error(`❌ Agent #${agentId} does not exist.`);
    process.exit(1);
  }
}

main().catch((e) => {
  console.error("Fatal:", e.message || e);
  process.exit(1);
});
