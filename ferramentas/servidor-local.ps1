# Abre o TIME neste computador, sem internet: http://localhost:8123
# Uso: powershell -ExecutionPolicy Bypass -File ferramentas\servidor-local.ps1
param([int]$Porta = 8123)
$raiz = [IO.Path]::GetFullPath((Split-Path $PSScriptRoot -Parent))
$tipos = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8'
  '.webmanifest'='application/manifest+json'; '.svg'='image/svg+xml'; '.png'='image/png'; '.md'='text/plain; charset=utf-8' }
$srv = New-Object Net.Sockets.TcpListener ([Net.IPAddress]::Loopback), $Porta
$srv.Start()
Write-Host "TIME em http://localhost:$Porta  (Ctrl+C para parar)"
while ($true) {
  $cli = $srv.AcceptTcpClient()
  try {
    $cli.ReceiveTimeout = 400
    $st = $cli.GetStream()
    $buf = New-Object byte[] 16384
    $n = $st.Read($buf, 0, $buf.Length)
    if ($n -le 0) { continue }
    $linha = ([Text.Encoding]::ASCII.GetString($buf, 0, $n) -split "`r`n")[0]
    $cam = [Uri]::UnescapeDataString((($linha -split ' ')[1] -split '\?')[0])
    if ($cam.EndsWith('/')) { $cam += 'index.html' }
    $arq = [IO.Path]::GetFullPath((Join-Path $raiz $cam.TrimStart('/')))
    if ($arq.StartsWith($raiz + '\') -and (Test-Path -LiteralPath $arq -PathType Leaf)) {
      $status = '200 OK'; $corpo = [IO.File]::ReadAllBytes($arq); $tipo = $tipos[[IO.Path]::GetExtension($arq)]
      if (-not $tipo) { $tipo = 'application/octet-stream' }
    } else { $status = '404 Not Found'; $corpo = [Text.Encoding]::UTF8.GetBytes('404'); $tipo = 'text/plain' }
    $cab = [Text.Encoding]::ASCII.GetBytes("HTTP/1.1 $status`r`nContent-Type: $tipo`r`nContent-Length: $($corpo.Length)`r`nCache-Control: no-store`r`nConnection: close`r`n`r`n")
    $st.Write($cab, 0, $cab.Length); $st.Write($corpo, 0, $corpo.Length); $st.Flush()
  } catch { } finally { $cli.Close() }
}
