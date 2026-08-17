$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:8080/")
try {
    $listener.Start()
} catch {
    # Port might already be in use or elevated permission issue
    $listener.Prefixes.Clear()
    $listener.Prefixes.Add("http://localhost:8081/")
    $listener.Start()
}

$port = if ($listener.Prefixes -contains "http://localhost:8080/") { "8080" } else { "8081" }
Write-Host "Server running on http://localhost:$port/"

$mimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".png"  = "image/png"
    ".jpg"  = "image/jpeg"
    ".gif"  = "image/gif"
    ".svg"  = "image/svg+xml"
    ".glsl" = "text/plain"
}

while ($listener.IsListening) {
    try {
        $context = $listener.GetContext()
        $req = $context.Request
        $res = $context.Response
        
        $localPath = [System.Uri]::UnescapeDataString($req.Url.LocalPath)
        if ($localPath -eq "/") { $localPath = "/index.html" }
        
        $filePath = Join-Path "c:\Users\SyedZeeshanMehdi\Documents\Zeeshan's Backup\Happy Birthday" $localPath.TrimStart('/')
        
        if (Test-Path $filePath -PathType Leaf) {
            $ext = [System.IO.Path]::GetExtension($filePath).ToLower()
            if ($mimeTypes.ContainsKey($ext)) {
                $res.ContentType = $mimeTypes[$ext]
            } else {
                $res.ContentType = "application/octet-stream"
            }
            # Allow CORS for local dev
            $res.AddHeader("Access-Control-Allow-Origin", "*")
            $bytes = [System.IO.File]::ReadAllBytes($filePath)
            $res.ContentLength64 = $bytes.Length
            $res.OutputStream.Write($bytes, 0, $bytes.Length)
        } else {
            $res.StatusCode = 404
        }
        $res.OutputStream.Close()
    } catch {
        # Continue loop on single request failure
    }
}
