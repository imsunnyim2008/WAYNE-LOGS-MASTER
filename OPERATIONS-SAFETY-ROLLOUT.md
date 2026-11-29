# Operations safety rollout

This branch does not deploy to production or alter any customer record, balance, payment, inventory, or purchase setting.

## Implemented
- Existing encrypted vault workflow gains a daily 02:15 UTC schedule (03:15 WAT) and prevents concurrent backups. Existing 14-day artifact retention remains. Owner must confirm Actions secrets VAULT_MONGO_URI and VAULT_BACKUP_KEY, and verify a test archive and restoration in an isolated database. The existing cursor export is not a point-in-time snapshot; use Atlas snapshots for point-in-time recovery where supported.
- Hourly public website and database-readiness probes with bounded retries. GitHub Actions failure history is available; configure failure notifications. This is not continuous monitoring.
- Read-only payment review CLI: use a dedicated read-only database account via PAYMENT_REVIEW_MONGO_URI and a live Paystack key in a secure administrative environment. Run npm run payments:review from server. Inspects up to 25 oldest pending deposits older than 30 minutes. It does not credit balances, create orders, or write records. A report exit code 2 requests investigation. Never share the output publicly. Resolve confirmed deposits via the existing authenticated verification process; never blindly credit. Repeated runs inspect the same oldest records until resolved.
- CI adds read-only token permissions, concurrency and a 25-minute timeout. Existing simulated MongoDB checkout tests remain in the pull request job.

## Existing capabilities verified in source (not live-tested)
- Staff permissions and session invalidation on role changes.
- Store-open and purchases-enabled switches.
- Administrator two-factor authentication endpoints.
- Existing sales dashboard and referral endpoints.
- Render readiness health-check configuration.
- Existing manual encrypted backup workflow.

## Release gate and recovery
1. Require passing PR checks in GitHub branch protection. Configure Render auto-deploy to wait for CI if available; verify the actual service configuration. Do not assume the YAML blueprint controls a pre-existing service.
2. Review the PR and confirm a verified backup before merging.
3. Check Vercel deployment readiness and Render readiness; test authenticated admin and existing customer payment history without real purchases.
4. If a release is unhealthy, use the previously healthy deployment in the provider dashboard. Confirm database schema compatibility first. Do not restore a database snapshot just to revert code.
5. Automatic rollback is not enabled: production provider configuration, permissions, health thresholds and schema compatibility must be validated before enabling it.

## Remaining
Live monitoring alerts, verified backup restore, enforcement of admin MFA, finer permissions, automatic payment repair, automated rollback, and any further business features require separate implementation or configuration. No promotional, referral-reward, coupon, loyalty, or inventory-sales automation was added.
