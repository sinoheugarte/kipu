# Kipu · ayudante de Windows: copia al portapapeles los archivos que Kipu acaba de descargar,
# para pegarlos con Ctrl+V en WhatsApp (o en un correo). Lo abre Kipu con la dirección kipu-copiar:?f=<archivo>&f=…&t=<mensaje>&n=<número>
# Solo lee la carpeta Descargas; no envía nada a internet.
param([string]$u = '')
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$q = $u -replace '^kipu-copiar:/*\??', ''
$nombres = @(); $texto = ''; $num = ''
foreach ($kv in ($q -split '&')) {
  $i = $kv.IndexOf('='); if ($i -lt 1) { continue }
  $k = $kv.Substring(0, $i); $v = [Uri]::UnescapeDataString($kv.Substring($i + 1).Replace('+', ' '))
  if ($k -eq 'f') { $nombres += [IO.Path]::GetFileName($v) } elseif ($k -eq 't') { $texto = $v } elseif ($k -eq 'n') { $num = ($v -replace '\D', '') }
}
function Avisar($titulo, $msg, $tipo = 'Info') {
  $ni = New-Object System.Windows.Forms.NotifyIcon
  $ni.Icon = [System.Drawing.SystemIcons]::Information; $ni.Visible = $true; $ni.Text = 'Kipu'
  $ni.ShowBalloonTip(6000, $titulo, $msg, [System.Windows.Forms.ToolTipIcon]::$tipo); Start-Sleep -Seconds 7; $ni.Dispose()
}
if (-not $nombres.Count) { exit }
$dl = (New-Object -ComObject Shell.Application).Namespace('shell:Downloads').Self.Path
$t0 = Get-Date; $hallados = [ordered]@{}
while ($hallados.Count -lt $nombres.Count -and ((Get-Date) - $t0).TotalSeconds -lt 25) {
  foreach ($n in $nombres) {
    if ($hallados.Contains($n)) { continue }
    $base = [WildcardPattern]::Escape([IO.Path]::GetFileNameWithoutExtension($n)); $ext = [IO.Path]::GetExtension($n)
    $c = Get-ChildItem -LiteralPath $dl -File -ErrorAction SilentlyContinue |
      Where-Object { ($_.Name -eq $n -or ($_.Extension -eq $ext -and $_.BaseName -like "$base (*)")) -and $_.LastWriteTime -gt $t0.AddMinutes(-3) } |
      Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if ($c) { $hallados[$n] = $c.FullName }
  }
  if ($hallados.Count -lt $nombres.Count) { Start-Sleep -Milliseconds 400 }
}
if (-not $hallados.Count) { Avisar 'Kipu' 'No encontré los archivos en Descargas. Vuelve a intentarlo desde Kipu.' 'Warning'; exit }
$lista = New-Object System.Collections.Specialized.StringCollection
foreach ($p in $hallados.Values) { [void]$lista.Add($p) }
[System.Windows.Forms.Clipboard]::SetFileDropList($lista)
$wa = 'whatsapp://send?' + ($(if ($num) { "phone=$num&" } else { '' })) + 'text=' + [Uri]::EscapeDataString($texto)
try { Start-Process $wa } catch { try { Start-Process 'whatsapp:' } catch {} }
$falta = $nombres.Count - $hallados.Count
Avisar "Kipu · $($hallados.Count) archivo(s) copiados" ("Elige el chat en WhatsApp y presiona Ctrl + V para adjuntarlos." + $(if ($falta) { " Faltaron $($falta): descárgalos otra vez." } else { '' }))
