# Dated bed designs

Create one folder per batch, with a date in `YYYY-MM-DD` format. Use a category name in the batch folder, such as `Double Beds - 2026-12-02`, or add `catalogue.json` with `{"category":"double-beds"}`. Supported categories are `king-beds`, `queen-beds`, `double-beds`, `triple-beds`, `kids-beds`, and `bunk-beds`.

Inside a batch, create one folder per design, for example `Design 04 - Open Weave`. Each design needs these six files, as PNG or WebP:

- `black-frame` and `black-dressed`
- `gold-frame` and `gold-dressed`
- `ivory-frame` and `ivory-dressed`

The frame and dressed pictures for each colour must show the same bed, finish, camera angle, and size. Incomplete designs are skipped. `node scripts/prepare-dated-designs.cjs` checks the pairs, compresses them to WebP, and creates the build index. The three designs in the 2026-12-01 batch are standard two-person beds, so their category is `double-beds`.

For automatic website and Admin ingestion, commit and push the completed **WebP source files and batch metadata** to `main`. The GitHub deployment rebuilds the index and copies the images to cPanel. On the first production request after deployment, the server adds new listings and their matched image sets to Supabase, publishes complete listings, and archives the eleven original concept listings. It preserves existing Admin edits to an imported listing. A folder that exists only on this computer is invisible to cPanel and cannot update the live site.

The original PNG files may stay local as working files; the WebP files are the compact deployment source. Avoid committing `generated_paths.json`, which contains machine-specific paths.
