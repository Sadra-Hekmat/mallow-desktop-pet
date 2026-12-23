param(
    [ValidateSet('Install','Rollback','Uninstall')][string]$Action = 'Install',
    [ValidateSet('keep','remove')][string]$Data,
    [ValidateSet('restore','keep')][string]$Saves,
    [switch]$NoPause
)
$ErrorActionPreference = 'Stop'
$root = Join-Path $env:LOCALAPPDATA 'Mallow-Gift'
$current = Join-Path $root 'current'
$previous = Join-Path $root 'previous'
$saveDir = Join-Path $env:APPDATA 'Mallow'
$checkpoint = Join-Path $root 'previous-profile.txt'
$ownedPattern = '^(settings|placement|play-settings|needs|reminders|facts-state)\.json(?:\.bak)?(?:\.tmp(?:-[a-f0-9-]{36})?|\.invalid-[a-f0-9-]{36})?$'
$programs = [Environment]::GetFolderPath('Programs')
if ([string]::IsNullOrEmpty($programs)) { $programs = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs' }
$shortcut = Join-Path $programs 'Mallow.lnk'
$identity = 'com.sadra.mallow'
$marker = '.mallow-owner'
$installedManifest = '.mallow-manifest.json'
function Get-SafeItem($path) {
    $item = Get-Item -LiteralPath $path -Force -ErrorAction SilentlyContinue
    if ($item -and ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw "Refusing linked path: $path" }
    return $item
}
function Assert-Owner($path, $kind) {
    $item = Get-SafeItem $path
    if (!$item -or !$item.PSIsContainer) { throw "Missing directory: $path" }
    $owner = Get-SafeItem (Join-Path $path $marker)
    if (!$owner -or $owner.PSIsContainer -or (Get-Content -LiteralPath $owner.FullName -Raw).Trim() -cne "$identity/$kind") { throw "Unrecognized directory: $path" }
}
function New-OwnedDirectory($path, $kind) {
    New-Item -ItemType Directory -Path $path | Out-Null
    Set-Content -LiteralPath (Join-Path $path $marker) -Value "$identity/$kind"
}
function Owned-Saves($directory) {
    $item = Get-SafeItem $directory
    if (!$item) { return }
    if (!$item.PSIsContainer) { throw "Expected directory: $directory" }
    Get-ChildItem -LiteralPath $directory -File -Force | Where-Object {
        !($_.Attributes -band [IO.FileAttributes]::ReparsePoint) -and $_.Name -cmatch $ownedPattern
    }
}
function Save-Profile {
    $backup = Join-Path $root ('profile-backup-' + [Guid]::NewGuid().ToString())
    New-OwnedDirectory $backup 'profile-backup'
    Owned-Saves $saveDir | ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $backup }
    Write-Host "Profile backup: $backup"
    return $backup
}
function Get-Tree($directory) {
    foreach ($entry in Get-ChildItem -LiteralPath $directory -Force) {
        if ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "Refusing linked package file: $($entry.FullName)" }
        $entry
        if ($entry.PSIsContainer) { Get-Tree $entry.FullName }
    }
}
function Assert-Application($directory, $manifestPath, $installed) {
    $item = Get-SafeItem $directory
    if (!$item -or !$item.PSIsContainer) { throw "Missing application directory: $directory" }
    $manifestItem = Get-SafeItem $manifestPath
    if (!$manifestItem -or $manifestItem.PSIsContainer) { throw 'Missing package manifest.' }
    $manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
    if ($manifest.product -cne 'Mallow') { throw 'Unexpected package identity.' }
    $expected = New-Object 'System.Collections.Generic.Dictionary[string,string]' ([StringComparer]::Ordinal)
    foreach ($file in $manifest.files.PSObject.Properties) {
        if (!$file.Name.StartsWith('application/')) { continue }
        $relative = $file.Name.Substring(12)
        if (!$relative -or $relative -match '(^|/)\.\.?(/|$)|[\\:]' -or $file.Value -cnotmatch '^[a-f0-9]{64}$') { throw 'Invalid package manifest.' }
        $expected.Add($relative, $file.Value)
    }
    if (!$expected.ContainsKey('Mallow.exe')) { throw 'Package manifest has no executable.' }
    $expectedDirectories = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::Ordinal)
    foreach ($name in $expected.Keys) {
        $parts = $name.Split('/')
        for ($i = 1; $i -lt $parts.Length; $i++) {
            [void]$expectedDirectories.Add(($parts[0..($i - 1)] -join '/'))
        }
    }
    foreach ($file in Get-Tree $directory) {
        $name = $file.FullName.Substring($directory.Length + 1).Replace('\','/')
        if ($file.PSIsContainer) {
            if (!$expectedDirectories.Contains($name)) { throw "Unexpected application directory: $name" }
            continue
        }
        if ($installed -and $name -ceq $installedManifest) { continue }
        if (!$expected.ContainsKey($name) -or (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant() -cne $expected[$name]) {
            throw "Unexpected or changed application file: $name"
        }
        [void]$expected.Remove($name)
    }
    if ($expected.Count) { throw 'Package files are missing.' }
}
function Assert-Installed($directory) {
    Assert-Application $directory (Join-Path $directory $installedManifest) $true
}
function Remove-Installed($directory) {
    # Delete only the validated files and empty directories (never unknown content).
    Assert-Installed $directory
    $entries = @(Get-Tree $directory)
    $entries | Where-Object { !$_.PSIsContainer } | ForEach-Object { Remove-Item -LiteralPath $_.FullName -Force }
    $entries | Where-Object { $_.PSIsContainer } | Sort-Object { $_.FullName.Length } -Descending | ForEach-Object {
        if (@(Get-ChildItem -LiteralPath $_.FullName -Force).Count -eq 0) { Remove-Item -LiteralPath $_.FullName -Force }
    }
    if (@(Get-ChildItem -LiteralPath $directory -Force).Count -eq 0) { Remove-Item -LiteralPath $directory -Force }
}
function New-Shortcut {
    $shortcutDir = Split-Path -Parent $shortcut
    if (!(Test-Path -LiteralPath $shortcutDir)) { New-Item -ItemType Directory -Path $shortcutDir -Force | Out-Null }
    $shell = New-Object -ComObject WScript.Shell
    $link = $shell.CreateShortcut($shortcut)
    $link.TargetPath = Join-Path $current 'Mallow.exe'
    $link.WorkingDirectory = $current
    $link.IconLocation = (Join-Path $current 'Mallow.ico') + ',0'
    $link.Save()
}
function Assert-Shortcut {
    if (Get-SafeItem $shortcut) {
        $shell = New-Object -ComObject WScript.Shell
        if ($shell.CreateShortcut($shortcut).TargetPath -ine (Join-Path $current 'Mallow.exe')) { throw 'The existing Mallow shortcut points elsewhere.' }
    }
}
$failed = $false
try {
    if (Get-Process Mallow -ErrorAction SilentlyContinue) { throw 'Quit Mallow from the tray first.' }
    if (Get-SafeItem $root) { Assert-Owner $root 'install-root' }
    elseif ($Action -eq 'Install') { New-OwnedDirectory $root 'install-root' }
    else { throw 'Mallow is not installed.' }
    if (Get-SafeItem $current) { Assert-Installed $current }
    if (Get-SafeItem $previous) { Assert-Installed $previous }
    $null = Get-SafeItem $checkpoint
    $null = Get-SafeItem (Join-Path $root 'Mallow.ps1')
    Assert-Shortcut
    if ($Action -eq 'Install') {
        $source = Join-Path $PSScriptRoot 'application'
        $sourceManifest = Join-Path $PSScriptRoot 'manifest.json'
        Assert-Application $source $sourceManifest $false
        $updating = [bool](Get-SafeItem $current)
        $backup = Save-Profile
        $stage = Join-Path $root ('stage-' + [Guid]::NewGuid().ToString())
        Copy-Item -LiteralPath $source -Destination $stage -Recurse
        Copy-Item -LiteralPath $sourceManifest -Destination (Join-Path $stage $installedManifest)
        Assert-Installed $stage
        $moved = $false
        if ($updating) {
            if (Get-SafeItem $previous) {
                # Second update: the older retained version was validated above; remove only its validated files.
                Remove-Installed $previous
                Write-Host 'The older retained version was replaced.'
            }
            Set-Content -LiteralPath $checkpoint -Value (Split-Path -Leaf $backup)
            Move-Item -LiteralPath $current -Destination $previous
            $moved = $true
        }
        try { Move-Item -LiteralPath $stage -Destination $current } catch {
            if ($moved -and (Get-SafeItem $previous)) { Move-Item -LiteralPath $previous -Destination $current }
            throw
        }
        Copy-Item -LiteralPath $PSCommandPath -Destination (Join-Path $root 'Mallow.ps1') -Force
        New-Shortcut
        if ($updating) { Write-Host 'Mallow was updated.' } else { Write-Host 'Mallow was installed.' }
        Write-Host "Installed in: $current"
        if ($updating) {
            Write-Host 'The previous version is kept so you can roll back.'
            Write-Host "Your saves were backed up first: $backup"
        }
        Write-Host 'Start Mallow from the Start menu.'
    } elseif ($Action -eq 'Rollback') {
        if (!(Get-SafeItem $current) -or !(Get-SafeItem $previous)) { throw 'Current or previous version unavailable.' }
        if ($PSBoundParameters.ContainsKey('Saves')) { $restore = $Saves.ToLowerInvariant() }
        else { $restore = (Read-Host 'Restore compatible pre-update saves as well? Type restore or keep').Trim() }
        if ($restore -notin @('restore','keep')) { throw 'Rollback cancelled.' }
        if ($restore -eq 'restore') {
            $savedName = (Get-Content -LiteralPath $checkpoint -Raw).Trim()
            if ($savedName -cnotmatch '^profile-backup-[a-f0-9-]{36}$') { throw 'Invalid profile checkpoint.' }
            $saved = Join-Path $root $savedName
            Assert-Owner $saved 'profile-backup'
        }
        $backup = Save-Profile
        $stage = Join-Path $root ('rollback-' + [Guid]::NewGuid().ToString())
        Move-Item -LiteralPath $current -Destination $stage
        try { Move-Item -LiteralPath $previous -Destination $current } catch {
            Move-Item -LiteralPath $stage -Destination $current
            throw
        }
        Move-Item -LiteralPath $stage -Destination $previous
        Set-Content -LiteralPath $checkpoint -Value (Split-Path -Leaf $backup)
        if ($restore -eq 'restore') {
            if (!(Get-SafeItem $saveDir)) { New-Item -ItemType Directory -Path $saveDir | Out-Null }
            Owned-Saves $saveDir | Remove-Item -Force
            Owned-Saves $saved | ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $saveDir }
        }
        New-Shortcut
        Write-Host 'Mallow was rolled back to the previous version.'
        Write-Host 'The newer version is kept as "previous", so running Rollback again switches back.'
        if ($restore -eq 'restore') { Write-Host 'Save choice: restore. Your saves were restored from the pre-update backup.' }
        else { Write-Host 'Save choice: keep. Your latest saves were left as they are.' }
        Write-Host "Your saves from before this rollback were backed up: $backup"
    } else {
        if ($PSBoundParameters.ContainsKey('Data')) { $choice = $Data.ToLowerInvariant() }
        else { $choice = (Read-Host 'Keep all saves and backups, or permanently remove app-owned saves including generated profile backups? Type keep or remove').Trim() }
        if ($choice -notin @('keep','remove')) { throw 'Uninstall cancelled.' }
        if ($choice -eq 'remove') {
            Owned-Saves $saveDir | Remove-Item -Force
            foreach ($backup in Get-ChildItem -LiteralPath $root -Directory -Force) {
                if ($backup.Name -cmatch '^profile-backup-[a-f0-9-]{36}$' -and !($backup.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
                    try { Assert-Owner $backup.FullName 'profile-backup' } catch { continue }
                    Owned-Saves $backup.FullName | Remove-Item -Force
                }
            }
            if (Get-SafeItem $checkpoint) { Remove-Item -LiteralPath $checkpoint -Force }
        }
        $runKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
        if (Test-Path -LiteralPath $runKey) {
            $expected = '"' + (Join-Path $current 'Mallow.exe') + '" --mallow-login'
            if ((Get-Item -LiteralPath $runKey).Property -contains $identity) {
                if ((Get-ItemPropertyValue -LiteralPath $runKey -Name $identity) -ceq $expected) {
                    Remove-ItemProperty -LiteralPath $runKey -Name $identity
                }
            }
        }
        foreach ($path in @($current,$previous)) {
            if (Get-SafeItem $path) { Remove-Installed $path }
        }
        if (Get-SafeItem $shortcut) { Remove-Item -LiteralPath $shortcut -Force }
        Write-Host "Mallow removed. Save choice: $choice. Unrelated files are preserved."
        if ($choice -eq 'keep') { Write-Host "Your saves and backups were kept in $saveDir and $root." }
        else { Write-Host 'App-owned saves and generated profile backups were removed.' }
    }
} catch {
    $failed = $true
    Write-Host "Mallow setup stopped: $($_.Exception.Message)" -ForegroundColor Red
}
if (!$NoPause) { [void](Read-Host 'Press Enter to close') }
if ($failed) { exit 1 }
exit 0
