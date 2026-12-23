# Cross-platform harness for tools/windows-install.ps1 (Windows PowerShell 5.1 and PowerShell 7).
# Builds synthetic bundles, redirects LOCALAPPDATA/APPDATA to temp dirs and never touches a real profile.
$ErrorActionPreference = 'Stop'
$onWindows = [Environment]::OSVersion.Platform -eq [PlatformID]::Win32NT
$repo = Split-Path -Parent $PSScriptRoot
$installerSource = Join-Path (Join-Path $repo 'tools') 'windows-install.ps1'
$tmp = Join-Path ([IO.Path]::GetTempPath()) ('mallow-installer-test-' + [Guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $tmp | Out-Null
$localApp = Join-Path $tmp 'local'
$roaming = Join-Path $tmp 'roaming'
New-Item -ItemType Directory -Path $localApp | Out-Null
New-Item -ItemType Directory -Path $roaming | Out-Null
$savedLocal = $env:LOCALAPPDATA
$savedRoaming = $env:APPDATA
$env:LOCALAPPDATA = $localApp
$env:APPDATA = $roaming

$root = Join-Path $localApp 'Mallow-Gift'
$current = Join-Path $root 'current'
$previous = Join-Path $root 'previous'
$checkpoint = Join-Path $root 'previous-profile.txt'
$saveDir = Join-Path $roaming 'Mallow'
if ($onWindows) { $programs = [Environment]::GetFolderPath('Programs') }
else { $programs = Join-Path $roaming 'Microsoft\Windows\Start Menu\Programs' }
$shortcutPath = Join-Path $programs 'Mallow.lnk'
$runKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$identity = 'com.sadra.mallow'
$mainJs = 'resources/app/dist/desktop/main.js'

$failed = $false
$counts = @{ PASS = 0; SKIP = 0 }
$script:out = ''

if (!$onWindows) {
    # Mock the Windows COM shortcut object; functions shadow cmdlets and are visible to the child script.
    # The fake lives in global scope: inside the installer, $script: would mean the installer's own scope.
    function New-Object {
        [CmdletBinding()]
        param([Parameter(Position = 0)][string]$TypeName, [Parameter(Position = 1)][object[]]$ArgumentList, [string]$ComObject)
        if ($ComObject -eq 'WScript.Shell') { return $global:MallowFakeShell }
        if ($ComObject) { return ,(Microsoft.PowerShell.Utility\New-Object -ComObject $ComObject) }
        if ($PSBoundParameters.ContainsKey('ArgumentList')) { return ,(Microsoft.PowerShell.Utility\New-Object -TypeName $TypeName -ArgumentList $ArgumentList) }
        return ,(Microsoft.PowerShell.Utility\New-Object -TypeName $TypeName)
    }
    $global:MallowFakeShell = [pscustomobject]@{}
    Add-Member -InputObject $global:MallowFakeShell -MemberType ScriptMethod -Name CreateShortcut -Value {
        param($path)
        $link = [pscustomobject]@{ Path = $path; TargetPath = ''; WorkingDirectory = ''; IconLocation = '' }
        if (Test-Path -LiteralPath $path) {
            $data = [IO.File]::ReadAllText($path) | ConvertFrom-Json
            $link.TargetPath = $data.TargetPath
            $link.WorkingDirectory = $data.WorkingDirectory
            $link.IconLocation = $data.IconLocation
        }
        Add-Member -InputObject $link -MemberType ScriptMethod -Name Save -Value {
            $json = ConvertTo-Json -InputObject ([ordered]@{ TargetPath = $this.TargetPath; WorkingDirectory = $this.WorkingDirectory; IconLocation = $this.IconLocation })
            [IO.File]::WriteAllText($this.Path, $json)
        }
        return $link
    }
}

function Join-Parts([string]$base, [string]$relative) {
    $parts = @($base) + $relative.Split('/')
    return [IO.Path]::Combine([string[]]$parts)
}
function Write-Text([string]$path, [string]$text) {
    $dir = Split-Path -Parent $path
    if (!(Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    [IO.File]::WriteAllText($path, $text)
}
function Read-Text([string]$path) { return [IO.File]::ReadAllText($path) }
function Get-Sha([string]$path) { return (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant() }

function New-Bundle([string]$version) {
    $bundle = Join-Parts (Join-Parts $tmp 'bundles') "$version/Mallow"
    Write-Text (Join-Parts $bundle 'application/Mallow.exe') 'dummy exe bytes'
    Write-Text (Join-Parts $bundle 'application/Mallow.ico') 'dummy icon bytes'
    Write-Text (Join-Parts $bundle "application/$mainJs") "main $version"
    Write-Text (Join-Parts $bundle 'READ ME.txt') 'read me'
    Copy-Item -LiteralPath $installerSource -Destination (Join-Path $bundle 'Mallow.ps1')
    $files = [ordered]@{}
    foreach ($name in @('Mallow.ps1', 'READ ME.txt', 'application/Mallow.exe', 'application/Mallow.ico', "application/$mainJs")) {
        $files[$name] = Get-Sha (Join-Parts $bundle $name)
    }
    $manifest = [ordered]@{ product = 'Mallow'; version = $version; architecture = 'x64'; files = $files }
    Write-Text (Join-Path $bundle 'manifest.json') (ConvertTo-Json -InputObject $manifest -Depth 5)
    return $bundle
}

function Invoke-Installer([string]$bundle, [hashtable]$arguments) {
    $arguments['NoPause'] = $true
    $script:out = (& (Join-Path $bundle 'Mallow.ps1') @arguments *>&1 | Out-String)
    return [int]$LASTEXITCODE
}
function Assert-True($condition, [string]$reason) { if (!$condition) { throw $reason } }
function Assert-Exit([int]$expected, [int]$actual) {
    if ($expected -ne $actual) { throw "expected exit $expected but got $actual. Output: $($script:out)" }
}
function Get-Snapshot([string]$dir) {
    if (!(Test-Path -LiteralPath $dir)) { return 'MISSING' }
    $base = (Get-Item -LiteralPath $dir -Force).FullName
    $lines = @(foreach ($entry in Get-ChildItem -LiteralPath $dir -Recurse -Force) {
        $relative = $entry.FullName.Substring($base.Length)
        if ($entry.PSIsContainer) { "D $relative" } else { "F $relative " + (Get-Sha $entry.FullName) }
    })
    return (@($lines | Sort-Object) -join "`n")
}
function Get-ShortcutTarget {
    if (!(Test-Path -LiteralPath $shortcutPath)) { return $null }
    $shell = New-Object -ComObject WScript.Shell
    return $shell.CreateShortcut($shortcutPath).TargetPath
}
function Get-Backups { return @(Get-ChildItem -LiteralPath $root -Directory -Force | Where-Object { $_.Name -match '^profile-backup-[a-f0-9-]{36}$' }) }
function Get-CheckpointBackup { return Join-Path $root (Read-Text $checkpoint).Trim() }
function Remove-Link([string]$path) { [IO.Directory]::Delete($path) }

function Test-Scenario([string]$name, [scriptblock]$body) {
    if ($script:failed) { return }
    try {
        & $body
        Write-Host "PASS: $name"
        $counts.PASS++
    } catch {
        $message = $_.Exception.Message
        if ($message.StartsWith('SKIP::')) {
            Write-Host "SKIP: ${name}: $($message.Substring(6))"
            $counts.SKIP++
        } else {
            Write-Host "FAIL: ${name}: $message"
            $script:failed = $true
        }
    }
}

$skipAll = $onWindows -and (Test-Path -LiteralPath $shortcutPath)
if ($skipAll) { Write-Host "SKIP: all: a real Mallow Start-menu shortcut exists at $shortcutPath; refusing to touch it." }
$script:origRun = $null
try {
    if (!$skipAll) {
    $v1 = New-Bundle 'v1'
    $v2 = New-Bundle 'v2'
    $v3 = New-Bundle 'v3'

    Test-Scenario '1 fresh install' {
        Assert-Exit 0 (Invoke-Installer $v1 @{ Action = 'Install' })
        Assert-True ((Read-Text (Join-Path $root '.mallow-owner')).Trim() -ceq "$identity/install-root") 'root marker missing'
        Assert-True (Test-Path -LiteralPath (Join-Path $current '.mallow-manifest.json')) 'installed manifest missing'
        Assert-True ((Read-Text (Join-Parts $current $mainJs)) -ceq 'main v1') 'v1 not installed'
        Assert-True ((Get-ShortcutTarget) -ieq (Join-Path $current 'Mallow.exe')) "shortcut target is $(Get-ShortcutTarget)"
        Assert-True (Test-Path -LiteralPath (Join-Path $root 'Mallow.ps1')) 'root Mallow.ps1 missing'
        Assert-True ((Get-Backups).Count -eq 1) 'expected one profile backup'
        Assert-True ($script:out -match 'Start Mallow from the Start menu') 'summary missing'
        Assert-True (!(Test-Path -LiteralPath $previous)) 'previous should not exist yet'
    }

    Test-Scenario '2 tampered source is refused' {
        $file = Join-Parts $v2 'application/Mallow.ico'
        $good = Read-Text $file
        $before = Get-Snapshot $root
        Write-Text $file ($good + 'x')
        try { $code = Invoke-Installer $v2 @{ Action = 'Install' } } finally { Write-Text $file $good }
        Assert-Exit 1 $code
        Assert-True ($script:out -match 'Mallow setup stopped') 'error message missing'
        Assert-True ((Get-Snapshot $root) -ceq $before) 'installed tree changed'
    }

    Test-Scenario '3 unexpected source file is refused' {
        $extra = Join-Parts $v2 'application/extra.txt'
        $before = Get-Snapshot $root
        Write-Text $extra 'surprise'
        try { $code = Invoke-Installer $v2 @{ Action = 'Install' } } finally { Remove-Item -LiteralPath $extra -Force }
        Assert-Exit 1 $code
        Assert-True ((Get-Snapshot $root) -ceq $before) 'installed tree changed'
    }

    Test-Scenario '4 update keeps previous and checkpoints saves' {
        Write-Text (Join-Path $saveDir 'settings.json') 'v1'
        Write-Text (Join-Path $saveDir 'needs.json.bak') 'needs'
        Write-Text (Join-Path $saveDir 'reminders.json.invalid-00000000-0000-0000-0000-000000000001') 'bad'
        Write-Text (Join-Path $saveDir 'notes.txt') 'mine'
        Assert-Exit 0 (Invoke-Installer $v2 @{ Action = 'Install' })
        Assert-True ((Read-Text (Join-Parts $current $mainJs)) -ceq 'main v2') 'v2 not current'
        Assert-True ((Read-Text (Join-Parts $previous $mainJs)) -ceq 'main v1') 'v1 not previous'
        $backup = Get-CheckpointBackup
        Assert-True ((Read-Text (Join-Path $backup 'settings.json')) -ceq 'v1') 'checkpoint backup lacks settings v1'
        Assert-True (Test-Path -LiteralPath (Join-Path $backup 'needs.json.bak')) 'backup lacks needs.json.bak'
        Assert-True (!(Test-Path -LiteralPath (Join-Path $backup 'notes.txt'))) 'backup must not contain unrelated notes.txt'
    }

    Test-Scenario '5 third install replaces the older previous' {
        Assert-Exit 0 (Invoke-Installer $v3 @{ Action = 'Install' })
        Assert-True ((Read-Text (Join-Parts $current $mainJs)) -ceq 'main v3') 'v3 not current'
        Assert-True ((Read-Text (Join-Parts $previous $mainJs)) -ceq 'main v2') 'v2 not previous'
        Assert-True ($script:out -match 'older retained version was replaced') 'replacement not reported'
        Assert-True ((Get-Backups).Count -ge 3) 'profile backups should be kept'
    }

    # Rollback and uninstall run the installed copy, as the instructions describe.
    Test-Scenario '6 rollback restoring saves' {
        Write-Text (Join-Path $saveDir 'settings.json') 'v2'
        Assert-Exit 0 (Invoke-Installer $root @{ Action = 'Rollback'; Saves = 'restore' })
        Assert-True ((Read-Text (Join-Parts $current $mainJs)) -ceq 'main v2') 'v2 not current after rollback'
        Assert-True ((Read-Text (Join-Parts $previous $mainJs)) -ceq 'main v3') 'v3 not previous after rollback'
        Assert-True ((Read-Text (Join-Path $saveDir 'settings.json')) -ceq 'v1') 'settings not restored to checkpoint'
        Assert-True ((Read-Text (Join-Path $saveDir 'notes.txt')) -ceq 'mine') 'notes.txt touched'
        Assert-True ((Read-Text (Join-Path (Get-CheckpointBackup) 'settings.json')) -ceq 'v2') 'new checkpoint lacks pre-rollback saves'
    }

    Test-Scenario '7 rollback keeping saves' {
        Write-Text (Join-Path $saveDir 'settings.json') 'v7'
        Assert-Exit 0 (Invoke-Installer $root @{ Action = 'Rollback'; Saves = 'keep' })
        Assert-True ((Read-Text (Join-Parts $current $mainJs)) -ceq 'main v3') 'v3 not current after second rollback'
        Assert-True ((Read-Text (Join-Parts $previous $mainJs)) -ceq 'main v2') 'v2 not previous after second rollback'
        Assert-True ((Read-Text (Join-Path $saveDir 'settings.json')) -ceq 'v7') 'saves changed by keep'
        Assert-True ((Read-Text (Join-Path $saveDir 'notes.txt')) -ceq 'mine') 'notes.txt touched'
    }

    Test-Scenario '8 uninstall refuses unknown files in current' {
        $extra = Join-Path $current 'unknown.txt'
        Write-Text $extra 'not mine'
        $before = Get-Snapshot $root
        $shortcutBefore = Get-ShortcutTarget
        try { $code = Invoke-Installer $root @{ Action = 'Uninstall'; Data = 'remove' } } finally { $left = Test-Path -LiteralPath $extra }
        try {
            Assert-Exit 1 $code
            Assert-True $left 'unknown file was deleted'
            Assert-True ((Get-Snapshot $root) -ceq $before) 'tree changed'
            Assert-True ((Get-ShortcutTarget) -ceq $shortcutBefore) 'shortcut changed'
            Assert-True (Test-Path -LiteralPath (Join-Path $saveDir 'settings.json')) 'saves removed'
        } finally { Remove-Item -LiteralPath $extra -Force }
    }

    Test-Scenario '9 uninstall keeping data' {
        $backups = (Get-Backups).Count
        Assert-Exit 0 (Invoke-Installer $root @{ Action = 'Uninstall'; Data = 'keep' })
        Assert-True (!(Test-Path -LiteralPath $current)) 'current remains'
        Assert-True (!(Test-Path -LiteralPath $previous)) 'previous remains'
        Assert-True (!(Test-Path -LiteralPath $shortcutPath)) 'shortcut remains'
        Assert-True ((Read-Text (Join-Path $saveDir 'settings.json')) -ceq 'v7') 'saves removed'
        Assert-True ((Get-Backups).Count -eq $backups) 'profile backups removed'
        Assert-True ($script:out -match 'Save choice: keep') 'summary missing save choice'
    }

    Test-Scenario '10 reinstall then uninstall removing owned saves' {
        Assert-Exit 0 (Invoke-Installer $v1 @{ Action = 'Install' })
        Assert-Exit 0 (Invoke-Installer $v2 @{ Action = 'Install' })
        Write-Text (Join-Path (Get-Backups)[0].FullName 'keep-me.txt') 'unrelated'
        Write-Text (Join-Path $saveDir 'facts-state.json.tmp-00000000-0000-0000-0000-000000000002') 'tmp'
        Assert-Exit 0 (Invoke-Installer $root @{ Action = 'Uninstall'; Data = 'remove' })
        $pattern = '^(settings|placement|play-settings|needs|reminders|facts-state)\.json'
        $remaining = @(Get-ChildItem -LiteralPath $saveDir -File -Force | ForEach-Object { $_.Name })
        Assert-True (($remaining -join ',') -ceq 'notes.txt') "profile has: $($remaining -join ',')"
        foreach ($backup in Get-Backups) {
            $owned = @(Get-ChildItem -LiteralPath $backup.FullName -File -Force | Where-Object { $_.Name -match $pattern })
            Assert-True ($owned.Count -eq 0) "backup $($backup.Name) still holds saves"
        }
        Assert-True (Test-Path -LiteralPath (Join-Path (Get-Backups)[0].FullName 'keep-me.txt')) 'unrelated backup file removed'
        Assert-True (!(Test-Path -LiteralPath $checkpoint)) 'checkpoint remains'
        Assert-True (!(Test-Path -LiteralPath $current) -and !(Test-Path -LiteralPath $previous)) 'versions remain'
        Assert-True ((Read-Text (Join-Path $saveDir 'notes.txt')) -ceq 'mine') 'notes.txt touched'
    }

    Test-Scenario '11 linked current is refused' {
        $target = Join-Path $tmp 'link-target'
        Write-Text (Join-Path $target 'precious.txt') 'data'
        try { New-Item -ItemType SymbolicLink -Path $current -Value $target | Out-Null }
        catch { throw 'SKIP::symbolic links are not permitted here' }
        try {
            $code = Invoke-Installer $v1 @{ Action = 'Install' }
        } finally { Remove-Link $current }
        Assert-Exit 1 $code
        Assert-True ($script:out -match 'Refusing linked path') "unexpected message: $($script:out)"
        Assert-True ((Read-Text (Join-Path $target 'precious.txt')) -ceq 'data') 'link target modified'
    }

    Test-Scenario '12 login Run value is removed only when it matches' {
        if (!$onWindows) { throw 'SKIP::Windows registry only' }
        if (!(Test-Path -LiteralPath $runKey)) { New-Item -Path $runKey -Force | Out-Null }
        if ((Get-Item -LiteralPath $runKey).Property -contains $identity) { $script:origRun = Get-ItemPropertyValue -LiteralPath $runKey -Name $identity }
        $expected = '"' + (Join-Path $current 'Mallow.exe') + '" --mallow-login'
        Assert-Exit 0 (Invoke-Installer $v1 @{ Action = 'Install' })
        Set-ItemProperty -LiteralPath $runKey -Name $identity -Value ($expected + ' --other')
        Assert-Exit 0 (Invoke-Installer $root @{ Action = 'Uninstall'; Data = 'keep' })
        Assert-True ((Get-ItemPropertyValue -LiteralPath $runKey -Name $identity) -ceq ($expected + ' --other')) 'non-matching value was removed'
        Assert-Exit 0 (Invoke-Installer $v1 @{ Action = 'Install' })
        Set-ItemProperty -LiteralPath $runKey -Name $identity -Value $expected
        Assert-Exit 0 (Invoke-Installer $root @{ Action = 'Uninstall'; Data = 'keep' })
        Assert-True (!((Get-Item -LiteralPath $runKey).Property -contains $identity)) 'matching value was not removed'
    }
    }
}
catch {
    Write-Host "FAIL: harness: $($_.Exception.Message)"
    $failed = $true
}
finally {
    if ($onWindows) {
        if ((Test-Path -LiteralPath $runKey) -and ((Get-Item -LiteralPath $runKey).Property -contains $identity)) { Remove-ItemProperty -LiteralPath $runKey -Name $identity -ErrorAction SilentlyContinue }
        if ($null -ne $origRun) { Set-ItemProperty -LiteralPath $runKey -Name $identity -Value $origRun }
        if (Test-Path -LiteralPath $shortcutPath) { Remove-Item -LiteralPath $shortcutPath -Force -ErrorAction SilentlyContinue }
    }
    $env:LOCALAPPDATA = $savedLocal
    $env:APPDATA = $savedRoaming
    Remove-Variable -Name MallowFakeShell -Scope Global -ErrorAction SilentlyContinue
    if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }
}
Write-Host "Summary: $($counts.PASS) passed, $($counts.SKIP) skipped, failed: $failed"
if ($failed) { exit 1 }
exit 0
