# Grand View Camp Kitchen

The menu planner for the Grand View Camp kitchen (8,300 ft). Scott plans retreats in the browser. The live recipes, templates, and menus stay in a Google Sheet in his Drive. Updating a recipe never requires a GitHub commit. Commits are only for changes to this app.

The published site, after the setup steps below, is:

**https://skyhart1377.github.io/GVC_Kitchen_System/**

The site is a static page. It does not have a server of its own. Google sign-in and the spreadsheet are what keep headcounts and prices off the public web page. Anyone can load the app shell. Only a Google account that can open the spreadsheet can see the data.

## Why this stack

- **Vite + React + TypeScript.** Vite builds a plain website GitHub Pages can host. React keeps each screen in its own file, so later pieces (Kitchen Mode, PDFs, the oven planner) can be added without a rewrite. TypeScript checks that a recipe id is not passed where an ingredient id belongs.
- **No UI kit and no state library.** The kitchen book is small enough for one stylesheet and one in-memory copy of the sheet. Fewer dependencies means less to update.
- **Vitest** tests the headcount math and the spreadsheet logic without calling Google.
- Runtime dependencies are only React and ReactDOM.

## Architecture

```
Browser
  Setup screen  →  client ID, spreadsheet ID, and editor email (this browser only)
  Google sign-in  →  short-lived access token
  Screens  →  KitchenRepository  →  TableStore
                                      ├─ Google Sheets API  →  Scott's spreadsheet
                                      └─ Practice notebook  →  this browser only
```

One chain, linked by stable ids (not by row position):

```
Ingredients
    ↑
RecipeIngredients  →  Recipes
                         ↑
              MealTemplateItems  →  MealTemplates
                         ↑
              RetreatMealItems  →  RetreatMeals  →  Retreats
```

A meal template stores recipe ids, not a copy of the ingredient lines. A side swap on one retreat changes that retreat's meal item only. Editing the recipe itself updates every place that still points at it.

Tabs the app creates:

| Tab | What a row is |
| --- | --- |
| Ingredients | One food, stored once |
| Recipes | Name, tested servings, instructions, dietary tags |
| RecipeIngredients | How much of one ingredient **one person** gets |
| MealTemplates | A reusable meal, such as Burger Bar |
| MealTemplateItems | A recipe link inside a template |
| Retreats | Name, dates, season + year, guest count, staff count, dietary counts |
| RetreatMeals | One day and meal slot on one retreat |
| RetreatMealItems | The dishes on that meal, including any side swap |

Ids look like `rec_m5k2p8ab`. Renaming a row or sorting the sheet does not break links. Columns are matched by the header name, so a column typed by hand is kept. `GroupProfiles`, `Orders`, and `OrderLines` are created with the other tabs. `OrderReports` is named in `src/data/schema.ts` and is not created yet.

Who can edit: the editor email saved on the setup screen stays the owner label. Anyone who signs in with that email, or with a grandviewcamp.org address, sees Save and Delete. Other signed-in accounts are view-only. There is no role-admin screen. The real lock is still the spreadsheet's sharing settings in Google Drive. See `src/auth/access.ts`.

Headcount: guests + staff. A blank per-meal override uses the retreat number. Dietary counts are never subtracted. That rule lives in `src/domain/scaling.ts`. High-altitude baking changes are not applied yet; when they are, they belong in that same file. `src/domain/units.ts` only tidies the display (48 tbsp becomes 3 cups).

## What you can do in this version

- Sign in with Google, or use a practice notebook that never touches Google.
- Add, edit, and delete ingredients, recipes, meal templates, and retreats.
- Build a recipe from ingredient links, with a tested yield and a per-person amount.
- Build a meal template from live recipe links.
- Place a template or a single recipe on a retreat day and meal slot.
- Swap or remove a dish on one retreat without changing the template.
- View mode (the default) shows only days and meals that have food. Edit menu mode shows the full grid plus the guest, staff, and dietary counts.
- Scaled amounts follow the headcount. People with dietary restrictions stay inside the total.
- Home shows the retreat that is underway and the next ones.
- Dark mode is the default (a forest-green theme). Light mode is the sun/moon switch in the sidebar and in Settings.
- Lists are compact tiles. The name opens the full page. Details, on recipes, retreats, and ingredients, opens a quick reference.
- A retreat opens on a calendar of only the days the group is here, with prep, oven, ordering, guest, and kitchen-screen views.
- Group profiles remember who a group is, how they eat, and last year's menu.
- The published site can be installed as an app (a home-screen icon) on the kitchen computer, a phone, or a tablet.

## Setup Scott does once

You need a Google account, about twenty minutes, and the kitchen computer's browser. Nothing here is typed into the GitHub code.

### 1. Turn on GitHub Pages

This only works after the app code is on the `main` branch.

1. Open the repository on GitHub: [Skyhart1377/GVC_Kitchen_System](https://github.com/Skyhart1377/GVC_Kitchen_System).
2. Click **Settings**, then **Pages**.
3. Under **Build and deployment**, set **Source** to **GitHub Actions**.
4. Wait for the **Deploy to GitHub Pages** workflow to finish (the Actions tab). The site address is `https://skyhart1377.github.io/GVC_Kitchen_System/`.

If the repository is private, GitHub Pages needs a paid GitHub plan. A public repository can use Pages for free. The spreadsheet stays private either way.

### 2. Create the spreadsheet

1. In Google Drive, click **New → Google Sheets**.
2. Name it `GVC Kitchen Database`.
3. Leave the grid empty. The app will add the tabs.
4. Copy the address from the browser. It looks like `https://docs.google.com/spreadsheets/d/long-id-here/edit`.

### 3. Create the Google sign-in client

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Create a project named `Grand View Camp Kitchen`.
3. Open **APIs & Services → Library**, search for **Google Sheets API**, and click **Enable**.
4. Open **APIs & Services → OAuth consent screen**.
   - If this Google account is a work (Workspace) account and the screen offers **Internal**, choose Internal. Then only people in that Workspace can sign in.
   - Otherwise choose **External**, leave the app in **Testing**, and under **Test users** add the editor Gmail address. While the app is in Testing, only those test users can sign in.
   - Fill in an app name (`Grand View Camp Kitchen`) and a support email. You can skip the logo.
5. Open **APIs & Services → Credentials → Create credentials → OAuth client ID**.
6. Application type: **Web application**.
7. Under **Authorized JavaScript origins**, add this origin and nothing after it:

   `https://skyhart1377.github.io`

   Do not add `/GVC_Kitchen_System`. Google rejects a path in an origin.

   Also add `http://localhost:5173` if someone will try the app on a computer before it is published.

8. Leave **Authorized redirect URIs** empty. This app does not use a redirect.
9. Copy the **Client ID**. It ends with `.apps.googleusercontent.com`.

### 4. Connect them in the app

1. Open `https://skyhart1377.github.io/GVC_Kitchen_System/`.
2. Paste the client ID, paste the spreadsheet link, and type the editor email. These stay in that browser. They are not saved in GitHub.
3. Choose **Save and sign in**, and pick that same Google account. If no Google window appears, allow pop-ups for the site.
4. Open **Settings** and click **Create the spreadsheet tabs** once. That writes the header row on each tab. Running it again does not erase recipes.
5. Repeat step 2 on the phone or tablet. Each browser keeps its own copy of the connection.

Anyone with a grandviewcamp.org account can make changes. The owner email stays the owner label. A non-camp account stays view-only. Do not build a second password.

## Day to day

1. Add ingredients.
2. Add a recipe and enter the amount of each ingredient for **one person**.
3. Bundle recipes into a meal template.
4. Add a retreat with dates, season, year, guests, and staff.
5. Choose **Edit menu**, then put a template or a single recipe on a day and a meal slot.
6. A swap on that retreat stays on that retreat. The template is unchanged.
7. **View menu** hides empty days. Open a meal to see the scaled amounts.

Sign-in lasts about an hour, then Google asks again. That is normal.

**Practice notebook.** On the first screen, **Use a practice notebook** stores a fake book in that browser. Use it to learn the screens. It is not the camp spreadsheet. Erase it from Settings.

## Check that it works

Automated checks (from a terminal, in this folder):

```bash
npm install
npm test
npm run build
```

By hand, in the practice notebook or the real sheet:

1. Add an ingredient named Salt.
2. Add a recipe that serves 1, with 2 tbsp of salt per person.
3. Add a template that contains that recipe, and a second recipe as a side.
4. Add a retreat for a three-day span with 80 guests, 6 staff, and 5 gluten-free. The header should say **86 to feed**, not 81.
5. In **Edit menu**, place the template on the middle day's lunch. Swap the side. Open the template again and confirm the original side is still there.
6. Open the meal and confirm the salt line reads **3 cups** for 24 people, or the matching tidy amount for 86.
7. Switch to **View menu**. Only the day you filled in should appear.
8. Toggle light and dark. Both should remain readable.

## For the next person who edits the code

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build
```

| Folder | What it is |
| --- | --- |
| `src/ui` | Screens. Hash routes (`#/retreats/...`) so Pages does not need a server. |
| `src/domain` | Headcount, dates, placing a template, side swaps, unit tidy. No Google calls. |
| `src/data` | Tab names, the repository, the Sheets client, the practice notebook, the offline copy. |
| `src/auth` | Google sign-in and the owner/viewer check. |
| `public` | The installable-app manifest and the offline page cache. |

`public/config.json` is gitignored. `public/config.example.json` shows the shape. Prefer the setup screen so the ids never land in git.

The Sheets client rewrites one tab per save. That is fine at kitchen scale. It sends back columns it does not understand, so a hand-added column survives.

## What milestone 2 added

- Baked recipes can flag 8,300 ft suggestions for leavening, sugar, liquid, yeast, flour, oven temperature, and proofing. The scaled amount stays the full recipe times the headcount.
- Each meal with pans is checked against the Blodgett and the Montague. A warning appears when the load does not fit, needs a second temperature, or uses the Montague.
- Phone and tablet get Kitchen mode: large type and a checklist. The desktop stays on the normal retreat view.
- A retreat can be copied onto new dates, or archived. An archived retreat keeps a frozen copy of its recipes.
- A recipe can name a substitute for a dietary tag. The substitute is cooked for that count, on top of the full meal.
- Guest menu, wall menu, and prep sheet can be printed or saved as PDF from the browser.
- Opening the app as the editor adds any missing tabs or columns without moving existing cells. The full column list is in `SCHEMA.md`.

## What milestone 3 added

- A dish can be marked dietary-only, on a template or on one retreat. It scales to that diet’s count. A recipe used as a substitute does this even before the marker is filled in. The main dish still feeds everyone.
- Guests who are both gluten-free and dairy-free have their own count. They stay inside the guest total and are added to both the gluten-free and dairy-free lines.
- Per-serving amounts keep about six significant figures. The screen still shows a short, friendly number.
- Ingredients can store a US Foods item number, pack size, pack unit, case price, vendor, and storage location.
- Meal templates have drinks, dressings, pans and utensils, chafer count, and a prep timeline, shown on the retreat and the prep sheet.
- A recipe can name its oven: Blodgett, Montague, combi, Alto-Shaam, griddle/stovetop, or none. The cavity check skips methods that are not those four ovens.
- Recipe categories include main, side, salad, bread, dessert, drink, breakfast, and other. Older values such as Beverage still open.
- A recipe or ingredient with a blank amount or unit still opens. If the notes say Estimated, the row shows an Estimated badge.

## What Phase 1 added

- Sign-in stays quiet after the first consent. The session is kept in this browser. A new Google window opens only when you click Sign in, or when Google says the permission is missing.
- The left menu stays. Settings and the sun/moon switch live there. Lists that can be filtered put those filters beside the cards. Recipe, template, and retreat details open in a drawer on the right. Ingredients and the pantry stay tables. On a phone the left menu is the top-left button.
- The menu calendar shows days across and meals down, by week or by the whole retreat. The guest PDF is that same calendar, landscape, one week per page, dish names only.
- Pop out meal plan opens one named window for the kitchen monitors. It shows the scaled recipes, pans, utensils, chafers, prep notes, swaps, and a cook timeline. It does not edit.
- Home reminds you when a recipe’s lead time has started. A group profile can cook extra protein. A meal can hold a one-off item, a serve time, and helper tasks. Back-to-back protein or starch is flagged. The same food later the same day is called out. Usable percent shows the amount to buy. A tweak log sits on the recipe. Plan B recipes can be filtered. Cost per guest uses priced lines whose unit matches the pack.
- The last sheet read is still cached. A Sunday–Saturday slice of that read is stored with it.
- Pantry is a live tab with a storage location. Demeter can edit that tab in the sheet. A retreat Ordering tab builds a grocery list by source, stores the order on the sheet, and can download a US Foods import file. Par levels, truck check-in, calendar sync, Drive backup, and a settings wiki are not in this build.

Hyperion and Demeter should use the same tabs and id columns, not a second copy of the recipes. `SCHEMA.md` is the list to match.
