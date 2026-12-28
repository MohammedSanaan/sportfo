# Open decisions

What the app does until someone decides, and who has to. The first ten come from section 17 of the requirements.

| Decision | What the app does now | Who decides |
|---|---|---|
| Guardian and consent policy | Under 18 counts as a junior. A verified guardian must agree to each use separately. Profiles are private by default | Product, Legal, Safeguarding |
| Sign-in and identity provider | Supabase Auth with a one-time code by SMS | Architecture, Security |
| Capacitor or plain WebView | Capacitor 9 | Engineering |
| Supported systems and browsers | Android 8 and iOS 16 or newer in the app; intended for the latest two versions of the main browsers | Product, Engineering |
| Verification rules, reviewers and speed | A reviewer compares one claim with evidence. A request is marked overdue after 3 days (a setting) | Operations, Product |
| Moderation, appeals and complaints | Listings are reviewed before publishing. Members report and appeal. Urgent reports are overdue after 24 hours (a setting) | Product, Operations |
| Fees and payment | Accounts are free. Listing fees are shown but not collected until a Razorpay link is set | Business, Product |
| Recovery and availability targets | None agreed. The requirements suggest 99.5% a month | Engineering, Operations |
| Final phase 1 scope | Every module can be reached. Settings has a switch for each | Product, stakeholders |
| Talent assessment rules | Only people given the assessor role assess, against stated criteria. Juniors need a guardian's consent for scouting | Product, Sports governance |

## Also needed before launch

| Decision | What the app does now | Who decides |
|---|---|---|
| **Upgrade Next.js** | 16.3.1 has published critical vulnerabilities, some in image optimisation. `npm audit` suggests 16.5.3. Upgrade and test before going live | Engineering |
| Privacy, terms and safeguarding text | Clear drafts, marked as drafts. Company name, address, officers, governing law and response times are blank | Legal, Safeguarding |
| How long data is kept | Nothing is removed on a schedule. Deletion requests go to support | Legal, Product |
| Matching payments to records | A payment link can't tell the app who paid. Staff would match payments by hand; automatic confirmation needs the Razorpay API and its webhook | Business, Engineering |
| Phone notifications | The app can register phones and messages queue up. Sending needs Firebase and Apple keys and a scheduled sender, which isn't built | Engineering |
| App identity | `com.sportfo.app`. It can't change after the first store upload | Product |
| Store accounts and signing keys | None set up here | Business, Engineering |
| Second factor for staff | Not required | Security |
| Virus scanning of uploads | Type and size checks only | Security |
| Error alerts and monitoring | Structured logs only | Engineering, Operations |
| Translations | Newer areas are in English only | Product |
| AI provider and children's data | What people type to Coach goes to the chosen AI provider. No junior-specific limit was reviewed as part of this work | Legal, Safeguarding |
