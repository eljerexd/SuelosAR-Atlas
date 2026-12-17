# Monitor local de SuelosAR: tarea de Windows (sin privilegios de administrador).
#
#   -Accion instalar    Registra la tarea «SuelosAR Atlas - Monitor local» para iniciar al abrir sesión.
#                       Requiere -Repo <ruta-a-SuelosAR>.
#   -Accion arrancar    Inicia el servicio si no está corriendo; si ya está, lo reutiliza. Lo usa la tarea.
#   -Accion detener     Detiene el servicio en ejecución.
#   -Accion desactivar  Desactiva la tarea (no se inicia al abrir sesión). No detiene el servicio.
#   -Accion activar     Vuelve a activar la tarea.
#   -Accion eliminar    Elimina la tarea. No borra los datos privados ni el estado.
#   -Accion estado      Muestra la tarea y el servicio.
#
# Garantías: solo 127.0.0.1; solo lectura sobre SuelosAR; una sola instancia (si el puerto ya responde
# como monitor de SuelosAR, se reutiliza); los errores se anotan en un log local y la tarea reintenta
# como máximo 3 veces con 5 minutos de espera. Logs y estado van fuera del repositorio.
param(
  [Parameter(Mandatory = $true)][ValidateSet("instalar", "arrancar", "detener", "desactivar", "activar", "eliminar", "estado")][string]$Accion,
  [string]$Repo = "",
  [int]$Puerto = 4180
)

$ErrorActionPreference = "Stop"
$TareaNombre = "SuelosAR Atlas - Monitor local"
$Atlas = Split-Path -Parent $PSScriptRoot
$EstadoDir = Join-Path $env:USERPROFILE ".suelosatlas-monitor"
$LogArranque = Join-Path $EstadoDir "monitor-tarea.log"
$LogSalida = Join-Path $EstadoDir "servicio-salida.log"
$LogError = Join-Path $EstadoDir "servicio-error.log"
$Base = "http://127.0.0.1:$Puerto"

function Escribir-Log([string]$texto) {
  New-Item -ItemType Directory -Force -Path $EstadoDir | Out-Null
  if ((Test-Path $LogArranque) -and ((Get-Item $LogArranque).Length -gt 1MB)) {
    Move-Item -Force $LogArranque "$LogArranque.1"
  }
  "[$((Get-Date).ToString('yyyy-MM-dd HH:mm:ss'))] $texto" | Add-Content -Path $LogArranque -Encoding UTF8
}

# Respuesta del servicio de SuelosAR, o $null. Sin cabecera Origin, el servicio la acepta.
function Get-Estado {
  try {
    return Invoke-RestMethod -Uri "$Base/api/estado" -TimeoutSec 3
  } catch {
    return $null
  }
}

function Puerto-Ocupado {
  return [bool](Get-NetTCPConnection -LocalPort $Puerto -State Listen -ErrorAction SilentlyContinue)
}

function Arrancar {
  if (-not $Repo) { throw "Falta -Repo <ruta-a-SuelosAR>." }
  $est = Get-Estado
  if ($est -and $est.repo -eq "SuelosAR") {
    Escribir-Log "Ya está en ejecución (rama $($est.rama)). Se reutiliza."
    return
  }
  if (Puerto-Ocupado) {
    Escribir-Log "ERROR: el puerto $Puerto está ocupado por otro programa. No se inicia el monitor."
    exit 1
  }
  if (-not (Test-Path (Join-Path $Repo "pubspec.yaml")) -or -not (Test-Path (Join-Path $Repo ".git"))) {
    Escribir-Log "ERROR: $Repo no parece un repositorio de SuelosAR (falta pubspec.yaml o .git). No se inicia."
    exit 1
  }
  $node = (Get-Command node -ErrorAction SilentlyContinue).Source
  if (-not $node) { Escribir-Log "ERROR: no se encontró node en el PATH."; exit 1 }

  New-Item -ItemType Directory -Force -Path $EstadoDir | Out-Null
  $script = Join-Path $Atlas "scripts\monitor-local.mjs"
  $proc = Start-Process -FilePath $node -ArgumentList @("`"$script`"", "--repo", "`"$Repo`"", "--puerto", "$Puerto") `
    -WorkingDirectory $Atlas -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput $LogSalida -RedirectStandardError $LogError
  Escribir-Log "Servicio iniciado (pid $($proc.Id))."

  for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Milliseconds 500
    if (Get-Estado) { Escribir-Log "Servicio respondiendo en $Base."; return }
    if ($proc.HasExited) { break }
  }
  $detalle = if (Test-Path $LogError) { (Get-Content $LogError -Tail 3) -join " | " } else { "" }
  Escribir-Log "ERROR: el servicio no respondió. Último error: $detalle"
  exit 1
}

function Detener {
  $node = (Get-Command node -ErrorAction SilentlyContinue).Source
  $script = Join-Path $Atlas "scripts\monitor-local.mjs"
  if (-not (Get-Estado)) { Write-Host "El monitor no está en ejecución."; return }
  & $node $script --detener
  Start-Sleep -Milliseconds 800
  if (Get-Estado) { Write-Host "Todavía responde; reintentá en unos segundos." } else { Escribir-Log "Servicio detenido manualmente."; Write-Host "Monitor detenido." }
}

switch ($Accion) {
  "instalar" {
    if (-not $Repo) { throw "Falta -Repo <ruta-a-SuelosAR>." }
    $argumentos = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Accion arrancar -Repo `"$Repo`" -Puerto $Puerto"
    $accionTarea = New-ScheduledTaskAction -Execute "powershell.exe" -Argument $argumentos -WorkingDirectory $Atlas
    $disparador = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
    $principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Limited
    $ajustes = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew `
      -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 5) -ExecutionTimeLimit ([TimeSpan]::Zero)
    Register-ScheduledTask -TaskName $TareaNombre -Action $accionTarea -Trigger $disparador -Principal $principal -Settings $ajustes -Force | Out-Null
    Escribir-Log "Tarea registrada para $env:USERNAME (inicio al abrir sesión, sin administrador)."
    Write-Host "Tarea registrada: $TareaNombre"
  }
  "arrancar" { Arrancar }
  "detener" { Detener }
  "desactivar" { Disable-ScheduledTask -TaskName $TareaNombre | Out-Null; Escribir-Log "Tarea desactivada."; Write-Host "Tarea desactivada (el servicio sigue si está corriendo)." }
  "activar" { Enable-ScheduledTask -TaskName $TareaNombre | Out-Null; Escribir-Log "Tarea activada."; Write-Host "Tarea activada." }
  "eliminar" { Unregister-ScheduledTask -TaskName $TareaNombre -Confirm:$false; Escribir-Log "Tarea eliminada."; Write-Host "Tarea eliminada. Los datos privados siguen en $EstadoDir." }
  "estado" {
    $t = Get-ScheduledTask -TaskName $TareaNombre -ErrorAction SilentlyContinue
    Write-Host ("Tarea: " + $(if ($t) { $t.State } else { "no registrada" }))
    $est = Get-Estado
    Write-Host ("Servicio: " + $(if ($est) { "conectado (rama $($est.rama), análisis $($est.analisis))" } else { "desconectado" }))
  }
}
