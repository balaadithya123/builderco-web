$file = "client/components/landing/SteelSignStage.tsx"
$css = Get-Content -Path $file -Raw
$old = @"
    if (dimsRef.current) {
      dimsRef.current.style.opacity = String(
        (0.45 + 0.55 * smooth(progress / 0.08)) *
          (1 - smooth((progress - 0.44) / 0.18)),
      );
    }

"@
$new = ""

if ($css -match [regex]::Escape($old)) {
  $css = $css -replace [regex]::Escape($old), $new
  Set-Content -Path $file -Value $css
  Write-Host "dimsRef opacity removed"
} else {
  Write-Host "OLD STRING NOT FOUND"
}
