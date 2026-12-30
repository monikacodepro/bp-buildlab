param([switch]$FrontendOnly)

$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $project
try {
    npm.cmd run cpanel:build
    if ($LASTEXITCODE -ne 0) { throw "The cPanel build failed." }
    if (-not (Test-Path -LiteralPath 'dist/index.html' -PathType Leaf)) {
        throw "The cPanel build did not produce dist/index.html."
    }

    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $output = Join-Path $project 'demo-output'
    New-Item -ItemType Directory -Path $output -Force | Out-Null
    $name = if ($FrontendOnly) { 'BuildLab-Frontend-Update.zip' } else { 'BuildLab-cPanel.zip' }
    $destination = Join-Path $output $name
    $temporary = Join-Path $output ("buildlab-" + [Guid]::NewGuid().ToString() + ".tmp")

    $files = @(Get-ChildItem -LiteralPath 'dist' -File -Recurse)
    if (-not $FrontendOnly) {
        $runtime = @(
            'app.cjs', 'hosted.js', 'api-handler.js', 'server.js',
            'assets.js', 'catalog.js', 'shopify-catalog.js', 'package.json',
            'scripts/reset-hosted-reviewer-password.sh', 'scripts/reset-reviewer-password.js'
        )
        $files += @(Get-Item -LiteralPath $runtime)
        $files += @(Get-ChildItem -LiteralPath 'src' -File -Recurse -Filter '*.js')
    }

    try {
        $zip = [IO.Compression.ZipFile]::Open($temporary, [IO.Compression.ZipArchiveMode]::Create)
        try {
            foreach ($file in $files) {
                $relative = $file.FullName.Substring($project.Length + 1).Replace('\', '/')
                [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $file.FullName, $relative) | Out-Null
            }
        } finally {
            $zip.Dispose()
        }
        Move-Item -LiteralPath $temporary -Destination $destination -Force
    } finally {
        if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary }
    }
    Write-Host "Created $destination"
} finally {
    Pop-Location
}
