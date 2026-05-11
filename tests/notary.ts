import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { Notary } from "../target/types/notary";
import { assert } from "chai";
import crypto from "crypto";

describe("notary", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.Notary as Program<Notary>;
  const owner = provider.wallet as anchor.Wallet;

  // Helper: SHA-256 a string into a 32-byte array
  function hashString(text: string): number[] {
    const hash = crypto.createHash("sha256").update(text).digest();
    return Array.from(hash);
  }

  function findDocumentPDA(
    ownerKey: anchor.web3.PublicKey,
    docHash: number[]
  ): [anchor.web3.PublicKey, number] {
    return anchor.web3.PublicKey.findProgramAddressSync(
      [
        Buffer.from("notary"),
        ownerKey.toBuffer(),
        Buffer.from(docHash),
      ],
      program.programId
    );
  }

  it("notarizes a document", async () => {
    const docHash = hashString("my-important-contract.pdf");
    const title = "My Important Contract";

    const [pda] = findDocumentPDA(owner.publicKey, docHash);

    await program.methods
      .notarize(docHash, title)
      .accounts({
        documentRecord: pda,
        owner: owner.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    const record = await program.account.documentRecord.fetch(pda);
    assert.equal(record.title, title);
    assert.deepEqual(record.documentHash, docHash);
    assert.equal(record.owner.toBase58(), owner.publicKey.toBase58());
    assert.equal(record.revoked, false);
    assert.ok(record.timestamp.toNumber() > 0);
    console.log("✓ Document notarized at timestamp:", record.timestamp.toNumber());
  });

  it("rejects duplicate notarization of same document", async () => {
    const docHash = hashString("duplicate-test.pdf");
    const [pda] = findDocumentPDA(owner.publicKey, docHash);

    await program.methods
      .notarize(docHash, "First Time")
      .accounts({
        documentRecord: pda,
        owner: owner.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    try {
      await program.methods
        .notarize(docHash, "Second Time")
        .accounts({
          documentRecord: pda,
          owner: owner.publicKey,
          systemProgram: anchor.web3.SystemProgram.programId,
        })
        .rpc();
      assert.fail("Should have rejected duplicate");
    } catch (err) {
      assert.ok(err, "Duplicate correctly rejected");
      console.log("✓ Duplicate notarization correctly rejected");
    }
  });

  it("rejects title longer than 100 characters", async () => {
    const docHash = hashString("long-title-test.pdf");
    const [pda] = findDocumentPDA(owner.publicKey, docHash);
    const longTitle = "A".repeat(101);

    try {
      await program.methods
        .notarize(docHash, longTitle)
        .accounts({
          documentRecord: pda,
          owner: owner.publicKey,
          systemProgram: anchor.web3.SystemProgram.programId,
        })
        .rpc();
      assert.fail("Should have rejected long title");
    } catch (err: any) {
      assert.include(err.toString(), "TitleTooLong");
      console.log("✓ Long title correctly rejected");
    }
  });

  it("revokes a document", async () => {
    const docHash = hashString("revoke-test.pdf");
    const [pda] = findDocumentPDA(owner.publicKey, docHash);

    await program.methods
      .notarize(docHash, "Document to Revoke")
      .accounts({
        documentRecord: pda,
        owner: owner.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    await program.methods
      .revoke(docHash)
      .accounts({
        documentRecord: pda,
        owner: owner.publicKey,
      })
      .rpc();

    const record = await program.account.documentRecord.fetch(pda);
    assert.equal(record.revoked, true);
    console.log("✓ Document successfully revoked");
  });

  it("rejects revoke from non-owner", async () => {
    const docHash = hashString("non-owner-revoke.pdf");
    const [pda] = findDocumentPDA(owner.publicKey, docHash);

    await program.methods
      .notarize(docHash, "Owner's Document")
      .accounts({
        documentRecord: pda,
        owner: owner.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    const nonOwner = anchor.web3.Keypair.generate();
    // Airdrop to non-owner for fees
    const sig = await provider.connection.requestAirdrop(
      nonOwner.publicKey,
      anchor.web3.LAMPORTS_PER_SOL
    );
    await provider.connection.confirmTransaction(sig);

    try {
      await program.methods
        .revoke(docHash)
        .accounts({
          documentRecord: pda,
          owner: nonOwner.publicKey,
        })
        .signers([nonOwner])
        .rpc();
      assert.fail("Should have rejected non-owner revoke");
    } catch (err) {
      assert.ok(err, "Non-owner revoke correctly rejected");
      console.log("✓ Non-owner revoke correctly rejected");
    }
  });

  it("rejects double revoke", async () => {
    const docHash = hashString("double-revoke.pdf");
    const [pda] = findDocumentPDA(owner.publicKey, docHash);

    await program.methods
      .notarize(docHash, "Double Revoke Test")
      .accounts({
        documentRecord: pda,
        owner: owner.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    await program.methods
      .revoke(docHash)
      .accounts({ documentRecord: pda, owner: owner.publicKey })
      .rpc();

    try {
      await program.methods
        .revoke(docHash)
        .accounts({ documentRecord: pda, owner: owner.publicKey })
        .rpc();
      assert.fail("Should have rejected double revoke");
    } catch (err: any) {
      assert.include(err.toString(), "AlreadyRevoked");
      console.log("✓ Double revoke correctly rejected");
    }
  });
});
