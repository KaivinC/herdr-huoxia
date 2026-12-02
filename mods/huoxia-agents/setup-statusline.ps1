param([string]$Script)
# Point Claude Code's statusline at huoxia's statusline.ps1 (Windows).
# - Backs up ~/.claude/settings.json to settings.json.bak-huoxia.
# - Keeps an existing statusline: its command is saved to data/huoxia/statusline-next.txt and
#   statusline.ps1 passes the payload on to it, so the old line still shows.
# - Edits only the "statusLine" entry as text, so the rest of the file keeps its formatting.
# Prints one word: already | done | error:<reason>
$ErrorActionPreference = 'Stop'
try {
  $utf8 = New-Object Text.UTF8Encoding $false
  $f = Join-Path $env:USERPROFILE '.claude\settings.json'
  $data = Join-Path $env:USERPROFILE '.config\herdr-app\data\huoxia'
  New-Item -ItemType Directory -Force $data | Out-Null
  if (Test-Path $f) { $txt = [IO.File]::ReadAllText($f, $utf8); Copy-Item $f "$f.bak-huoxia" -Force }
  else { New-Item -ItemType Directory -Force (Split-Path $f) | Out-Null; $txt = "{}" }
  if (-not $txt.Trim()) { $txt = "{}" }
  $j = $txt | ConvertFrom-Json
  $old = $null
  if ($j.PSObject.Properties['statusLine']) { $old = $j.statusLine.command }
  if ($old -and $old -match 'huoxia') { 'already'; exit 0 }
  $next = Join-Path $data 'statusline-next.txt'
  if ($old) { [IO.File]::WriteAllText($next, $old, $utf8) } elseif (Test-Path $next) { Remove-Item $next }

  $path = $Script.Replace('\', '/')
  $cmd = 'powershell -NoProfile -ExecutionPolicy Bypass -File "' + $path + '"'
  $esc = $cmd.Replace('\', '\\').Replace('"', '\"')
  $entry = '"statusLine": { "type": "command", "command": "' + $esc + '" }'

  # Replace an existing "statusLine": {...} (no nested objects inside), else insert after the first "{".
  $re = New-Object Text.RegularExpressions.Regex '"statusLine"\s*:\s*\{[^{}]*\}'
  if ($re.IsMatch($txt)) { $new = $re.Replace($txt, $entry.Replace('$', '$$'), 1) }
  else {
    $i = $txt.IndexOf('{')
    $rest = $txt.Substring($i + 1)
    $sep = if ($rest.Trim().StartsWith('}')) { '' } else { ',' }
    $new = $txt.Substring(0, $i + 1) + "`n  " + $entry + $sep + $rest
  }
  $check = $new | ConvertFrom-Json
  if (-not ($check.statusLine.command -match 'huoxia')) { throw 'edit did not apply' }
  [IO.File]::WriteAllText($f, $new, $utf8)
  'done'
} catch { 'error:' + $_.Exception.Message }
