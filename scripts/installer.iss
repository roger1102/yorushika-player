[Setup]
AppId={{8B165A0D-0AAD-4DD0-B299-348CCDBA2A50}
AppName=Yorushika Player
AppVersion={#AppVersion}
DefaultDirName={localappdata}\Programs\Yorushika
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\release
OutputBaseFilename=Yorushika-{#AppVersion}-win-x64-setup
SetupIconFile=..\src\desktop\assets\elma.ico
UninstallDisplayIcon={app}\Yorushika.exe
Compression=lzma2/fast
SolidCompression=yes
WizardStyle=modern

[Files]
Source: "..\release\Yorushika-win32-x64\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\Yorushika Player"; Filename: "{app}\Yorushika.exe"

[Run]
Filename: "{app}\Yorushika.exe"; Description: "Launch Yorushika Player"; Flags: nowait postinstall skipifsilent
