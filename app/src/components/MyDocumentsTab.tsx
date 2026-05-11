"use client";

import { useState, useEffect, useCallback } from "react";
import { useAnchorWallet, useConnection } from "@solana/wallet-adapter-react";
import { AnchorProvider } from "@coral-xyz/anchor";
import {
  NotaryClient,
  hashToHex,
  formatTimestamp,
  DocumentRecord,
} from "@/lib/client";
import { StatusBadge } from "./StatusBadge";

export function MyDocumentsTab() {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();

  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [error, setError] = useState("");

  const fetchDocs = useCallback(async () => {
    if (!wallet) return;
    setLoading(true);
    setError("");
    try {
      const provider = new AnchorProvider(connection, wallet, { commitment: "confirmed" });
      const client = new NotaryClient(provider);
      const results = await client.getMyDocuments();
      // Sort newest first
      results.sort((a, b) => b.timestamp - a.timestamp);
      setDocs(results);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [wallet, connection]);

  useEffect(() => {
    fetchDocs();
  }, [fetchDocs]);

  async function handleRevoke(doc: DocumentRecord) {
    if (!wallet) return;
    setRevoking(doc.publicKey.toBase58());
    setError("");
    try {
      const provider = new AnchorProvider(connection, wallet, { commitment: "confirmed" });
      const client = new NotaryClient(provider);
      await client.revokeDocument(new Uint8Array(doc.documentHash));
      await fetchDocs();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRevoking(null);
    }
  }

  if (!wallet) {
    return (
      <div className="text-center py-16 text-gray-400">
        <p className="text-lg">Connect your wallet to view your documents.</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">My Documents</h2>
          <p className="text-gray-400 text-sm">Documents notarized by your wallet.</p>
        </div>
        <button
          onClick={fetchDocs}
          disabled={loading}
          className="px-3 py-1.5 rounded-lg border border-gray-700 text-gray-300 hover:bg-gray-800 text-sm transition-colors disabled:opacity-40"
        >
          {loading ? "Loading…" : "Refresh"}
        </button>
      </div>

      {error && (
        <div className="rounded-lg bg-red-900/30 border border-red-700 p-3 text-red-300 text-sm">
          {error}
        </div>
      )}

      {loading && docs.length === 0 && (
        <div className="text-center py-12 text-gray-500 animate-pulse">
          Fetching your documents from devnet…
        </div>
      )}

      {!loading && docs.length === 0 && (
        <div className="text-center py-12 border border-dashed border-gray-800 rounded-xl">
          <p className="text-gray-500">No documents notarized yet.</p>
          <p className="text-sm text-gray-600 mt-1">
            Use the Notarize tab to record your first document.
          </p>
        </div>
      )}

      <div className="space-y-3">
        {docs.map((doc) => {
          const hashHex = hashToHex(doc.documentHash);
          const isRevoking = revoking === doc.publicKey.toBase58();

          return (
            <div
              key={doc.publicKey.toBase58()}
              className={`rounded-xl border p-4 space-y-3 transition-colors ${
                doc.revoked ? "border-gray-800 bg-gray-900/30" : "border-gray-700 bg-gray-900/60"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className={`font-semibold truncate ${doc.revoked ? "text-gray-500" : "text-white"}`}>
                    {doc.title}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">{formatTimestamp(doc.timestamp)}</p>
                </div>
                <StatusBadge revoked={doc.revoked} />
              </div>

              <div className="bg-gray-950 rounded-lg p-2 space-y-0.5">
                <p className="text-xs text-gray-500 font-mono">SHA-256</p>
                <p className="text-xs font-mono text-gray-400 break-all">{hashHex}</p>
              </div>

              <div className="flex items-center justify-between gap-3 text-xs">
                <a
                  href={`https://explorer.solana.com/address/${doc.publicKey.toBase58()}?cluster=devnet`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-solana-purple hover:underline"
                >
                  View on Explorer →
                </a>
                {!doc.revoked && (
                  <button
                    onClick={() => handleRevoke(doc)}
                    disabled={!!revoking}
                    className="px-3 py-1 rounded-lg border border-red-800 text-red-400 hover:bg-red-900/30 disabled:opacity-40 transition-colors"
                  >
                    {isRevoking ? "Revoking…" : "Revoke"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
