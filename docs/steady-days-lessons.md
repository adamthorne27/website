# Publish Steady Days readings

Steady Days reads `https://adamthorne.com/api/lessons?date=YYYY-MM-DD`. The cPanel endpoint serves a matching file from `site/public/api/lessons/days/`. If a valid date has no file, it returns that date with an empty `articles` array.

## Publish or revise a day

1. Add `site/public/api/lessons/days/YYYY-MM-DD.json` using the schema in the Steady Days `LessonFeed.md` file. Include the original publisher’s public HTTPS URL as `sourceURL`.
2. Put compressed reading images in `site/public/api/lessons/images/` and use absolute `https://adamthorne.com/api/lessons/images/...` URLs in the JSON. Card thumbnails should be 1200 × 1200, text-free and crop-safe near the edges. Licensed source figures may retain their original aspect ratio; include descriptive alt text, the original caption, attribution, the license and any formatting changes.
3. Validate the response from the Steady Days project:

```sh
swiftc -module-cache-path /tmp/steady-days-swift-module-cache \
  SteadyDays/LessonFeed.swift Tests/LessonFeedChecks.swift \
  -o /tmp/lesson-checks
/tmp/lesson-checks /path/to/YYYY-MM-DD.json YYYY-MM-DD
```

4. Run `npm run verify` in this website repository.
5. Commit and push to `main`. The existing GitHub Actions workflow builds the site and uploads it to cPanel through FTPS.
6. Confirm both the published and unpublished responses:

```sh
curl -i 'https://adamthorne.com/api/lessons?date=YYYY-MM-DD'
curl -i 'https://adamthorne.com/api/lessons?date=2099-01-01'
```

The app needs no further release after `LessonFeedURL` is set once in `SteadyDays-Info.plist`.
