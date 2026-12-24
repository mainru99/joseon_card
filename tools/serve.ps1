<#
  이 PC에서 게임을 여는 작은 웹 서버.  powershell -ExecutionPolicy Bypass -File tools\serve.ps1
  브라우저에서 http://localhost:5173 을 연다. 끄려면 Ctrl+C.
#>
param([int]$Port = 5173)
$root = [IO.Path]::GetFullPath((Split-Path $PSScriptRoot))
$types = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.json' = 'application/json; charset=utf-8'; '.jpg' = 'image/jpeg'; '.png' = 'image/png'; '.svg' = 'image/svg+xml'; '.md' = 'text/plain; charset=utf-8'; '.webmanifest' = 'application/manifest+json' }
$l = New-Object Net.HttpListener; $l.Prefixes.Add("http://localhost:$Port/"); $l.Start()
"http://localhost:$Port"
try {
  while ($l.IsListening) {
    $c = $l.GetContext(); $r = $c.Response
    try {
      $p = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath.TrimStart('/')); if (-not $p) { $p = 'index.html' }
      $f = [IO.Path]::GetFullPath((Join-Path $root $p))
      if ($f.StartsWith($root + '\') -and [IO.File]::Exists($f)) {
        $b = [IO.File]::ReadAllBytes($f); $t = $types[[IO.Path]::GetExtension($f).ToLower()]
        $r.ContentType = if ($t) { $t } else { 'application/octet-stream' }
        $r.Headers['Cache-Control'] = 'no-cache'; $r.ContentLength64 = $b.Length; $r.OutputStream.Write($b, 0, $b.Length)
      } else { $r.StatusCode = 404 }
    } catch { } finally { try { $r.Close() } catch { } }
  }
} finally { $l.Stop() }
