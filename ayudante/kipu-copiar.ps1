# Kipu · ayudante de Windows: copia al portapapeles los archivos que Kipu acaba de descargar,
# para pegarlos con Ctrl+V en WhatsApp (o en un correo). Lo abre Kipu con la dirección kipu-copiar:?f=<archivo>&f=…&t=<mensaje>&n=<número>
# Solo lee la carpeta Descargas; no envía nada a internet.
param([string]$u = '')
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$q = $u -replace '^kipu-copiar:/*\??', ''
$nombres = @(); $texto = ''; $nums = @()
foreach ($kv in ($q -split '&')) {
  $i = $kv.IndexOf('='); if ($i -lt 1) { continue }
  $k = $kv.Substring(0, $i); $v = [Uri]::UnescapeDataString($kv.Substring($i + 1).Replace('+', ' '))
  if ($k -eq 'f') { $nombres += [IO.Path]::GetFileName($v) } elseif ($k -eq 't') { $texto = $v } elseif ($k -eq 'n') { $nums = @($v -split '[,;]' | ForEach-Object { $_ -replace '\D', '' } | Where-Object { $_.Length -ge 7 }) }
}
# Aviso propio en la esquina inferior derecha: siempre visible, encima de todo y sin quitarle el foco a WhatsApp
Add-Type -WarningAction SilentlyContinue -ReferencedAssemblies System.Windows.Forms, System.Drawing -TypeDefinition @'
public class KipuAviso : System.Windows.Forms.Form {
  protected override bool ShowWithoutActivation { get { return true; } }
  protected override System.Windows.Forms.CreateParams CreateParams { get { var c = base.CreateParams; c.ExStyle |= 0x08000000 | 0x00000008 | 0x00000080; return c; } }
}
'@
function Avisar($titulo, $msg, $tipo = 'Info') {
  $f = New-Object KipuAviso
  $f.FormBorderStyle = 'None'; $f.TopMost = $true; $f.ShowInTaskbar = $false; $f.StartPosition = 'Manual'
  $f.BackColor = [System.Drawing.Color]::FromArgb(14, 26, 56); $f.Size = New-Object System.Drawing.Size(400, 104)
  $wa = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea; $f.Location = New-Object System.Drawing.Point(($wa.Right - 416), ($wa.Bottom - 120))
  $barra = New-Object System.Windows.Forms.Panel; $barra.BackColor = $(if ($tipo -eq 'Warning') { [System.Drawing.Color]::FromArgb(230, 160, 40) } else { [System.Drawing.Color]::FromArgb(37, 211, 102) }); $barra.SetBounds(0, 0, 5, 104)
  $l1 = New-Object System.Windows.Forms.Label; $l1.Text = $titulo; $l1.ForeColor = [System.Drawing.Color]::White; $l1.Font = New-Object System.Drawing.Font('Segoe UI', 11, [System.Drawing.FontStyle]::Bold); $l1.SetBounds(18, 12, 370, 24)
  $l2 = New-Object System.Windows.Forms.Label; $l2.Text = $msg; $l2.ForeColor = [System.Drawing.Color]::FromArgb(205, 214, 240); $l2.Font = New-Object System.Drawing.Font('Segoe UI', 10); $l2.SetBounds(18, 40, 370, 58)
  $f.Controls.AddRange(@($barra, $l1, $l2)); $f.Add_Click({ $f.Close() }); $l2.Add_Click({ $f.Close() })
  $f.Show(); $fin = (Get-Date).AddSeconds(8)
  while ($f.Visible -and (Get-Date) -lt $fin) { [System.Windows.Forms.Application]::DoEvents(); Start-Sleep -Milliseconds 50 }
  $f.Close()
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
$falta = $nombres.Count - $hallados.Count
$extra = $(if ($falta) { " Faltaron $($falta): descárgalos otra vez." } else { '' })
Add-Type -Namespace Kipu -Name Win -MemberDefinition @'
[DllImport("user32.dll")] public static extern System.IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(System.IntPtr h, out uint pid);
[DllImport("user32.dll")] public static extern short GetAsyncKeyState(int k);
[DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);
[DllImport("user32.dll")] public static extern bool GetWindowRect(System.IntPtr h, out RECT r);
public struct POINT { public int X; public int Y; }
public struct RECT { public int L; public int T; public int R; public int B; }
'@
function EsWhatsApp { $w = [Kipu.Win]::GetForegroundWindow(); $id = [uint32]0; [void][Kipu.Win]::GetWindowThreadProcessId($w, [ref]$id); $pr = Get-Process -Id $id -ErrorAction SilentlyContinue; if ($pr -and $pr.ProcessName -like 'WhatsApp*') { return $w } return [System.IntPtr]::Zero }
function Pegar { Start-Sleep -Milliseconds 1500; if ((EsWhatsApp) -ne [System.IntPtr]::Zero) { [System.Windows.Forms.SendKeys]::SendWait('^v'); return $true } return $false }
# Clic soltado dentro de la ventana de WhatsApp: devuelve la posición relativa y el tamaño de la ventana (o $null)
function ClicEnWhatsApp {
  $w = EsWhatsApp; if ($w -eq [System.IntPtr]::Zero) { return $null }
  $pt = New-Object Kipu.Win+POINT; $r = New-Object Kipu.Win+RECT
  [void][Kipu.Win]::GetCursorPos([ref]$pt); [void][Kipu.Win]::GetWindowRect($w, [ref]$r)
  return @{ x = $pt.X - $r.L; y = $pt.Y - $r.T; ancho = $r.R - $r.L; alto = $r.B - $r.T }
}
function EnListaDeChats($c) { return ($c -and $c.x -gt 64 -and $c.x -lt [Math]::Min(460, $c.ancho * 0.45) -and $c.y -gt [Math]::Max(150, $c.alto * 0.14) -and $c.y -lt $c.alto - 10) }
# Aviso que se queda hasta que se cierra (clic en él = terminar o cancelar)
function Panel($texto) {
  $f = New-Object KipuAviso; $f.FormBorderStyle = 'None'; $f.TopMost = $true; $f.ShowInTaskbar = $false; $f.StartPosition = 'Manual'
  $f.BackColor = [System.Drawing.Color]::FromArgb(14, 26, 56); $f.Size = New-Object System.Drawing.Size(410, 92)
  $wa0 = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea; $f.Location = New-Object System.Drawing.Point(($wa0.Right - 426), ($wa0.Bottom - 108))
  $l = New-Object System.Windows.Forms.Label; $l.Text = $texto; $l.ForeColor = [System.Drawing.Color]::White; $l.Font = New-Object System.Drawing.Font('Segoe UI', 10); $l.SetBounds(18, 12, 384, 72)
  $b = New-Object System.Windows.Forms.Panel; $b.BackColor = [System.Drawing.Color]::FromArgb(37, 211, 102); $b.SetBounds(0, 0, 5, 92)
  $f.Controls.AddRange(@($b, $l)); $f.Add_Click({ $f.Close() }.GetNewClosure()); $l.Add_Click({ $f.Close() }.GetNewClosure())
  $f.Show(); [System.Windows.Forms.Application]::DoEvents(); return $f
}
# Espera a que envíes en WhatsApp: Enter, o clic en la esquina inferior derecha (botón Enviar). Falso si cancelas o pasa el tiempo
function EsperarEnvio($f, $seg) {
  $fin = (Get-Date).AddSeconds($seg); $clic = $false; $enter = $false
  while ($f.Visible -and (Get-Date) -lt $fin) {
    Start-Sleep -Milliseconds 40; [System.Windows.Forms.Application]::DoEvents()
    $c1 = ([Kipu.Win]::GetAsyncKeyState(1) -band 0x8000) -ne 0; $e1 = ([Kipu.Win]::GetAsyncKeyState(0x0D) -band 0x8000) -ne 0
    $soltoClic = $clic -and -not $c1; $soltoEnter = $enter -and -not $e1; $clic = $c1; $enter = $e1
    if ($soltoEnter -and (EsWhatsApp) -ne [System.IntPtr]::Zero) { return $true }
    if ($soltoClic) { $c = ClicEnWhatsApp; if ($c -and $c.x -gt $c.ancho - 170 -and $c.y -gt $c.alto - 150) { return $true } }
  }
  return $false
}

if ($nums.Count) {
  # Con números: abre cada chat, pega los archivos y espera a que envíes para pasar al siguiente
  $i = 0; $ok = 0
  foreach ($n in $nums) {
    $i++
    try { Start-Process ("whatsapp://send?phone=$n&text=" + [Uri]::EscapeDataString($texto)) } catch {}
    $fin = (Get-Date).AddSeconds(25); $p = $false
    while (-not $p -and (Get-Date) -lt $fin) { Start-Sleep -Milliseconds 400; if ((EsWhatsApp) -ne [System.IntPtr]::Zero) { $p = Pegar } }
    if (-not $p) { Avisar 'Kipu' "No se pudo abrir el chat de +$n. Pega con Ctrl + V." 'Warning'; break }
    $ok++
    if ($i -lt $nums.Count) {
      $f = Panel "Kipu · contacto $i de $($nums.Count) (+$n)`nRevisa y presiona Enviar: luego se abre el siguiente.`nHaz clic aquí para detenerte."
      $enviado = EsperarEnvio $f 300; $f.Close()
      if (-not $enviado) { break }
      Start-Sleep -Milliseconds 2000
    }
  }
  Avisar "Kipu · archivos pegados en $ok de $($nums.Count) chat(s)" ("Revisa y presiona Enviar." + $extra)
} else {
  # Sin números: cada clic en un chat de la lista pega los archivos ahí; termina al hacer clic en el aviso o tras 3 minutos sin usarlo
  try { Start-Process 'whatsapp:' } catch {}
  $f0 = Panel "Kipu: $($hallados.Count) archivo(s) listos.`nHaz clic en cada chat de WhatsApp y se pegan solos.`nHaz clic aquí para terminar."
  $fin = (Get-Date).AddSeconds(180); $antes = $false; $veces = 0
  while ($f0.Visible -and (Get-Date) -lt $fin) {
    Start-Sleep -Milliseconds 40; [System.Windows.Forms.Application]::DoEvents()
    $abajo = ([Kipu.Win]::GetAsyncKeyState(1) -band 0x8000) -ne 0; $solto = $antes -and -not $abajo; $antes = $abajo
    if ($solto -and (EnListaDeChats (ClicEnWhatsApp))) { if (Pegar) { $veces++; $fin = (Get-Date).AddSeconds(180) } }
  }
  $f0.Close()
  if ($veces) { Avisar "Kipu · archivos pegados en $veces chat(s)" ("Listo." + $extra) }
  else { Avisar "Kipu · $($hallados.Count) archivo(s) copiados" ("No se pegaron solos: entra al chat y presiona Ctrl + V." + $extra) 'Warning' }
}
