# Additional staged updates
- Owner-only exact customer/payment/support record search, using field projections and bounded inputs.
- Owner-only 24-hour staff audit activity counts and read-only risk indicators. Counts are not a fraud determination and do not block payments.
- Customer-owned completed wallet deposit receipts; print/save PDF through the browser. Purchase invoices are not included.
- Existing global logout remains the only session revocation mechanism.
- No production deployment, no new AI, no database migration, no payment changes.

Still not implemented: passkeys, push delivery, full localization/personalized dashboard, scheduled announcements, automatic suspicious login alerts, per-device session revocation, automated fraud detection, full emergency lockdown, database recovery UI, isolated staging backend and automatic rollback. These need additional design and integration testing. Existing daily backup workflow requires configured secrets and verified restore. Full CI and authenticated staging tests must pass before merging.