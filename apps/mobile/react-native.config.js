// Keep pilot builds independent of Firebase native configuration until their release profile opts in.
module.exports = process.env.EXPO_PUBLIC_APP_CHECK_ENABLED === "true" ? {} : {
  dependencies: {
    "@react-native-firebase/app": { platforms: { android: null, ios: null } },
    "@react-native-firebase/app-check": { platforms: { android: null, ios: null } },
  },
};
