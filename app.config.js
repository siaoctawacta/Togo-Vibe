// Extends app.json with settings read from the environment, so keys stay out of git.
//
// GOOGLE_MAPS_ANDROID_API_KEY: Google Maps SDK for Android key, needed by the
// Smart Map in Android builds (Expo Go has its own). iOS uses Apple Maps and
// needs no key. Put it in .env.local or an EAS environment variable.
module.exports = ({ config }) => ({
  ...config,
  plugins: [
    ...(config.plugins ?? []),
    ['react-native-maps', { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY }],
  ],
});
