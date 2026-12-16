# Onboarding welcome email: the website's backup render

**This is not the welcome email that is sent.** Since 15 December 2026, CiviCRM renders and sends every signup welcome itself (pauseai-civicrm: `CRM_PauseaiCore_SignupMail`, `CRM_PauseaiCore_WelcomeSend`). The code here is its backup: the CRM calls `POST /api/onboarding-email/v2` only when its `pauseai_welcome_render_local` setting is off, which is the rollback if the CRM's own render has to be switched off.

## Changing the copy

1. **Change the CRM first.** Chapters edit their own welcome in CiviCRM. PauseAI Global's shared welcome lives in pauseai-civicrm. A change made only here never reaches anyone.
2. **Then mirror it here**, so the backup still matches what the CRM sends: the shared copy in `copy.ts`, a chapter's own email in `chapterOverrides.ts`, the lines every email carries in `fixed.ts`.

The preview at `/onboarding-email-preview` shows this backup, not the live email.

The render's contract is `docs/onboarding-email-v2-contract.md`; how it fits the signup flow is in `docs/join-form-flow.md` ("Signup emails sent by").
