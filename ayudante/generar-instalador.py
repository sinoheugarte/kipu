# Genera instalar-ayudante-kipu.cmd a partir de kipu-copiar.ps1 (el script va incrustado en base64, en trozos cortos para cmd)
import base64, os
d = os.path.dirname(os.path.abspath(__file__))
ps = open(os.path.join(d, 'kipu-copiar.ps1'), encoding='utf-8').read()
b = base64.b64encode(ps.encode('utf-8-sig')).decode()
trozos = [b[i:i + 3000] for i in range(0, len(b), 3000)]
L = ['@echo off',
     'rem Kipu - instala el ayudante para pegar archivos en WhatsApp (solo para tu usuario de Windows, no necesita administrador)',
     'set "D=%LOCALAPPDATA%\Kipu"',
     'if not exist "%D%" mkdir "%D%"',
     'set "B=%D%\kipu-copiar.b64"',
     'type nul > "%B%"']
L += ['>>"%B%" echo ' + t for t in trozos]
L += ['powershell -NoProfile -ExecutionPolicy Bypass -Command "$b = (Get-Content -Raw $env:LOCALAPPDATA\Kipu\kipu-copiar.b64) -replace \'\s\',\'\'; [IO.File]::WriteAllBytes($env:LOCALAPPDATA + \'\Kipu\kipu-copiar.ps1\', [Convert]::FromBase64String($b))"',
      'del "%B%"',
      'reg add "HKCU\Software\Classes\kipu-copiar" /ve /d "URL:Kipu copiar archivos" /f >nul',
      'reg add "HKCU\Software\Classes\kipu-copiar" /v "URL Protocol" /d "" /f >nul',
      'reg add "HKCU\Software\Classes\kipu-copiar\shell\open\command" /ve /d "powershell.exe -NoProfile -STA -WindowStyle Hidden -ExecutionPolicy Bypass -File \\"%D%\kipu-copiar.ps1\\" \\"%%1\\"" /f >nul',
      'echo.',
      'echo  Listo: el ayudante de Kipu quedo instalado.',
      'echo  En Kipu, Compartir ^> WhatsApp ^> "Copiar y pegar en WhatsApp".',
      'echo  Con numero: se pega solo en ese chat. Sin numero: haz clic en el chat y se pega solo.',
      'echo.',
      'pause']
open(os.path.join(d, 'instalar-ayudante-kipu.cmd'), 'wb').write(('\r\n'.join(L) + '\r\n').encode('ascii'))
print(len(trozos), 'trozos')
