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
# NUR MESSUNG: alter Stand mit aktivem Worker, dann neuer Stand darüber installiert, danach fünf Starts. Sechs Runden.
$je = @{}
foreach ($n in 1..10) {
  Get-ChildItem $env:LOCALAPPDATA,$env:APPDATA -Directory | Where-Object { $_.Name -match 'bookledger' -and $_.FullName -ne $appDir } | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
  Run-Setup (Resolve-Path 'alt/alt-setup.exe').Path
  try { Phase 'kurz12000' } catch { Write-Output "WECHSEL $n ERSTER START ALT ROT: $_"; continue }
  try { Phase 'huelle'; Write-Output "WECHSEL $n alt, Start 2: GRUEN" } catch { Write-Output "WECHSEL $n alt, Start 2: ROT" }
  Run-Setup $setup
  foreach ($start in 1..5) { if (!$je[$start]) { $je[$start] = @(0,0) }
    try { Phase 'huelle'; $je[$start][0]++; Write-Output "WECHSEL $n neu, Start ${start}: GRUEN" } catch { $je[$start][1]++; Write-Output "WECHSEL $n neu, Start ${start}: ROT" } }
}
foreach ($start in 1..5) { Write-Output "ERGEBNIS WECHSEL neu, Start ${start}: $($je[$start][0]) gruen, $($je[$start][1]) rot" }
exit 0
