const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Añadir soporte para más extensiones de archivo
config.resolver.sourceExts.push('cjs');

// Configuración para módulos externos
config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
};

module.exports = config;