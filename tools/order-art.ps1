<#
  Codex 그림 발주 스크립트 (아르카나 듀얼 공통 규격)
  예)  powershell -ExecutionPolicy Bypass -File tools\order-art.ps1              # 아직 없는 그림을 모두 주문
       powershell -ExecutionPolicy Bypass -File tools\order-art.ps1 -Id f01,w07  # 지정한 그림만 주문
       powershell -ExecutionPolicy Bypass -File tools\order-art.ps1 -Id f01 -Force   # 다시 주문 (기존 파일은 -old 로 보관)
  결과: art\master\<id>.png  (1024x1536 또는 1536x1024)
#>
param([string[]]$Id, [int]$Parallel = 4, [switch]$Force, [switch]$DryRun)

$root = Split-Path $PSScriptRoot
$cfg = Get-Content "$root\art\orders.json" -Raw -Encoding UTF8 | ConvertFrom-Json
$work = Join-Path $env:TEMP 'arcana-orders'
New-Item -ItemType Directory -Force $work, "$root\art\master" | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding($false)
if ($Id) { $Id = $Id | ForEach-Object { $_ -split ',' } | Where-Object { $_ } }

function Get-Prompt($o) {
  $k = $cfg.kinds.($o.kind)
  $style = if ($o.kind -eq 'mural') { $cfg.muralStyle } else { $cfg.style }
  $lines = @(
    'Use the built-in image_gen tool exactly once to paint ONE image from the brief below. Do not run shell commands, do not create or edit files, do not generate variants. After the image is generated, reply with only the word DONE.',
    '', 'Use case: stylized-concept', "Asset type: $($k.asset)")
  if ($o.kind -ne 'mural') {
    $lines += 'Input images: Image 1 is a style reference only. Match its brushwork, outline weight, paper grain and finish. Do not copy its subject, pose, colours or background.'
  }
  $lines += @('', "STYLE: $style", '', "LIGHT: $($cfg.light)", '', "COMPOSITION: $($k.composition)", '',
    "PALETTE: $($cfg.palettes.($o.el))", '', "SUBJECT: $($o.subject)", '', "CONSTRAINTS: $($cfg.constraints)")
  $lines -join "`n"
}

$queue = New-Object System.Collections.Queue
foreach ($o in $cfg.orders) {
  if ($Id -and ($Id -notcontains $o.id)) { continue }
  if ((Test-Path "$root\art\master\$($o.id).png") -and -not $Force) { continue }
  $queue.Enqueue([pscustomobject]@{ order = $o; try = 1 })
}
"주문 $($queue.Count)장, 동시 ${Parallel}장"
if ($DryRun) { foreach ($q in $queue) { "--- $($q.order.id)"; Get-Prompt $q.order }; return }

$codex = (Get-Command codex -ErrorAction Stop).Source
$codexHome = if ($env:CODEX_HOME) { $env:CODEX_HOME } else { Join-Path $env:USERPROFILE '.codex' }
$run = @(); $done = 0; $failed = @(); $stop = $false; $t0 = Get-Date
while ($queue.Count -or $run.Count) {
  while (-not $stop -and $queue.Count -and $run.Count -lt $Parallel) {
    $job = $queue.Dequeue(); $o = $job.order; $base = Join-Path $work $o.id
    [IO.File]::WriteAllText("$base.txt", (Get-Prompt $o), $utf8)
    $a = @('exec')
    if ($o.kind -ne 'mural') { $a += @('-i', "`"$root\$($cfg.styleRef)`"") }
    $a += @('--json', '--skip-git-repo-check', '--ephemeral', '-s', 'read-only', '--effort', 'low', '-C', "`"$work`"", '-')
    $p = Start-Process -FilePath $codex -ArgumentList $a -RedirectStandardInput "$base.txt" -RedirectStandardOutput "$base.jsonl" -RedirectStandardError "$base.err" -NoNewWindow -PassThru
    $null = $p.Handle
    $run += [pscustomobject]@{ p = $p; job = $job; base = $base; at = Get-Date }
  }
  Start-Sleep -Milliseconds 400
  $still = @()
  foreach ($r in $run) {
    if (-not $r.p.HasExited) {
      if (((Get-Date) - $r.at).TotalSeconds -gt 300) { $r.p.Kill() }
      $still += $r; continue
    }
    $o = $r.job.order; $sec = [int]((Get-Date) - $r.at).TotalSeconds
    $log = Get-Content "$($r.base).jsonl" -Raw -Encoding UTF8
    $png = $null
    if ($log -match '"thread_id":"([0-9a-f-]+)"') {
      $png = Get-ChildItem (Join-Path $codexHome "generated_images\$($Matches[1])") -Filter *.png -ErrorAction SilentlyContinue | Sort-Object LastWriteTime | Select-Object -Last 1
    }
    if ($png) {
      $out = "$root\art\master\$($o.id).png"
      if (Test-Path $out) { Move-Item $out "$root\art\master\$($o.id)-old-$(Get-Date -Format HHmmss).png" }
      Copy-Item $png.FullName $out
      $done++; "OK   $($o.id)  ${sec}s"
    } else {
      $why = "$log`n$(Get-Content "$($r.base).err" -Raw -Encoding UTF8)"
      if ($why -match '(?i)usage limit|rate limit|quota') { $stop = $true; "한도에 걸려 새 주문을 멈춥니다: $($o.id)" }
      if (-not $stop -and $r.job.try -lt 2) { $r.job.try++; $queue.Enqueue($r.job); "RETRY $($o.id)  ${sec}s" }
      else { $failed += $o.id; "FAIL $($o.id)  ${sec}s  $(($why -replace '\s+', ' ').Substring(0, [Math]::Min(300, ($why -replace '\s+', ' ').Length)))" }
    }
  }
  $run = $still
  if ($stop -and -not $run.Count) { break }
}
"완료 ${done}장, 실패 $($failed.Count)장 $($failed -join ' '), 남은 주문 $($queue.Count)장, $([int]((Get-Date) - $t0).TotalSeconds)초"
