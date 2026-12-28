$root = Join-Path $PSScriptRoot 'dist'
if (-not (Test-Path (Join-Path $root 'index.html') -PathType Leaf)) {
    throw 'Run npm run build before starting this static preview.'
}
$port = 5000
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")
$listener.Prefixes.Add("http://127.0.0.1:$port/")
try { $listener.Start() } catch { Write-Host "Server already running or starting on port $port" }
Write-Host "CampusOne preview listening on http://localhost:$port/ and http://127.0.0.1:$port/"



while ($listener.IsListening) {
    $context = $listener.GetContext()
    $request = $context.Request
    $response = $context.Response
    $response.Headers.Add("Access-Control-Allow-Origin", "*")
    $response.Headers.Add("Access-Control-Allow-Methods", "GET, POST, OPTIONS")

    $urlPath = $request.Url.LocalPath
    if ($urlPath -eq '/') { $urlPath = '/index.html' }

    $localPath = [System.IO.Path]::GetFullPath((Join-Path $root $urlPath.TrimStart('/')))
    if ($localPath.StartsWith($root + [System.IO.Path]::DirectorySeparatorChar) -and
        (Test-Path -LiteralPath $localPath -PathType Leaf)) {
        $content = [System.IO.File]::ReadAllBytes($localPath)

        $ext = [System.IO.Path]::GetExtension($localPath).ToLower()
        switch ($ext) {
            '.html' { $response.ContentType = 'text/html; charset=utf-8' }
            '.css'  { $response.ContentType = 'text/css' }
            '.js'   { $response.ContentType = 'application/javascript' }
            '.png'  { $response.ContentType = 'image/png' }
            '.svg'  { $response.ContentType = 'image/svg+xml' }
            '.jpg'  { $response.ContentType = 'image/jpeg' }
            '.json' { $response.ContentType = 'application/json' }
            default { $response.ContentType = 'application/octet-stream' }
        }

        $response.ContentLength64 = $content.Length
        $response.OutputStream.Write($content, 0, $content.Length)
    } else {
        $response.StatusCode = 404
        $buffer = [System.Text.Encoding]::UTF8.GetBytes("404 - File Not Found")
        $response.ContentLength64 = $buffer.Length
        $response.OutputStream.Write($buffer, 0, $buffer.Length)
    }
    $response.Close()
}
