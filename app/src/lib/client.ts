import { AnchorProvider, Program, BN, Idl } from "@coral-xyz/anchor";
import {
  PublicKey,
  SystemProgram,
  clusterApiUrl,
} from "@solana/web3.js";
import { IDL } from "./idl";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const DEVNET_ENDPOINT = clusterApiUrl("devnet");
export const PROGRAM_ID = new PublicKey(
  process.env.NEXT_PUBLIC_PROGRAM_ID ?? "CFZHAnNA4DD8b2YV4usVHDN3osbg3WWZrhH9uJAiDDKi"
);

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface DocumentRecord {
  publicKey: PublicKey;
  owner: PublicKey;
  documentHash: number[];
  title: string;
  timestamp: number;
  revoked: boolean;
  bump: number;
}

// ---------------------------------------------------------------------------
// PDA helpers
// ---------------------------------------------------------------------------

export function findDocumentPDA(
  ownerKey: PublicKey,
  documentHash: Uint8Array
): PublicKey {
  const [pda] = PublicKey.findProgramAddressSync(
    [Buffer.from("notary"), ownerKey.toBuffer(), Buffer.from(documentHash)],
    PROGRAM_ID
  );
  return pda;
}

// ---------------------------------------------------------------------------
// Hash a File client-side using SubtleCrypto (browser-native, no library)
// ---------------------------------------------------------------------------

export async function hashFile(file: File): Promise<Uint8Array> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  return new Uint8Array(hashBuffer);
}

export function hashToHex(hash: Uint8Array | number[]): string {
  return Array.from(hash)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function formatTimestamp(unixTs: number): string {
  return new Date(unixTs * 1000).toLocaleString();
}

// ---------------------------------------------------------------------------
// Notary client
// ---------------------------------------------------------------------------

export class NotaryClient {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private program: any;

  constructor(provider: AnchorProvider) {
    // Cast needed because the `as const` IDL is readonly but Program expects mutable
    this.program = new Program(IDL as unknown as Idl, provider);
  }

  // Send a built transaction manually, bypassing Anchor's event parser
  private async sendTx(tx: import("@solana/web3.js").Transaction): Promise<string> {
    const provider = this.program.provider as AnchorProvider;
    const { blockhash, lastValidBlockHeight } =
      await provider.connection.getLatestBlockhash("confirmed");
    tx.recentBlockhash = blockhash;
    tx.feePayer = provider.publicKey!;
    const signed = await provider.wallet.signTransaction(tx);
    const sig = await provider.connection.sendRawTransaction(signed.serialize());
    await provider.connection.confirmTransaction(
      { signature: sig, blockhash, lastValidBlockHeight },
      "confirmed"
    );
    return sig;
  }

  /** Notarize a document. Returns the transaction signature. */
  async notarizeDocument(
    documentHash: Uint8Array,
    title: string
  ): Promise<string> {
    const owner = this.program.provider.publicKey!;
    const pda = findDocumentPDA(owner, documentHash);

    const tx = await this.program.methods
      .notarize(Array.from(documentHash), title)
      .accounts({
        documentRecord: pda,
        owner,
        systemProgram: SystemProgram.programId,
      })
      .transaction();

    return this.sendTx(tx);
  }

  /** Revoke a previously notarized document. Returns tx signature. */
  async revokeDocument(documentHash: Uint8Array): Promise<string> {
    const owner = this.program.provider.publicKey!;
    const pda = findDocumentPDA(owner, documentHash);

    const tx = await this.program.methods
      .revoke(Array.from(documentHash))
      .accounts({
        documentRecord: pda,
        owner,
      })
      .transaction();

    return this.sendTx(tx);
  }

  /** Fetch a specific document record by owner + hash. Returns null if not found. */
  async findDocumentRecord(
    ownerKey: PublicKey,
    documentHash: Uint8Array
  ): Promise<DocumentRecord | null> {
    const pda = findDocumentPDA(ownerKey, documentHash);
    try {
      const raw = await this.program.account.documentRecord.fetch(pda);
      return {
        publicKey: pda,
        owner: raw.owner,
        documentHash: raw.documentHash,
        title: raw.title,
        timestamp: (raw.timestamp as BN).toNumber(),
        revoked: raw.revoked,
        bump: raw.bump,
      };
    } catch {
      return null;
    }
  }

  /**
   * Verify any document by its hash — checks all owners.
   * Uses getProgramAccounts with a memcmp filter on the hash bytes.
   */
  async verifyDocument(
    documentHash: Uint8Array
  ): Promise<DocumentRecord | null> {
    // DocumentRecord layout (after 8-byte discriminator):
    //   owner: Pubkey         (32 bytes, offset 8)
    //   document_hash: [u8;32] (32 bytes, offset 40)
    const accounts = await this.program.account.documentRecord.all([
      {
        memcmp: {
          offset: 40, // discriminator(8) + owner(32)
          bytes: Buffer.from(documentHash).toString("base64"),
          encoding: "base64",
        },
      },
    ]);

    if (accounts.length === 0) return null;

    const raw = accounts[0];
    return {
      publicKey: raw.publicKey,
      owner: raw.account.owner,
      documentHash: raw.account.documentHash,
      title: raw.account.title,
      timestamp: (raw.account.timestamp as BN).toNumber(),
      revoked: raw.account.revoked,
      bump: raw.account.bump,
    };
  }

  /** Fetch all documents notarized by the connected wallet. */
  async getMyDocuments(): Promise<DocumentRecord[]> {
    const owner = this.program.provider.publicKey!;

    // Filter by owner at offset 8 (right after discriminator)
    const accounts = await this.program.account.documentRecord.all([
      {
        memcmp: {
          offset: 8,
          bytes: owner.toBase58(),
        },
      },
    ]);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return accounts.map((a: any) => ({
      publicKey: a.publicKey,
      owner: a.account.owner,
      documentHash: a.account.documentHash,
      title: a.account.title,
      timestamp: (a.account.timestamp as BN).toNumber(),
      revoked: a.account.revoked,
      bump: a.account.bump,
    }));
  }
}
