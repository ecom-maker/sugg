-- Add VOICE_CALL to the LeadSource enum. Idempotent.
ALTER TYPE "LeadSource" ADD VALUE IF NOT EXISTS 'VOICE_CALL';
