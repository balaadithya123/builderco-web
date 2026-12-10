$file = "client/components/landing/SteelSignStage.tsx"
$css = Get-Content -Path $file -Raw
# Remove dimension text group (9.41 M and 1.00 M)
$startIdx = $css.IndexOf("<g`n            ref={dimsRef}")
$endIdx = $css.IndexOf("</g>", $startIdx) + 4
if ($startIdx -eq -1 -or $endIdx -eq -1) { throw "Could not find dims group" }
$newDims = @"
          <g
            ref={dimsRef}
            opacity={0}
            stroke="#de542c"
            strokeWidth={1}
            fill="none"
          />
"@
$css = $css.Substring(0, $startIdx) + $newDims + $css.Substring($endIdx)
Set-Content -Path $file -Value $css
Write-Host "Dimension text removed"
