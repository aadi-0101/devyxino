# DEVYXINO website

Plain HTML, CSS and JavaScript. No build step.

## Preview on your computer
    python3 -m http.server 8000      # then open http://localhost:8000

## Deploy
- Netlify: drag the whole folder onto app.netlify.com/drop
- Vercel: import the folder or repo, framework preset "Other"
- GitHub Pages: push the folder to a repo, enable Pages from the root
- cPanel hosting: upload the contents into public_html

## Before going live
1. Open `js/content.js`: add your public email, projects and testimonials.
2. After you have a domain: `python3 tools/set-domain.py https://yourdomain.com`
3. Deploy again and submit sitemap.xml in Google Search Console.

## Notes
- The 404 page assumes the site sits at the domain root.
- 3D models are skipped on reduced-motion, data-saver, 2G/3G and very low-memory devices; still images show instead (the light background still runs, except reduced-motion shows one still frame).
- `_headers` is used by Netlify only.
