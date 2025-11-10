// IMPORTANT:
// 1. Go to your Firebase project settings.
// 2. Under "General", find "Your apps" and click the web icon (</>).
// 3. Register your app and Firebase will give you a config object.
// 4. Paste that config object here to replace the placeholder.

// This app uses the Firebase compat libraries loaded from the CDN in index.html
// This allows us to use the familiar v8 namespaced API (e.g., firebase.auth())
// while leveraging the v9 modular SDK's performance benefits under the hood.

// @ts-nocheck
const firebase = window.firebase;

if (!firebase) {
    throw new Error("Firebase SDK not loaded. Please check your internet connection and the script tags in index.html.");
}


// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBN7yAyT43KP9nh-h-8begyuLMoRf-qtXg",
  authDomain: "smart-attentance.firebaseapp.com",
  projectId: "smart-attentance",
  storageBucket: "smart-attentance.firebasestorage.app",
  messagingSenderId: "998372510009",
  appId: "1:998372510009:web:c8c88f975035be8f6300e8",
  measurementId: "G-YR6S0E334F"
};
let app;
if (!firebase.apps.length) {
    app = firebase.initializeApp(firebaseConfig);
} else {
    app = firebase.app();
}


export const auth = firebase.auth();
export const db = firebase.firestore();
export const firebaseInstance = firebase;