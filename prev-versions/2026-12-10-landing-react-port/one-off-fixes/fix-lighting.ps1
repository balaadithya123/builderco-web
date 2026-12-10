$file = "client/components/landing/landing.css"
$css = Get-Content -Path $file -Raw
$startIdx = $css.IndexOf("/* Volumetric beams: haze + core + noise + source bloom per side. */")
$endIdx = $css.IndexOf("@media (max-width: 760px) {", $startIdx)
if ($startIdx -eq -1 -or $endIdx -eq -1) { throw "Could not find beam section" }

$newBeams = @"
/* Volumetric beams: haze + core + bloom + source with atmospheric diffusion. */
.lv2-beams {
  inset: 0;
  z-index: 1;
  pointer-events: none;
}
.lv2-beam {
  position: absolute;
  top: -10%;
  width: min(52vw, 700px);
  height: 130%;
  opacity: 0;
  transform-origin: 50% 0;
  will-change: opacity;
}
.lv2-beam--l {
  left: -14%;
  transform: rotate(20deg);
}
.lv2-beam--r {
  right: -14%;
  transform: rotate(-20deg) scaleX(-1);
}
.lv2-beam__haze,
.lv2-beam__core,
.lv2-beam__bloom,
.lv2-beam__noise,
.lv2-beam__source {
  position: absolute;
  display: block;
}
.lv2-beam__haze {
  inset: 0;
  clip-path: polygon(34% 0, 66% 0, 100% 100%, 0 100%);
  background: linear-gradient(
    to bottom,
    rgba(255, 230, 204, 0.55) 0%,
    rgba(255, 212, 162, 0.28) 30%,
    rgba(255, 186, 118, 0.11) 60%,
    transparent 90%
  );
  filter: blur(34px);
  mix-blend-mode: screen;
  -webkit-mask-image: linear-gradient(
    to bottom,
    #000 0%,
    rgba(0, 0, 0, 0.85) 50%,
    transparent 100%
  );
  mask-image: linear-gradient(
    to bottom,
    #000 0%,
    rgba(0, 0, 0, 0.85) 50%,
    transparent 100%
  );
}
.lv2-beam__core {
  inset: 0;
  clip-path: polygon(44% 0, 56% 0, 80% 100%, 20% 100%);
  background: linear-gradient(
    to bottom,
    rgba(255, 250, 238, 0.95) 0%,
    rgba(255, 230, 194, 0.45) 35%,
    rgba(255, 204, 154, 0.16) 70%,
    transparent 95%
  );
  filter: blur(10px);
  mix-blend-mode: screen;
  -webkit-mask-image: linear-gradient(
    to bottom,
    #000 0%,
    #000 58%,
    transparent 100%
  );
  mask-image: linear-gradient(
    to bottom,
    #000 0%,
    #000 58%,
    transparent 100%
  );
}
.lv2-beam__bloom {
  inset: 0;
  clip-path: polygon(48% 0, 52% 0, 60% 100%, 40% 100%);
  background: linear-gradient(
    to bottom,
    rgba(255, 255, 244, 0.6) 0%,
    rgba(255, 236, 204, 0.25) 40%,
    transparent 100%
  );
  filter: blur(18px);
  mix-blend-mode: screen;
  -webkit-mask-image: linear-gradient(to bottom, #000 0%, #000 60%, transparent 100%);
  mask-image: linear-gradient(to bottom, #000 0%, #000 60%, transparent 100%);
}
.lv2-beam__noise {
  inset: 0;
  clip-path: polygon(34% 0, 66% 0, 100% 100%, 0 100%);
  opacity: 0.14;
  mix-blend-mode: overlay;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.45' numOctaves='5' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23n)'/%3E%3C/svg%3E");
  -webkit-mask-image: linear-gradient(to bottom, #000, transparent 80%);
  mask-image: linear-gradient(to bottom, #000, transparent 80%);
}
.lv2-beam__source {
  top: -52px;
  left: 50%;
  width: 260px;
  height: 260px;
  margin-left: -130px;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    rgba(255, 255, 248, 1) 0%,
    rgba(255, 240, 210, 0.8) 18%,
    rgba(255, 210, 150, 0.45) 38%,
    rgba(255, 170, 100, 0.18) 58%,
    transparent 80%
  );
  filter: blur(14px);
  mix-blend-mode: screen;
}
@media (max-width: 760px) {
"@

$css = $css.Substring(0, $startIdx) + $newBeams + $css.Substring($endIdx)

# Improve floor shadow - make it more like a contact shadow
$oldFloor = ".lv2-floor-shadow {
  left: 50%;
  bottom: 13%;
  width: min(74vw, 860px);
  height: 150px;
  margin-left: min(-37vw, -430px);
  z-index: 2;
  opacity: 0;
  pointer-events: none;
  border-radius: 50%;
  background: radial-gradient(
    ellipse at center,
    rgba(0, 0, 0, 0.62) 0%,
    rgba(0, 0, 0, 0.34) 38%,
    transparent 72%
  );
  filter: blur(22px);
  transform: scaleY(0.42);
}"
$newFloor = ".lv2-floor-shadow {
  left: 0;
  right: 0;
  bottom: 8%;
  width: 100%;
  height: 220px;
  z-index: 2;
  opacity: 0;
  pointer-events: none;
  background: radial-gradient(
    ellipse 120% 60% at 50% 100%,
    rgba(0, 0, 0, 0.7) 0%,
    rgba(0, 0, 0, 0.35) 40%,
    rgba(0, 0, 0, 0.1) 70%,
    transparent 100%
  );
  filter: blur(28px);
}"
$css = $css.Replace($oldFloor, $newFloor)

# Improve floor glow - warmer and more visible
$oldFloorGlow = ".lv2-floor {
  left: 0;
  right: 0;
  bottom: 0;
  height: 34%;
  z-index: 2;
  opacity: 0;
  pointer-events: none;
  background: linear-gradient(
    to bottom,
    rgba(222, 84, 44, 0) 0%,
    rgba(222, 84, 44, 0.08) 52%,
    rgba(255, 148, 86, 0.19) 100%
  );
  border-top: 1px solid rgba(255, 160, 100, 0.08);
}"
$newFloorGlow = ".lv2-floor {
  left: 0;
  right: 0;
  bottom: 0;
  height: 40%;
  z-index: 2;
  opacity: 0;
  pointer-events: none;
  background: linear-gradient(
    to bottom,
    rgba(222, 84, 44, 0) 0%,
    rgba(222, 84, 44, 0.12) 40%,
    rgba(255, 158, 92, 0.28) 80%,
    rgba(255, 158, 92, 0.45) 100%
  );
  border-top: 1px solid rgba(255, 140, 80, 0.25);
}"
$css = $css.Replace($oldFloorGlow, $newFloorGlow)

# Improve sign drop shadow for more realism
$oldSignFilter = ".lv2-sign {
  left: 50%;
  top: 50%;
  z-index: 3;
  width: min(94vw, calc(100vh * 3.6));
  transform: translate(-50%, -58%);
  overflow: visible;
  will-change: filter;
  filter: drop-shadow(0 34px 46px rgba(0, 0, 0, 0.42));
}"
$newSignFilter = ".lv2-sign {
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
$css = $css.Replace($oldSignFilter, $newSignFilter)

Set-Content -Path $file -Value $css
Write-Host "Lighting updated successfully"
