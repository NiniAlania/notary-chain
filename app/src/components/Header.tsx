"use client";

import { useEffect, useState } from "react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";

export function Header() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <header className="border-b border-gray-800 bg-gray-950/80 backdrop-blur sticky top-0 z-10">
      <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-solana-purple to-solana-green flex items-center justify-center text-sm font-bold">
            N
          </div>
          <div>
            <h1 className="text-lg font-bold leading-none">Notary Chain</h1>
            <p className="text-xs text-gray-400 leading-none mt-0.5">Devnet</p>
          </div>
        </div>
        {mounted && <WalletMultiButton />}
      </div>
    </header>
  );
}
