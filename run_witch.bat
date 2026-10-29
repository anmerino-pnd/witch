@echo off
cd /d "%~dp0"

REM Asegurar que el launcher de .venv tenga la firma digital oficial de Python/Microsoft
REM (evita el bloqueo "os error 4551" de Control inteligente de aplicaciones / Code Integrity)
if exist "C:\Python314\Lib\venv\scripts\nt\venvlauncher.exe" (
    copy /y "C:\Python314\Lib\venv\scripts\nt\venvlauncher.exe" ".venv\Scripts\python.exe" >nul 2>&1
    copy /y "C:\Python314\Lib\venv\scripts\nt\venvwlauncher.exe" ".venv\Scripts\pythonw.exe" >nul 2>&1
)

echo Starting Witch Server on http://localhost:8000/ ...
if exist ".venv\Scripts\python.exe" (
    ".venv\Scripts\python.exe" -c "import witch; witch.main()"
) else (
    uv run python -c "import witch; witch.main()"
)
pause
