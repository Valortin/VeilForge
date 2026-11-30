# Run once from indexforge/frontend in PowerShell. Back up or commit first.
$obsolete = @('src/app/api/indices', 'src/lib/sosovalue.ts', 'src/components/indexforge-app.tsx', 'public/indexforge-logo.png', '.next')
foreach ($path in $obsolete) { if (Test-Path $path) { Remove-Item -Recurse -Force $path } }
Write-Output 'Migration cleanup complete. Run npm install; npm run dev'
