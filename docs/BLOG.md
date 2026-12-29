# Publishing on ChemistrySonify

Copy `docs/blog-draft.json` to `src/content/blog/<lowercase-slug>.json`. The filename determines the URL. Replace each placeholder and store the cover under `src/content/blog/covers/`. Use a lowercase filename with hyphens and a JPEG, PNG or WebP extension. Keep unpublished assets out of `public/`.

Lead with a concrete question in the title, use the hook to open the story, and give the reader a reason to continue in the excerpt. Each section has a heading and one or more plain text paragraphs. Category and tags control the filters and related stories. Posts have no byline. Link to internal pages in section paragraphs with `[Create](create/?q=H2O&mode=walk)` or the paths `library/`, `scientists/`, `elements/`, `faq/` and `how-it-works/`. An optional `faq` array of plain-text `question` and `answer` objects appears after the sections. Reading time uses 200 words per minute, rounded up.

To include a structure, add an optional `formula` field and, where needed, an `identity` field naming the specific example in the existing catalogue. Verify the displayed model, source and sound before publishing. The viewer loads on demand and provides Image, Video, Sound and Share. Each article also has a button to share its permalink.

Keep `draft` true until review is complete. Set `publishAt` to a full ISO timestamp with a UTC offset and set `draft` to false to schedule. Each fresh build includes only posts whose publication time has arrived. Restart local dev after editing files. The feed lives at `/blog/rss.xml`. UI translations use the shared language bundles. Editorial text remains in the author's language.

## Scheduled builds

The GitHub Actions workflow requests a build at 03:30 UTC on Tuesdays and Saturdays, 09:00 in India. The Friday launch on January 15, 2027 has an additional build request at the same time. Set the repository secret `BLOG_BUILD_HOOK` to the Netlify build hook for the production branch and confirm the site URL in `site.config.js` before launch. With no secret, the workflow skips the request. The workflow must be on the default branch for scheduled runs. A release becomes visible after a successful build and deployment. Other builds also respect the publication timestamp.
