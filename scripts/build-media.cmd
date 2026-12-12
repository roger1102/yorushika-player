@echo off
setlocal
if not exist dist mkdir dist
if not defined VSCMD_VER (
  for /f "usebackq tokens=*" %%i in (`"%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe" -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath`) do call "%%i\Common7\Tools\VsDevCmd.bat" -arch=x64 -host_arch=x64
)
cl /nologo /MT /EHsc /std:c++20 /O2 /Fodist\windows-media.obj /Fedist\windows-media.exe scripts\windows-media.cpp windowsapp.lib
exit /b %errorlevel%
