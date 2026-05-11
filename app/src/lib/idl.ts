// Auto-generated from target/idl/notary.json after `anchor build`
export const IDL = {
  address: process.env.NEXT_PUBLIC_PROGRAM_ID ?? "CFZHAnNA4DD8b2YV4usVHDN3osbg3WWZrhH9uJAiDDKi",
  metadata: {
    name: "notary",
    version: "0.1.0",
    spec: "0.1.0",
    description: "Blockchain Notary — on-chain document timestamping",
  },
  instructions: [
    {
      name: "notarize",
      discriminator: [233, 94, 53, 238, 66, 110, 74, 50],
      accounts: [
        {
          name: "document_record",
          writable: true,
          pda: {
            seeds: [
              { kind: "const", value: [110, 111, 116, 97, 114, 121] },
              { kind: "account", path: "owner" },
              { kind: "arg", path: "document_hash" },
            ],
          },
        },
        { name: "owner", writable: true, signer: true },
        { name: "system_program", address: "11111111111111111111111111111111" },
      ],
      args: [
        { name: "document_hash", type: { array: ["u8", 32] } },
        { name: "title", type: "string" },
      ],
    },
    {
      name: "revoke",
      discriminator: [170, 23, 31, 34, 133, 173, 93, 242],
      accounts: [
        {
          name: "document_record",
          writable: true,
          pda: {
            seeds: [
              { kind: "const", value: [110, 111, 116, 97, 114, 121] },
              { kind: "account", path: "owner" },
              { kind: "arg", path: "_document_hash" },
            ],
          },
        },
        { name: "owner", signer: true, relations: ["document_record"] },
      ],
      args: [{ name: "_document_hash", type: { array: ["u8", 32] } }],
    },
  ],
  accounts: [
    {
      name: "DocumentRecord",
      discriminator: [13, 153, 55, 14, 109, 39, 136, 125],
    },
  ],
  events: [],
  errors: [
    { code: 6000, name: "TitleTooLong", msg: "Document title must be 100 characters or fewer" },
    { code: 6001, name: "Unauthorized", msg: "Only the document owner can perform this action" },
    { code: 6002, name: "AlreadyRevoked", msg: "This document record has already been revoked" },
  ],
  types: [
    {
      name: "DocumentRecord",
      type: {
        kind: "struct",
        fields: [
          { name: "owner", type: "pubkey" },
          { name: "document_hash", type: { array: ["u8", 32] } },
          { name: "title", type: "string" },
          { name: "timestamp", type: "i64" },
          { name: "revoked", type: "bool" },
          { name: "bump", type: "u8" },
        ],
      },
    },
  ],
} as const;

export type NotaryIDL = typeof IDL;
