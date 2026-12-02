# Claude Code statusline：把這個 session 的 context 用量與額度寫給 Herdr 的 huoxia-agents mod，
# 檔名用 Herdr 給終端機的 HC_TERMINAL_ID（例如 t3.json），同時印出一行狀態列。
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
[Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
$raw = [Console]::In.ReadToEnd()
try { $j = $raw | ConvertFrom-Json } catch { exit 0 }

$dir = Join-Path $env:USERPROFILE '.config\herdr-app\data\huoxia\usage'
$utf8 = [Text.UTF8Encoding]::new($false)

$size = $null; $used = $null
$cw = $j.context_window
if ($cw) {
  $size = $cw.context_window_size
  $cu = $cw.current_usage
  if ($cu) { $used = [int64]$cu.input_tokens + [int64]$cu.cache_creation_input_tokens + [int64]$cu.cache_read_input_tokens }
  elseif ($cw.used_percentage -ne $null -and $size) { $used = [int64]($size * $cw.used_percentage / 100) }
}

$tid = $env:HC_TERMINAL_ID
if ($tid) {
  New-Item -ItemType Directory -Force $dir | Out-Null
  [IO.File]::WriteAllText((Join-Path $dir '_last-raw.json'), $raw, $utf8)
  $out = [ordered]@{
    terminal = $tid
    session  = $j.session_id
    model    = $j.model.display_name
    context  = [ordered]@{ used = $used; size = $size }
    limits   = $j.rate_limits
    updated  = (Get-Date).ToUniversalTime().ToString('o')
  }
  [IO.File]::WriteAllText((Join-Path $dir "$tid.json"), ($out | ConvertTo-Json -Depth 6 -Compress), $utf8)
}

# 一鍵設定時保留的舊 statusline（setup-statusline.ps1 寫的）：把同一份輸入交給它，印它的那一行。
# Claude Code 有 Git Bash 時用 bash 跑 statusline，沒有就用 cmd，這裡照做。
$nextFile = Join-Path $env:USERPROFILE '.config\herdr-app\data\huoxia\statusline-next.txt'
if (Test-Path $nextFile) {
  $next = [IO.File]::ReadAllText($nextFile, $utf8).Trim()
  if ($next) {
    try {
      $bash = @("$env:ProgramFiles\Git\bin\bash.exe", "${env:ProgramFiles(x86)}\Git\bin\bash.exe") | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
      $q = '"' + ($next -replace '(\\*)"', '$1$1\"' -replace '(\\+)$', '$1$1') + '"'
      $psi = New-Object Diagnostics.ProcessStartInfo
      if ($bash) { $psi.FileName = $bash; $psi.Arguments = '-c ' + $q } else { $psi.FileName = 'cmd.exe'; $psi.Arguments = '/d /s /c ' + $q }
      $psi.UseShellExecute = $false; $psi.RedirectStandardInput = $true; $psi.RedirectStandardOutput = $true
      $psi.StandardOutputEncoding = $utf8
      $p = [Diagnostics.Process]::Start($psi)
      $w = New-Object IO.StreamWriter($p.StandardInput.BaseStream, $utf8); $w.Write($raw); $w.Close()
      $o = $p.StandardOutput.ReadToEnd(); $p.WaitForExit(5000) | Out-Null
      [Console]::Out.Write($o)
      exit 0
    } catch {}
  }
}

$parts = @($j.model.display_name)
if ($size -and $used -ne $null) { $parts += ('氣力 {0}k/{1}k' -f [math]::Round(($size - $used) / 1000), [math]::Round($size / 1000)) }
$fh = $j.rate_limits.five_hour
if (-not $fh -or $fh.used_percentage -eq $null) { $fh = $j.rate_limits.seven_day }  # 只有每週額度的方案
if ($fh -and $fh.used_percentage -ne $null) { $parts += ('時限 {0}%' -f [math]::Round(100 - $fh.used_percentage)) }
[Console]::Out.Write(($parts -join ' · '))
