/* Firebase settings of the site (these are public by design; the data is protected by the Firestore rules:
   each signed-in user reads and writes only users/<their uid>). Set to null to turn signing in off. */
window.SKVIR_FIREBASE = {
  apiKey: 'AIzaSyC3f6cWfcCtRg8DLl4vP0jwi8FUHtDJEwA',
  // sign-in runs through the site's own address (the helper files are in __/auth), so it also works where the browser blocks third-party storage (iPhone, phones that block the popup)
  authDomain: 'skvir-luz.github.io',
  projectId: 'skvir-luz',
  storageBucket: 'skvir-luz.firebasestorage.app',
  messagingSenderId: '624718730100',
  appId: '1:624718730100:web:62dc469e96dc76767dd221'
};
