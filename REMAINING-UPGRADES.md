# Additional staged updates
- Owner-only exact customer/payment/support record search, using field projections and bounded inputs.
- Owner-only 24-hour staff audit activity counts and read-only risk indicators. Counts are not a fraud determination and do not block payments.
- Customer-owned completed wallet deposit receipts; print/save PDF through the browser. Purchase invoices are not included.
- Existing global logout remains the only session revocation mechanism.
- No production deployment, no new AI, no database migration, no payment changes.

Still not implemented: passkeys, push delivery, full localization/personalized dashboard, scheduled announcements, per-device session revocation, automated fraud detection, database recovery UI, isolated staging backend and automatic rollback. These need additional design and integration testing. Existing daily backup workflow requires configured secrets and verified restore. Full CI and authenticated staging tests must pass before merging.
 
Additional opt-in controls staged:
- EMERGENCY_MONEY_LOCKDOWN=true pauses specified outgoing and administrative wallet/order money mutations, while leaving incoming webhook verification and read endpoints available. This is not a complete site lockdown and does not cancel requests already in flight. Requires a Render environment update and restart; no production setting changed. Status is shown in owner operations metrics.
- ADMIN_LOGIN_ALERTS=true sends an account-owner warning after five failed password attempts in the existing login window, when SMTP is configured; process-local cooldown limits one alert per admin per hour. It does not identify new devices or detect all suspicious logins. Do not enable before validating mail delivery and rate limiting.
- Unit test cases added for both.

Scheduled popup announcements staged: optional start and end dates stored in UTC, evaluated by the public settings endpoint. No background job or broadcast is sent. Existing announcements without dates behave as before. Fixed stale UI test references after previous admin navigation, catalogue and standalone support updates; kept behavioral popup and checkout assertions. Dependency audit runs even when a preceding test fails. Production deployment blocked until checks pass. No new AI features.