<#
  그림 내보내기 (아르카나 듀얼 공통 규격, 12px = 1mm)
  마스터 1024x1536  ->  재단 여백 포함 69x94mm (828x1128)  ->  재단 후 63x88mm (756x1056)
  예)  powershell -ExecutionPolicy Bypass -File tools\export-art.ps1          # 바뀐 그림만 게임용으로 변환
       powershell -ExecutionPolicy Bypass -File tools\export-art.ps1 -Print   # 인쇄용(재단 여백 포함) PNG도 art\print 에 저장
  결과: art\cards\<id>.jpg 756x1056, art\thumbs\<id>.jpg 252x352, art\scenes\<id>.jpg
#>
param([string[]]$Id, [switch]$Force, [switch]$Print)
Add-Type -AssemblyName System.Drawing
$root = Split-Path $PSScriptRoot
$cfg = Get-Content "$root\art\orders.json" -Raw -Encoding UTF8 | ConvertFrom-Json
if ($Id) { $Id = $Id | ForEach-Object { $_ -split ',' } | Where-Object { $_ } }
foreach ($d in 'cards', 'thumbs', 'scenes') { New-Item -ItemType Directory -Force "$root\art\$d" | Out-Null }
$jpeg = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }

function Save-Crop($src, [double]$x, [double]$y, [double]$w, [double]$h, [int]$ow, [int]$oh, [string]$out, [long]$q) {
  $b = New-Object Drawing.Bitmap $ow, $oh, ([Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $b.SetResolution(304.8, 304.8)
  $g = [Drawing.Graphics]::FromImage($b)
  $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'; $g.CompositingQuality = 'HighQuality'
  $attr = New-Object Drawing.Imaging.ImageAttributes; $attr.SetWrapMode('TileFlipXY')
  $g.DrawImage($src, (New-Object Drawing.Rectangle 0, 0, $ow, $oh), [single]$x, [single]$y, [single]$w, [single]$h, [Drawing.GraphicsUnit]::Pixel, $attr)
  $g.Dispose()
  if ($out -like '*.png') { $b.Save($out, [Drawing.Imaging.ImageFormat]::Png) }
  else {
    $e = New-Object Drawing.Imaging.EncoderParameters 1
    $e.Param[0] = New-Object Drawing.Imaging.EncoderParameter -ArgumentList ([Drawing.Imaging.Encoder]::Quality), $q
    $b.Save($out, $jpeg, $e)
  }
  $b.Dispose()
}

$n = 0; $bad = @()
foreach ($o in $cfg.orders) {
  if ($Id -and ($Id -notcontains $o.id)) { continue }
  $m = "$root\art\master\$($o.id).png"
  if (-not (Test-Path $m)) { continue }
  $isCard = @('card', 'field', 'mural', 'back') -contains $o.kind
  $out = if ($isCard) { "$root\art\cards\$($o.id).jpg" } else { "$root\art\scenes\$($o.id).jpg" }
  if (-not $Force -and -not $Print -and (Test-Path $out) -and (Get-Item $out).LastWriteTime -ge (Get-Item $m).LastWriteTime) { continue }
  $s = [Drawing.Image]::FromFile($m)
  if ($isCard) {
    # 어떤 크기로 와도 2:3 기준(1024x1536)으로 환산해 같은 자리를 자른다
    $k = $s.Width / 1024.0
    if ([Math]::Abs($s.Height / $s.Width - 1.5) -gt 0.02) { $bad += "$($o.id) $($s.Width)x$($s.Height)" }
    Save-Crop $s (44.52 * $k) (74.52 * $k) (934.96 * $k) (1305.97 * $k) 756 1056 $out 84
    Save-Crop $s (44.52 * $k) (74.52 * $k) (934.96 * $k) (1305.97 * $k) 252 352 "$root\art\thumbs\$($o.id).jpg" 84
    if ($Print) {
      New-Item -ItemType Directory -Force "$root\art\print" | Out-Null
      Save-Crop $s 0 (30 * $k) (1024 * $k) (1395 * $k) 828 1128 "$root\art\print\$($o.id).png" 100
    }
  } else { Save-Crop $s 0 0 $s.Width $s.Height $s.Width $s.Height $out 80 }
  $s.Dispose(); $n++
}
"내보내기 ${n}장"
if ($bad.Count) { "비율이 규격(2:3)과 다른 마스터: $($bad -join ', ')" }
