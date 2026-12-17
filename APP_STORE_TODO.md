# App Store to-do list (things only you can do)

Ready in the app since v0.0.127: AI permission screen and off switch, delete account, privacy policy, About section, app icon, opening screen, permission wording, and build settings.

## 1. Answer these
- [ ] **Delete account:** say yes to switching on the server part (the delete-account function in Supabase). Until then the button says it is not switched on. Apple requires it to work.
- [x] **Support email:** builtbycommonsense@gmail.com. It is in Settings and the privacy policy. Put it on the store page too.
- [ ] **AI for Apple's reviewers:** AI only works on your account right now. Everyone else must paste their own Google key. Pick one:
  - **A. Reviewer account (suggested first):** one extra account gets AI on your key. Cheapest. Other people still need their own key.
  - **B. AI for everyone, with a daily limit:** nicer for real users, but you pay for their use.

## 2. Join Apple
- [ ] Sign up for the Apple Developer Program: https://developer.apple.com/programs/enroll/ (paid yearly; approval can take a few days).

## 3. Read the privacy policy
- [ ] Read PRIVACY.md and make sure every sentence is true. The app links to its GitHub page. A proper web page is better if you get one.

## 4. Check the app on your iPhone
- [ ] The AI question shows once. Turn AI off and on in Settings.
- [ ] Record, add a photo, write a note, add a task.
- [ ] Do NOT test Delete account on your own account. Make a second account for that.

## 5. Make a test account for Apple
- [ ] Create a new account in the app with an email you can open, and confirm it. Put the email and password in App Store Connect, under App Review.
- [ ] While you do this, tap the link in the confirmation email. If it opens a broken page, tell me. It is a Supabase setting (Authentication, URL Configuration).

## 6. Supabase setting
- [ ] Authentication settings: turn on leaked password protection, if your plan has it.

## 7. Build and send to Apple (needs steps 1 and 2)
- [ ] In the project folder, run: `npx eas-cli@latest login`
- [ ] Then: `npx eas-cli@latest build --platform ios --profile production` (it asks you to sign in to Apple)
- [ ] Then: `npx eas-cli@latest submit --platform ios` (this sends it to TestFlight, not to the public)

## 8. Store page in App Store Connect
- [ ] iPhone screenshots, description, category (Productivity), support web page, privacy policy address.
- [ ] Age rating questions.
- [ ] App Privacy answers. Say yes to these, all linked to the person, none used for tracking: email address, audio data, photos, other user content, customer support (feedback), and other diagnostic data (the last error, sent with feedback).
- [ ] Note for the reviewer: how to record, where Delete account is (Settings), and that AI asks first.

## Good to know
- The app is set to iPhone only. iPads can still run it. Full iPad support would need iPad screenshots and testing.
- A paid Google key also stops Google from using what is sent to improve its products.
