# IB Connect backend (reserved)

This folder is intentionally separate from the public frontend. Firebase integration is not enabled in this starter package.

Planned backend responsibilities:
- Firebase Authentication and role provisioning (`customer`, `professional`, `founder_admin`).
- Firestore data model and strict security rules.
- Server-side founder-only approval, suspension, reinstatement and deletion workflows.
- Audit log for administrative actions.
- Professional analytics and enquiry processing.

Important: never put service-account credentials, private API keys or privileged admin logic in `frontend/`. Founder accounts must be provisioned through a trusted administrative process; there must be no public founder registration route.
