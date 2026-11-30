# SpendTrack AI V1 Calculator and Attachment Recovery Report

## Calculator integration

`calculatorStorage.ts` now provides portable export/import helpers. Scenarios are decrypted only with the user-supplied calculator passphrase, placed inside the independently encrypted backup, then re-encrypted using the target device's calculator repository during restore. Passphrases and keys are never exported. Duplicate scenario IDs are skipped.

The Vault backup UI includes an optional calculator passphrase and reports scenarios in the manifest. A dedicated Chromium calculator scenario browser test passes with synthetic data; WebKit coverage is still pending.

## Attachment integration

`AttachmentStorage` now provides portable export/import helpers. Files are decrypted only in memory, packaged inside the independently encrypted backup, and re-encrypted with the target device key on restore. A 50 MB aggregate portable-backup limit is enforced.

Attachment catalog UI, encrypted filenames, OPFS/IndexedDB fallback recovery, hash verification, and interruption/quota browser tests remain incomplete. Documents and receipts therefore remain disabled. Portable attachment code is preserved but backup execution explicitly excludes attachments for V1.
