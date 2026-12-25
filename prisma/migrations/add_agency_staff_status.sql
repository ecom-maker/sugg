-- Agency-staff status lifecycle: add SUSPENDED / TERMINATED to AgencyUserStatus.
-- Idempotent. Run on the live project before the app deploy serves.
-- (ADD VALUE IF NOT EXISTS must run outside an explicit transaction block.)

ALTER TYPE "AgencyUserStatus" ADD VALUE IF NOT EXISTS 'SUSPENDED';
ALTER TYPE "AgencyUserStatus" ADD VALUE IF NOT EXISTS 'TERMINATED';
