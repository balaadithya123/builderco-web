$file = "client/components/landing/landing.css"
$css = Get-Content -Path $file -Raw
# Fix sign filter - add bloom
$oldFilter = ".lv2-sign {
  left: 50%;
  top: 50%;
  z-index: 3;
  width: min(94vw, calc(100vh * 3.6));
  transform: translate(-50%, -58%);
  overflow: visible;
  will-change: filter;
  filter: drop-shadow(0 34px 46px rgba(0, 0, 0, 0.42));
}"
$newFilter = ".lv2-sign {
  left: 50%;
  top: 50%;
  z-index: 3;
  width: min(94vw, calc(100vh * 3.6));
  transform: translate(-50%, -58%);
  overflow: visible;
  will-change: filter;
  filter:
    drop-shadow(0 20px 40px rgba(0, 0, 0, 0.5))
    drop-shadow(0 0 30px rgba(255, 214, 170, 0.25));
}"
$css = $css.Replace($oldFilter, $newFilter)

# Set nav pill text color to white/light
$oldColor = ".lv2-nav__pill {
"
$newColor = ".lv2-nav__pill {
  color: rgba(255, 255, 255, 0.9);
"
# Actually just add color to the pill rule - find the opening brace area
$css = $css.Replace(
  ".lv2-nav__pill {\n  pointer-events: auto;",
  ".lv2-nav__pill {\n  color: rgba(255, 255, 255, 0.9);\n  pointer-events: auto;"
)

# Also fix nav link ghost hover color
$css = $css.Replace(
  ".lv2-nav__ghost:hover {\n  color: var(--onyx);\n}",
  ".lv2-nav__ghost:hover {\n  color: #fff;\n}"
)

Set-Content -Path $file -Value $css
Write-Host "Lighting v2 fixed"
