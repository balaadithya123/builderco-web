$file = "C:\Users\gayat\dev\builderco-web\client\components\landing\landing.css"
$css = Get-Content -Path $file -Raw
$oldRail = ".lv2-rail {
  position: absolute;
  left: 0;
  right: 0;
  top: calc(50% + 120px);
  bottom: auto;
  z-index: 0;
  height: 120px;
  pointer-events: none;
  color: rgba(20, 21, 24, 0.16);
}"
$newRail = ".lv2-rail {
  display: none;
}"
$css = $css.Replace($oldRail, $newRail)
$oldRailSvg = ".lv2-rail svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}"
$css = $css.Replace($oldRailSvg, "")
$oldMarker = ".lv2-rail__marker {
  position: absolute;
  top: 92px;
  left: 8%;
  width: 12px;
  height: 12px;
  margin-left: -6px;
  border-radius: 50%;
  background: var(--terra);
  box-shadow:
    0 0 0 4px #de542c29,
    0 0 22px #de542ca6;
  transition: opacity 0.3s;
}"
$css = $css.Replace($oldMarker, "")
$oldMarkerAfter = ".lv2-rail__marker::after {
  content: """";
  position: absolute;
  inset: -10px;
  border-radius: 50%;
  border: 1px solid rgba(222, 84, 44, 0.45);
  animation: lv2-ping 2.4s cubic-bezier(0, 0, 0.2, 1) infinite;
}"
$css = $css.Replace($oldMarkerAfter, "")
Set-Content -Path $file -Value $css
Write-Host "Arc rail removed completely"
