@echo off
rem DeskANT - Probar en mi compu (carril L). Doble clic aqui.
rem Abre el producto completo en tu navegador, corriendo en esta computadora:
rem IA de verdad (llaves de .env.local), datos guardados en esta compu, nada de Vercel.
rem Cerrar esta ventana lo apaga. Guia: docs\probar-en-tu-compu.md
setlocal
title DeskANT - Probar en mi compu
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto sinnode
node scripts\local\arrancar.mjs %*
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
