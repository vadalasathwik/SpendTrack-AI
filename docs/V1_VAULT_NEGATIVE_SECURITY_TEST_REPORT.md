# SpendTrack AI V1 Vault Negative Security Test Report

## Passing negative checks

- Incorrect passphrase is rejected without revealing records.
- Manual lock clears the active record view and requires a later unlock.
- A second synthetic owner cannot list the first owner's UPI, QR, or bank records.
- Raw IndexedDB envelopes do not contain synthetic UPI IDs or account numbers in plaintext.
- New records require the passphrase-unlocked key manager and authenticated owner metadata.

## Coverage still required

- Ciphertext tampering and authenticated metadata tampering fixtures.
- Cross-account tests after logout/account switching in a long-lived browser session.
- OPFS attachment ownership and quota failures.
- Interrupted migration and duplicate source-fingerprint checks.
- Backup tamper, wrong-passphrase, and interrupted-restore checks.

## Conclusion

The enabled UPI/QR/bank paths meet the current synthetic negative-test gate. The remaining categories must stay disabled until their negative coverage is complete.
