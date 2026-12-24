<#
  검수용 모아보기. 카드 틀에 가려지는 아래쪽을 어둡게 표시한다.
  예)  powershell -ExecutionPolicy Bypass -File tools\contact-sheet.ps1 -Id f01,f02 -Out sheet.jpg
#>
param([string[]]$Id, [string]$Out = 'sheet.jpg', [int]$Cols = 5, [int]$W = 300, [string]$Dir = 'cards')
Add-Type -AssemblyName System.Drawing
$root = Split-Path $PSScriptRoot
$Id = $Id | ForEach-Object { $_ -split ',' } | Where-Object { $_ }
$files = foreach ($i in $Id) { Get-Item "$root\art\$Dir\$i.jpg" -ErrorAction SilentlyContinue }
if (-not $files) { 'no files'; return }
$first = [Drawing.Image]::FromFile(@($files)[0].FullName); $H = [int]($W * $first.Height / $first.Width); $first.Dispose()
$rows = [Math]::Ceiling(@($files).Count / $Cols); $c = [Math]::Min($Cols, @($files).Count)
$b = New-Object Drawing.Bitmap ([int]($c * $W)), ([int]($rows * ($H + 22)))
$g = [Drawing.Graphics]::FromImage($b); $g.Clear([Drawing.Color]::White); $g.InterpolationMode = 'HighQualityBicubic'
$font = New-Object Drawing.Font 'Segoe UI', 11; $shade = New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(150, 20, 20, 20))
$n = 0
foreach ($f in $files) {
  $x = ($n % $Cols) * $W; $y = [Math]::Floor($n / $Cols) * ($H + 22)
  $s = [Drawing.Image]::FromFile($f.FullName); $g.DrawImage($s, [int]$x, [int]($y + 22), $W, $H); $s.Dispose()
  if ($Dir -eq 'cards') { $g.FillRectangle($shade, [int]$x, [int]($y + 22 + $H * 0.58), $W, [int]($H * 0.42)) }
  $g.DrawString($f.BaseName, $font, [Drawing.Brushes]::Black, [single]($x + 4), [single]$y); $n++
}
$g.Dispose()
$jpeg = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$e = New-Object Drawing.Imaging.EncoderParameters 1
$e.Param[0] = New-Object Drawing.Imaging.EncoderParameter -ArgumentList ([Drawing.Imaging.Encoder]::Quality), ([long]82)
$b.Save($Out, $jpeg, $e); $b.Dispose(); "$Out"
