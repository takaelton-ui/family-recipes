# Family recipes

A private recipe app for two people. Static files on GitHub Pages, data in Supabase, OneNote import through Microsoft Graph (read only).

- `parse.js` reads recipe text in English or Dutch and suggests ingredient names in the other language
- `ingredients.js` is the master ingredient list, English and Dutch, by supermarket group
- `store.js` talks to Supabase and OneNote; without settings in `config.js` the app runs as a demo
- `groceries.js` works out the grocery list from the planned recipes and what is at home
- `web.js` reads recipe websites (ingredients, steps, step photos, YouTube video)
- `supabase/functions/fetch-page` fetches a website for a signed-in member, and lets Google Gemini read photos, PDFs and YouTube videos (secret `GEMINI_API_KEY`)
- `icons.js` holds the icons (Phosphor, MIT) and shows one for recipes without a photo
- `app.js` and `style.css` hold the screens
- `supabase/003_stock.sql` adds the list of what is at home, with a status per product
- `supabase/011_nutrition.sql` keeps the nutrition of each recipe
- `supabase/016_where_to_buy.sql` keeps, per ingredient, whether it is bought at Albert Heijn or somewhere else (`shopping.js`)
- `supabase/015_ai_usage.sql` counts what the two AI functions use, for the row Google AI on the home page (only for the admin). New prices of Google are new lines in `public.ai_prices`
- `supabase/014_shared_labels.sql` shares labels between phones (used by home-label-printer) and turns on live updates of the grocery list
- `offline.js` and `sw.js` keep the apps and the last data on the device. `home-label-printer/sw.js` is the same file with other PAGES
- `supabase/006_usuals.sql` keeps what is bought often
- `supabase/005_albert_heijn.sql` remembers which Albert Heijn product you buy for an ingredient
- `supabase/004_groceries.sql` adds the planned recipes and the grocery list
- `supabase/001_recipes.sql` creates the tables, the access rules and private photo storage

## Setup

1. Run `supabase/001_recipes.sql`, `002_organize.sql`, `003_stock.sql`, `004_groceries.sql`, `005_albert_heijn.sql` and `006_usuals.sql`, in that order, in a new Supabase project.
   Deploy the `fetch-page` function with JWT verification on.
2. In Supabase, turn off new sign-ups and add one user per person (Authentication > Users).
3. Add each user to `public.members` with a name and colour. Only listed people can see anything.
4. Put the project URL and publishable key in `config.js`. Never put a secret key there.
5. For OneNote, register a single-page application with Microsoft for personal accounts, with the app's web address as redirect URI and the delegated permission `Notes.Read`. Put its client ID in `config.js`.

## Our Library

`library/` is a second app in the same project: the books and games at home. It uses the same sign-in and family list.

- Run `supabase/library.sql` in the SQL editor. It can be run again safely.
- Deploy `supabase/functions/library` as a function named `library`, with JWT verification on. It reads titles from photos with the same `GEMINI_API_KEY`.
- Book details, covers, summaries and authors come from Open Library and Wikipedia, straight from the browser.

### Tools and accessories

`library/tools.js` holds the Tools part: what is at home, where it lies, and what the projects still need.

- `supabase/021_tools.sql` adds `tool_places` (main places with places inside, such as a shelf or the toolbox), `tool_items`, `tool_projects` and `tool_needs`, with the first places and the lists for the office, the shower and the closet. It can be run again safely.
- `supabase/022_tool_shops.sql` puts Hornbach first in the shop links, with another shop as a backup, and names the Torx size of the screws. It can be run again safely.
- `supabase/023_tool_saws.sql` adds the saws, the workbench and the building parts that were still missing. It can be run again safely.
- `supabase/024_tool_floor_glue.sql` adds the strong glue for the beams on the floor. It can be run again safely.
- `supabase/025_tool_ceiling_test.sql` changes the notes of the ceiling screws and adds the wall paste. It can be run again safely.
- `library/guide/` holds the film Starter's guide to carpentry (`guide.mp4`, 1280 x 720) and its cover. The parts you can tap are the list `GUIDE` in `library/tools.js`. It lies outside `library/tools/` on purpose: the service worker keeps everything in there on the phone.
- `library/tools/ex/` holds the example pictures of the tools lists. They are our own drawings, so no shop photos are copied.
- The function `library` reads tools from photos (`tools`) and works out what a job needs (`job`).
- `tool_items.stock` is a list of `{"p": place, "n": how many}`, so one thing can lie in two places.
- `tool_places.climate` of a main place decides the advice about where things should live: `dry`, `damp`, or `swings` (hot in summer, cold in winter). `tool_places.plan` holds how to arrange a place.
- Links: `/family-recipes/library/?tool=<id>` and `?place=<id>`, used in the QR codes on labels.

`apps.js` is the "Our apps" page that every family app shows. Add an app to the list there and it appears everywhere.

## Who sees which app

- `supabase/010_family_access.sql` keeps, per person, which apps they may use. The database enforces it for Our Recipes and Our Library. The person marked `admin` in `public.members` decides, in Our apps > Who sees which app (`people/`).
- The label printer has no sign-in, so unticking it only takes it out of the menu. Pages in Claude are shared in Claude itself.
- Private links are added to `public.family_apps` in the SQL Editor, never in this public folder.
- New migrations: use `private.can_use('app id')` in policies. `private.is_member()` means "may use Our Recipes".

## Family home page

- `home/` is the front door: today (dinner, groceries, loans due, game for tonight), one search over recipes, stock, books and games, and the apps this person may use. Needs `supabase/012_family_home.sql` for the game of the evening.
- Links into the apps: `/family-recipes/?open=recipe.<id>`, `stock.<id>`, `groceries` or `week`; `/family-recipes/library/?item=<id>` or `?shelf=<id>`. With `&from=home`, Back returns to the home page.
- `FamilyApps.label([{ a, b, place, qr }])` in `apps.js` makes a link that opens the label printer with those labels ready.

## Backup

A private repository `family-backup` copies all tables and photos every night and can put them back; `supabase/013_backup.sql` gives it what it needs. New tables are included by themselves. Tables with a column named token, secret or password are never copied. On a new project, run the SQL files in this order: 001 to 009, `library.sql`, then 010 and later.

## Files

- The Files page (`home/#files`) shows the Excel orders and PDFs of the home plans. This folder is public, so the files stand in `files/` locked (AES-GCM) under names that say nothing. Titles and keys are in `public.house_files` (`supabase/026_house_files.sql`), only for people who may use "files".
- To add or renew a file: `python3 files/seal.py "Kitchen order.xlsx"`, commit the new `.bin`, and put its path, key and size in `public.house_files` in the SQL Editor. Never commit the open file or the key.

### Shopping lists

- `home/files.js` shows a live shopping list per room (`home/#files/kitchen`). What is on the lists stands in the locked file "Shopping lists.json" (`public.house_files`, id `lists`). What is bought stands in `public.house_items` (`supabase/027_house_items.sql`).
- Tools and materials that are also in Tools of Our Library count from there: at home there is "We have it" here. Ticking here adds the thing there, unticking takes it out again.
- To mark something as bought from the SQL Editor: `update public.house_items set got_at = now() where id = '...'` (or insert the row, with the id from the list). For a tool that lies at home, add it in Our Library, Tools.
- `files/pic/` has the small example pictures.

### Looking at files

- `home/view.js` shows a PDF or Excel file on the page (`home/#files/view/<id>`). It loads pdf.js 6.5.438 (`vendor/pdf/`, Apache 2.0) or SheetJS 0.18.5 (`vendor/xlsx.core.min.js`, Apache 2.0) only when a file is opened. Only use it for our own files.
- A PDF also has a reading version for the screen (`house_files.read`: path and key of a locked JSON with css, html and toc). `home/view.js` shows that, with text sizes and a list of chapters. Without it, the PDF itself is drawn.
