@echo off
rem DeskANT - Probar desde mi celular (carril L). Doble clic aqui.
rem Igual que "Probar en mi compu", pero tambien se abre desde un celular conectado al MISMO Wi-Fi.
rem Usalo solo en la red de tu casa u oficina. Cerrar esta ventana lo apaga.
setlocal
title DeskANT - Probar desde mi celular
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto sinnode
node scripts\local\arrancar.mjs --celular %*
if errorlevel 1 goto fallo
goto fin

:sinnode
echo.
echo   No encontre Node.js en esta computadora.
echo   Pide ayuda al equipo para instalarlo (nodejs.org, version 20 o mas nueva).
echo.
pause
goto fin

:fallo
echo.
echo   DeskANT se cerro. Lee el mensaje de arriba.
echo   Para volver a abrirlo, cierra esta ventana y dale doble clic otra vez.
echo.
pause

:fin
endlocal
