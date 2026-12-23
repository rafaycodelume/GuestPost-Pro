# Refresh Ahrefs traffic

Run from the project root in PowerShell. If the key is already set in this
terminal, run `node scripts/refresh-ahrefs-traffic.mjs`.

To enter the key without displaying it:

```powershell
$env:AHREFS_API_KEY = [System.Net.NetworkCredential]::new("", (Read-Host "Ahrefs key" -AsSecureString)).Password
node scripts/refresh-ahrefs-traffic.mjs
```

The script requests estimated Google organic monthly visits for entries with
missing traffic or fewer than 1,000 visits. It saves each result in
`backend/src/ahrefsTraffic.js` and resumes on subsequent runs. Zero is a valid
Ahrefs estimate. It stops on API errors, including exhausted quota.

The [Metrics endpoint](https://docs.ahrefs.com/en/api/reference/site-explorer/get-metrics)
requires API access and has a 50-unit minimum per request. Check your plan's
allowance before running. Review and commit the generated file, then deploy
the backend. The key is never included in the generated file.
