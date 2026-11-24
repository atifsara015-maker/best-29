# Plan B: Best29 Member Portal (waiting for approval)

Plan B has exactly three tasks. Nothing is built until you approve.

## 1. Member details viewing (shared Member Passcode)
- A "View member details" option on the member page asks for the shared Member Passcode.
- With the correct passcode, members see the full list of members and can open anyone's details: photo, full name, phone number, date of birth, NID number and blood group. Missing fields show "Not provided".
- Viewing is read-only. Members get no download, PDF, delete or admin options.
- Admins set or change the passcode from the admin dashboard. Changing it locks out anyone who only knows the old one.
- Without the passcode, no submitted details are shown, and search engines can't read them either.

## 2. Member details editing (own details only)
- Each member can fix their own submitted photo, full name, phone number, date of birth, NID number and blood group.
- A member can never edit another member's information. The server checks this on every save, not just by hiding buttons.
- Edits update the member's existing submission. No duplicate is ever created, and member IDs stay the same.
- The same rules apply as in the form: NID is optional but must be 10, 13 or 17 digits, and blood group is optional.
- How a member proves who they are: waiting on your answer to my question.

## 3. Website header design
- Follow your header screenshot as the exact layout reference. The screenshot is still needed: only the logo has been uploaded so far.
- Keep the BEST29 logo and name.
- Directly under BEST29, add "ALL YOUNG GENERATION OF MIAZI BARI" in uppercase, smaller than BEST29 and in normal (not bold) weight.
- Put "WE FOR TOMORROW" at the top-right corner as a small, elegant tagline.
- Keep the red/blue brand identity and make the header fit well on Android phones.

## Kept safe (not changed)
- All 48 members, 35 submissions, 35 photos, member IDs, both admin accounts and sign-in.
- Part A features: optional NID and blood group, and "Not provided" in PDFs.
- The four admin actions: Edit Member Details, Download Member Photo, Download Member Details (PDF), Delete Submission. Admins keep all their current permissions.
- Nothing is reset or deleted. Database changes only add things, such as passcode and edit-code storage.
- Before and after building, I'll compare counts and a data fingerprint to confirm that no existing record changed.

## Technical details
- Passcode: stored hashed in an admin-only table. A server function checks it with a timing-safe compare and sets an encrypted, http-only session cookie that lasts 7 days. The member-directory server function re-checks that cookie before returning any data, and photos are served through short-lived signed links.
- Member self-edit: a server function verifies the member's personal credential against that member's own row, then updates only that row (by member ID). The existing trigger keeps member_id, id and created_at locked, so a submission can't move to another member.
- Header: a presentation-only change to the shared brand header component.

## Estimate
About 3–4 Build credits including testing. The header is about 0.5 credits, the viewing about 1.5 and the self-editing about 1.5.
