# Secret Santa

A red festive team gift exchange, hosted on GitHub Pages with a private Google Sheets database and Google Apps Script backend.

**Website:** https://goreadyconsulting.github.io/secretsanta/

## Participant flow

1. Sign in with an assigned login ID and four-digit PIN.
2. Choose Yes or No for the gift exchange.
3. Yes: complete personal gift preferences, wishlist and unwanted gifts, then play the Christmas game while waiting for the draw.
4. No: enjoy the game without filling out preferences or receiving a gift assignment.
5. Return after the organiser runs the final draw to unwrap the assigned recipient.

The gift budget is a maximum of ₹500. Participation is voluntary. Keep assignments secret and respect recipient preferences.

## Organiser setup (PIN backend v3)

- The root `index.html` is the GitHub Pages frontend.
- `apps-script/Code.gs` is the spreadsheet-bound backend.
- `apps-script/Index.html` is the matching HTML for direct Apps Script hosting.
- Save the Apps Script files and redeploy the existing web app as a new version (execute as the owner, access: Anyone). The existing /exec endpoint is already configured in the frontend.
- Refresh the private spreadsheet and select **Secret Santa → Initialise database / activate PINs**. The script generates one unique four-digit PIN per roster entry and activates the login credentials. Re-running initialisation does not regenerate active PINs.
- Distribute each participant's login ID and PIN privately from the PINs tab. Keep the spreadsheet restricted to the organiser.
- Test sign-in, both participation paths, profile saving and sign-out before launch. Demo mode does not write to the database.
- Use **Event progress** to monitor responses. Run the final draw only after everyone has answered and every opted-in participant has saved a profile.

## Privacy

Do not commit participant rosters, PINs, session tokens, profiles or assignments to this public repository. Four-digit PINs are intended for this low-stakes internal event, not for protecting sensitive information. The backend limits failed login attempts and uses temporary sessions. Actual gift prices are not verified.

The frontend and backend use API version 3. If the site reports a backend version mismatch, check the deployed Apps Script version rather than creating a new account.
