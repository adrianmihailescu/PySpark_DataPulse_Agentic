$ErrorActionPreference = "Stop"

Push-Location $PSScriptRoot
try {
    $pythonVersion = & py -3.12 --version 2>$null
    if ($LASTEXITCODE -ne 0) {
        $pythonVersion = & py -3 --version
        if ($LASTEXITCODE -ne 0 -or $pythonVersion -notmatch "^Python (\d+)\.(\d+)") {
            throw "Could not find Python 3.12 or newer. Install Python and make it available through the Python launcher."
        }

        $pythonMajor = [int]$Matches[1]
        $pythonMinor = [int]$Matches[2]
        if ($pythonMajor -lt 3 -or ($pythonMajor -eq 3 -and $pythonMinor -lt 12)) {
            throw "DataPulse requires Python 3.12 or newer. Found $pythonVersion."
        }

        $pythonLauncherVersion = "-3"
    }
    else {
        $pythonLauncherVersion = "-3.12"
    }

    $venvPython = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"
    if (-not (Test-Path $venvPython)) {
        Write-Host "Creating the virtual environment with $pythonVersion..."
        & py $pythonLauncherVersion -m venv .venv
        if ($LASTEXITCODE -ne 0) {
            throw "Could not create the virtual environment."
        }
    }
    else {
        Write-Host "Using the existing virtual environment."
    }

    $venvVersion = & $venvPython --version
    if ($LASTEXITCODE -ne 0 -or $venvVersion -notmatch "^Python (\d+)\.(\d+)") {
        throw "Could not verify the Python version in the virtual environment."
    }
    $venvMajor = [int]$Matches[1]
    $venvMinor = [int]$Matches[2]
    if ($venvMajor -lt 3 -or ($venvMajor -eq 3 -and $venvMinor -lt 12)) {
        throw "The existing virtual environment uses $venvVersion; DataPulse requires Python 3.12 or newer."
    }

    $activateScript = Join-Path $PSScriptRoot ".venv\Scripts\Activate.ps1"
    if (-not (Test-Path $activateScript)) {
        throw "Virtual environment activation script was not created: $activateScript"
    }

    . $activateScript

    python -m pip install --upgrade pip
    if ($LASTEXITCODE -ne 0) {
        $pipStatus = & python -m pip --version
        if ($LASTEXITCODE -ne 0) {
            throw "Pip upgrade failed and pip is not usable."
        }

        Write-Warning "Pip reported an upgrade error but remains usable ($pipStatus); continuing with dependency installation."
    }

    python -m pip install -e ".[dev]"
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to install DataPulse and its development dependencies."
    }

    Write-Host "DataPulse setup is complete."
    Write-Host "Activate the environment in your terminal with: .\.venv\Scripts\Activate.ps1"
}
finally {
    Pop-Location
}
