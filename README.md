# NEED DUO BD

## 1. Supabase (free plan)
1. Create a project at supabase.com.
2. SQL Editor: paste all of `schema.sql` and Run (once, on a new project).
3. Authentication > Providers > Email: enabled, keep "Confirm email" on, minimum password length 8.
4. Put the Project URL and anon/publishable key into `config.js`. Never use the service_role/secret key.

## 2. Deploy (upload index.html, style.css, app.js, config.js)
- **Netlify:** app.netlify.com > Add new site > Deploy manually > drag the folder.
- **Cloudflare Pages:** Workers & Pages > Create > Pages > Upload assets > drag the folder.
- **GitHub Pages:** new public repo > upload the files to the root > Settings > Pages > Deploy from branch `main` / root.

## 3. After deploying
Supabase > Authentication > URL Configuration: set **Site URL** to your live address and add it to **Redirect URLs** (needed for confirm and reset emails).

Supabase's built-in email sender is heavily limited and meant for testing. Before launch, set up custom SMTP (Authentication > SMTP); some providers have free tiers.

## 4. Make yourself admin
Sign up on the site, then run in SQL Editor:
`update accounts set role='admin' where id=(select id from auth.users where email='you@example.com');`

## 5. Test before launch (two accounts, two browsers)
Sign up, save profiles, send and accept a request, chat both ways, block, report, then check the admin panel.

## Good to know
- Local testing needs a server: `python -m http.server`.
- Age 13+ is self-declared. Chat blocks Bangladeshi phone numbers, links and emails, but filters can be bypassed, so review reports daily.
- Profile pictures are public to anyone with the image link and are not pre-screened.
- A rejected pair cannot send another request.
- "Latest Duo requests" shows only your own, to keep requests private.
