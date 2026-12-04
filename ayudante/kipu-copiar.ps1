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
if ($num) { $wa = "whatsapp://send?phone=$num&text=" + [Uri]::EscapeDataString($texto) } else { $wa = 'whatsapp:' }
try { Start-Process $wa } catch {}
$falta = $nombres.Count - $hallados.Count
$extra = $(if ($falta) { " Faltaron $($falta): descárgalos otra vez." } else { '' })
$pegado = $false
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
if ($num) {
  # Con número, WhatsApp abre directo ese chat: cuando su ventana queda al frente, pega los archivos (Ctrl + V)
  $fin = (Get-Date).AddSeconds(25)
  while ((Get-Date) -lt $fin -and -not $pegado) { Start-Sleep -Milliseconds 400; if ((EsWhatsApp) -ne [System.IntPtr]::Zero) { $pegado = Pegar } }
} else {
  $f0 = New-Object KipuAviso; $f0.FormBorderStyle = 'None'; $f0.TopMost = $true; $f0.ShowInTaskbar = $false; $f0.StartPosition = 'Manual'; $f0.BackColor = [System.Drawing.Color]::FromArgb(14, 26, 56); $f0.Size = New-Object System.Drawing.Size(400, 84)
  $wa0 = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea; $f0.Location = New-Object System.Drawing.Point(($wa0.Right - 416), ($wa0.Bottom - 100))
  $l0 = New-Object System.Windows.Forms.Label; $l0.Text = "Kipu: $($hallados.Count) archivo(s) listos.`nHaz clic en el chat de WhatsApp y se pegan solos."; $l0.ForeColor = [System.Drawing.Color]::White; $l0.Font = New-Object System.Drawing.Font('Segoe UI', 10.5); $l0.SetBounds(18, 14, 370, 56)
  $b0 = New-Object System.Windows.Forms.Panel; $b0.BackColor = [System.Drawing.Color]::FromArgb(37, 211, 102); $b0.SetBounds(0, 0, 5, 84); $f0.Controls.AddRange(@($b0, $l0)); $f0.Show(); [System.Windows.Forms.Application]::DoEvents()
  # Sin número: espera tu clic sobre un chat de la lista (columna izquierda de WhatsApp) y entonces pega
  $fin = (Get-Date).AddSeconds(120); $antes = $false
  while ((Get-Date) -lt $fin -and -not $pegado) {
    Start-Sleep -Milliseconds 40; [System.Windows.Forms.Application]::DoEvents()
    $abajo = ([Kipu.Win]::GetAsyncKeyState(1) -band 0x8000) -ne 0
    $solto = $antes -and -not $abajo; $antes = $abajo
    if (-not $solto) { continue }
    # se soltó el botón: ¿fue sobre la lista de chats de WhatsApp (columna izquierda, debajo del buscador)?
    $w = EsWhatsApp; if ($w -eq [System.IntPtr]::Zero) { continue }
    $pt = New-Object Kipu.Win+POINT; $r = New-Object Kipu.Win+RECT
    [void][Kipu.Win]::GetCursorPos([ref]$pt); [void][Kipu.Win]::GetWindowRect($w, [ref]$r)
    $ancho = $r.R - $r.L; $alto = $r.B - $r.T; $x = $pt.X - $r.L; $y = $pt.Y - $r.T
    if ($x -gt 64 -and $x -lt [Math]::Min(460, $ancho * 0.45) -and $y -gt [Math]::Max(150, $alto * 0.14) -and $y -lt $alto - 10) { $f0.Close(); $pegado = Pegar }
  }
  [System.Windows.Forms.Application]::DoEvents(); $f0.Close()
}
if ($pegado) { Avisar "Kipu · $($hallados.Count) archivo(s) adjuntados" ("Revisa en WhatsApp y presiona Enviar." + $extra) }
else { Avisar "Kipu · $($hallados.Count) archivo(s) copiados" ("No se pegaron solos: entra al chat y presiona Ctrl + V." + $extra) 'Warning' }
