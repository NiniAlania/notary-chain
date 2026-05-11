# Notary Chain

**Blockchain document notarization on Solana Devnet.**

Prove that a document existed at a specific moment in time — from anywhere, without visiting a notary office. The document's SHA-256 fingerprint is stored on-chain with a timestamp and your wallet address. The original file never leaves your device.

---

## Features

| Feature | Details |
|---|---|
| **Notarize** | Upload any file → hashed client-side → fingerprint stored on-chain |
| **Verify** | Anyone can upload a file and instantly check if it was notarized |
| **Revoke** | Document owner can mark a record as revoked (e.g. superseded) |
| **Dashboard** | View all your notarized documents with timestamps and status |
| **Cost** | ~0.002 SOL per notarization (rent for the PDA account) |
| **Speed** | ~1 second confirmation on Solana |

---

## Project Structure

```
notary-dapp/
├── programs/notary/src/lib.rs   # Anchor smart contract
├── tests/notary.ts              # Integration tests
├── app/                         # Next.js frontend
│   ├── src/app/                 # Next.js App Router pages
│   ├── src/components/          # UI components
│   └── src/lib/                 # Anchor client + utilities
├── scripts/deploy.sh            # One-click deploy script
└── Anchor.toml                  # Anchor workspace config
```

---

## Prerequisites

- [Rust](https://rustup.rs/) + Cargo
- [Solana CLI](https://docs.solana.com/cli/install-solana-cli-tools) `>= 1.18`
- [Anchor CLI](https://www.anchor-lang.com/docs/installation) `0.31.1`
- [Node.js](https://nodejs.org/) `>= 18`
- [Phantom Wallet](https://phantom.app/) browser extension (set to Devnet)

---

## Quick Start

### 1. Clone & install

```bash
git clone <your-repo>
cd notary-dapp

# Install workspace dependencies (for tests)
yarn install

# Install frontend dependencies
cd app && npm install && cd ..
```

### 2. Set up Solana wallet

```bash
# Generate a new keypair (skip if you already have one)
solana-keygen new --outfile ~/.config/solana/id.json

# Switch to devnet
solana config set --url devnet

# Airdrop devnet SOL for deployment fees
solana airdrop 2
```

### 3. Deploy to Devnet

```bash
chmod +x scripts/deploy.sh
./scripts/deploy.sh
```

This script will:
1. Build the Anchor program
2. Derive the program ID from the keypair
3. Patch `declare_id!` and `Anchor.toml` automatically
4. Deploy to devnet
5. Write `app/.env.local` with the program ID

### 4. Run the frontend locally

```bash
cd app
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 5. Run tests

```bash
# In the project root
NO_DNA=1 anchor test
```

---

## Deploy Frontend to Vercel

1. Push the `app/` directory to a GitHub repository (or the whole monorepo)
2. Import the project in [Vercel](https://vercel.com)
3. Set the **Root Directory** to `app`
4. Add environment variables:
   ```
   NEXT_PUBLIC_PROGRAM_ID=<your-program-id>
   NEXT_PUBLIC_SOLANA_CLUSTER=devnet
   ```
5. Deploy!

---

## On-chain Program Design

### Account: `DocumentRecord` (PDA)

| Field | Type | Description |
|---|---|---|
| `owner` | `Pubkey` | Wallet that notarized the document |
| `document_hash` | `[u8; 32]` | SHA-256 fingerprint |
| `title` | `String` (≤100 chars) | Human-readable label |
| `timestamp` | `i64` | Solana block time (Unix seconds) |
| `revoked` | `bool` | Whether the owner has revoked this record |
| `bump` | `u8` | PDA canonical bump |

**PDA seeds:** `["notary", owner_pubkey, document_hash]`

This seed structure means the same owner cannot notarize the same document twice — the PDA would collide. Different owners notarizing the same document each get their own PDA.

### Instructions

**`notarize(document_hash: [u8;32], title: String)`**
- Creates the `DocumentRecord` PDA
- Sets all fields; `timestamp` = Solana block time
- Emits a `DocumentNotarized` event

**`revoke(document_hash: [u8;32])`**
- Requires the signer to be `owner` (enforced via `has_one`)
- Sets `revoked = true`
- Emits a `DocumentRevoked` event

---

## How Verification Works

1. User uploads a file in the Verify tab
2. SHA-256 is computed **in the browser** using `SubtleCrypto` (no server involved)
3. The app queries the Solana RPC with a `getProgramAccounts` filter on the hash bytes at offset 40 of the `DocumentRecord` account
4. If a matching account is found, the notarization details are displayed

This works without knowing the owner — any notarized copy of the document is discoverable.

---

## Security Notes

- **Files never leave your device.** Only the 32-byte SHA-256 hash is sent to the blockchain.
- **Immutable timestamps.** Solana block time is set by the cluster and cannot be forged by the program caller.
- **Owner-only revocation.** The `has_one = owner` constraint in the Anchor program ensures only the original notarizing wallet can revoke.
- **No re-initialization.** The `init` constraint (not `init_if_needed`) prevents reinitialization attacks.
