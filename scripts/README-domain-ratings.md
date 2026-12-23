# Refresh catalog Domain Ratings

The script uses the [Ahrefs free Domain Rating endpoint](https://docs.ahrefs.com/en/api/reference/public/get-domain-rating-free). Ahrefs requires an API key and attribution under its Domain Rating License.

From the project root in PowerShell, set `AHREFS_API_KEY` in the local environment, then run:

```powershell
node scripts/refresh-domain-ratings.mjs --dry-run
node scripts/refresh-domain-ratings.mjs
```

The script checks catalog entries whose original DR is missing, saves each successful result in `backend/src/domainRatings.js`, and resumes remaining entries on the next run. It stops on an API error or rate limit. Review and commit the generated data, then deploy the backend. The key is never written to the generated file.
