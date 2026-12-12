# Query the local Codex account. No thread or model turn is created.
$ErrorActionPreference = 'Stop'
$process = New-Object System.Diagnostics.Process
$start = $process.StartInfo
$cli = Get-Command codex.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
$start.FileName = if ($cli) { $cli.Source } else { Join-Path $env:LOCALAPPDATA 'Programs\OpenAI\Codex\bin\codex.exe' }
$start.Arguments = 'app-server --listen stdio://'
$start.UseShellExecute = $false
$start.CreateNoWindow = $true
$start.RedirectStandardInput = $true
$start.RedirectStandardOutput = $true
$deadline = [DateTime]::UtcNow.AddSeconds(6)
# Process.Start writes stdin in Console.InputEncoding; on a UTF-8 console that sends a BOM first,
# and Codex rejects the first JSON-RPC line. Use UTF-8 without BOM.
[Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)
[void]$process.Start()
$stdin = $process.StandardInput
try {
    $stdin.WriteLine('{"id":1,"method":"initialize","params":{"clientInfo":{"name":"huoxia","version":"1"}}}')
    while ($true) {
        $ms = [int]($deadline - [DateTime]::UtcNow).TotalMilliseconds
        $read = $process.StandardOutput.ReadLineAsync()
        if ($ms -le 0 -or -not $read.Wait($ms) -or $null -eq $read.Result) { break }
        $reply = $read.Result | ConvertFrom-Json
        if ($reply.error) { break }
        if ($reply.id -eq 1) {
            $stdin.WriteLine('{"method":"initialized"}')
            $stdin.WriteLine('{"id":2,"method":"account/rateLimits/read","params":{}}')
        } elseif ($reply.id -eq 2) {
            $bucket = $reply.result.rateLimitsByLimitId.codex
            if (-not $bucket) { $bucket = $reply.result.rateLimits }
            $bucket | Select-Object primary,secondary | ConvertTo-Json -Depth 4 -Compress
            break
        }
    }
} finally {
    $stdin.Close()
    if (-not $process.WaitForExit(500)) { $process.Kill() }
    $process.Dispose()
}
