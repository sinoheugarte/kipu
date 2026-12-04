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
if ($num) {
  # Con número, WhatsApp abre directo ese chat: cuando su ventana queda al frente, pega los archivos (Ctrl + V). No envía: eso lo haces tú.
  Add-Type -Namespace Kipu -Name Win -MemberDefinition '[DllImport("user32.dll")] public static extern System.IntPtr GetForegroundWindow(); [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(System.IntPtr h, out uint pid);'
  $fin = (Get-Date).AddSeconds(25)
  while ((Get-Date) -lt $fin -and -not $pegado) {
    Start-Sleep -Milliseconds 400
    $pid0 = [uint32]0; [void][Kipu.Win]::GetWindowThreadProcessId([Kipu.Win]::GetForegroundWindow(), [ref]$pid0)
    $pr = Get-Process -Id $pid0 -ErrorAction SilentlyContinue
    if ($pr -and $pr.ProcessName -like 'WhatsApp*') {
      Start-Sleep -Milliseconds 1800   # deja que cargue el chat
      [void][Kipu.Win]::GetWindowThreadProcessId([Kipu.Win]::GetForegroundWindow(), [ref]$pid0)
      $pr = Get-Process -Id $pid0 -ErrorAction SilentlyContinue
      if ($pr -and $pr.ProcessName -like 'WhatsApp*') { [System.Windows.Forms.SendKeys]::SendWait('^v'); $pegado = $true }
    }
  }
}
if ($pegado) { Avisar "Kipu · $($hallados.Count) archivo(s) adjuntados" ("Revisa en WhatsApp y presiona Enviar." + $extra) }
else { Avisar "Kipu · $($hallados.Count) archivo(s) copiados" ("Elige el chat en WhatsApp y presiona Ctrl + V para adjuntarlos." + $extra) }
