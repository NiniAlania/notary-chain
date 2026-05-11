"use client";

import { useState } from "react";
import { Header } from "@/components/Header";
import { NotarizeTab } from "@/components/NotarizeTab";
import { VerifyTab } from "@/components/VerifyTab";
import { MyDocumentsTab } from "@/components/MyDocumentsTab";

type Tab = "notarize" | "verify" | "my-documents";

const TABS: { id: Tab; label: string }[] = [
  { id: "notarize", label: "Notarize" },
  { id: "verify", label: "Verify" },
  { id: "my-documents", label: "My Documents" },
];

export default function Home() {
  const [tab, setTab] = useState<Tab>("notarize");

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="flex-1 max-w-5xl mx-auto w-full px-4 py-8">
        {/* Hero */}
        <div className="text-center mb-10 space-y-2">
          <h2 className="text-3xl font-bold">
            Document Notarization on{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-solana-purple to-solana-green">
              Solana
            </span>
          </h2>
          <p className="text-gray-400 max-w-xl mx-auto">
            Prove that a document existed at a specific point in time — from anywhere in the country,
            without visiting a notary office. Immutable, transparent, and instant.
          </p>
        </div>

        {/* Stats strip */}
        <div className="grid grid-cols-3 gap-4 mb-8 text-center">
          {[
            { label: "Cost per notarization", value: "~0.002 SOL" },
            { label: "Confirmation time", value: "~1 second" },
            { label: "Network", value: "Solana Devnet" },
          ].map((s) => (
            <div key={s.label} className="bg-gray-900 rounded-xl p-4 border border-gray-800">
              <p className="text-lg font-bold text-solana-green">{s.value}</p>
              <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-gray-900 p-1 rounded-xl mb-6 border border-gray-800">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${
                tab === t.id
                  ? "bg-solana-purple text-white shadow"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div>
          {tab === "notarize" && <NotarizeTab />}
          {tab === "verify" && <VerifyTab />}
          {tab === "my-documents" && <MyDocumentsTab />}
        </div>
      </main>

      <footer className="border-t border-gray-900 text-center py-6 text-xs text-gray-600">
        Built on Solana Devnet · Documents are hashed locally · No files leave your device
      </footer>
    </div>
  );
}
