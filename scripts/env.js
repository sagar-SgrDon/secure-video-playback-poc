const path = require('path');
const os = require('os');
const fs = require('fs');

const TOOLS_DIR = path.join(__dirname, '../tools');
const IS_WINDOWS = os.platform() === 'win32';

// Helper to resolve tool path
function getToolPath(toolName, subDir) {
    const ext = IS_WINDOWS ? '.exe' : '';
    const binaryName = toolName + ext;
    const tool = path.join(TOOLS_DIR, subDir, binaryName);
    
    // Check if tool exists
    if (!fs.existsSync(tool)) {
        console.warn(`[WARNING] Local tool not found: ${tool}`);
        console.warn(`Please ensure you have placed the ${toolName} binary in ${path.join(TOOLS_DIR, subDir)}`);
        return null; // Return null to indicate missing tool
    }
    return tool;
}

const ffmpegPath = getToolPath('ffmpeg', 'ffmpeg');
const packagerPath = getToolPath('packager', 'shaka-packager');

module.exports = {
    ffmpeg: ffmpegPath,
    packager: packagerPath,
    isConfigured: !!(ffmpegPath && packagerPath)
};
