param(
  [int]$PollIntervalMs = 1000
)

$ErrorActionPreference = 'Stop'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$RunnerDir = Join-Path $RepoRoot 'artifacts\local-runner'
$RequestPath = Join-Path $RunnerDir 'request.json'
$LastRequestPath = Join-Path $RunnerDir 'last-request.json'
$ResultPath = Join-Path $RunnerDir 'result.json'
$StatusPath = Join-Path $RunnerDir 'status.json'
$QaReportPath = Join-Path $RepoRoot 'artifacts\qa-browser\qa-report.json'

$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Write-JsonFile {
  param(
    [string]$Path,
    [object]$Data
  )
  $json = $Data | ConvertTo-Json -Depth 12
  [System.IO.File]::WriteAllText($Path, $json, $Utf8NoBom)
}

function Invoke-Step {
  param(
    [string]$Name,
    [string]$FilePath,
    [string[]]$Arguments
  )
  $stepStart = (Get-Date).ToString('o')
  $prevErrorAction = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    $outputLines = & $FilePath @Arguments 2>&1 | ForEach-Object { $_.ToString() }
    $exitCode = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $prevErrorAction
  }
  $stepEnd = (Get-Date).ToString('o')
  $outputText = ($outputLines -join "`n")
  if ($outputText.Length -gt 8000) {
    $outputText = $outputText.Substring($outputText.Length - 8000)
  }
  return [ordered]@{
    name = $Name
    command = ($FilePath + ' ' + ($Arguments -join ' ')).Trim()
    exitCode = $exitCode
    ok = ($exitCode -eq 0)
    startedAt = $stepStart
    finishedAt = $stepEnd
    output = $outputText
  }
}

if (-not (Test-Path $RunnerDir)) {
  New-Item -ItemType Directory -Path $RunnerDir -Force | Out-Null
}

Set-Location $RepoRoot

Write-JsonFile -Path $StatusPath -Data ([ordered]@{
  state = 'idle'
  pid = $PID
  repoRoot = $RepoRoot
  startedAt = (Get-Date).ToString('o')
  allowedActions = @('qa_browser', 'git_push', 'qa_and_push', 'test', 'validate')
})

Write-Host "[local-runner] Watching $RequestPath (PID=$PID, Ctrl+C to stop)" -ForegroundColor Cyan

while ($true) {
  if (Test-Path $RequestPath) {
    $startedAt = (Get-Date).ToString('o')
    $req = $null
    try {
      $raw = [System.IO.File]::ReadAllText($RequestPath, $Utf8NoBom)
      $req = $raw | ConvertFrom-Json
    } catch {
      Write-JsonFile -Path $ResultPath -Data ([ordered]@{
        id = $null
        action = $null
        ok = $false
        error = "Invalid JSON in request.json: $($_.Exception.Message)"
        startedAt = $startedAt
        finishedAt = (Get-Date).ToString('o')
        steps = @()
      })
      Remove-Item -Path $RequestPath -Force -ErrorAction SilentlyContinue
      Start-Sleep -Milliseconds $PollIntervalMs
      continue
    }

    # Consume request file before executing so it never runs twice
    Move-Item -Path $RequestPath -Destination $LastRequestPath -Force

    $reqId = if ($req.id) { [string]$req.id } else { [Guid]::NewGuid().ToString() }
    $action = if ($req.action) { [string]$req.action } else { '' }
    Write-Host "[local-runner] Running action='$action' id='$reqId'" -ForegroundColor Yellow

    Write-JsonFile -Path $StatusPath -Data ([ordered]@{
      state = 'running'
      pid = $PID
      currentId = $reqId
      currentAction = $action
      updatedAt = (Get-Date).ToString('o')
    })

    $steps = @()
    $allOk = $true
    $errMsg = $null
    $qaReport = $null

    switch ($action) {
      'qa_browser' {
        $s1 = Invoke-Step -Name 'qa_browser' -FilePath 'npm.cmd' -Arguments @('run', 'qa:browser')
        $steps += $s1
        $allOk = $s1.ok
      }
      'git_push' {
        $s1 = Invoke-Step -Name 'git_push' -FilePath 'git' -Arguments @('push', 'origin', 'main')
        $steps += $s1
        $allOk = $s1.ok
      }
      'qa_and_push' {
        $s1 = Invoke-Step -Name 'qa_browser' -FilePath 'npm.cmd' -Arguments @('run', 'qa:browser')
        $steps += $s1
        if ($s1.ok) {
          $s2 = Invoke-Step -Name 'git_push' -FilePath 'git' -Arguments @('push', 'origin', 'main')
          $steps += $s2
          $allOk = $s2.ok
        } else {
          $allOk = $false
          $errMsg = 'qa_browser failed; skipped git push'
        }
      }
      'test' {
        $s1 = Invoke-Step -Name 'test' -FilePath 'npm.cmd' -Arguments @('test')
        $steps += $s1
        $allOk = $s1.ok
      }
      'validate' {
        $s1 = Invoke-Step -Name 'validate' -FilePath 'npm.cmd' -Arguments @('run', 'tsum:validate')
        $steps += $s1
        $allOk = $s1.ok
      }
      default {
        $allOk = $false
        $errMsg = "Unsupported action '$action'. Allowed: qa_browser, git_push, qa_and_push, test, validate"
      }
    }

    if (($action -eq 'qa_browser' -or $action -eq 'qa_and_push') -and (Test-Path $QaReportPath)) {
      try {
        $qaReport = ([System.IO.File]::ReadAllText($QaReportPath, $Utf8NoBom)) | ConvertFrom-Json
      } catch {
        $qaReport = $null
      }
    }

    $resultObj = [ordered]@{
      id = $reqId
      action = $action
      ok = $allOk
      error = $errMsg
      startedAt = $startedAt
      finishedAt = (Get-Date).ToString('o')
      steps = $steps
      qaReport = $qaReport
    }
    Write-JsonFile -Path $ResultPath -Data $resultObj

    Write-JsonFile -Path $StatusPath -Data ([ordered]@{
      state = 'idle'
      pid = $PID
      lastId = $reqId
      lastAction = $action
      lastOk = $allOk
      updatedAt = (Get-Date).ToString('o')
    })

    $color = if ($allOk) { 'Green' } else { 'Red' }
    Write-Host "[local-runner] Finished action='$action' ok=$allOk -> $ResultPath" -ForegroundColor $color
  }

  Start-Sleep -Milliseconds $PollIntervalMs
}
