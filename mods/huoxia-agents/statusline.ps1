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

$parts = @($j.model.display_name)
if ($size -and $used -ne $null) { $parts += ('氣力 {0}k/{1}k' -f [math]::Round(($size - $used) / 1000), [math]::Round($size / 1000)) }
$fh = $j.rate_limits.five_hour
if ($fh -and $fh.used_percentage -ne $null) { $parts += ('時限 {0}%' -f [math]::Round(100 - $fh.used_percentage)) }
[Console]::Out.Write(($parts -join ' · '))
