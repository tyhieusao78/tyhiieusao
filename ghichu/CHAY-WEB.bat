@echo off
cd /d "%~dp0"
where py >nul 2>nul && (py server.py & pause & exit /b)
python --version >nul 2>nul && (python server.py & pause & exit /b)
echo Ban chua cai Python. Tai tai https://www.python.org/downloads
echo Khi cai nho tich o "Add python.exe to PATH", roi mo lai file nay.
pause
