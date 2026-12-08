# Germany Robotics Map 🤖

A website showing robotics **universities, startups, companies and research institutes** in Germany and nearby countries. It also has a section for **mechanical engineers** with job roles, a yearly **software ranking** chart and a weekly list of **new jobs**.

The website is plain HTML + CSS + JavaScript, with no framework. Most changes only need editing a spreadsheet (CSV) file.

---

## 📁 What's in this folder

```
germany-robotics-map/
├── index.html          ← page layout: sections, headings, text
├── style.css           ← colours, fonts, dark/light mode (colours are at the TOP)
├── app.js              ← map, chart and job list code (settings at the TOP)
├── data/               ← ⭐ YOUR DATA – you will edit these the most
│   ├── universities.csv     universities on the map
│   ├── companies.csv        startups, companies, research institutes
│   ├── job_roles.csv        the role cards in "For Mechanical Engineers"
│   ├── software_list.csv    which software the chart counts
│   ├── software_ranking.csv chart numbers (filled automatically, yearly)
│   ├── jobs.csv             job list (filled automatically, weekly)
│   └── last_updated.json    dates of the last updates (automatic)
├── scripts/            ← small Node.js programs (preview + updates)
├── .github/workflows/  ← the automatic weekly / yearly updates
├── package.json        ← list of the npm commands
└── README.md           ← this manual
```

---

## ▶️ Run the website on your computer

1. Open this folder in **VS Code** (File → Open Folder).
2. Open the terminal: **Ctrl + `** (the key below Esc).
3. Type:
   ```
   npm start
   ```
4. Open **http://localhost:3000** in your browser.
5. Leave it running while you work. Every time you save a file, the page reloads by itself.
6. To stop it: click in the terminal and press **Ctrl + C**.

**See it on your phone:** `npm start` also prints a link like `http://192.168.x.x:3000`. Open it on your phone while it's on the **same Wi-Fi**. If it doesn't load, allow Node.js through the Windows Firewall when Windows asks.

---

## 🧰 All commands

| Command | What it does |
|---|---|
| `npm start` | Preview the site on your computer (auto-reload) |
| `npm run update-jobs` | Fetch new jobs now (GitHub also does this every Monday) |
| `npm run update-software` | Update this year's software chart (GitHub also does this every 1 January) |
| `npm run test-api` | Test the connection to the job agency and show what it answers (use this if updates fail) |
| `npm run check-data` | Check your CSV files for mistakes. **Run this before publishing.** |

---

## ✏️ How to edit (recipes)

### Add a company, startup or research institute
1. Open `data/companies.csv` in Excel or VS Code.
2. Add a new row:
   ```
   name,type,focus,city,country,website,lat,lon
   My Robot GmbH,Startup,Logistics robots,Hamburg,Germany,https://example.com,53.5511,9.9937
   ```
   - `type` must be exactly **Startup**, **Company** or **Research**.
   - `focus` is free text, and new values appear in the "Robotics focus" filter automatically.
3. Save, then run `npm run check-data`.

### Add a university
Same as above, in `data/universities.csv`. The `programme` and `language` columns appear in the popup.

### Find latitude / longitude for a city
1. Go to **openstreetmap.org** and search the city or address.
2. Right-click the spot → **Show address**. The numbers on the left are `lat, lon`.
   (Google Maps also works: right-click the spot, and the first line is `lat, lon`.)

> ⚠️ **If a value has a comma in it**, put it in double quotes: `"M.Sc. Robotics, Cognition, Intelligence"`. Excel does this for you when you save as CSV.

> 💾 **Saving from Excel:** use **File → Save As → CSV UTF-8 (Comma delimited)**. The "UTF-8" part keeps letters like ü, ö and ä correct.

### Remove something
Delete its row and save.

### Add a software to the chart
Add a row to `data/software_list.csv`:
```
software,category,search_term
Fusion 360,CAD,Fusion 360
```
Then run `npm run update-software`. Categories with their own bar colour: CAD, Simulation, Programming & control, Robotics, Automation, Testing, Business / PLM.

### Change or add a job role card
Edit `data/job_roles.csv`.
- `keywords`: words that identify this role in a job title, separated by `|`. Lowercase is fine. German words work best, e.g. `konstrukt|design engineer`.
- `typical_software`: shown as chips on the card, separated by `|`.

### Change the job search terms
Open `scripts/update-jobs.js`. At the top is `SEARCH_TERMS`, a list you can edit.

### Change colours
Open `style.css`. The first lines hold all the colours, with notes, e.g.
`--startup-color: #f97316;   /* startup pins (orange) */`.
Pick colours at **htmlcolorcodes.com**. The dark-mode colours are just below, under `[data-theme="dark"]`.

### Change the title, headings or text
Open `index.html` and search (Ctrl + F) for the text you want to change.

### Change the starting map position
At the top of `app.js`: `START_CENTER`, `START_ZOOM` and `START_ZOOM_PHONE`.

---

## 🌍 Put the website online (first time only)

### 1. Create the repository on GitHub
1. Go to **github.com** → **+** (top right) → **New repository**.
2. Name: `germany-robotics-map`, set to **Public**, and **don't** tick "Add a README".
3. Click **Create repository**.

### 2. Upload this folder
**First time only:** move the two automation files into their special folder (Windows hides `.github` folders from some tools, so they were delivered in `move-to-github-workflows`):
```
mkdir .github\workflows
move move-to-github-workflows\*.yml .github\workflows
rmdir move-to-github-workflows
```

Then, in the VS Code terminal, inside this folder, run these one at a time (replace `YOUR-USERNAME`):
```
git init
git add .
git commit -m "First version"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/germany-robotics-map.git
git push -u origin main
```
A browser window may open asking you to log in to GitHub. Allow it.

### 3. Turn on GitHub Pages (the free website)
1. On the repository page: **Settings** → **Pages**.
2. Under **Source**, choose **Deploy from a branch**.
3. Branch: **main**, folder: **/ (root)**, then click **Save**.
4. Wait 1–2 minutes. Your site is at:
   **`https://YOUR-USERNAME.github.io/germany-robotics-map`**

### 4. Allow the automatic updates to save data
**Settings** → **Actions** → **General** → **Workflow permissions** → choose **Read and write permissions** → **Save**.

### 5. Run the first updates
**Actions** tab → **Weekly job update** → **Run workflow**. Do the same for **Yearly software ranking**. After about a minute, the website shows jobs and the chart.

📱 **On your phone:** open the link in Chrome → ⋮ menu → **Add to Home screen**.

---

## 🔁 Publish changes after editing

```
git pull
git add .
git commit -m "Describe what you changed"
git push
```
**Always run `git pull` first.** GitHub adds new job data every week, and `pull` brings it to your computer so the two copies don't clash.

You can also edit a CSV **directly on github.com**, even from the GitHub phone app: open the file → ✏️ pencil icon → edit → **Commit changes**. The site updates in 1–2 minutes. (Then run `git pull` on your computer next time.)

---

## 🛠️ Troubleshooting

| Problem | Fix |
|---|---|
| Page is blank or the map is missing | Use `npm start` instead of double-clicking `index.html`. Also check your internet, since the map and chart libraries load online. |
| A new row doesn't appear on the map | Run `npm run check-data`. It tells you which line is wrong. |
| Strange letters (Ã¼ instead of ü) | Re-save the CSV as **CSV UTF-8** in Excel. |
| `npm run update-jobs` says "failed 3 times" | Check your internet and try again later. The job agency's server sometimes goes down for maintenance. |
| Jobs fetch works but finds 0 jobs | The agency may have changed its API. Check https://github.com/bundesAPI/jobsuche-api for news. The code that reads the API is in `scripts/lib/jobsuche.js`. |
| GitHub sends a "workflow failed" email | Open the **Actions** tab, click the failed run and read the red step. The website keeps showing the last good data in the meantime. |
| `git push` is rejected | Run `git pull` first, then push again. |
| Phone can't open the `192.168…` link | Phone and laptop must be on the same Wi-Fi. Allow Node.js in Windows Firewall. |

---

## 📚 Data sources

- **Jobs & software counts:** Bundesagentur für Arbeit (German Federal Employment Agency) job search, through the public endpoint documented by [bundesAPI](https://github.com/bundesAPI/jobsuche-api)
- **Universities:** [DAAD International Programmes](https://www.daad.de/en/studying-in-germany/universities/all-degree-programmes/) and [Hochschulkompass (HRK)](https://www.hochschulkompass.de)
- **Companies:** VDMA Robotics + Automation, IFR, euRobotics, GTAI and the companies' own websites
- **Map:** © OpenStreetMap contributors (via the Leaflet library)

**About the numbers:** The software chart counts current job ads whose search matches each software name. It shows **demand trends**, not exact totals. Map pins show the **city**, not the exact building. Programme names are a starting point, so always confirm on the university's website before applying.
