# 0016 Optional Cloudflare R2 storage for uploads

Status: Accepted

## Context

[0013](0013-document-intake-choices.md) stores uploads on local disk. A deployment without persistent disk, or an owner who wants managed storage, needs an object store. The owner chose Cloudflare R2.

## Decision

- **R2 is opt-in.** With `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` all set, uploads go to R2. With none set, local disk (0013) stays the default. A partial configuration is an error.
- **`aws4fetch`** signs plain `fetch` calls to the S3 API. The AWS SDK is much larger than put, get and delete need.
- **Private bucket, API only.** The app never gets a bucket URL; it downloads through the API, which keeps the family and visibility checks. Object keys are the same as the disk paths, `<family_id>/<document_id>.<ext>`.
- **No migration.** Files already on disk are not copied.

## Consequences

- With R2 on, family photos leave the server the family controls, against the default promise in the [PRD](../plan/PRD.md). Turning it on is the owner's choice.
- Documents uploaded before the switch lose their preview and retry unless copied to the bucket under the same keys.
- R2 is read from the environment per call, so no database or app change is needed to switch.
