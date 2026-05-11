"use client";

import { useState, useRef, ChangeEvent } from "react";
import { useAnchorWallet, useConnection } from "@solana/wallet-adapter-react";
import { AnchorProvider } from "@coral-xyz/anchor";
import { NotaryClient, hashFile, hashToHex } from "@/lib/client";

type Step = "idle" | "hashing" | "confirming" | "sending" | "done" | "error";

export function NotarizeTab() {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();

  const [file, setFile] = useState<File | null>(null);
  const [hash, setHash] = useState<Uint8Array | null>(null);
  const [title, setTitle] = useState("");
  const [step, setStep] = useState<Step>("idle");
  const [txSig, setTxSig] = useState("");
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setHash(null);
    setStep("hashing");
    setError("");
    try {
      const h = await hashFile(f);
      setHash(h);
      setStep("idle");
    } catch {
      setError("Failed to hash file.");
      setStep("error");
    }
  }

  async function handleNotarize() {
    if (!wallet || !hash || !title.trim()) return;
    setError("");
    setStep("sending");
    try {
      const provider = new AnchorProvider(connection, wallet, {
        commitment: "confirmed",
      });
      const client = new NotaryClient(provider);
      const sig = await client.notarizeDocument(hash, title.trim());
      setTxSig(sig);
      setStep("done");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg.includes("already in use") ? "This document was already notarized by your wallet." : msg);
      setStep("error");
    }
  }

  function reset() {
    setFile(null);
    setHash(null);
    setTitle("");
    setStep("idle");
    setTxSig("");
    setError("");
    if (fileRef.current) fileRef.current.value = "";
  }

  if (!wallet) {
    return (
      <div className="text-center py-16 text-gray-400">
        <p className="text-lg">Connect your wallet to notarize a document.</p>
      </div>
    );
  }

  if (step === "done") {
    return (
      <div className="max-w-lg mx-auto">
        <div className="rounded-xl border border-green-700 bg-green-900/20 p-6 text-center space-y-4">
          <div className="text-4xl">✓</div>
          <h2 className="text-xl font-bold text-green-300">Document Notarized</h2>
          <p className="text-gray-300 text-sm">
            <span className="font-semibold">{file?.name}</span> has been permanently recorded on the Solana blockchain.
          </p>
          <div className="bg-gray-900 rounded-lg p-3 text-left space-y-1 text-xs font-mono break-all">
            <p className="text-gray-400">SHA-256</p>
            <p className="text-green-300">{hash ? hashToHex(hash) : ""}</p>
          </div>
          <a
            href={`https://explorer.solana.com/tx/${txSig}?cluster=devnet`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block px-4 py-2 rounded-lg bg-solana-purple hover:bg-purple-700 text-white text-sm font-semibold transition-colors"
          >
            View on Solana Explorer
          </a>
          <button
            onClick={reset}
            className="block w-full mt-2 px-4 py-2 rounded-lg border border-gray-700 text-gray-300 hover:bg-gray-800 text-sm transition-colors"
          >
            Notarize Another Document
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto space-y-5">
      <div>
        <h2 className="text-xl font-bold mb-1">Notarize a Document</h2>
        <p className="text-gray-400 text-sm">
          Your file is hashed locally — only the fingerprint is stored on-chain. The original file never leaves your device.
        </p>
      </div>

      {/* File drop zone */}
      <div
        onClick={() => fileRef.current?.click()}
        className="border-2 border-dashed border-gray-700 hover:border-solana-purple rounded-xl p-8 text-center cursor-pointer transition-colors group"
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
            <div className="text-3xl group-hover:scale-110 transition-transform">📄</div>
            <p className="text-gray-400 text-sm">Click to select any file</p>
          </div>
        )}
      </div>

      {/* Hash display */}
      {step === "hashing" && (
        <p className="text-gray-400 text-sm animate-pulse">Computing SHA-256 hash…</p>
      )}
      {hash && (
        <div className="bg-gray-900 rounded-lg p-3 space-y-1">
          <p className="text-xs text-gray-400 font-mono">SHA-256 Fingerprint</p>
          <p className="text-xs font-mono text-solana-green break-all">{hashToHex(hash)}</p>
        </div>
      )}

      {/* Title input */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1.5">
          Document Title <span className="text-gray-500">(max 100 chars)</span>
        </label>
        <input
          type="text"
          maxLength={100}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Employment Contract — Acme Corp 2024"
          className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-600 focus:outline-none focus:border-solana-purple transition-colors"
        />
        <p className="text-xs text-gray-600 mt-1 text-right">{title.length}/100</p>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg bg-red-900/30 border border-red-700 p-3 text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* Submit */}
      <button
        onClick={handleNotarize}
        disabled={!hash || !title.trim() || step === "sending"}
        className="w-full py-3 rounded-lg bg-solana-purple hover:bg-purple-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold transition-colors"
      >
        {step === "sending" ? "Sending transaction…" : "Notarize on Solana"}
      </button>
    </div>
  );
}
