param(
    [Parameter(Mandatory = $true)][string]$Keystore,
    [string]$KeyAlias = 'fibrune',
    [string]$Sdk = $env:ANDROID_HOME
)

$ErrorActionPreference = 'Stop'
if (!$env:FIBRUNE_KEYSTORE_PASSWORD) {
    throw 'Set FIBRUNE_KEYSTORE_PASSWORD to the keystore password for this process.'
}
if (!$Sdk) {
    $Sdk = Join-Path $env:LOCALAPPDATA 'Android/Sdk'
}
$buildTools = Join-Path $Sdk 'build-tools/36.0.0'
$androidJar = Join-Path $Sdk 'platforms/android-34/android.jar'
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

Push-Location (Join-Path $PSScriptRoot '../..')
try {
    if (!(Test-Path -LiteralPath 'dist/mobile/index.html')) {
        throw 'Build the mobile app with npm run build:mobile first.'
    }
    $version = (Get-Content package.json -Raw | ConvertFrom-Json).version
    $parts = $version.Split('.')
    $versionCode = [int]$parts[0] * 1000000 + [int]$parts[1] * 1000 + [int]$parts[2]
    $output = (New-Item -ItemType Directory -Path 'dist/android' -Force).FullName
    $build = Join-Path $output ([guid]::NewGuid().ToString('N'))
    $res = Join-Path $build 'res'
    $drawable = Join-Path $res 'drawable'
    $assets = Join-Path $build 'assets'
    $classes = Join-Path $build 'classes'
    $null = New-Item -ItemType Directory -Path $drawable, $assets, $classes
    Copy-Item -LiteralPath 'assets/branding/icon-192.png' -Destination (Join-Path $drawable 'fibrune.png')
    Copy-Item -LiteralPath 'dist/mobile' -Destination (Join-Path $assets 'web') -Recurse
    Copy-Item -LiteralPath 'licenses/Attribution.txt' -Destination (Join-Path $assets 'web/Attribution.txt')

    $aapt = Join-Path $buildTools 'aapt2.exe'
    $resources = Join-Path $build 'resources.zip'
    $unsigned = Join-Path $build 'unsigned.apk'
    $aligned = Join-Path $build 'aligned.apk'
    $apk = Join-Path $output "Fibrune-$version.apk"
    $java = Join-Path $javaBin 'java.exe'
    $signer = Join-Path $buildTools 'lib/apksigner.jar'

    Invoke-BuildCommand $aapt @('compile', '--dir', $res, '-o', $resources)
    Invoke-BuildCommand $aapt @('link', '-o', $unsigned, '-I', $androidJar,
        '--manifest', 'android/AndroidManifest.xml', '--min-sdk-version', '26',
        '--target-sdk-version', '34', '--version-code', "$versionCode", '--version-name', $version,
        '-R', $resources)
    Invoke-BuildCommand (Join-Path $javaBin 'javac.exe') @('--release', '8', '-classpath', $androidJar,
        '-d', $classes, 'android/MainActivity.java')
    Invoke-BuildCommand (Join-Path $javaBin 'jar.exe') @('cf', (Join-Path $build 'java-classes.jar'), '-C', $classes, '.')
    Invoke-BuildCommand $java @('-cp', (Join-Path $buildTools 'lib/d8.jar'), 'com.android.tools.r8.D8',
        '--lib', $androidJar, '--min-api', '26', '--output', $build, (Join-Path $build 'java-classes.jar'))
    # The JDK archiver writes portable entry names for assets built on Windows.
    Invoke-BuildCommand (Join-Path $javaBin 'jar.exe') @('uf', $unsigned, '-C', $build, 'classes.dex', '-C', $build, 'assets')
    Invoke-BuildCommand (Join-Path $buildTools 'zipalign.exe') @('-f', '4', $unsigned, $aligned)
    Invoke-BuildCommand $java @('-jar', $signer, 'sign', '--ks', $Keystore, '--ks-key-alias', $KeyAlias,
        '--ks-pass', 'env:FIBRUNE_KEYSTORE_PASSWORD', '--key-pass', 'env:FIBRUNE_KEYSTORE_PASSWORD', '--out', $apk, $aligned)
    Invoke-BuildCommand $java @('-jar', $signer, 'verify', '--verbose', $apk)
    $entries = & (Join-Path $javaBin 'jar.exe') tf $apk
    if ($LASTEXITCODE -ne 0 -or 'assets/web/index.html' -cnotin $entries) {
        throw 'APK is missing its bundled web entry point.'
    }
    Write-Output $apk
} finally {
    Pop-Location
}
