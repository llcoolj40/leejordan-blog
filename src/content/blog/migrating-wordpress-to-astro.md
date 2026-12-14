---
title: 'Migrating My WordPress.com Blog to Astro, GitHub, and Cloudflare'
description: 'A step-by-step log of moving Lee’s World Famous Blog from WordPress.com to Astro, GitHub, and Cloudflare on www.leejordan.co.uk.'
pubDate: '2026-12-13'
draft: false
categories:
  - Technology
tags:
  - Astro
  - WordPress
  - Cloudflare
  - GitHub
---

I am migrating my long-running WordPress.com site (`https://leejordan.wordpress.com/`) over to a modern static site built with **Astro**, hosted via **GitHub** and **Cloudflare**, and served on my custom domain `www.leejordan.co.uk`. This post is my running build log of every step, command, error, and fix along the way.

## Step 1: Setting Up the Project Folder and Inspecting the WordPress Export

### What we did and why

Before scaffolding Astro, we created a dedicated project directory (`wordpress-to-astro`) and inspected the WordPress.com XML (WXR) export and media archive (`media-export-570073-from-0-to-227.tar`). Checking the export up front revealed what we were actually migrating: **48 published posts**, **3 drafts**, **11 published pages**, and **14 attachment records** (with 11 media files under `2009/07/`, `2009/09/`, and `2009/11/`), along with WordPress `[caption]` shortcodes and a mix of internal WordPress links and external image URLs.

We also checked the local toolchain (`node v26.15.0`, `npm 11.12.1`, `git 2.56.1.windows.2`) and chose **npm** as our package manager since it was already installed and works seamlessly with both Astro and Cloudflare builds.

### Commands run

```powershell
New-Item -ItemType Directory -Path "D:\Data\Daddy\My Drive\Documents\Important\Gemini\.gemini\wordpress-to-astro" -Force

Get-ChildItem -Path "D:\Data\Daddy\My Drive\Documents\Important\Gemini\.gemini\wordpress-to-astro" -Force
node -v
npm -v
pnpm -v
git --version
gh --version
wrangler --version
```

### Errors hit and how we fixed them

- **Sandbox permission error on folder creation and XML inspection**: Writing to and reading file contents inside `D:\Data\Daddy\My Drive\Documents\Important\Gemini\.gemini\wordpress-to-astro` from the sandboxed terminal failed with `UnauthorizedAccessException` (`Access to the path 'wordpress-to-astro' is denied` and `Get-Content : Access is denied`). Running those commands outside the sandbox resolved the issue; opening the project folder as the active workspace also avoids extra permission boundaries.
- **PowerShell XML property addition error**: Accessing `$_.title + " | ..."` directly on a `System.Xml.XmlElement` threw `Method invocation failed because [System.Xml.XmlElement] does not contain a method named 'op_Addition'`. Selecting `$_.SelectSingleNode("title").InnerText` explicitly returned the plain string value.
- **Missing optional CLIs**: `pnpm`, `gh`, and `wrangler` were not installed globally, which reinforced sticking with `npm` for package management.

### Screenshots

_No browser screenshots captured during local folder and export inspection._

---

## Step 2: Scaffolding the Astro Blog Starter Template

### What we did and why

With the WordPress export files temporarily tucked into `_wordpress-export/` (and added to `.gitignore` so raw archives stay out of Git), we scaffolded Astro's official `blog` starter template into a temporary `_astro-tmp` folder, moved the template files into the project root, and installed dependencies with `npm`. We then updated `astro.config.mjs` with `https://www.leejordan.co.uk`, updated `src/consts.ts` with the blog title and description, and extended `src/content.config.ts` to support `draft`, `categories`, `tags`, `wordpressId`, and `wordpressUrl` fields while keeping draft posts visible locally in dev and excluded from production builds.

### Commands run

```powershell
Set-Location "D:\Data\Daddy\My Drive\Documents\Important\Gemini\.gemini\wordpress-to-astro"
New-Item -ItemType Directory -Path "_wordpress-export" -Force | Out-Null
Move-Item "lee039sworldfamousblog.WordPress.2026-12-13.xml", "media-export-570073-from-0-to-227", "media-export-570073-from-0-to-227.tar" -Destination "_wordpress-export"

$env:NODE_OPTIONS = "--use-system-ca"
npm create astro@latest _astro-tmp -- --template blog --no-install --no-git --yes

Get-ChildItem -Path "_astro-tmp" -Force | Move-Item -Destination "." -Force
Remove-Item -Path "_astro-tmp" -Force
Add-Content -Path ".gitignore" -Value "`n_wordpress-export/"
npm install
```

### Errors hit and how we fixed them

- **npm TLS certificate failure (`UNABLE_TO_VERIFY_LEAF_SIGNATURE`)**: `npm create astro@latest` initially failed with `unable to verify the first certificate; if the root CA is installed locally, try running Node.js with --use-system-ca`. Setting `$env:NODE_OPTIONS = "--use-system-ca"` before running `npm create astro@latest` and `npm install` told Node v26 to use the Windows system certificate store and fixed the registry requests immediately.

### Screenshots

_No browser screenshots captured during project scaffolding._

---

## Step 3: Migrating WordPress Posts, Pages, and Media into Astro

### What we did and why

Next, I wrote a Node.js migration script (`_wordpress-export/migrate-wp.mjs`) using `fast-xml-parser` and `turndown` to convert the WordPress WXR XML export into Astro Content Collections:

1. **Media assets**: Copied all 11 exported WordPress media files (`2009/07/`, `2009/09/`, `2009/11/`) into `src/assets/wp/` and rewrote `leejordan.files.wordpress.com` and `leejordan.wordpress.com/wp-content/uploads/...` image URLs to relative `../../assets/wp/...` paths so Astro optimizes and bundles them automatically.
2. **Blog posts and standalone pages**: Converted all **48 published posts** into `src/content/blog/*.md` and **10 published pages** into `src/content/pages/*.md`, wired up `src/pages/[...slug].astro` for standalone pages, built a dedicated dynamic `src/pages/archives.astro` page grouped by year, and updated `src/pages/index.astro`, `src/components/Header.astro`, and `src/components/Footer.astro` for `Lee's World Famous Blog`.
3. **Shortcodes and legacy redirects**: Converted `[caption]` shortcodes to clean Markdown images with italic captions, converted `[googlemaps]` shortcodes to external map links, rewrote internal `?p=<id>` and date-based WordPress URLs to `/blog/<slug>/` or `/<slug>/`, and added `public/_redirects` for legacy nested WordPress page paths (like `/about-2/` and `/travel/namibia/`).

### Commands run

```powershell
Set-Location "D:\Data\Daddy\My Drive\Documents\Important\Gemini\.gemini\wordpress-to-astro"
$env:NODE_OPTIONS = "--use-system-ca"
npm install -D fast-xml-parser turndown
node _wordpress-export/migrate-wp.mjs
Remove-Item "src\pages\about.astro" -ErrorAction SilentlyContinue
npm run build
```

### Errors hit and how we fixed them

- **ESM module resolution from a scratch directory**: Running an initial inspection script stored outside the project folder failed with `ERR_MODULE_NOT_FOUND: Cannot find package 'fast-xml-parser'`, because Node ESM resolves `node_modules` relative to the script's file path rather than the working directory. Moving the scripts under `_wordpress-export/` inside the project fixed module resolution.
- **JavaScript private field syntax error (`val.#text`)**: Accessing `#text` with dot notation in ESM threw `SyntaxError: Private field '#text' must be declared in an enclosing class`. Switching to bracket notation (`val['#text']`) resolved it.
- **Double-encoded UTF-8 mojibake in older posts**: Inspecting `src/content/pages/namibia.md` uncovered legacy mojibake (`Â»`, `Faanâ€™s`, `â€œMustangâ€`) baked into the 2009 WordPress export. I added a Windows-1252-to-UTF-8 repair pass in `migrate-wp.mjs` so characters decode properly (`»`, `Faan’s`, `“Mustang”`).
- **Broken local screenshot and 2004 album paths**: Several older posts contained broken local file `<img>` tags (`/Users/Daddy/AppData/Local/Temp/moz-screenshot-*.png` and `/My%20Documents/My%20HTML/Germany/album/...`). I stripped the temp screenshot tags and converted the 2004 local album thumbnails into readable `*[Photo: ...]*` notes so no broken image icons render.

### Screenshots

_No screenshots captured during migration script execution (see Step 4 below)._

---

## Step 4: Verifying the Migrated Site Locally and Capturing Screenshots

### What we did and why

Before pushing to GitHub and deploying to Cloudflare, I started the Astro dev server locally and used the browser agent to compare the live WordPress.com site (`https://leejordan.wordpress.com/`) side-by-side against our new Astro build (`http://localhost:4321/`). Checking the rendered pages confirmed:

- Zero console errors and zero horizontal overflow across `/`, `/blog/`, `/blog/igoogle-tabs/`, and `/archives/`.
- All migrated local media images on `/blog/igoogle-tabs/` (`capture22.jpg` and `capture211.jpg`) loaded via Astro's `/_image` pipeline with HTTP 200.
- The live WordPress.com homepage actually had **3 broken images** (`moz-screenshot-12.png`, `moz-screenshot-13.png`, and a dead external `tfl.gov.uk` banner), whereas our cleaned Astro migration eliminated the broken local screenshot references.

### Commands run

```powershell
Set-Location "D:\Data\Daddy\My Drive\Documents\Important\Gemini\.gemini\wordpress-to-astro"
npx astro dev --port 4321

# Verified HTTP 200 responses across key routes via astro preview:
# /, /blog/, /archives/, /about/, /namibia/, /blog/igoogle-tabs/, /rss.xml

# Copied browser screenshots from the browser agent's artifact folder into src/assets/
Copy-Item "C:\Users\leejo\.gemini\antigravity\brain\80b77bf0-4b72-4da9-9522-695380562a7c\.system_generated\steps\16\media_0.png" "src\assets\wordpress-home.png" -Force
Copy-Item "C:\Users\leejo\.gemini\antigravity\brain\80b77bf0-4b72-4da9-9522-695380562a7c\.system_generated\steps\26\media_0.png" "src\assets\astro-home.png" -Force
Copy-Item "C:\Users\leejo\.gemini\antigravity\brain\80b77bf0-4b72-4da9-9522-695380562a7c\.system_generated\steps\34\media_0.png" "src\assets\astro-blog.png" -Force
Copy-Item "C:\Users\leejo\.gemini\antigravity\brain\80b77bf0-4b72-4da9-9522-695380562a7c\.system_generated\steps\43\media_0.png" "src\assets\astro-post-images.png" -Force
Copy-Item "C:\Users\leejo\.gemini\antigravity\brain\80b77bf0-4b72-4da9-9522-695380562a7c\.system_generated\steps\52\media_0.png" "src\assets\astro-archives.png" -Force
```

### Errors hit and how we fixed them

- **Browser screenshot path restriction**: The browser tool restricts direct `filePath` writes to inside the active workspace root, so screenshots were written to its artifact folder first and then copied into `src/assets/` via PowerShell.
- **Wrong artifact folder ID on first copy attempt**: A typo in the source conversation GUID initially caused `Copy-Item : Cannot find path ...` errors; correcting the path to `80b77bf0-4b72-4da9-9522-695380562a7c` copied all five PNGs cleanly.
- **Minor DevTools notice**: DevTools noted `Lazy-loaded images should have explicit dimensions` on `/blog/igoogle-tabs/` because Markdown image syntax (`![]()`) doesn't emit static width/height attributes in dev mode; in production builds Astro's asset pipeline optimizes them cleanly.

### Screenshots

![Original WordPress.com homepage](../../assets/wordpress-home.png)
*Before: The original WordPress.com site running the Twenty Ten theme.*

![New Astro homepage](../../assets/astro-home.png)
*After: The new Astro homepage at `http://localhost:4321/`.*

![New Astro blog index](../../assets/astro-blog.png)
*The migrated `/blog/` index showing the 48 imported posts.*

![Migrated post with local Astro images](../../assets/astro-post-images.png)
*A 2009 post (`/blog/igoogle-tabs/`) with migrated images served via Astro's asset pipeline.*

![New Astro archives page](../../assets/astro-archives.png)
*The dynamic `/archives/` page grouping all migrated posts by year.*

---

## Step 5: Initializing Git and Pushing to GitHub

### What we did and why

With the local Astro build and browser verification looking clean, I configured my global Git identity (`llcoolj40` / `lee@leejordan.co.uk`), initialized a `main` branch in the project folder, verified that `.gitignore` kept `node_modules/`, `dist/`, `.astro/`, and `_wordpress-export/` out of version control, and pushed the codebase to my new GitHub repository (`https://github.com/llcoolj40/leejordan-blog.git`). Having the site in GitHub sets up automatic builds whenever I push new posts.

### Commands run

```powershell
git config --global user.name "llcoolj40"
git config --global user.email "lee@leejordan.co.uk"

Set-Location "D:\Data\Daddy\My Drive\Documents\Important\Gemini\.gemini\wordpress-to-astro"
git init -b main
git status
git add .
git commit -m "Initial Astro migration from WordPress.com"
git remote add origin https://github.com/llcoolj40/leejordan-blog.git

git config --global http.sslBackend schannel
git config --global credential.helper manager
git push -u origin main
```

### Errors hit and how we fixed them

- **Git OpenSSL certificate verification error**: The first `git push` failed with `fatal: unable to access 'https://github.com/llcoolj40/leejordan-blog.git/': SSL certificate OpenSSL verify result: unable to get local issuer certificate (20)`. Just like Node needed `--use-system-ca`, Git for Windows needed `git config --global http.sslBackend schannel` to trust the Windows certificate store instead of Git's bundled OpenSSL CA file.
- **Non-interactive credential prompt failure (`/dev/tty`)**: Retrying `git push` failed with `bash: line 1: /dev/tty: No such device or address` and `could not read Username for 'https://github.com'` because `credential.helper` wasn't configured in Git. Running `git config --global credential.helper manager` enabled Git Credential Manager (`3.1.0`), which opened a browser authentication prompt and pushed `main` cleanly once signed in.

### Screenshots

_No browser screenshots captured during the Git push step._

---

## Step 6: Deploying to Cloudflare Workers (Static Assets)

### What we did and why

When I connected the `llcoolj40/leejordan-blog` GitHub repository in the Cloudflare Dashboard, Cloudflare's **Create an application** flow defaulted to **Cloudflare Workers** (`npm run build` followed by `npx wrangler deploy`). To support Workers Static Assets cleanly, I added a `wrangler.jsonc` configuration pointing to `./dist` (with `auto-trailing-slash` and `404-page` handling) along with a custom `src/pages/404.astro` page, pushed those to `main`, and triggered the deploy.

The site went live at `https://leejordan-blog.lee-b0d.workers.dev/`. Automated checks and the browser agent confirmed HTTP `200` responses across `/`, `/blog/`, `/archives/`, `/about/`, `/namibia/`, `/blog/igoogle-tabs/`, and `/rss.xml`, a `301` redirect on `/about-2/` from `public/_redirects`, zero console errors, and WebP-optimized images served cleanly from `/_astro/`.

### Commands run

```powershell
Set-Location "D:\Data\Daddy\My Drive\Documents\Important\Gemini\.gemini\wordpress-to-astro"
npm run build
git add wrangler.jsonc src/pages/404.astro
git commit -m "Add wrangler.jsonc static assets config and 404 page for Cloudflare Workers"
git push

# Verified live Cloudflare Workers routes and legacy _redirects edge rule:
foreach ($u in @("/","/blog/","/archives/","/about/","/namibia/","/blog/igoogle-tabs/","/rss.xml","/about-2/")) {
  Invoke-WebRequest -Uri ("https://leejordan-blog.lee-b0d.workers.dev" + $u) -UseBasicParsing -MaximumRedirection 0
}

# Saved setup and live deployment screenshots into src/assets/
Copy-Item "C:\Users\leejo\.gemini\antigravity\brain\1363988f-2498-4358-9892-63cfe48c49ee\.user_uploaded\media_1797170439571_adbc1faf.png" "src\assets\cloudflare-worker-setup.png" -Force
Copy-Item "C:\Users\leejo\.gemini\antigravity\brain\982c85bb-fc62-4d22-a250-314fad7d9d35\.system_generated\steps\18\media_0.png" "src\assets\cloudflare-live-home.png" -Force
Copy-Item "C:\Users\leejo\.gemini\antigravity\brain\982c85bb-fc62-4d22-a250-314fad7d9d35\.system_generated\steps\28\media_0.png" "src\assets\cloudflare-live-post.png" -Force
```

### Errors hit and how we fixed them

- **Cloudflare Dashboard defaulted to Workers instead of Pages**: Clicking **Deploy** on the Workers screen without a Wrangler config would have failed `npx wrangler deploy`. Adding `wrangler.jsonc` (`assets.directory = "./dist"`) and `src/pages/404.astro` before deploying made the Workers Static Assets deploy succeed on the first try.

### Screenshots

![Cloudflare Workers deployment setup screen](../../assets/cloudflare-worker-setup.png)
*The Cloudflare Workers setup screen linked to `llcoolj40/leejordan-blog`.*

![Live Astro homepage on Cloudflare Workers](../../assets/cloudflare-live-home.png)
*The live Astro homepage served from `https://leejordan-blog.lee-b0d.workers.dev/`.*

![Live Astro blog post with WebP images on Cloudflare Workers](../../assets/cloudflare-live-post.png)
*`/blog/igoogle-tabs/` live on Cloudflare Workers with Astro-optimized WebP images.*

---

## Step 7: Connecting Custom Domain `www.leejordan.co.uk` and Going Live

### What we did and why

For the final step, I added `leejordan.co.uk` to Cloudflare DNS and attached `www.leejordan.co.uk` as a custom domain on the `leejordan-blog` Cloudflare Worker (**Settings → Domains & Routes**). Cloudflare automatically provisioned the SSL/TLS certificate and edge routing.

Once the domain went active, we verified `https://www.leejordan.co.uk/` over HTTPS across `/`, `/blog/`, `/archives/`, `/about/`, `/blog/igoogle-tabs/`, `/rss.xml` (all returning `200`), and `/about-2/` (returning `301`), then ran a final browser verification pass confirming zero console errors and zero broken images on the live custom domain.

### Commands run

```powershell
# Verified HTTPS responses and redirects on the live custom domain:
foreach ($u in @("/","/blog/","/archives/","/about/","/blog/igoogle-tabs/","/rss.xml","/about-2/")) {
  Invoke-WebRequest -Uri ("https://www.leejordan.co.uk" + $u) -UseBasicParsing -MaximumRedirection 0
}

# Copied browser screenshots of www.leejordan.co.uk into src/assets/
$dest = "D:\Data\Daddy\My Drive\Documents\Important\Gemini\.gemini\wordpress-to-astro\src\assets"
Copy-Item "C:\Users\leejo\.gemini\antigravity\brain\abffb1f3-ca2f-4450-8fb8-eee1966eefba\browser_sandbox\screenshots\step_2_shot_1.png" "$dest\custom-domain-live-home.png" -Force
Copy-Item "C:\Users\leejo\.gemini\antigravity\brain\1363988f-2498-4358-9892-63cfe48c49ee\browser_evidence\abffb1f3-ca2f-4450-8fb8-eee1966eefba\final_step_4.png" "$dest\custom-domain-live-post.png" -Force
```

### Errors hit and how we fixed them

- **Browser subagent quota reached (`RESOURCE_EXHAUSTED` / HTTP 429)**: Our first attempt to launch the browser subagent against `https://www.leejordan.co.uk/` hit the weekly Individual plan quota limit. Upgrading the Google AI subscription via Google One, refreshing the Antigravity session, and retrying the browser check completed cleanly with zero errors.

### Screenshots

![Live homepage on www.leejordan.co.uk](../../assets/custom-domain-live-home.png)
*The migrated Astro homepage live over HTTPS at `https://www.leejordan.co.uk/`.*

![Live migrated post on www.leejordan.co.uk](../../assets/custom-domain-live-post.png)
*`/blog/igoogle-tabs/` served live from `https://www.leejordan.co.uk/` with optimized WebP images.*

---

## Step 8: Restoring the Original Header Banner and Dropdown Navigation

### What we did and why

Reviewing the live site side-by-side against my original WordPress.com blog made it clear that two signature pieces of the Twenty Ten layout were missing:

1. **The tree-lined country path header banner (`path.jpg`)**: Because this image came from WordPress's Twenty Ten theme (`wp-content/themes/pub/twentyten/images/headers/path.jpg`) rather than my uploaded media library, it wasn't included in the media export archive.
2. **Dropdown submenus under `Technology` and `Travel`**: On WordPress, child pages (`My MythTV Diary`, `My XBox Media Centre Diary`, `PC Build` under **Technology**, and `Beijing Diary`, `Germany 2004`, `GPS`, `Namibia` under **Travel**) appeared as hover dropdown menus beneath a black navigation bar directly below the banner.

I downloaded `path.jpg` into `src/assets/header-path.jpg`, rebuilt `src/components/Header.astro` with the 940px masthead, Astro-optimized `<Image>` banner, and black navigation bar with accessible hover/keyboard dropdown submenus, and also added subpage links onto the `/travel/` and `/interesting-technology/` parent pages for touch devices.

### Commands run

```powershell
# Inspected the live WordPress header markup and downloaded the Twenty Ten banner image:
$html = (Invoke-WebRequest -Uri "https://leejordan.wordpress.com/" -UseBasicParsing).Content
$out = "D:\Data\Daddy\My Drive\Documents\Important\Gemini\.gemini\wordpress-to-astro\src\assets\header-path.jpg"
Invoke-WebRequest -Uri "https://leejordan.wordpress.com/wp-content/themes/pub/twentyten/images/headers/path.jpg" -OutFile $out

# Built and pushed the restored header and dropdown menus:
Set-Location "D:\Data\Daddy\My Drive\Documents\Important\Gemini\.gemini\wordpress-to-astro"
npm run build
git add src/assets/header-path.jpg src/components/Header.astro src/pages/index.astro src/pages/blog/index.astro src/content/pages/travel.md src/content/pages/interesting-technology.md
git commit -m "Restore WordPress Twenty Ten header banner and dropdown navigation menus"
git push

# Saved the verified live screenshot into src/assets/
Copy-Item "C:\Users\leejo\.gemini\antigravity\brain\1363988f-2498-4358-9892-63cfe48c49ee\browser_evidence\abffb1f3-ca2f-4450-8fb8-eee1966eefba\final_step_12.png" "src\assets\restored-header-dropdown.png" -Force
```

### Errors hit and how we fixed them

- **Theme header image omitted from WordPress media export**: WordPress media exports only bundle user uploads under `wp-content/uploads/`, not active theme assets. Inspecting the `<div id="header">` HTML on `leejordan.wordpress.com` revealed the exact `path.jpg` URL so we could bring it into `src/assets/` for Astro WebP optimization.
- **Accidental frontmatter match when adding subpage lists**: Appending bullet links to `travel.md` and `interesting-technology.md` matched the identical opening sentence inside the YAML `description` field as well as the Markdown body. Catching the double replacement before running `astro build` kept the YAML frontmatter valid.

### Screenshots

![Restored header banner and Travel dropdown menu live on www.leejordan.co.uk](../../assets/restored-header-dropdown.png)
*The restored tree-lined path banner, black navigation bar, and open `Travel` dropdown menu live on `https://www.leejordan.co.uk/`.*

---

## Step 9: Redesigning Into a Modern Bento & Card Blog

### What we did and why

Seeing the faithful 2010 WordPress Twenty Ten header live made me realize I wanted to keep the *navigation structure* and *country-path photo* without keeping the dated 2010 look. Instead, we redesigned the entire frontend around a **Modern Card & Bento Grid** aesthetic:

1. **Sticky glass navbar with rich dropdowns & mobile drawer**: Replaced the heavy black masthead with a clean blurred sticky header (`LJ` monogram badge, pill navigation links, floating rounded `Travel` and `Technology` dropdown cards with descriptions, and a responsive mobile drawer).
2. **Homepage-only rounded hero & Bento spotlight row**: Turned the country-path banner into a rounded homepage hero card with a dark gradient overlay and quick CTAs, followed by a 3-card Bento row highlighting the **Latest Post**, **Travel Diaries**, and **Tech & Builds**, plus a 2-column visual post card grid. Inner pages stay clean and distraction-free without repeating the hero image.
3. **Light / Dark mode toggle**: Added CSS custom property themes (`:root` and `:root[data-theme="dark"]`) with an inline `<head>` script in `BaseHead.astro` so dark mode never flashes white on load.
4. **Reading time, category pills, and instant `Ctrl+K` search**: Added `src/utils/postMeta.ts` to compute reading times and map WordPress's generic `"Uncategorized"` posts to clean topic pills (`Technology`, `Travel`, `Journal`), category filter tabs on `/blog/`, older/newer post cards on articles, and a static `/search-index.json` endpoint powering a live `Ctrl+K` `<dialog>` search modal across all 48 posts and 10 pages.

### Commands run

```powershell
Set-Location "D:\Data\Daddy\My Drive\Documents\Important\Gemini\.gemini\wordpress-to-astro"
npm run build
git add src/styles/global.css src/components/BaseHead.astro src/components/Header.astro src/components/SearchModal.astro src/components/Footer.astro src/layouts/BlogPost.astro src/pages/index.astro src/pages/blog/index.astro "src/pages/blog/[...slug].astro" "src/pages/[...slug].astro" src/pages/archives.astro src/pages/404.astro src/pages/search-index.json.js src/utils/postMeta.ts
git commit -m "Redesign site with modern Bento grid, dark mode, reading times, and instant search"
git push

# Copied live verification screenshots into src/assets/
$dest = "D:\Data\Daddy\My Drive\Documents\Important\Gemini\.gemini\wordpress-to-astro\src\assets"
Copy-Item "C:\Users\leejo\.gemini\antigravity\brain\abffb1f3-ca2f-4450-8fb8-eee1966eefba\browser_sandbox\screenshots\step_18_shot_1.png" "$dest\modern-bento-light.png" -Force
Copy-Item "C:\Users\leejo\.gemini\antigravity\brain\abffb1f3-ca2f-4450-8fb8-eee1966eefba\browser_sandbox\screenshots\step_20_shot_1.png" "$dest\modern-bento-dark.png" -Force
Copy-Item "C:\Users\leejo\.gemini\antigravity\brain\abffb1f3-ca2f-4450-8fb8-eee1966eefba\browser_sandbox\screenshots\step_22_shot_1.png" "$dest\modern-search-modal.png" -Force
Copy-Item "C:\Users\leejo\.gemini\antigravity\brain\1363988f-2498-4358-9892-63cfe48c49ee\browser_evidence\abffb1f3-ca2f-4450-8fb8-eee1966eefba\final_step_24.png" "$dest\modern-article-dark.png" -Force
```

### Errors hit and how we fixed them

- **Legacy `"Uncategorized"` labels across 41 WordPress posts**: Displaying `"Uncategorized"` as a badge on almost every card looked unfinished. Adding a clean category helper in `src/utils/postMeta.ts` preserved explicit categories while mapping uncategorized entries to `Technology`, `Travel`, or `Journal` pills.
- **Preventing dark-mode flash on navigation**: Deferring theme detection to a module script causes a brief white flash when loading pages in dark mode. Running a tiny synchronous `is:inline` script in `BaseHead.astro` sets `data-theme` from `localStorage` or `prefers-color-scheme` before first paint.

### Screenshots

![Modern Bento homepage in light mode](../../assets/modern-bento-light.png)
*The redesigned Bento & Card homepage in light mode on `https://www.leejordan.co.uk/`.*

![Modern Bento homepage in dark mode](../../assets/modern-bento-dark.png)
*Toggling dark mode updates the entire Bento grid and glass navbar seamlessly.*

![Instant Ctrl+K search modal across posts and diaries](../../assets/modern-search-modal.png)
*Instant client-side search matching posts and standalone travel diaries via `/search-index.json`.*

![Modern distraction-free article layout in dark mode](../../assets/modern-article-dark.png)
*Inner post layout (`/blog/igoogle-tabs/`) with category pill, reading time, and elevated reading card.*

---

## Step 10: Installing Sveltia CMS for Browser-Based Content Management

### What we did and why

Writing Markdown files locally is great, but having a WordPress-like visual editor in the browser makes writing and editing posts from anywhere effortless. I installed **Sveltia CMS** — a fast, modern, Git-backed CMS — at `/admin/`:

1. **Admin SPA & Content Schema (`public/admin/index.html` & `public/admin/config.yml`)**: Configured both **Blog Posts** (`src/content/blog`) and **Standalone Pages & Diaries** (`src/content/pages`) with matching fields (`title`, `description`, `pubDate`, `updatedDate`, `draft`, `heroImage`, `categories`, `tags`, and Markdown `body`) and relative `../../assets` media paths so uploaded images still flow through Astro's WebP optimization pipeline.
2. **Built-in Cloudflare Worker GitHub OAuth (`worker/index.js` & `wrangler.jsonc`)**: Because the site already runs on Cloudflare Workers Static Assets, we embedded Sveltia's GitHub OAuth handler (`/auth`, `/callback`, and `/oauth/*` via `run_worker_first`) directly into the same `leejordan-blog` Worker instead of deploying a second Worker. That gives me **Sign In Using Access Token** immediately, **Work with Local Repository** in dev, and one-click **Sign In with GitHub** OAuth whenever GitHub client credentials are added.

### Commands run

```powershell
Set-Location "D:\Data\Daddy\My Drive\Documents\Important\Gemini\.gemini\wordpress-to-astro"
$env:NODE_OPTIONS = "--use-system-ca"
npm run build
npx --yes wrangler@latest deploy --dry-run

git add public/admin/index.html public/admin/config.yml worker/index.js wrangler.jsonc
git commit -m "Add Sveltia CMS admin dashboard and built-in Cloudflare Worker GitHub OAuth"
git push

# Fixed collection-level public_folder and pushed:
git add public/admin/config.yml
git commit -m "Fix Sveltia CMS collection-level relative public_folder paths"
git push

# Copied verified live Sveltia CMS screenshot into src/assets/
Copy-Item "C:\Users\leejo\.gemini\antigravity\brain\1363988f-2498-4358-9892-63cfe48c49ee\browser_evidence\1e79efb7-543b-4048-82bf-f76af16d4cb8\final_step_26.png" "src\assets\sveltia-cms-login.png" -Force
```

### Errors hit and how we fixed them

- **Sveltia CMS global `public_folder` validation error**: Setting `public_folder: ../../assets` at the top level of `config.yml` triggered a configuration banner on `/admin/` (`The configured public folder is invalid. It must be an absolute path starting with “/”.`). Checking Sveltia CMS's JSON schema confirmed that top-level `public_folder` requires a leading `/` (`/src/assets`), whereas collection-level `media_folder` and `public_folder` support entry-relative paths (`../../assets`). Moving `../../assets` onto the `blog` and `pages` collections resolved the error immediately.

### Screenshots

![Sveltia CMS sign-in screen live at www.leejordan.co.uk/admin/](../../assets/sveltia-cms-login.png)
*Sveltia CMS live at `https://www.leejordan.co.uk/admin/` with GitHub OAuth and Access Token sign-in.*

---

## Wrapping Up

With all 48 WordPress posts, 10 standalone pages, a modern Bento & Card layout with Light/Dark mode and instant search, **Sveltia CMS** at `/admin/`, dynamic archives, RSS feed, optimized local media, and legacy redirects live on **Astro + GitHub + Cloudflare Workers** at `https://www.leejordan.co.uk/`, my blog is now fast, modern, easy to edit in the browser, and free of WordPress maintenance overhead.





