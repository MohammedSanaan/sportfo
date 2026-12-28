# Requirements checklist

Each numbered requirement in the requirements document, and where it stands in the app.

**98 of 123 are done. 25 are partly done:** 11 concern the phone app, which can't be finished without a developer machine, store accounts and real devices. The other 14 are listed first below.

"Done" means it works in the app and has automated tests, a browser check, or both, on a local copy. Nothing here has run against the live database yet.

## What isn't finished

| Requirement | What's missing |
|---|---|
| PUB-02 Public directories | All open without an account except the athlete search, which needs sign-in. |
| PUB-03 Visibility | Pages show only Verified or Not verified, but anon can read the raw organisations.verification_status through the API |
| PUB-05 Responsive UI | No screen reader, real device or wrapper test |
| ID-06 Login/session | Signing out, session expiry and signing out everywhere work. Signing in with a real text message has to be checked on the live setup, because it cannot run locally. |
| ID-08 Recovery/duplicates | Member side only: requests go to staff. No automatic duplicate detection or merge. |
| VER-05 Audit | All decisions and page opens recorded. A member can still delete an evidence file from Documents after review. |
| JOB-04 Tracker | Fixed set of states; organisations cannot configure their own |
| EVT-05 Management | Waiting for the Razorpay link. Offline payments can be recorded and are audited. |
| TAL-05 Performance trends | Compares assessments within one rubric version, with a table alternative. Competition results are listed but not charted. |
| TAL-07 Video evidence | Links only, no direct upload. YouTube and Vimeo load on click; Drive opens in its own tab. Playback itself not verified: the test network blocks YouTube. |
| COM-03 Notifications | In-app works. Push is queued, but nothing sends the queue yet. "Mark all as read" was not clicked in the browser run. |
| ADM-01 Role/permission management | Grant/remove with reason and expiry; no self-change, last administrator protected. The permissions inside each role are fixed in code; no two-person approval. |
| ADM-02 Taxonomy | Sports, categories and disciplines are managed and reach every form and filter. Other lists, such as service types, are fixed in code. |
| ADM-08 Configuration | Policy values work. Only the community feed reads its feature switch, so only that switch is shown. Workflow states are fixed in code. |
| All phone app requirements | The Android and iOS projects are set up but have never been built or run on a device. Phone notifications also need Firebase and Apple keys, and a sender |

The document's general expectations are also only partly met: errors are logged but there is no monitoring or alerting, there are procedures but no agreed targets for backups and availability, there has been no load test, and the legal pages are drafts. `docs/OPEN_DECISIONS.md` lists who needs to decide what.

## Where we chose differently

The document suggests a Java/Spring Boot service behind the web app. We kept Next.js and Supabase, which already run registration and sign-in. `docs/ARCHITECTURE.md` gives the reasons, the costs and when to reconsider.


## Public site

| ID | Requirement | Status | Where | Checked by | Notes |
|---|---|---|---|---|---|
| PUB-01 | Landing page | Done | / | browser | Existing home page, with its links now going to real listings. |
| PUB-02 | Public directories | Partial | /people, /sports, /organisations, /jobs, /events, /opportunities, /services | browser, signed out | All open without an account except the athlete search, which needs sign-in. |
| PUB-03 | Visibility | Partial | get_public_member, search_public_people, is_public filters | pgTAP; browser, signed out | Pages show only Verified or Not verified, but anon can read the raw organisations.verification_status through the API |
| PUB-04 | Search/filter | Done | search_public_people, directory params | pgTAP, node tests | Filters not clicked through in a browser |
| PUB-05 | Responsive UI | Partial | Public pages at 1280 and 390 | Browser: no sideways scroll | No screen reader, real device or wrapper test |

## Identity

| ID | Requirement | Status | Where | Checked by | Notes |
|---|---|---|---|---|---|
| ID-01 | Role selection | Done | /register, /workspace/profile | browser | People can hold several roles on one account. |
| ID-02 | Adult registration | Done | /register/[role], /athlete/register | unit, browser | Existing registration forms, with drafts. Only the athlete form and profile links were opened in this round of testing. |
| ID-03 | Under-18 registration | Done | /claim/[token], /workspace/guardian; claim_provisional_record | pgTAP; browser |  |
| ID-04 | Assisted registration | Done | As SAFE-08 | pgTAP; browser |  |
| ID-05 | Activation and ID | Done | /workspace/profile | browser | SportFo ID shown and explained as "not proof"; ID issue itself is existing code. |
| ID-06 | Login/session | Partial | /auth, /workspace/settings | browser | Signing out, session expiry and signing out everywhere work. Signing in with a real text message has to be checked on the live setup, because it cannot run locally. |
| ID-07 | Role/context switch | Done | /workspace/settings; get_default_context | pgTAP, browser | The chosen area opens first after signing in. |
| ID-08 | Recovery/duplicates | Partial | /workspace/settings; get_my_sessions, create/cancel/resolve_account_request, export_my_data | pgTAP, browser (request, cancel, export, sign out everywhere) | Member side only: requests go to staff. No automatic duplicate detection or merge. |

## Member profile

| ID | Requirement | Status | Where | Checked by | Notes |
|---|---|---|---|---|---|
| MEM-01 | Profile | Done | /workspace/profile (links to the existing registration forms) | browser as athlete, junior; 390 px | Provider page only loaded, not exercised. Other registration types not opened in a browser. |
| MEM-02 | Sporting record | Done | /workspace/journey/new, /workspace/journey/[type]/[id]; sporting_records | pgTAP, browser create, edit, delete | Selecting a sport on an entry was not browser-tested. |
| MEM-03 | Journey | Done | /workspace/journey, /a/[slug] | pgTAP, browser | Entries a member makes public also show on their public profile, marked verified or self-reported. |
| MEM-04 | Achievements | Done | /workspace/journey/[type]/[id]; request_record_verification | pgTAP, browser: submit, moderator verifies in /admin/verification, owner sees Verified, edit drops it | Browser loop run on a sporting record; achievements covered by pgTAP. |
| MEM-05 | Goals and needs | Done | /workspace/goals; goals, support_needs, training_preferences | pgTAP, browser create | Sponsor-side reading of needs is pgTAP only. |
| MEM-06 | Completion | Done | /workspace/profile | node tests, browser | Says it measures what is filled in, not verification. |
| MEM-07 | Privacy/sharing | Done | /workspace/profile, /workspace/settings | pgTAP, browser | "Hide everything" is tested in the database only. |
| MEM-08 | Document vault | Done | /workspace/vault, /workspace/vault/[id]; share_document, revoke_document_share | pgTAP, node, browser: upload, reject zip, share to person and organisation, grantee opens, revoke, delete, no delete under review | Rename, camera capture, expiry date and organisation-side opening not browser-tested. |
| MEM-09 | Calendar | Done | /workspace/calendar | pgTAP, browser | Goals, events, trials, bookings and personal entries in one calendar. |

## Verification

| ID | Requirement | Status | Where | Checked by | Notes |
|---|---|---|---|---|---|
| VER-01 | Claims/evidence | Done | /workspace/verification, /new, /[id]; submit_claim | admin.test.sql, browser | Identity and qualification here; other claim types start in their own modules. Evidence comes from the member's documents. |
| VER-02 | Lifecycle | Done | respond_to_clarification, withdraw_verification, decide_verification, sweep_expired_verifications | admin.test.sql, browser | Expiry runs when a reviewer opens the queue, or on a schedule if pg_cron is installed. |
| VER-03 | Reviewer workflow | Done | /admin/verification, /[id]; assign_verification, verification_subject | admin.test.sql, browser | Evidence opens through 10 minute signed links. Reviewers can't decide their own requests. |
| VER-04 | Badge/status | Done | /workspace/verification | browser | Explains that a badge covers one claim only. |
| VER-05 | Audit | Partial | verification_events, audit log | admin.test.sql | All decisions and page opens recorded. A member can still delete an evidence file from Documents after review. |

## Safeguarding and consent

| ID | Requirement | Status | Where | Checked by | Notes |
|---|---|---|---|---|---|
| SAFE-01 | Guardian relationship | Done | /workspace/guardian; create_guardian_invite, redeem_guardian_code, submit_guardian_evidence | pgTAP; browser: invite, redeem, document, reviewer approval | Pending until a reviewer verifies |
| SAFE-02 | Multiple children | Done | /workspace/guardian, [linkId]; get_guardian_children, end_guardian_link | pgTAP; browser with one child |  |
| SAFE-03 | Purpose-specific consent | Done | grant_guardian_consent, consent_notices | pgTAP; browser | Notices exist in English only |
| SAFE-04 | Consent changes | Done | withdraw_guardian_consent | pgTAP; browser | Each module enforces its own purpose |
| SAFE-05 | Minor privacy | Done | Trigger on athlete_profiles, public athlete RPCs, request_dob_correction | pgTAP | Migration sets existing public minors to private. Date of birth correction not tried in the browser |
| SAFE-06 | Communications | Done | /workspace/messages; guardian consent | pgTAP, browser | A guardian agrees first and can read the conversation. |
| SAFE-07 | Media consent | Done | /workspace/guardian; media consent | pgTAP | Covers profile and feed photos. |
| SAFE-08 | Assisted/offline | Done | /workspace/institution/[orgSlug]/members/new; save_provisional_member | pgTAP; browser as coach |  |
| SAFE-09 | Safeguarding report | Done | Report buttons, /admin/reports | pgTAP, browser | Urgent safeguarding reports go to the top of the queue. |

## Institutions

| ID | Requirement | Status | Where | Checked by | Notes |
|---|---|---|---|---|---|
| INS-01 | Institution registration | Done | Same wizard, institution types | pgTAP; browser with type Club |  |
| INS-02 | Institution verification | Done | settings/verification; trigger organisation_verification_decided | pgTAP; browser for the organisation side | Decision made through the RPC, not the admin screen. Expiry is worked out when the page is read |
| INS-03 | Workspace | Done | /workspace/institution/[orgSlug]; get_institution_roster | pgTAP; browser |  |
| INS-04 | Bulk upload | Done | [orgSlug]/import, /template; find_roster_duplicates, import_roster | pgTAP, unit; browser: preview with errors, import | CSV only, no XLSX. Duplicates against an existing roster covered by pgTAP only |
| INS-05 | Provisional records | Done | /claim/[token]; get_claim_preview, claim_provisional_record | pgTAP; browser: adult, child, guardian, wrong date | No SMS or email is sent: the institution shares the link |
| INS-06 | Cohort access | Done | [orgSlug]/cohorts, /export, /codes; set_cohort_staff, export_roster, create_cohort_claim_codes | pgTAP; browser: owner downloads, coach has no export link | Archive and removing staff not clicked in the browser |
| INS-07 | Audit | Done | [orgSlug]/imports; member_imports, rollback_import, audit_events | pgTAP; browser: history, undo refused after a claim | A successful undo is covered by pgTAP only |

## Organisations

| ID | Requirement | Status | Where | Checked by | Notes |
|---|---|---|---|---|---|
| ORG-01 | Registration | Done | /workspace/organisations/new, [orgSlug]/settings/verification; create_organisation, submit_organisation_verification | pgTAP; browser: wizard with a document, clarification answered, verified |  |
| ORG-02 | Staff roles | Done | [orgSlug]/members, settings; invite_, change_, remove_organisation_member, respond_organisation_invitation, transfer_organisation_ownership | pgTAP; browser: invite, accept, role change, transfer, leave | Removing someone else is covered by pgTAP only |
| ORG-03 | Roster | Done | [orgSlug]/teams, teams/[teamId]; save_organisation_team, set_team_coach, invite_team_athlete, respond_team_invitation, get_team_roster | pgTAP; browser: team, coach, adult accepts, junior held until consent | Junior accepting after consent is covered by pgTAP only |
| ORG-04 | Talent workspace | Done | /workspace/organisations/[orgSlug]/talent/** | pgTAP, browser | Read-only until the organisation is verified. Organisations acting without a scout never see minors. |
| ORG-05 | Audit | Done | /workspace/organisations/[orgSlug]/activity | pgTAP, browser | Staff changes, listings, applications, registrations and support are all recorded with who and when. |

## Opportunities

| ID | Requirement | Status | Where | Checked by | Notes |
|---|---|---|---|---|---|
| OPP-01 | Create | Done | /workspace/organisations/[orgSlug]/opportunities/new, save_posting | pgTAP, unit, browser | 7 types, all fields |
| OPP-02 | Draft/review | Done | draft, preview tab, submit, recall: change_posting_status | pgTAP, browser (submit) |  |
| OPP-03 | Publish | Done | check_posting_complete, review_queue trigger | pgTAP, browser | Needs verified organisation and moderator approval |
| OPP-04 | Discovery | Done | /opportunities, search_postings | pgTAP, unit, browser (type) | "Fits my age and gender" covers eligibility; ?type=course works |
| OPP-05 | Lifecycle | Done | pause, resume, close, archive, duplicate; expiry derived from the deadline | pgTAP, browser (pause, resume) | A closed listing cannot reopen; duplicate it |
| OPP-06 | Matching/notifications | Done | posting_alerts, private.notify_matching_members | pgTAP, browser | In-app, opt-in; 2,000 per listing, 5 per member per day |

## Jobs and applications

| ID | Requirement | Status | Where | Checked by | Notes |
|---|---|---|---|---|---|
| JOB-01 | Job posting | Done | .../jobs/new | pgTAP, unit, browser | Minimum age defaults to 18, never below 14 |
| JOB-02 | Discovery | Done | /jobs | pgTAP (experience), browser (workplace) | JSON-LD JobPosting |
| JOB-03 | Apply | Done | /opportunities and /jobs/[slug]/apply, submit_application | pgTAP, browser | Nothing pre-ticked |
| JOB-04 | Tracker | Partial | /workspace/applications | pgTAP, browser | Fixed set of states; organisations cannot configure their own |
| JOB-05 | Recruiter workflow | Done | .../[postingId], .../applicants/[applicationId] | pgTAP, browser | Interview, notes, message link, audited CSV |
| JOB-06 | Sharing | Done | application_disclosures, document_shares | pgTAP, browser | Withdrawal, removal or loss of guardian consent revokes access |

## Events

| ID | Requirement | Status | Where | Checked by | Notes |
|---|---|---|---|---|---|
| EVT-01 | Create event | Done | /workspace/organisations/[orgSlug]/events/**; save_event, submit_event, cancel_event, complete_event | events.test.sql; browser: create, submit, delete draft | Approval was run through decide_review in SQL. Cancel, complete and edit after publishing are covered by pgTAP, not clicked |
| EVT-02 | Review/publish | Done | /events, /events/[slug]; search_events | events.test.sql, events.test.ts; browser | SportsEvent JSON-LD present; filters not each clicked |
| EVT-03 | Discovery | Done | /events/[slug]/register; register_for_event | events.test.sql; browser as adult and as guardian for a child | Test consent was inserted by SQL, not through the family page |
| EVT-04 | Registration | Done | [eventId]/registrations; decide_event_registrations | events.test.sql; browser: full category waitlists, overfill refused | Last place is guarded by row locks; not run with truly parallel connections. Promotion after a withdrawal is pgTAP only |
| EVT-05 | Management | Partial | /workspace/events/[registrationId] | pgTAP, browser | Waiting for the Razorpay link. Offline payments can be recorded and are audited. |
| EVT-06 | Results | Done | [eventId]/registrations, export; set_event_check_in, announce_to_event, export_event_registrants | events.test.sql, events.test.ts; browser | Announcements are in-app notifications |
| EVT-07 | Calendar | Done | [eventId]/results; save_event_results, publish_event_results, get_event_results | events.test.sql; browser: publish, correct, public page | Request-a-check form not submitted in a browser (pgTAP only) |

## Talent

| ID | Requirement | Status | Where | Checked by | Notes |
|---|---|---|---|---|---|
| TAL-01 | Scout search | Done | /workspace/talent; search_talent | pgTAP, browser | Purpose required and logged. Filters: sport, category, state, level, age band, availability, verified results. Sorts by date or name only. |
| TAL-02 | Profile review | Done | /workspace/talent/athletes/[userId]; get_talent_profile | pgTAP, browser | Each view is logged with its purpose; the athlete sees it at /workspace/talent/me/activity. |
| TAL-03 | Pipeline | Done | /workspace/talent/pipeline, /workspace/organisations/[orgSlug]/talent, /workspace/talent/invitations/[id]; move_talent_entry, invite_talent, respond_talent_invitation | pgTAP, unit, browser | Stage changes use a labelled dialog, not drag. Trials go to the calendar. |
| TAL-04 | Assessment | Done | /workspace/talent/assessments/[id]; save_talent_assessment, amend_talent_assessment | pgTAP, unit, browser | Limitations are mandatory. Submitted work is immutable; corrections are linked. |
| TAL-05 | Performance trends | Partial | /workspace/talent/me/assessments, pipeline entry | unit, browser | Compares assessments within one rubric version, with a table alternative. Competition results are listed but not charted. |
| TAL-06 | Development plan | Done | /workspace/talent/plans; create_talent_plan, review_talent_plan | pgTAP, browser | Athlete or guardian agrees first. Review dates go to the calendar. |
| TAL-07 | Video evidence | Partial | /workspace/talent/me/videos, /workspace/talent/videos/[id] | pgTAP, unit, browser | Links only, no direct upload. YouTube and Vimeo load on click; Drive opens in its own tab. Playback itself not verified: the test network blocks YouTube. |
| TAL-08 | Assessor governance | Done | /workspace/talent/access, /workspace/talent/rubrics; submit_talent_access, declare_talent_conflict, resolve_talent_conflict, resolve_talent_correction | pgTAP, browser | Approval grants a dated role, one year by default. Revocation removes it (pgTAP only). |
| TAL-09 | Minor protection | Done | /workspace/talent/me; consent triggers | pgTAP, browser | Needs scout_discovery consent. Athlete and guardian both answer. Withdrawing consent closed the entry and hid the profile. Videos need media consent. |
| TAL-10 | Explainability | Done | /workspace/talent/athletes/[userId] | browser | Verified, self-reported, assessments and recommendations are separate labelled sections. |

## Community

| ID | Requirement | Status | Where | Checked by | Notes |
|---|---|---|---|---|---|
| NET-01 | Feed | Done | /workspace/network, /posts/[id], /following; get_feed, set_follow | pgTAP, browser | Like, comment, follow, report and delete run in the browser. Unfollow, and paging past 20 posts, were not. |
| NET-02 | Create post | Done | /workspace/network/new; create_post | pgTAP, browser | Member post with photo and organisation post with link run in the browser. |
| NET-03 | Sports directory | Done | /sports, /sports/[slug] | node tests; browser |  |
| NET-04 | People directory | Done | /people, /people/[slug], /people/listing; save_member_listing, moderate_member_listing | pgTAP; browser: opt in, public page, follow | Opt-in, adults only. Moderator takedown is covered by pgTAP only |
| NET-05 | Organisation directory | Done | /organisations, /organisations/[slug] | Browser, signed out; follow |  |
| NET-06 | Moderation | Done | Report buttons, /admin/reports | pgTAP, browser |  |

## Services

| ID | Requirement | Status | Where | Checked by | Notes |
|---|---|---|---|---|---|
| SRV-01 | Listing | Done | /workspace/services/new, /[id]/edit, save_service_listing | services.test.sql, validation.test.ts, browser |  |
| SRV-02 | Credentials | Done | /workspace/services?tab=credentials, verification type service_credential | services.test.sql, browser | Badge names the one credential checked. Browser run approved it by SQL, not the admin page |
| SRV-03 | Lifecycle | Done | /workspace/services, review queue | services.test.sql, browser (draft to published) | Pause, reject, archive tested in SQL only |
| SRV-04 | Discovery | Done | /services, /services/[slug] | browser | Category, state and verified filters tried together; others not tried in the browser |
| SRV-05 | Enquiry/request | Done | request dialog, request_service | services.test.sql, browser (slot) | Clients reach requests from /services "Your requests" and notifications |
| SRV-06 | Request lifecycle | Done | /workspace/services/requests/[id] | services.test.sql, request-state.test.ts, browser to confirmed | Complete, dispute and close tested in SQL only; "start session" has no test |
| SRV-07 | Terms | Done | versioned terms, respond_service_terms | services.test.sql, browser | Payment panel shows; online payment not connected |
| SRV-08 | Minor safety | Done | guardian accepts and is the contact | services.test.sql | Not driven in the browser |
| SRV-09 | Feedback | Done | after completion, moderated | services.test.sql | Not driven in the browser |

## Sponsorship and support

| ID | Requirement | Status | Where | Checked by | Notes |
|---|---|---|---|---|---|
| SUP-01 | Support needs | Done | goals module, my_support_needs, apply dialog | services.test.sql, browser | A need can also be described while applying |
| SUP-02 | Support programme | Done | /workspace/organisations/[orgSlug]/support | services.test.sql, support.test.ts, browser | Verified organisations only, reviewed before publishing |
| SUP-03 | Matching | Done | /workspace/support, support_matches | services.test.sql, browser | Reasons listed. Order is match then deadline. Sport must equal the catalogue label exactly |
| SUP-04 | Lifecycle | Done | /workspace/support/applications/[id], commit_support, record_support | services.test.sql, support.test.ts, browser | Receipt required for spending. Money moves outside SportFo. Release and decline tested in SQL only |
| SUP-05 | Impact | Done | .../support/[programmeId]/impact, support_impact | services.test.sql, browser (hidden state) | Full report with five or more people tested in SQL only |

## Messages and notifications

| ID | Requirement | Status | Where | Checked by | Notes |
|---|---|---|---|---|---|
| COM-01 | Inbox | Done | /workspace/messages, /new, /[id], /files/[attachmentId]; get_inbox, get_messages, send_message | pgTAP, browser | Send, reply, retry after offline, delete and vault attachment run in the browser. Polls every 4 s (thread) and 20 s (inbox), not Realtime. |
| COM-02 | Permissions | Done | open_conversation, block_member, get_attachment_path; /workspace/messages/blocked | pgTAP, browser | Needs a live contact grant, shared organisation or guardian link. An outsider got 404 for an attachment. |
| COM-03 | Notifications | Partial | /workspace/notifications; register_push_device, push_outbox | pgTAP, browser | In-app works. Push is queued, but nothing sends the queue yet. "Mark all as read" was not clicked in the browser run. |
| COM-04 | Preferences | Done | /workspace/notifications/preferences | pgTAP, browser | Family and account notices stay on in the app. |
| COM-05 | Calendar | Done | /workspace/calendar/export | calendar.test.ts; browser: one entry and all | Not imported into a real calendar app. Export stops at the latest 1,000 entries |
| COM-06 | Deep links | Done | /workspace/notifications/[id], /workspace/messages/new | pgTAP, browser | Opening a notification reaches its page. An expired session goes to sign-in with the return path; signing in from there was not run. |

## Administration

| ID | Requirement | Status | Where | Checked by | Notes |
|---|---|---|---|---|---|
| ADM-01 | Role/permission management | Partial | /admin/roles; admin_set_role | admin.test.sql, browser | Grant/remove with reason and expiry; no self-change, last administrator protected. The permissions inside each role are fixed in code; no two-person approval. |
| ADM-02 | Taxonomy | Partial | /admin/taxonomy | unit, pgTAP, browser | Sports, categories and disciplines are managed and reach every form and filter. Other lists, such as service types, are fixed in code. |
| ADM-03 | Moderation | Done | /admin/review, /admin/reports, /[id]; decide_review, triage_report, resolve_report, set_organisation_status, set_member_suspension | admin.test.sql, browser | Takedown checked from a signed-out visitor. |
| ADM-04 | Verification queues | Done | /admin/verification with type filter | browser | All claim types share one queue. |
| ADM-05 | Support | Done | /admin/support, /[id]; support_find_member, start_support_session, support_session_details, end_support_session | admin.test.sql, browser | Also answers account requests; marking one completed does not itself delete or export data. |
| ADM-06 | Audit | Done | /admin/audit; admin_search_audit | admin.test.sql, browser |  |
| ADM-07 | Reporting | Done | /admin/dashboard, /admin/audit/export; staff_operations, admin_export_audit | admin.test.sql, format.test.ts, browser | CSV export of the audit log only, at most 5,000 rows, itself audited. |
| ADM-08 | Configuration | Partial | /admin/settings; admin_save_setting | admin.test.sql, browser | Policy values work. Only the community feed reads its feature switch, so only that switch is shown. Workflow states are fixed in code. |

## Mobile app

| ID | Requirement | Status | Where | Checked by | Notes |
|---|---|---|---|---|---|
| MOB-01 | WebView hosting | Partial | mobile/ (Capacitor 9, Android and iOS) | app-config tests, tsc, cap sync | Native projects never compiled or run: no Android SDK or Xcode here |
| MOB-02 | Domain/navigation | Partial | mobile/app-config.mjs, links.ts classifyLink | links.test.ts | External handoff not tried on a device |
| MOB-03 | Back navigation | Partial | MobileBridge | links.test.ts, simulated shell in Chrome | iOS swipe code untested |
| MOB-04 | File selection | Partial | Web file inputs, permission strings | None on a device | Camera plugin installed, not called |
| MOB-05 | Downloads | Partial | downloads.ts | Simulated app shell | The audit log export works in a browser, not in the app. |
| MOB-06 | Push | Partial | /workspace/notifications/preferences; register_push_device, unregister_push_device | Simulated token registered through the real RPC; tap routing | No sender exists; needs Firebase and APNs keys |
| MOB-07 | Deep links | Partial | /.well-known/*, permittedPath | links.test.ts, simulated cold and warm links | Files answer 404 until MOBILE_* is set; needs signed builds |
| MOB-08 | Connectivity | Partial | /offline, public/sw.js, offline notice, native error page | Chrome offline and reconnect | Not on a device |
| MOB-09 | Bridge security | Done | native.ts, links.ts | links.test.ts, simulated hostile links |  |
| MOB-10 | Authentication | Partial | Supabase cookie session in the WebView | None on a device | SMS code flow, not OIDC |
| MOB-11 | Release | Partial | mobile/README.md, PrivacyInfo.xcprivacy | Version tests | No store accounts, signing or submission |
| MOB-12 | Parity | Partial | Same web app | None on a device |  |
