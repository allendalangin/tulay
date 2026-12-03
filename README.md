# Tulay · learning at your pace

Tulay is a calm, self-paced learning space for neurodivergent teens aged 13 to 18. Students make a pixel avatar, explore a learning village, take lessons, and meet classmates in private invitation rooms. In those rooms everyone's avatar moves live and chat updates instantly.

It is a plain static website (HTML, CSS, and JavaScript, with **no build step**) backed by **Supabase** for accounts, data, and realtime. **Render** hosts it for free.

```
tulay/
├─ index.html          the app (screens, styles, demo mode)
├─ game.js             pixel world: avatars, maps, movement, drawing other people
├─ online.js           Supabase: sign-in, rooms, lessons, live chat + live avatars
├─ config.js           your Supabase URL + publishable key  ← you edit this
├─ supabase/schema.sql tables, security rules, realtime setup  ← run once in Supabase
├─ render.yaml         Render Blueprint (static site, auto-deploy)
└─ README.md
```

While `config.js` still has placeholders, the app runs in **offline demo mode**. Demo data stays in your browser, and nobody else can see you.

---

## 0. What you need (Windows)

- **VS Code**: https://code.visualstudio.com
- **Git for Windows**: https://git-scm.com/download/win (keep the default options). Check it in a new terminal with `git --version`.
- Free accounts on **GitHub**, **Supabase** (https://supabase.com), and **Render** (https://render.com). You can sign up for Render with GitHub.
- Optional: the VS Code extension **Live Server** (by Ritwick Dey) to test on your own PC.

## 1. Open the project in VS Code

1. Right-click `tulay.zip`, choose **Extract All…**, and extract it to `C:\Users\<you>\LocalRepo\`. You get a `tulay` folder.
2. In VS Code, go to **File → Open Folder…** and pick that `tulay` folder.
3. Open a terminal with **Terminal → New Terminal**. It's PowerShell, already in the project folder.

To try demo mode right away, right-click `index.html` and choose **Open with Live Server**.

## 2. Create the Supabase project

1. Go to https://supabase.com/dashboard, click **New project**, and pick a name, a database password (save it), and the region closest to you (e.g. *Southeast Asia (Singapore)*).
2. When it's ready, open **SQL Editor → New query**. Paste the **entire** contents of `supabase/schema.sql` and click **Run**. You should see "Success".
   - The file is safe to run again later, for example after you change it.
3. Recommended: open **Realtime → Settings** and turn **off** "Allow public access" if that option is there. Tulay only uses *private* channels, which are limited to members of each room.

## 3. Put your keys in `config.js`

1. In Supabase, open **Project Settings → API Keys** (or the **Connect** button) and copy:
   - **Project URL**, like `https://abcdefghijkl.supabase.co`
   - the **publishable** key (`sb_publishable_…`) or the legacy **anon public** key
2. Edit `config.js`:
   ```js
   window.TULAY_CONFIG = { url: 'https://abcdefghijkl.supabase.co', key: 'sb_publishable_xxxxxxxx' };
   ```
3. Save the file. **The publishable/anon key is safe to commit.** It's meant to be public, and the security rules in `schema.sql` protect the data. **Never** put the `service_role` / secret key in this project.

## 4. Push to GitHub

1. On https://github.com/new, create a repository named `tulay`. Leave **Add a README** unchecked, so the repo starts empty, then click **Create repository**.
2. In the VS Code terminal, replace `YOUR-USERNAME` and run:
   ```powershell
   git init
   git add .
   git commit -m "Tulay: first version"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/tulay.git
   git push -u origin main
   ```
   - If Git says *"Please tell me who you are"*, run these once and then repeat the commit:
     `git config --global user.name "Your Name"` and `git config --global user.email "you@example.com"`
   - The first push opens a browser window so you can sign in to GitHub.

## 5. Host it on Render

**Option A: Blueprint (uses `render.yaml`, quickest)**
1. In the Render dashboard, go to **New → Blueprint**, connect your GitHub account, and pick the `tulay` repo.
2. Click **Apply**. Render creates a static site called `tulay` with your URL, like `https://tulay.onrender.com` (or `tulay-xxxx.onrender.com` if the name is taken).

**Option B: set it up by hand**
1. Go to **New → Static Site** and pick the `tulay` repo.
2. Set **Branch** to `main`, leave **Root Directory** empty, and leave **Build Command** empty. If Render insists on one, use `echo "no build"`. Set **Publish Directory** to `.`
3. Click **Create Static Site**.
4. Optional: under **Redirects/Rewrites**, add Source `/*`, Destination `/index.html`, Action **Rewrite**.

## 6. Tell Supabase your Render URL (needed for sign-up emails)

In Supabase, open **Authentication → URL Configuration**:
- **Site URL**: `https://tulay.onrender.com`. Use *your* Render URL.
- **Redirect URLs**: add `https://tulay.onrender.com/**`. For local testing with Live Server, also add `http://127.0.0.1:5500/**`.

This makes the email confirmation and "Forgot password?" links send people back to your site.

## 7. Automatic updates

Render redeploys on its own **every time you push to `main`**. A static site is usually live within about a minute:
```powershell
git add .
git commit -m "Describe your change"
git push
```
Changes you make in Supabase, like tables, policies, or a user's role, take effect immediately and need no deploy.

## 8. Make someone a teacher

For safety, everyone signs up as a **student** and can't promote themselves. To make a teacher:
1. Have the person register and confirm their email.
2. In Supabase, open **Table Editor → profiles**, find their row, and change `role` from `student` to `teacher`.
3. They sign out and back in, and the Teacher portal appears. Teachers can create classrooms and publish lessons. Students can create private social rooms.

## 9. Test live rooms with two people

You need **two different accounts** in **two separate browsers**, for example Chrome and Edge, or a normal window plus an InPrivate/Incognito window.
1. Account 1: go to **Classrooms & friends → Create private social room**, then copy the invitation link.
2. Account 2: open the link, sign in, and you join the room.
3. Both of you should see each other's avatar with a name tag. Move with the arrow keys, the on-screen arrows, tapping the floor, or dragging, and the other window updates live. "Here now" lists who is in the room.
4. Send a chat message. It should show up in the other window almost instantly.

If avatars don't show up, check that you ran the latest `schema.sql`. The note under "Here now" says if the live connection failed. Chat still works, refreshing every few seconds.

---

## How the live room works

- Each room has a private Supabase Realtime channel, `room:<room id>`.
  - **Presence** shares who is in the room: `{uid, name, avatar, x, y}`.
  - **Broadcast** sends your position while you move, at most about 10 times per second, and always sends your final position.
- New chat messages arrive through **Postgres Changes** on a second private channel, `chat:<room id>`. As a backup, the app also re-checks every 2.5 s if realtime is down, and every ~20 s while it is up.
- Only members of a room can join its channels. This is enforced by the `realtime.messages` policies at the bottom of `schema.sql`. Message reads still follow the `messages` table's own security rules.
- Leaving the room screen, switching accounts, or closing the tab removes you from the room for everyone.
- It respects **Settings → Reduce motion** and the system's reduced-motion setting, so avatars don't wobble or swing. There are no sounds or timers.

## Troubleshooting

| Problem | Fix |
|---|---|
| Page loads but you only get the demo screen | `config.js` still has placeholders, or the URL doesn't start with `https://`. |
| Email link opens `localhost` or the wrong site | Fix the **Site URL / Redirect URLs** in step 6. |
| "new row violates row-level security policy" | You're not a member of that room. Use the invitation link. Teachers need `role = teacher` to create classrooms. |
| Others don't appear in a room | Re-run `supabase/schema.sql`, then hard-refresh with Ctrl+F5. Make sure both people are signed in with *different* accounts. |
| Render site still shows the old version | Check that `git push` worked, then look at **Events** on the Render dashboard. |
