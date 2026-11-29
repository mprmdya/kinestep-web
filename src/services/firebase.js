import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyBOcylnSoGh5IZL50kNPFjfQ0VmpAW9vi0',
  authDomain: 'kinestep-web.firebaseapp.com',
  projectId: 'kinestep-web',
  storageBucket: 'kinestep-web.firebasestorage.app',
  messagingSenderId: '925174356218',
  appId: '1:925174356218:web:010d716dbf4222649fd143',
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);
