$file = "client/components/landing/landing.css"
$css = Get-Content -Path $file -Raw
$css = $css.Replace("@media (max-width: 760px) {@media (max-width: 760px) {", "@media (max-width: 760px) {")
Set-Content -Path $file -Value $css
Write-Host "Duplicate media query fixed"
