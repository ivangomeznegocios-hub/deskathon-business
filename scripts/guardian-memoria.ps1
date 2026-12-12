# Guardián de memoria de la máquina donde se construye (7 GB y varios agentes a la vez).
#
# Si la máquina se está quedando sin memoria, cierra primero las tareas pesadas que se pueden repetir
# (pruebas, revisión de tipos, compilaciones) y, si no hay, un servidor de prueba. NUNCA cierra a un agente.
# El viernes 11 a las 18:08 la máquina se trabó por falta de memoria y se perdieron más de dos horas.
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/guardian-memoria.ps1 -Minutos 35
#   ... -Ensayo                 solo anota lo que cerraría, sin cerrar nada
#
# Termina solo a los -Minutos (para que quien lo lanzó vuelva a revisar) o antes si tuvo que cerrar
# demasiadas cosas seguidas (-MaxCierres en 10 minutos): señal de que sobran agentes.
param(
  [int]$Minutos = 35,
  [int]$CadaSegundos = 5,
  [int]$LibreMinMB = 220,
  [double]$CompromisoMax = 0.95,
  [int]$MaxCierres = 4,
  [string]$Bitacora = 'tmp/coordinador/guardian.log',
  [switch]$Ensayo
)

$pesadas = 'vitest|[\\/]tsc(\.js)?\b|typescript[\\/]lib[\\/]|vite(\.js)?"?\s+build|construir-(vercel|servidor)|esbuild'
$servidores = 'server[\\/]dev\.ts|vite[\\/]bin[\\/]vite\.js|demo[\w-]*\.ts|--servir|servir\.ts'
$intocables = 'claude|opencode|deska|mcp|conector|codex|cursor'

function Anotar([string]$texto) {
  $linea = '{0:HH:mm:ss}  {1}' -f (Get-Date), $texto
  try { Add-Content -Path $Bitacora -Value $linea -Encoding utf8 } catch {}
  $linea
}

function Medir {
  $o = Get-CimInstance Win32_OperatingSystem
  [pscustomobject]@{
    Libre      = [int]($o.FreePhysicalMemory / 1KB)
    Compromiso = ($o.TotalVirtualMemorySize - $o.FreeVirtualMemory) / $o.TotalVirtualMemorySize
  }
}

function Elegir {
  $procs = Get-CimInstance Win32_Process -Filter "Name='node.exe' OR Name='esbuild.exe'" |
    Where-Object { $_.CommandLine -and $_.CommandLine -notmatch $intocables }
  $v = $procs | Where-Object { $_.CommandLine -match $pesadas } | Sort-Object WorkingSetSize -Descending | Select-Object -First 1
  if ($v) { return [pscustomobject]@{ Proceso = $v; Clase = 'tarea pesada' } }
  $v = $procs | Where-Object { $_.CommandLine -match $servidores } | Sort-Object WorkingSetSize -Descending | Select-Object -First 1
  if ($v) { return [pscustomobject]@{ Proceso = $v; Clase = 'servidor de prueba' } }
  return $null
}

$fin = (Get-Date).AddMinutes($Minutos)
$seguidas = 0
$cierres = New-Object System.Collections.ArrayList
$minLibre = [int]::MaxValue
$maxCompromiso = 0.0
$modo = if ($Ensayo) { ' (ensayo: no cierra nada)' } else { '' }
Anotar "guardián arriba por $Minutos min$modo · umbrales: libre < $LibreMinMB MB o compromiso > $([int]($CompromisoMax * 100)) %" | Out-Null

while ((Get-Date) -lt $fin) {
  $m = Medir
  if ($m.Libre -lt $minLibre) { $minLibre = $m.Libre }
  if ($m.Compromiso -gt $maxCompromiso) { $maxCompromiso = $m.Compromiso }
  if ($m.Libre -lt $LibreMinMB -or $m.Compromiso -gt $CompromisoMax) { $seguidas++ } else { $seguidas = 0 }

  if ($seguidas -ge 2) {
    $e = Elegir
    if ($e) {
      $cmd = ($e.Proceso.CommandLine -replace '\s+', ' ')
      $corto = if ($cmd.Length -gt 110) { $cmd.Substring($cmd.Length - 110) } else { $cmd }
      $mb = [int]($e.Proceso.WorkingSetSize / 1MB)
      if ($Ensayo) {
        Anotar "cerraría ($($e.Clase), $mb MB): $corto" | Out-Null
      } else {
        taskkill /PID $e.Proceso.ProcessId /T /F 2>$null | Out-Null
        Anotar "CERRÉ ($($e.Clase), $mb MB) con $($m.Libre) MB libres y compromiso $([int]($m.Compromiso * 100)) %: $corto" | Out-Null
      }
      [void]$cierres.Add((Get-Date))
      $seguidas = 0
      Start-Sleep -Seconds 4
    } else {
      Anotar "sin memoria ($($m.Libre) MB libres, compromiso $([int]($m.Compromiso * 100)) %) y nada que cerrar" | Out-Null
      $seguidas = 0
      Start-Sleep -Seconds 20
    }
    $recientes = @($cierres | Where-Object { $_ -gt (Get-Date).AddMinutes(-10) })
    if ($recientes.Count -ge $MaxCierres -and -not $Ensayo) {
      Anotar "DEMASIADOS CIERRES: $($recientes.Count) en 10 min. Sobran agentes o servidores: hay que bajar la carga."
      exit 3
    }
  }
  Start-Sleep -Seconds $CadaSegundos
}
Anotar "guardián: $Minutos min · mínimo libre $minLibre MB · compromiso máximo $([int]($maxCompromiso * 100)) % · cierres $($cierres.Count)"
