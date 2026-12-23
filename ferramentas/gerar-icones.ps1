# Gera os icones do TIME (PNG) a partir das mesmas formas de icons/icon.svg.
# Uso: powershell -ExecutionPolicy Bypass -File ferramentas\gerar-icones.ps1
Add-Type -AssemblyName System.Drawing
$saida = Join-Path (Split-Path $PSScriptRoot -Parent) 'icons'

$letras = @(
  @(277,290, 497,290, 497,338, 411,338, 411,480, 363,480, 363,338, 277,338),
  @(633,290, 681,290, 681,480, 633,480),
  @(277,734, 277,544, 338,544, 387,668, 436,544, 497,544, 497,734, 451,734, 451,622, 407,734, 367,734, 323,622, 323,734),
  @(567,544, 747,544, 747,592, 615,592, 615,616, 735,616, 735,662, 615,662, 615,686, 747,686, 747,734, 567,734)
)

function New-Icone([int]$px, [string]$nome, [bool]$cheio) {
  $grande = 2048
  $bmp = New-Object Drawing.Bitmap $grande, $grande
  $g = [Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.ScaleTransform(2, 2)
  $cor = New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(255, 77, 46))
  if ($cheio) { $g.FillRectangle($cor, 0, 0, 1024, 1024) }
  else {
    $g.FillEllipse($cor, 8, 8, 1008, 1008)
    # sem margem de seguranca, o desenho pode ocupar mais espaco
    $g.TranslateTransform(512, 512); $g.ScaleTransform(1.18, 1.18); $g.TranslateTransform(-512, -512)
  }
  $fraco = New-Object Drawing.Pen ([Drawing.Color]::FromArgb(80, 255, 255, 255)), 24
  $forte = New-Object Drawing.Pen ([Drawing.Color]::White), 24
  $forte.StartCap = 'Round'; $forte.EndCap = 'Round'
  $g.DrawArc($fraco, 126, 126, 772, 772, 0, 360)
  # arco como linha de pontos: DrawArc deforma a ponta final
  $forte.LineJoin = 'Round'
  $arco = for ($a = -90; $a -le 180; $a += 2) { $r = $a * [Math]::PI / 180
    New-Object Drawing.PointF (512 + 386 * [Math]::Cos($r)), (512 + 386 * [Math]::Sin($r)) }
  $g.DrawLines($forte, [Drawing.PointF[]]$arco)
  $branco = New-Object Drawing.SolidBrush ([Drawing.Color]::White)
  foreach ($l in $letras) {
    $pts = for ($i = 0; $i -lt $l.Count; $i += 2) { New-Object Drawing.PointF $l[$i], $l[$i + 1] }
    $g.FillPolygon($branco, [Drawing.PointF[]]$pts)
  }
  $g.Dispose()
  $fim = New-Object Drawing.Bitmap $px, $px
  $g2 = [Drawing.Graphics]::FromImage($fim)
  $g2.InterpolationMode = 'HighQualityBicubic'; $g2.PixelOffsetMode = 'HighQuality'
  $g2.DrawImage($bmp, 0, 0, $px, $px)
  $g2.Dispose()
  $fim.Save((Join-Path $saida $nome), [Drawing.Imaging.ImageFormat]::Png)
  $fim.Dispose(); $bmp.Dispose()
}

New-Icone 192 'icon-192.png' $false
New-Icone 512 'icon-512.png' $false
New-Icone 192 'icon-maskable-192.png' $true
New-Icone 512 'icon-maskable-512.png' $true
New-Icone 180 'apple-touch-icon.png' $true
New-Icone 48  'favicon-48.png' $false
