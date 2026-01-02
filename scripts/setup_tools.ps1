$ErrorActionPreference = "Stop"

$toolsDir = Join-Path $PSScriptRoot "..\tools"
$ffmpegDir = Join-Path $toolsDir "ffmpeg"
$packagerDir = Join-Path $toolsDir "shaka-packager"

# Ensure directories exist
if (-not (Test-Path $ffmpegDir)) { New-Item -ItemType Directory -Path $ffmpegDir | Out-Null }
if (-not (Test-Path $packagerDir)) { New-Item -ItemType Directory -Path $packagerDir | Out-Null }

Write-Host "Starting tools setup..."

# 1. Download Shaka Packager
$packagerUrl = "https://github.com/shaka-project/shaka-packager/releases/latest/download/packager-win-x64.exe"
$packagerDest = Join-Path $packagerDir "packager.exe"

Write-Host "Downloading Shaka Packager to $packagerDest..."
try {
    Invoke-WebRequest -Uri $packagerUrl -OutFile $packagerDest
    Write-Host "Shaka Packager installed successfully."
} catch {
    Write-Error "Failed to download Shaka Packager: $_"
}

# 2. Download FFmpeg
$ffmpegUrl = "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip"
$ffmpegZip = Join-Path $toolsDir "ffmpeg.zip"

Write-Host "Downloading FFmpeg from $ffmpegUrl..."
try {
    Invoke-WebRequest -Uri $ffmpegUrl -OutFile $ffmpegZip
    
    Write-Host "Extracting FFmpeg..."
    Expand-Archive -Path $ffmpegZip -DestinationPath $toolsDir -Force
    
    # Find the bin/ffmpeg.exe in the extracted folder (it usually has a versioned folder name)
    $extractedFolder = Get-ChildItem -Path $toolsDir -Directory -Filter "ffmpeg-*-essentials_build" | Select-Object -First 1
    if ($extractedFolder) {
        $binPath = Join-Path $extractedFolder.FullName "bin\ffmpeg.exe"
        $targetPath = Join-Path $ffmpegDir "ffmpeg.exe"
        
        if (Test-Path $binPath) {
            Move-Item -Path $binPath -Destination $targetPath -Force
            Write-Host "FFmpeg installed to $targetPath"
            
            # Cleanup
            Remove-Item -Path $extractedFolder.FullName -Recurse -Force
            Remove-Item -Path $ffmpegZip -Force
        } else {
            Write-Error "Could not find ffmpeg.exe in extracted folder."
        }
    } else {
        Write-Error "Could not find extracted FFmpeg folder."
    }

} catch {
    Write-Error "Failed to install FFmpeg: $_"
}

Write-Host "Tools setup complete!"
