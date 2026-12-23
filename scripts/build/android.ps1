param(
    [Parameter(Mandatory = $true)][string]$Keystore,
    [string]$KeyAlias = 'fibrune',
    [string]$Sdk = $env:ANDROID_HOME,
    [string]$Gradle,
    [string]$FirebaseConfig = $env:FIBRUNE_ANDROID_FIREBASE_CONFIG
)

$ErrorActionPreference = 'Stop'
if (!$env:FIBRUNE_KEYSTORE_PASSWORD) {
    throw 'Set FIBRUNE_KEYSTORE_PASSWORD to the keystore password for this process.'
}
if (!$Sdk) { $Sdk = Join-Path $env:LOCALAPPDATA 'Android/Sdk' }
if (!$Gradle) {
    $Gradle = (Get-Command gradle.bat -ErrorAction SilentlyContinue).Source
    if (!$Gradle) {
        $Gradle = Get-ChildItem (Join-Path $env:USERPROFILE '.gradle/wrapper/dists') -Recurse -Filter gradle.bat |
            Sort-Object { [version]($_.Directory.Parent.Name -replace '^gradle-', '') } -Descending |
            Select-Object -First 1 -ExpandProperty FullName
    }
    if (!$Gradle) { throw 'Install Gradle 9.6 or newer, or pass its gradle.bat with -Gradle.' }
}
$buildTools = Join-Path $Sdk 'build-tools/36.0.0'
$Keystore = (Resolve-Path -LiteralPath $Keystore).Path
$javaBin = if ($env:JAVA_HOME) { Join-Path $env:JAVA_HOME 'bin' } else {
    Split-Path -Parent (Get-Command java.exe).Source
}

function Invoke-BuildCommand {
    param([string]$Executable, [string[]]$Arguments)
    & $Executable @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "Build command failed ($LASTEXITCODE): $Executable"
    }
}

$previousClient = $env:FIBRUNE_GOOGLE_WEB_CLIENT_ID
$previousSdk = $env:ANDROID_HOME
if ($FirebaseConfig) {
    $config = Get-Content -LiteralPath $FirebaseConfig -Raw | ConvertFrom-Json
    $client = $config.client | Where-Object {
        $_.client_info.android_client_info.package_name -eq 'io.github.anirudhrao24.fibrunefitness'
    } | Select-Object -First 1
    $webClient = $client.oauth_client | Where-Object client_type -eq 3 | Select-Object -First 1
    if (!$webClient.client_id -or $webClient.client_id -notmatch '\.apps\.googleusercontent\.com$') {
        throw 'Use the Firebase Android configuration for Fibrune with a Web OAuth client ID.'
    }
    $env:FIBRUNE_GOOGLE_WEB_CLIENT_ID = $webClient.client_id
}
Push-Location (Join-Path $PSScriptRoot '../..')
try {
    if (!(Test-Path -LiteralPath 'dist/mobile/index.html')) {
        throw 'Build the mobile app with npm run build:mobile first.'
    }
    if (!$env:FIBRUNE_GOOGLE_WEB_CLIENT_ID) {
        Write-Warning 'Pass -FirebaseConfig to enable the native Google account picker in this APK.'
    }
    $env:ANDROID_HOME = $Sdk
    $version = (Get-Content package.json -Raw | ConvertFrom-Json).version
    $output = (New-Item -ItemType Directory -Path 'dist/android' -Force).FullName
    $signingPassword = $env:FIBRUNE_KEYSTORE_PASSWORD
    Remove-Item Env:\FIBRUNE_KEYSTORE_PASSWORD
    try {
        Invoke-BuildCommand $Gradle @('-p', 'android', 'assembleRelease', '--no-daemon')
    } finally {
        $env:FIBRUNE_KEYSTORE_PASSWORD = $signingPassword
    }
    $unsigned = Get-ChildItem 'android/build/outputs/apk/release' -Filter '*-unsigned.apk' -File |
        Select-Object -First 1 -ExpandProperty FullName
    if (!$unsigned) { throw 'Gradle did not build an unsigned release APK.' }
    $aligned = Join-Path $output "Fibrune-$version-aligned.tmp"
    $apk = Join-Path $output "Fibrune-$version.apk"
    $java = Join-Path $javaBin 'java.exe'
    $signer = Join-Path $buildTools 'lib/apksigner.jar'
    Invoke-BuildCommand (Join-Path $buildTools 'zipalign.exe') @('-f', '4', $unsigned, $aligned)
    try {
        Invoke-BuildCommand $java @('-jar', $signer, 'sign', '--ks', $Keystore, '--ks-key-alias', $KeyAlias,
            '--ks-pass', 'env:FIBRUNE_KEYSTORE_PASSWORD', '--key-pass', 'env:FIBRUNE_KEYSTORE_PASSWORD', '--out', $apk, $aligned)
    } finally {
        Remove-Item -LiteralPath $aligned -ErrorAction SilentlyContinue
    }
    Invoke-BuildCommand $java @('-jar', $signer, 'verify', '--verbose', $apk)
    $entries = & (Join-Path $javaBin 'jar.exe') tf $apk
    if ($LASTEXITCODE -ne 0 -or 'assets/web/index.html' -cnotin $entries) {
        throw 'APK is missing its bundled web entry point.'
    }
    Write-Output $apk
} finally {
    $env:FIBRUNE_GOOGLE_WEB_CLIENT_ID = $previousClient
    $env:ANDROID_HOME = $previousSdk
    Pop-Location
}
