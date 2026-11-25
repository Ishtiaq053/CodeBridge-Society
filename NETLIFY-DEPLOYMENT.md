# CodeBridge Netlify deployment

This is a separate CodeBridge site. Do not point its deploy at the Smart School site or reuse that site's Supabase database. The deploy includes Netlify Functions, so deploy through a linked Git repository or Netlify CLI; uploading only `dist/` does not publish the functions.

## Required services

1. Create a new Supabase project for CodeBridge and run `database/schema.sql` in its SQL editor.
2. Create the administrator account in Supabase Authentication. Copy its user UUID, then run the commented `auth.users` update at the end of the schema with that UUID. This assigns the trusted `app_metadata.role = admin` claim.
3. In Supabase Authentication URL configuration, set the final Netlify HTTPS URL as the Site URL. The dashboard uses email/password sign-in; disable public sign-ups if administrators will be created/invited by the owner.
4. Create a Resend account, verify a sender domain, and use an address on that domain for `RESEND_FROM_EMAIL`.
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
| `OWNER_EMAIL` | Address receiving application notices | No |
| `RESEND_API_KEY` | Resend email API credential | **Never expose** |
| `RESEND_FROM_EMAIL` | Verified Resend sender, such as `CodeBridge <apply@your-domain.org>` | No |

Set variables for both production and deploy previews only when those environments are intended to reach their own approved database. Never put the secret/service-role key or Resend API key in `js/config.js`, HTML, Git, or a public build variable.

## Deploy

From this folder, build with `npm run build`. For CLI deployment, install/authenticate Netlify CLI, create or select the new CodeBridge site, link it, then run `netlify deploy --build --prod`. The build runs `scripts/build.mjs`, publishes only `dist/`, and Netlify bundles the functions from `netlify/functions/`.

For Git deployment, set the Netlify base directory to this folder, build command to `npm run build`, and publish directory to `dist`. Keep the functions directory from `netlify.toml` enabled.

After deployment, test one application with an owner-approved test address, verify the submission appears in the admin dashboard, confirm the notification email arrives, and check that an ordinary account and anonymous visitor cannot open private application details. Confirm the published content renders on the public site.

## Function behavior and setup limits

- Until the Supabase, Resend, and Netlify variables are configured, application submission is not operational. The page reports a failure or that owner notification is unavailable; it never stores application details in browser local storage.
- The function saves applications before attempting the email. If Resend is temporarily unavailable, the application remains in the dashboard and the submitter is told the notification failed.
- Each client IP is limited to five application submissions per day using a hashed IP. The raw IP is not stored.
- Public content is read through a server function. Only published announcements are public. All dashboard writes and private application reads require a Supabase account whose server-verified `app_metadata.role` is `admin`.
- Content currently supports announcements, achievements, completed projects, and core members. Image uploads and event editing are not included.
- The actual Netlify site cannot be published until an owner chooses/creates the Netlify site and provides access to its deployment account. This workspace has no Netlify site ID or authenticated Netlify CLI session configured.
