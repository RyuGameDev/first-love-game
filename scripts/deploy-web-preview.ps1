[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string] $IdentityFile,

    [ValidateRange(1, 65535)]
    [int] $SshPort = 22,

    [string] $LocalDist,

    [switch] $KeepLocalArchive
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$TargetHost = "45.13.237.226"
$TargetUser = "root"
$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$NginxConfig = Join-Path $ProjectRoot "deploy\nginx\first-love-preview.conf"
$RemoteInstaller = Join-Path $ProjectRoot "deploy\remote-install.sh"

if ([string]::IsNullOrWhiteSpace($LocalDist)) {
    $LocalDist = Join-Path $ProjectRoot "dist-web-final"
}

$ResolvedIdentity = (Resolve-Path -LiteralPath $IdentityFile -ErrorAction Stop).Path
$ResolvedDist = (Resolve-Path -LiteralPath $LocalDist -ErrorAction Stop).Path

if (-not (Test-Path -LiteralPath (Join-Path $ResolvedDist "index.html") -PathType Leaf)) {
    throw "The web export must contain index.html at its root: $ResolvedDist"
}

foreach ($RequiredFile in @($NginxConfig, $RemoteInstaller)) {
    if (-not (Test-Path -LiteralPath $RequiredFile -PathType Leaf)) {
        throw "Required deploy file is missing: $RequiredFile"
    }
}

$OpenSshDirectory = Join-Path $env:WINDIR "System32\OpenSSH"
$SystemSsh = Join-Path $OpenSshDirectory "ssh.exe"
$SystemScp = Join-Path $OpenSshDirectory "scp.exe"
$SshCommand = if (Test-Path -LiteralPath $SystemSsh -PathType Leaf) {
    $SystemSsh
} else {
    (Get-Command ssh.exe -ErrorAction Stop).Source
}
$ScpCommand = if (Test-Path -LiteralPath $SystemScp -PathType Leaf) {
    $SystemScp
} else {
    (Get-Command scp.exe -ErrorAction Stop).Source
}
$TarCommand = (Get-Command tar -ErrorAction Stop).Source

$ConfigHash = (Get-FileHash -LiteralPath $NginxConfig -Algorithm SHA256).Hash.ToLowerInvariant()
$ContentStamp = (Get-FileHash -LiteralPath (Join-Path $ResolvedDist "index.html") -Algorithm SHA256).Hash.Substring(0, 10).ToLowerInvariant()
$ReleaseId = "{0}-{1}" -f (Get-Date -Format "yyyyMMddHHmmss"), $ContentStamp
$ArchivePath = Join-Path ([System.IO.Path]::GetTempPath()) "first-love-$ReleaseId-site.tar.gz"
$RemoteStage = "/tmp/first-love-preview-$ReleaseId"
$RemoteTarget = "$TargetUser@$TargetHost"

try {
    & $TarCommand "-czf" $ArchivePath "-C" $ResolvedDist "."
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to create the site archive."
    }

    $ArchiveHash = (Get-FileHash -LiteralPath $ArchivePath -Algorithm SHA256).Hash.ToLowerInvariant()
    $SshOptions = @(
        "-p", $SshPort,
        "-i", $ResolvedIdentity,
        "-o", "BatchMode=yes",
        "-o", "IdentitiesOnly=yes",
        "-o", "PasswordAuthentication=no",
        "-o", "KbdInteractiveAuthentication=no",
        "-o", "StrictHostKeyChecking=yes",
        "-o", "ConnectTimeout=15"
    )
    $ScpOptions = @(
        "-P", $SshPort,
        "-i", $ResolvedIdentity,
        "-o", "BatchMode=yes",
        "-o", "IdentitiesOnly=yes",
        "-o", "PasswordAuthentication=no",
        "-o", "KbdInteractiveAuthentication=no",
        "-o", "StrictHostKeyChecking=yes",
        "-o", "ConnectTimeout=15"
    )

    Write-Host "Release:       $ReleaseId"
    Write-Host "Archive SHA256: $ArchiveHash"
    Write-Host "Config SHA256:  $ConfigHash"
    Write-Host "Target:         $RemoteTarget"

    # Refuse a staging collision instead of replacing an existing remote path.
    $CreateStage = "test ! -e '$RemoteStage' && install -d -m 0700 '$RemoteStage'"
    & $SshCommand @SshOptions $RemoteTarget $CreateStage
    if ($LASTEXITCODE -ne 0) {
        throw "SSH key authentication failed or the unique staging directory already exists."
    }

    & $ScpCommand @ScpOptions $ArchivePath "${RemoteTarget}:$RemoteStage/site.tar.gz"
    if ($LASTEXITCODE -ne 0) { throw "Site archive upload failed." }

    & $ScpCommand @ScpOptions $NginxConfig "${RemoteTarget}:$RemoteStage/first-love-preview.conf"
    if ($LASTEXITCODE -ne 0) { throw "Nginx config upload failed." }

    & $ScpCommand @ScpOptions $RemoteInstaller "${RemoteTarget}:$RemoteStage/remote-install.sh"
    if ($LASTEXITCODE -ne 0) { throw "Remote installer upload failed." }

    # All values are locally generated or fixed constants. The remote script
    # performs its own strict validation and production-state audit as well.
    $InstallCommand = "sh '$RemoteStage/remote-install.sh' '$RemoteStage' '$ReleaseId' '$ArchiveHash' '$ConfigHash'"
    & $SshCommand @SshOptions $RemoteTarget $InstallCommand
    if ($LASTEXITCODE -ne 0) {
        throw "Remote audit or deployment failed; unrelated vhosts were left untouched."
    }
}
finally {
    if (-not $KeepLocalArchive -and (Test-Path -LiteralPath $ArchivePath)) {
        Remove-Item -LiteralPath $ArchivePath -Force
    }
    elseif ($KeepLocalArchive -and (Test-Path -LiteralPath $ArchivePath)) {
        Write-Host "Local archive kept at: $ArchivePath"
    }
}
