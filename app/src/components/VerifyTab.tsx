"use client";

import { useState, useRef, ChangeEvent } from "react";
import { useConnection } from "@solana/wallet-adapter-react";
import { AnchorProvider, Wallet } from "@coral-xyz/anchor";
import { Keypair } from "@solana/web3.js";
import {
  NotaryClient,
  hashFile,
  hashToHex,
  formatTimestamp,
  DocumentRecord,
} from "@/lib/client";
import { StatusBadge } from "./StatusBadge";

type VerifyState = "idle" | "hashing" | "checking" | "found" | "not_found" | "error";

// Read-only provider (no signing needed for verification)
function makeReadonlyProvider(connection: ReturnType<typeof useConnection>["connection"]) {
  const dummy = Keypair.generate();
  const wallet: Wallet = {
    publicKey: dummy.publicKey,
    signTransaction: async (tx) => tx,
    signAllTransactions: async (txs) => txs,
    payer: dummy,
  };
  return new AnchorProvider(connection, wallet, { commitment: "confirmed" });
}

export function VerifyTab() {
  const { connection } = useConnection();

  const [file, setFile] = useState<File | null>(null);
  const [hash, setHash] = useState<Uint8Array | null>(null);
  const [state, setState] = useState<VerifyState>("idle");
  const [record, setRecord] = useState<DocumentRecord | null>(null);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setHash(null);
    setRecord(null);
    setState("hashing");
    setError("");
    try {
      const h = await hashFile(f);
      setHash(h);
      setState("idle");
    } catch {
      setError("Could not read file.");
      setState("error");
    }
  }

  async function handleVerify() {
    if (!hash) return;
    setState("checking");
    setError("");
    try {
      const provider = makeReadonlyProvider(connection);
      const client = new NotaryClient(provider);
      const result = await client.verifyDocument(hash);
      if (result) {
        setRecord(result);
        setState("found");
      } else {
        setState("not_found");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
      setState("error");
    }
  }

  function reset() {
    setFile(null);
    setHash(null);
    setState("idle");
    setRecord(null);
    setError("");
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <div className="max-w-lg mx-auto space-y-5">
      <div>
        <h2 className="text-xl font-bold mb-1">Verify a Document</h2>
        <p className="text-gray-400 text-sm">
          Upload any file to check if it has been notarized on-chain. No wallet needed.
        </p>
      </div>

      {/* File selector */}
      <div
        onClick={() => fileRef.current?.click()}
        className="border-2 border-dashed border-gray-700 hover:border-solana-green rounded-xl p-8 text-center cursor-pointer transition-colors group"
      >
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={handleFileChange}
        />
        {file ? (
          <div className="space-y-1">
            <p className="font-semibold text-white">{file.name}</p>
            <p className="text-sm text-gray-400">{(file.size / 1024).toFixed(1)} KB</p>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="text-3xl group-hover:scale-110 transition-transform">🔍</div>
            <p className="text-gray-400 text-sm">Click to select a file to verify</p>
          </div>
        )}
      </div>

      {/* Hash */}
      {state === "hashing" && (
        <p className="text-gray-400 text-sm animate-pulse">Computing hash…</p>
      )}
      {hash && (
        <div className="bg-gray-900 rounded-lg p-3 space-y-1">
          <p className="text-xs text-gray-400 font-mono">SHA-256 Fingerprint</p>
          <p className="text-xs font-mono text-solana-green break-all">{hashToHex(hash)}</p>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="rounded-lg bg-red-900/30 border border-red-700 p-3 text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* Verify button */}
      {hash && state !== "found" && state !== "not_found" && (
        <button
          onClick={handleVerify}
          disabled={state === "checking"}
          className="w-full py-3 rounded-lg bg-solana-green hover:bg-green-400 disabled:opacity-40 disabled:cursor-not-allowed text-gray-950 font-semibold transition-colors"
        >
          {state === "checking" ? "Checking blockchain…" : "Verify on Solana"}
        </button>
      )}

      {/* Result: FOUND */}
      {state === "found" && record && (
        <div className="rounded-xl border border-green-700 bg-green-900/20 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-green-300 font-bold text-lg">NOTARIZED</h3>
            <StatusBadge revoked={record.revoked} />
          </div>
          <dl className="space-y-2 text-sm">
            <div>
              <dt className="text-gray-400 text-xs">Title</dt>
              <dd className="text-white font-medium">{record.title}</dd>
            </div>
            <div>
              <dt className="text-gray-400 text-xs">Notarized by</dt>
              <dd className="font-mono text-xs text-gray-300 break-all">{record.owner.toBase58()}</dd>
            </div>
            <div>
              <dt className="text-gray-400 text-xs">Timestamp</dt>
              <dd className="text-white">{formatTimestamp(record.timestamp)}</dd>
            </div>
            <div>
              <dt className="text-gray-400 text-xs">Record account</dt>
              <dd className="font-mono text-xs text-gray-300 break-all">{record.publicKey.toBase58()}</dd>
            </div>
          </dl>
          <a
            href={`https://explorer.solana.com/address/${record.publicKey.toBase58()}?cluster=devnet`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block text-xs text-solana-purple hover:underline"
          >
            View on Solana Explorer →
          </a>
          <button onClick={reset} className="block w-full text-sm text-gray-400 hover:text-white transition-colors">
            Verify another file
          </button>
        </div>
      )}

      {/* Result: NOT FOUND */}
      {state === "not_found" && (
        <div className="rounded-xl border border-red-800 bg-red-900/20 p-5 text-center space-y-3">
          <p className="text-red-300 font-bold text-lg">NOT FOUND</p>
          <p className="text-gray-400 text-sm">
            No notarization record exists for this document on Solana devnet.
          </p>
          <button onClick={reset} className="text-sm text-gray-400 hover:text-white transition-colors">
            Try another file
          </button>
        </div>
      )}
    </div>
  );
}
