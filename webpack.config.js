const createExpoWebpackConfigAsync = require('@expo/webpack-config')

// Web build only. Expo runs Babel on a fixed list of packages, and the bottom
// sheet isn't on it, so its gesture handlers never pass through the Reanimated
// plugin and crash Home and AdminHome on web.
module.exports = async function (env, argv) {
  return createExpoWebpackConfigAsync({
    ...env,
    babel: { dangerouslyAddModulePathsToTranspile: ['@gorhom/bottom-sheet'] }
  }, argv)
}
