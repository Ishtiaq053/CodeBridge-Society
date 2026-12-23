# CodeBridge Netlify deployment

This is a separate CodeBridge site. Do not point its deploy at the Smart School site or reuse that site's Supabase database. The deploy includes Netlify Functions, so deploy through a linked Git repository or Netlify CLI; uploading only `dist/` does not publish the functions.

## Required services

1. Create a new Supabase project for CodeBridge and run `database/schema.sql` in its SQL editor. **Existing project:** run `database/migrations/2026-12-23-events-and-images.sql` instead, before deploying the matching site version. It adds events, pictures and the `site-images` storage bucket, and keeps existing data.
2. In **Supabase Dashboard → Authentication → Sign In / Providers**, turn off **Allow new users to sign up** before publishing. The admin dashboard shows a red warning for as long as it is on. This is the authoritative server-side control: it rejects direct calls to Supabase Auth as well as any future browser registration UI. Existing users can still sign in. Create future administrator accounts only through the protected Supabase dashboard or an approved administrator invitation workflow.
3. Create the administrator account in Supabase Authentication. Copy its user UUID, then run the commented `auth.users` update at the end of the schema with that UUID. This assigns the trusted `app_metadata.role = admin` claim.
4. In Supabase Authentication URL configuration, set the final Netlify HTTPS URL as the Site URL. The dashboard uses email/password sign-in; confirm that public email sign-ups remain disabled.
5. Create a **new Netlify site** for CodeBridge. Connect this folder as its own Git repository, or link it with Netlify CLI.

## Netlify settings

`netlify.toml` already configures the build, publish directory, function source, routes, and security headers. Set the public Supabase URL and publishable key to both **Builds** and **Functions** scopes. Then add one server-only Supabase secret key in Netlify before deploying:

| Variable | Purpose | Browser visible? |
| --- | --- | --- |
| `PUBLIC_SUPABASE_URL` | Supabase URL for the site and Functions | Yes |
| `PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable key for the site and Functions | Yes |
| `SUPABASE_SECRET_KEY` | Recommended server-only key for Function database access | **Never expose** |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional legacy alternative to `SUPABASE_SECRET_KEY` | **Never expose** |
| `SUPABASE_URL` | Optional Function-only URL override; otherwise the public URL is reused | No |
| `SUPABASE_ANON_KEY` | Optional Function-only key override; otherwise the public key is reused | No |

Set variables for both production and deploy previews only when those environments are intended to reach their own approved database. Never put the secret/service-role key in `js/config.js`, HTML, Git, or a public build variable.

## Deploy

From this folder, build with `npm run build`. For CLI deployment, install/authenticate Netlify CLI, create or select the new CodeBridge site, link it, then run `netlify deploy --build --prod`. The build runs `scripts/build.mjs`, publishes only `dist/`, and Netlify bundles the functions from `netlify/functions/`.

For Git deployment, set the Netlify base directory to this folder, build command to `npm run build`, and publish directory to `dist`. Keep the functions directory from `netlify.toml` enabled.

After deployment, submit a test application and verify it appears in the admin dashboard. Confirm an ordinary account and anonymous visitor cannot open private application details, and check that published content renders on the public site.

## Admin security

- Sign in, open **Accounts & security**, and turn on two-factor sign-in for every administrator. Once it is on, the server refuses that account's requests until the code has been entered.
- The dashboard warns administrators when accounts without admin access exist. They cannot open anything, and can be removed from the same tab.
- Lost authenticator: in the Supabase SQL editor run `delete from auth.mfa_factors where user_id = '<AUTH_USER_UUID>';`, then sign in with the password and set it up again.
- A failed sign-in always reads "Unauthorized", whether the password is wrong or the account has no access. Keep setup details out of public messages.

## Function behavior and setup limits

- Public content is cached for 30 seconds, so a change made in the dashboard can take that long to appear on the site. Private data is never cached.
- The site link preview uses `og.png`. Its address in `index.html` must match the live domain.
- Application submissions are validated and saved to Supabase for review in the admin dashboard. Email notifications are not used.
- Each client IP is limited to five application submissions per day using a hashed IP. The raw IP is not stored.
- Public content is read through a server function. Only published announcements and events are public. All dashboard writes and private application reads require a Supabase account whose server-verified `app_metadata.role` is `admin`.
- The site does not implement a public registration route or registration form. Do not add one; the Supabase Auth sign-up setting above is required to block direct Auth API registration requests.
- Content supports announcements, events, achievements, completed projects, and core members. Projects are shown oldest first and need a completion date. Members are shown by position; edit the list in `js/positions.mjs`.
- Events, projects and members can have a picture. The browser converts it to a JPEG of at most 1200 pixels, and only the server function can write to storage.
- The actual Netlify site cannot be published until an owner chooses/creates the Netlify site and provides access to its deployment account. This workspace has no Netlify site ID or authenticated Netlify CLI session configured.
