import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAXYNitrbdJwjsutMfNKSHhR3qolqj94KA",
  authDomain: "fwt-project-b4862.firebaseapp.com",
  projectId: "fwt-project-b4862",
  storageBucket: "fwt-project-b4862.firebasestorage.app",
  messagingSenderId: "889699593109",
  appId: "1:889699593109:web:4ce10342757839b086e49c",
  measurementId: "G-Y3PXGN64JX"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export { auth, db, app };
