use anchor_lang::prelude::*;

declare_id!("CFZHAnNA4DD8b2YV4usVHDN3osbg3WWZrhH9uJAiDDKi");

#[program]
pub mod notary {
    use super::*;

    /// Store a document's SHA-256 hash on-chain with a timestamp.
    /// The PDA is unique per (owner, document_hash) pair, so the same owner
    /// cannot notarize the same document twice.
    pub fn notarize(
        ctx: Context<Notarize>,
        document_hash: [u8; 32],
        title: String,
    ) -> Result<()> {
        require!(title.len() <= 100, NotaryError::TitleTooLong);

        let record = &mut ctx.accounts.document_record;
        record.owner = ctx.accounts.owner.key();
        record.document_hash = document_hash;
        record.title = title;
        record.timestamp = Clock::get()?.unix_timestamp;
        record.revoked = false;
        record.bump = ctx.bumps.document_record;

        Ok(())
    }

    /// Mark a previously notarized document as revoked.
    /// Only the original owner wallet can call this.
    pub fn revoke(ctx: Context<Revoke>, _document_hash: [u8; 32]) -> Result<()> {
        let record = &mut ctx.accounts.document_record;
        require!(!record.revoked, NotaryError::AlreadyRevoked);
        record.revoked = true;

        Ok(())
    }
}

// ---------------------------------------------------------------------------
// Account structs
// ---------------------------------------------------------------------------

#[derive(Accounts)]
#[instruction(document_hash: [u8; 32])]
pub struct Notarize<'info> {
    #[account(
        init,
        payer = owner,
        space = 8 + DocumentRecord::INIT_SPACE,
        seeds = [b"notary", owner.key().as_ref(), document_hash.as_ref()],
        bump
    )]
    pub document_record: Account<'info, DocumentRecord>,

    #[account(mut)]
    pub owner: Signer<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(document_hash: [u8; 32])]
pub struct Revoke<'info> {
    #[account(
        mut,
        seeds = [b"notary", owner.key().as_ref(), document_hash.as_ref()],
        bump = document_record.bump,
        has_one = owner @ NotaryError::Unauthorized,
    )]
    pub document_record: Account<'info, DocumentRecord>,

    pub owner: Signer<'info>,
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

#[account]
#[derive(InitSpace)]
pub struct DocumentRecord {
    pub owner: Pubkey,
    pub document_hash: [u8; 32],
    #[max_len(100)]
    pub title: String,
    pub timestamp: i64,
    pub revoked: bool,
    pub bump: u8,
}

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

#[error_code]
pub enum NotaryError {
    #[msg("Document title must be 100 characters or fewer")]
    TitleTooLong,
    #[msg("Only the document owner can perform this action")]
    Unauthorized,
    #[msg("This document record has already been revoked")]
    AlreadyRevoked,
}
