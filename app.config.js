export default ({ config }) => ({
  ...config,
  icon: './assets/aaasquarelogo.png',
  extra: {
    ...config.extra,
    useFirebaseEmulators: process.env.USE_FIREBASE_EMULATORS === '1'
  }
})
