/* Firebase settings of the site (these are public by design; the data is protected by the Firestore rules:
   each signed-in user reads and writes only users/<their uid>). Set to null to turn signing in off. */
window.SKVIR_FIREBASE = {
  apiKey: 'AIzaSyC3f6cWfcCtRg8DLl4vP0jwi8FUHtDJEwA',
  authDomain: 'skvir-luz.firebaseapp.com',
  projectId: 'skvir-luz',
  storageBucket: 'skvir-luz.firebasestorage.app',
  messagingSenderId: '624718730100',
  appId: '1:624718730100:web:62dc469e96dc76767dd221'
};
