@echo off
setlocal
cd /d "%~dp0"
where zig >nul 2>nul || (echo Install Zig 0.13.0 to build from source. & exit /b 1)
if not exist build mkdir build
zig cc -target x86_64-windows-gnu -std=c11 -O2 -s -municode -Wl,--subsystem,windows pixel.c world.c render.c lighting.c player.c -lopengl32 -lgdi32 -lcomdlg32 -luser32 -o build\Pixel.exe
exit /b %ERRORLEVEL%
