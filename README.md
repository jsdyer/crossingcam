# Crossing Cam

[Play the five questions](https://coolcode.ca/crossingcam/) · [Explore the camera records](https://coolcode.ca/crossingcam/#explore) · [Find a lynx](https://coolcode.ca/crossingcam/#record=44)

By Jeffrey Dyer. Compare people and animals recorded at wildlife crossings along the Trans-Canada Highway in Banff National Park. Original illustrations accompany historical counts. The archive has no photos or live camera feeds.

<!-- coolcode:guide -->
Open TCH Beehive East for 2015. From January 9 to November 26 the camera recorded 13 grizzly bears and 11 hikers and runners. Select either bar to check its column in CSV record 11. Repeat appearances can count more than once. Filter by a species to find other records or save the matching rows.
<!-- /coolcode:guide -->

## What the counts show

Parks Canada’s [Wildlife Crossing Structures – Banff](https://open.canada.ca/data/en/dataset/d5fd45b9-7c70-4339-a68b-e60d7cbf42e8) includes a [bilingual CSV](https://open.canada.ca/data/dataset/d5fd45b9-7c70-4339-a68b-e60d7cbf42e8/resource/bd8c589f-4023-4f37-8e07-d948a8fcb6d0/download/banff_np_wildlife_crossing_structures_2014-2017_data.csv). The file metadata gives April 29, 2024 as the resource modification date. The [saved CSV](sources/banff-2014-2017.csv) was checked on December 23, 2026. The record numbers include the English and French header rows. The first observation is therefore record 3.

* The 181 rows cover image dates from 2014 to 2017. Each lists a region, location, year, first and last image date and counts in nine categories. The comparison in each question uses two cells in one row. A correct answer earns one point. Replays sample new pairs without ties, missing figures or zeros.
* Trimming outer whitespace gives 60 location labels. East and west labels can refer to the same structure. The two spellings “TCH Redearth OP-East” and “TCH Redearth OP- East” remain separate. The park description also mentions Highway 93 South in Kootenay, but every location in this CSV begins with TCH.
* Detection counts may include repeat appearances. Image dates cannot establish camera uptime, individual animals, preference, population size or comparable annual rates. A blank and an explicit zero are different. Choosing a subject filters for a positive value in that column.
* Bar lengths use the largest count in that row as 100%. The numbers show counts. At [TCH Buffalo UP in 2016](https://coolcode.ca/crossingcam/#record=24), the elk bar reaches the maximum of 2,166. The horse riders bar is 425 ÷ 2,166, about 19.6% as long. These bars are independent of the game score.
* CSV exports use ISO dates and retain the publisher’s row numbers, trimmed names and empty cells. The original dates use day/month/year. Guesses and searches stay in the tab. Copied links include a record number only. The shared CoolCode loader provides navigation and aggregate visit counts.

This independent adaptation contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). The bundled DM Sans font includes its [licence](web/body-OFL.txt).

## Expand or customize

1. Edit `web/presets.json` to choose a starting record, example chips and opening questions. A question is an array of the CSV record number and two subject IDs from `web/model.mjs`, for example `[61, "deer", "elk"]`. Every pair must have two different positive counts. The explorer accepts any row in the active edition.
2. This release is a fixed historical edition. There is no scheduled collection or API key. To check for a replacement, run `python3 scripts/collect.py --download /tmp/banff-candidate.csv` using a new path. Compare the candidate with the saved file. Verify the publisher’s dates and definitions, rows, count fields, blank cells, filtering and location labels. Check comparable records by region, trimmed label and year. The importer rejects changed schemas and unexpected roads. Review those before changing it.
3. Keep the saved edition, extract and existing links valid. A reordered or expanded publication needs a separately named file and a distinct route for its record numbers. Only update `source.json` after reviewing the publisher URL, checked date, filename and SHA-256. Run `python3 scripts/collect.py` for the reviewed edition. Update the marked guide, index text, examples, metadata, tests and hub notes together. A mismatched file digest stops regeneration.
4. Test and build with Python 3.12 and Node 24. The static build and local tests use committed data. Playwright is only needed for browser checks.

```sh
python3 scripts/collect.py --check
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install chromium
python3 tests/browser_smoke.py
python3 -m http.server 8000 --directory dist
```

Review the page at [localhost](http://localhost:8000/). Commit the source, tests, documentation and reviewed data on main. Verify the author and committer noreply addresses before pushing. GitHub Actions checks the app and publishes only `dist/` with Pages set to GitHub Actions. Verify both the quiz and a record link on the public site. Follow the [CoolCode publishing checklist](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md) for catalogue, guide, dataset, watchdog, visitor registry and sitemap updates.
