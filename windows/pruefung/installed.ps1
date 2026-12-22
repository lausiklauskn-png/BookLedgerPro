# Installiert den Prüfbau, startet ihn zweimal (erste, neustart) und entfernt ihn wieder. Nur auf dem GitHub-Windows-Rechner.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true') { throw 'Diese Probe läuft nur auf dem abgeschotteten GitHub-Rechner.' }
$appDir = Join-Path $env:LOCALAPPDATA 'BookLedgerPro'
$exe = Join-Path $appDir 'bookledgerpro.exe'
$env:BLP_WINDOWS_TEST_EXE = $exe
$env:BLP_WINDOWS_TEST_FOLDER = Join-Path $env:RUNNER_TEMP 'BLP Tresorordner Probe'
$env:BLP_WINDOWS_TEST_SAVE_FOLDER = Join-Path $env:RUNNER_TEMP 'blp-speichern-probe'
New-Item -ItemType Directory -Force $env:BLP_WINDOWS_TEST_FOLDER, $env:BLP_WINDOWS_TEST_SAVE_FOLDER, 'windows/pruef-out' | Out-Null
$setup = (Get-ChildItem windows/src-tauri/target/release/bundle/nsis -Filter '*-setup.exe' | Select-Object -First 1).FullName
function Run-Setup($file) {
  $process = Start-Process -FilePath $file -ArgumentList '/S' -PassThru
  if (!$process.WaitForExit(180000)) { $process | Stop-Process -Force; throw 'Installer hängt.' }
  if ($process.ExitCode -ne 0) { throw "Installer fehlgeschlagen: $($process.ExitCode)" }
}
function Phase($name) {
  $app = Start-Process -FilePath $exe -PassThru
  node windows/pruefung/installed.mjs $name "windows/pruef-out/$name.json"
  $code = $LASTEXITCODE
  $java = @(Get-CimInstance Win32_Process -Filter "name='java.exe'" | Where-Object ParentProcessId -eq $app.Id | ForEach-Object ProcessId)
  $engineSeen = $java.Count -ge 1
  Get-Process bookledgerpro -ErrorAction SilentlyContinue | Stop-Process -Force
  Start-Sleep -Seconds 3
  if ($name -in 'erste','neustart' -and $java.Count -and (Get-Process -Id $java -ErrorAction SilentlyContinue)) { throw 'Die Engine lief nach dem Schließen der App weiter.' }
  if ($code -ne 0) { throw "Abnahme fehlgeschlagen: $name" }
  if (!$engineSeen -and $name -in 'erste','neustart') { throw 'Die Java-Engine war nicht als Kindprozess der App zu sehen.' }
}
Run-Setup $setup
if (!(Test-Path (Join-Path $appDir 'runtime/jre/bin/java.exe'))) { throw 'Die mitgelieferte Java-Laufzeit fehlt in der Installation.' }
$registration = Get-ItemProperty 'HKCU:\Software\Classes\Applications\bookledgerpro.exe\shell\open\command'
if (!$registration.'(default)'.Contains('bookledgerpro.exe')) { throw '„Öffnen mit“ ist nicht eingetragen.' }
# NUR MESSUNG (Wegwerf-Zweig): derselbe Ablauf wie bisher, ohne Warten auf den Service Worker, zehnmal mit frischem Profil.
$profil = Join-Path $env:LOCALAPPDATA 'de.familyprojekt.bookledgerpro'
Write-Output ("Profilordner: " + ((Get-ChildItem $env:LOCALAPPDATA,$env:APPDATA -Directory | Where-Object Name -match 'bookledger' | ForEach-Object FullName) -join ' | '))
$rot = 0; $gruen = 0
for ($n = 1; $n -le 10; $n++) {
  Get-ChildItem $env:LOCALAPPDATA,$env:APPDATA -Directory | Where-Object { $_.Name -match 'bookledger' -and $_.FullName -ne $appDir } | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
  $env:BLP_WINDOWS_TEST_FOLDER = Join-Path $env:RUNNER_TEMP "BLP Tresorordner Probe $n"
  New-Item -ItemType Directory -Force $env:BLP_WINDOWS_TEST_FOLDER | Out-Null
  try { Phase 'erste' } catch { Write-Output "RUNDE $n ERSTER START ROT: $_"; continue }
  try { Phase 'neustart'; $gruen++; Write-Output "RUNDE $n GRUEN" } catch { $rot++; Write-Output "RUNDE $n ROT: $_" }
}
Write-Output "ERGEBNIS: $gruen gruen, $rot rot (zweiter Start)"
# Hart beenden zu verschiedenen Zeitpunkten der Worker-Einrichtung, danach zwei Starts
$rot = 0; $gruen = 0
foreach ($ms in 0,300,700,1200,2000,3000,4500,6500,9000,12000,16000) {
  Get-ChildItem $env:LOCALAPPDATA,$env:APPDATA -Directory | Where-Object { $_.Name -match 'bookledger' -and $_.FullName -ne $appDir } | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
  try { Phase "kurz$ms" } catch { Write-Output "ABBRUCH $ms ms ERSTER START ROT: $_"; continue }
  foreach ($start in 2,3) { try { Phase 'huelle'; $gruen++; Write-Output "ABBRUCH $ms ms, Start ${start}: GRUEN" } catch { $rot++; Write-Output "ABBRUCH $ms ms, Start ${start}: ROT $_" } }
}
Write-Output "ERGEBNIS ABBRUCH: $gruen gruen, $rot rot"
exit 0
