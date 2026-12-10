$css = Get-Content -Path "client/components/landing/landing.css" -Raw
$startIdx = $css.IndexOf(".lv2-nav__pill {")
$endIdx = $css.IndexOf(".lv2-nav__brand {")
if ($startIdx -eq -1 -or $endIdx -eq -1) { throw "Could not find nav pill section" }
$newNav = @"
.lv2-nav__pill {
  pointer-events: auto;
  position: relative;
  isolation: isolate;
  width: 100%;
  max-width: 1000px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 16px;
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background:
    linear-gradient(
      135deg,
      rgba(255, 255, 255, 0.08) 0%,
      rgba(255, 255, 255, 0.03) 50%,
      rgba(255, 255, 255, 0.06) 100%
    );
  -webkit-backdrop-filter: blur(28px) saturate(1.2);
  backdrop-filter: blur(28px) saturate(1.2);
  box-shadow:
    0 24px 48px -12px rgba(0, 0, 0, 0.5),
    inset 0 1px 0 rgba(255, 255, 255, 0.12);
  transition:
    background 0.35s,
    box-shadow 0.35s,
    border-color 0.35s;
}
.lv2-nav__pill::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  pointer-events: none;
  background:
    radial-gradient(
      ellipse 600% 40% at 50% 0%,
      rgba(255, 255, 255, 0.12),
      transparent 60%
    );
}
.lv2-nav__pill.is-scrolled {
  border-color: rgba(255, 255, 255, 0.22);
  box-shadow:
    0 28px 56px -14px rgba(0, 0, 0, 0.6),
    inset 0 1px 0 rgba(255, 255, 255, 0.18);
}
"@
$css = $css.Substring(0, $startIdx) + $newNav + $css.Substring($endIdx)
# Update nav colors for dark glass
$css = $css.Replace("color: var(--ink);", "color: rgba(255, 255, 255, 0.85);")
$css = $css.Replace(".lv2-nav__link:hover {`n  background: rgba(20, 21, 24, 0.06);`n  color: var(--onyx);`n}", ".lv2-nav__link:hover {`n  background: rgba(255, 255, 255, 0.1);`n  color: #fff;`n}")
$css = $css.Replace(".lv2-nav__ghost {`n  display: none;`n  padding: 0 8px;`n  font-size: 14px;`n  font-weight: 500;`n  color: var(--ink);`n  transition: color 0.2s;`n}", ".lv2-nav__ghost {`n  display: none;`n  padding: 0 8px;`n  font-size: 14px;`n  font-weight: 500;`n  color: rgba(255, 255, 255, 0.8);`n  transition: color 0.2s;`n}")
Set-Content -Path "client/components/landing/landing.css" -Value $css
Write-Host "Nav updated successfully"
