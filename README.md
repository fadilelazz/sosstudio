# SOS Studio site: Netlify setup

## 1. Deploy (functions need Git or the CLI, not drag-and-drop)
Option A (easiest): push this folder to a GitHub repo, then on Netlify choose
"Add new site > Import from Git" and pick the repo. No build command, publish directory ".".

Option B: `npm i -g netlify-cli`, then `netlify deploy --prod` inside this folder.

## 2. Set two secrets (required, or the admin refuses to work)
Netlify > Site configuration > Environment variables:
- ADMIN_PASSWORD : your admin password, 12+ characters (longer is better)
- SESSION_SECRET : a random string, 32+ characters (e.g. from a password generator)
Then redeploy once.

## 3. Use it
Open https://YOUR-SITE.netlify.app/admin.html, log in, edit, click "Save & publish".
The live site updates in about 30 seconds. No file downloads needed.

## Optional hardening
- Rename admin.html and admin.js to something unguessable (update the script tag).
- Change ADMIN_PASSWORD / SESSION_SECRET any time; changing SESSION_SECRET logs everyone out.
- Put the logo at img/logo.png and screenshots in img/.

## Screenshots
Upload them in the admin panel (card screenshot, and per docs tab). Images are
resized in your browser, stored on Netlify, and removed automatically when no
asset uses them after you publish. No /img folder needed (img/logo.png is only for the navbar logo).
