# 活俠傳 Herdr：安裝／更新（Windows）
# 在 repo 資料夾裡執行：  powershell -ExecutionPolicy Bypass -File install.ps1
# 不在 repo 裡執行時，會先用 git（或 gh）把 repo 抓到暫存資料夾。repo 是 private 的話，要有存取權限。
# 更新時保留：選的背景、角色與表情、報信設定、用量資料、Claude statusline 設定（都不在被覆蓋的檔案裡）。
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
$Repo = 'KaivinC/herdr-huoxia'
$utf8 = New-Object Text.UTF8Encoding $false

# 1. 來源：這個腳本所在的 repo，或抓一份新的
$src = $PSScriptRoot
$tmp = $null
if (-not $src -or -not (Test-Path (Join-Path $src 'layouts\huoxia.json'))) {
  $tmp = Join-Path ([IO.Path]::GetTempPath()) ('herdr-huoxia-' + [guid]::NewGuid().ToString('N'))
  Write-Host "下載 $Repo …"
  if (Get-Command gh -ErrorAction SilentlyContinue) { gh repo clone $Repo $tmp -- --depth 1 --quiet }
  elseif (Get-Command git -ErrorAction SilentlyContinue) { git clone --depth 1 --quiet "https://github.com/$Repo.git" $tmp }
  else { throw '需要 git 或 gh 才能下載（或先手動 clone repo，再在裡面執行 install.ps1）' }
  if (-not (Test-Path (Join-Path $tmp 'layouts\huoxia.json'))) { throw '下載失敗：請確認你有這個 repo 的存取權限' }
  $src = $tmp
}

# 2. 目的地：Herdr 的設定資料夾
$dst = if ($env:HERDR_APP_HOME) { $env:HERDR_APP_HOME } else { Join-Path $env:USERPROFILE '.config\herdr-app' }
New-Item -ItemType Directory -Force $dst | Out-Null
$layout = Join-Path $dst 'layouts\huoxia.json'
$fresh = -not (Test-Path $layout)

# 3. 記下目前選的背景（「換背景」會改寫 layout 檔）
$bgRe = '("background"\s*:\s*\{\s*"image"\s*:\s*")([^"]+)(")'
$oldBg = $null
if (-not $fresh) { $m = [regex]::Match([IO.File]::ReadAllText($layout, $utf8), $bgRe); if ($m.Success) { $oldBg = $m.Groups[2].Value } }
$fontsBefore = @(Get-ChildItem (Join-Path $dst 'fonts') -File -ErrorAction SilentlyContinue | ForEach-Object Name)

# 4. 複製
function Copy-Tree($rel) {
  $from = Join-Path $src $rel
  if (-not (Test-Path $from)) { return }
  $to = Join-Path $dst $rel
  New-Item -ItemType Directory -Force (Split-Path $to) | Out-Null
  Copy-Item $from (Split-Path $to) -Recurse -Force
}
Get-ChildItem (Join-Path $src 'mods') -Directory | Where-Object Name -like 'huoxia-*' | ForEach-Object {
  # mod 整個換掉，舊版留下的檔案才不會殘留（.d.ts／jsconfig 是 Herdr 產生的，會再寫回來）
  $to = Join-Path $dst "mods\$($_.Name)"
  if (Test-Path $to) { Get-ChildItem $to -Force | Where-Object { $_.Name -notmatch '\.d\.ts$|^jsconfig\.json$' } | Remove-Item -Recurse -Force }
  Copy-Tree "mods\$($_.Name)"
}
Copy-Tree 'themes\huoxia-day.json'
Remove-Item (Join-Path $dst 'themes\huoxia-night.json') -ErrorAction SilentlyContinue   # 舊版的深色主題，已拿掉
Copy-Tree 'fonts'
Copy-Tree 'backgrounds'   # 只新增／覆蓋，自己加的圖不會被刪
Copy-Tree 'assets\huoxia'
Copy-Tree 'assets\LICENSE.md'
Copy-Tree 'layouts\huoxia.json'

# 5. 背景改回原本選的那張
if ($oldBg -and (Test-Path (Join-Path $dst $oldBg))) {
  $txt = [IO.File]::ReadAllText($layout, $utf8)
  $txt = [regex]::Replace($txt, $bgRe, { param($m) $m.Groups[1].Value + $oldBg + $m.Groups[3].Value }, 'None', [TimeSpan]::FromSeconds(2))
  [IO.File]::WriteAllText($layout, $txt, $utf8)
}

if ($tmp) { Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue }

# 6. 結果
$newFonts = @(Get-ChildItem (Join-Path $dst 'fonts') -File | ForEach-Object Name | Where-Object { $fontsBefore -notcontains $_ -and $_ -match '\.(ttf|otf)$' })
Write-Host ''
Write-Host ($(if ($fresh) { '安裝完成。' } else { '更新完成，設定都保留著。' })) -ForegroundColor Green
if ($oldBg) { Write-Host "背景：$oldBg" }
if ($newFonts.Count) { Write-Host '有新字型：請把 Herdr 整個關掉再打開（終端機和 agent 不會中斷）。' -ForegroundColor Yellow }
if (Get-Command herdr-app -ErrorAction SilentlyContinue) {
  $ErrorActionPreference = 'Continue'
  $ok = $false
  try { herdr-app do layout.switch --name huoxia 2>&1 | Out-Null; $ok = ($LASTEXITCODE -eq 0) } catch {}
  if ($ok) { Write-Host '已切到 huoxia 版面。' } else { Write-Host '打開 Herdr 後按 Ctrl+Shift+L 切到 huoxia 版面。' }
} else { Write-Host '在 Herdr 按 Ctrl+Shift+L 切到 huoxia 版面。' }
Write-Host '時限／氣力：Codex 在 /statusline 勾選 Context remaining、5-hour limit 和 Weekly limit；Claude Code 可按 Agent 列表的「一鍵設定」。'
