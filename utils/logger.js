const { createLogger, format, transports } = require('winston');
const config = require('../config');

// 1. Icons for local development
const levelIcons = {
    error: '❎',
    warn: '⚠️ ',
    info: 'ℹ️ ',
    debug: '🔍'
};

// 2. Format for Local Development (Pretty)
const localFormat = format.combine(
    format.splat(), // Correctly handles string interpolation (%s, %j)
    format.timestamp({ format: 'DD-MM-YYYY HH:mm:ss.SSS' }),
    format.printf(info => {
        // 1. Destructure carefully
        const { level, message, timestamp, ...meta } = info;
        
        // 2. Identify the icon
        const icon = levelIcons[level] || `[${level.toUpperCase()}]`;
        
        // 3. Remove Winston internal symbols from metadata 
        // This prevents strings from being treated as objects and exploded
        const cleanMeta = Object.keys(meta)
            .filter(key => typeof meta[key] !== 'symbol' && key !== 'service')
            .reduce((acc, key) => {
                acc[key] = meta[key];
                return acc;
            }, {});

        let logMessage = `[${icon} ${timestamp}]: ${message}`;
        
        // 4. Only print metadata if there's actually something relevant left
        if (Object.keys(cleanMeta).length > 0) {
            logMessage += `\n| Detalles:\n${JSON.stringify(cleanMeta, null, 2)}`;
        }
        
        return logMessage;
    })
);

// 3. Format for Google Cloud (Structured JSON)
const gcpFormat = format.combine(
    format.timestamp(),
    format((info) => {
        // Essential: Map Winston level to GCP severity
        info.severity = info.level.toUpperCase();
        return info;
    })(),
    format.json() // Output must be pure JSON for GCloud to parse it
);

// 4. Initialize Logger
const isLocal = process.env.PRETTY_LOG === 'true';

const logger = createLogger({
    level: 'info', // TODO parametrizar
    // Toggle format based on environment
    format: isLocal ? localFormat : gcpFormat,
    transports: [
        new transports.Console()
    ],
});

module.exports = logger;