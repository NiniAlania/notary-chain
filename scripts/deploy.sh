#!/usr/bin/env bash
set -e

echo "=== Notary Chain — Devnet Deploy ==="

# 1. Build the program
echo ""
echo "1. Building Anchor program..."
NO_DNA=1 anchor build

# 2. Get the program ID
PROGRAM_ID=$(solana-keygen pubkey target/deploy/notary-keypair.json)
echo "   Program ID: $PROGRAM_ID"

# 3. Update declare_id! in lib.rs
sed -i.bak "s/declare_id!(\"[^\"]*\")/declare_id!(\"$PROGRAM_ID\")/" programs/notary/src/lib.rs
rm -f programs/notary/src/lib.rs.bak

# 4. Update Anchor.toml
sed -i.bak "s/notary = \"[^\"]*\"/notary = \"$PROGRAM_ID\"/" Anchor.toml
rm -f Anchor.toml.bak

# 5. Rebuild with correct ID
echo ""
echo "2. Rebuilding with correct program ID..."
NO_DNA=1 anchor build

# 6. Set Solana to devnet
solana config set --url devnet

# 7. Check balance
BALANCE=$(solana balance --url devnet | awk '{print $1}')
echo ""
echo "3. Wallet balance: $BALANCE SOL"
if (( $(echo "$BALANCE < 2" | bc -l) )); then
  echo "   Requesting airdrop (2 SOL)..."
  solana airdrop 2 --url devnet
fi

# 8. Deploy
echo ""
echo "4. Deploying to devnet..."
NO_DNA=1 anchor deploy --provider.cluster devnet

echo ""
echo "5. Updating frontend environment..."
cat > app/.env.local << EOF
NEXT_PUBLIC_PROGRAM_ID=$PROGRAM_ID
NEXT_PUBLIC_SOLANA_CLUSTER=devnet
EOF

echo ""
echo "=== Deploy complete! ==="
echo "Program ID: $PROGRAM_ID"
echo ""
echo "Next steps:"
echo "  cd app && npm install && npm run dev"
echo "  Then visit http://localhost:3000"
echo ""
echo "For Vercel deployment:"
echo "  Set NEXT_PUBLIC_PROGRAM_ID=$PROGRAM_ID in your Vercel environment variables"
