[CmdletBinding()]
param(
    [ValidateRange(1, 65535)]
    [int] $SshPort = 22,

    [string] $LocalDist
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"
$Host.UI.RawUI.WindowTitle = "First Love - Deploy preview VPS"

$targetHost = "45.13.237.226"
$targetUser = "root"
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$nginxConfig = Join-Path $projectRoot "deploy\nginx\first-love-preview.conf"
$remoteInstaller = Join-Path $projectRoot "deploy\remote-install.sh"
$statusPath = Join-Path $projectRoot "artifacts\deploy\last-password-deploy.txt"

if ([string]::IsNullOrWhiteSpace($LocalDist)) {
    $LocalDist = Join-Path $projectRoot "dist-web-final"
}

$resolvedDist = (Resolve-Path -LiteralPath $LocalDist -ErrorAction Stop).Path
if (-not (Test-Path -LiteralPath (Join-Path $resolvedDist "index.html") -PathType Leaf)) {
    throw "Build web final tidak ditemukan: $resolvedDist"
}

$openSshDirectory = Join-Path $env:WINDIR "System32\OpenSSH"
$ssh = Join-Path $openSshDirectory "ssh.exe"
$scp = Join-Path $openSshDirectory "scp.exe"
$tar = (Get-Command tar.exe -ErrorAction Stop).Source
foreach ($required in @($ssh, $scp, $nginxConfig, $remoteInstaller)) {
    if (-not (Test-Path -LiteralPath $required -PathType Leaf)) {
        throw "File deploy tidak ditemukan: $required"
    }
}

$configHash = (Get-FileHash -LiteralPath $nginxConfig -Algorithm SHA256).Hash.ToLowerInvariant()
$contentStamp = (Get-FileHash -LiteralPath (Join-Path $resolvedDist "index.html") -Algorithm SHA256).Hash.Substring(0, 10).ToLowerInvariant()
$releaseId = "{0}-{1}" -f (Get-Date -Format "yyyyMMddHHmmss"), $contentStamp
$tempRoot = Join-Path ([System.IO.Path]::GetTempPath()) "first-love-$releaseId"
$payloadRoot = Join-Path $tempRoot "payload"
$siteArchive = Join-Path $payloadRoot "site.tar.gz"
$payloadArchive = Join-Path $tempRoot "first-love-preview-payload.tar.gz"
$remotePayload = "/tmp/first-love-preview-payload-$releaseId.tar.gz"
$remoteStage = "/tmp/first-love-preview-$releaseId"
$remoteTarget = "$targetUser@$targetHost"

$sshOptions = @(
    "-p", $SshPort,
    "-o", "PreferredAuthentications=password",
    "-o", "PubkeyAuthentication=no",
    "-o", "KbdInteractiveAuthentication=yes",
    "-o", "StrictHostKeyChecking=yes",
    "-o", "ConnectTimeout=15"
)
$scpOptions = @(
    "-P", $SshPort,
    "-o", "PreferredAuthentications=password",
    "-o", "PubkeyAuthentication=no",
    "-o", "KbdInteractiveAuthentication=yes",
    "-o", "StrictHostKeyChecking=yes",
    "-o", "ConnectTimeout=15"
)

try {
    New-Item -ItemType Directory -Path $payloadRoot -Force | Out-Null
    & $tar "-czf" $siteArchive "-C" $resolvedDist "."
    if ($LASTEXITCODE -ne 0) { throw "Gagal membuat archive build web." }

    $archiveHash = (Get-FileHash -LiteralPath $siteArchive -Algorithm SHA256).Hash.ToLowerInvariant()
    Copy-Item -LiteralPath $nginxConfig -Destination (Join-Path $payloadRoot "first-love-preview.conf")
    Copy-Item -LiteralPath $remoteInstaller -Destination (Join-Path $payloadRoot "remote-install.sh")
    & $tar "-czf" $payloadArchive "-C" $payloadRoot "."
    if ($LASTEXITCODE -ne 0) { throw "Gagal membuat payload deploy." }

    Write-Host "" 
    Write-Host "DEPLOY FIRST LOVE" -ForegroundColor Cyan
    Write-Host "Password tidak disimpan. Ketik password root saat diminta (2 kali)." -ForegroundColor Yellow
    Write-Host "Release: $releaseId"
    Write-Host ""

    & $scp @scpOptions $payloadArchive "${remoteTarget}:$remotePayload"
    if ($LASTEXITCODE -ne 0) { throw "Upload gagal atau password ditolak." }

    $remoteCommand = "set -eu; test ! -e '$remoteStage'; install -d -m 0700 '$remoteStage'; tar -xzf '$remotePayload' -C '$remoteStage'; rm -f -- '$remotePayload'; sh '$remoteStage/remote-install.sh' '$remoteStage' '$releaseId' '$archiveHash' '$configHash'"
    & $ssh @sshOptions $remoteTarget $remoteCommand
    if ($LASTEXITCODE -ne 0) { throw "Audit server atau aktivasi deploy gagal." }

    New-Item -ItemType Directory -Path (Split-Path $statusPath) -Force | Out-Null
    "SUCCESS $releaseId http://$targetHost/" | Out-File -LiteralPath $statusPath -Encoding utf8
    Write-Host "" 
    Write-Host "BERHASIL: http://$targetHost/" -ForegroundColor Green
}
catch {
    New-Item -ItemType Directory -Path (Split-Path $statusPath) -Force | Out-Null
    "FAILED $($_.Exception.Message)" | Out-File -LiteralPath $statusPath -Encoding utf8
    Write-Host "" 
    Write-Host "GAGAL: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
finally {
    if (Test-Path -LiteralPath $tempRoot) {
        $resolvedTemp = (Resolve-Path -LiteralPath $tempRoot).Path
        $systemTemp = [System.IO.Path]::GetFullPath([System.IO.Path]::GetTempPath())
        if (-not $resolvedTemp.StartsWith($systemTemp, [System.StringComparison]::OrdinalIgnoreCase)) {
            throw "Refusing unsafe temporary cleanup: $resolvedTemp"
        }
        Remove-Item -LiteralPath $resolvedTemp -Recurse -Force
    }
}

Read-Host "Tekan Enter untuk menutup"
