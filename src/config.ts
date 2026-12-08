// Configuración de tu proyecto de Firebase.
// Sustituye estos valores por los que te da la consola de Firebase
// (Configuración del proyecto → Tus apps → Web). No son secretos:
// lo que protege tus datos son las reglas de Firestore.
export const firebaseConfig = {
  apiKey: 'AIzaSyA0L6XK6ZvWk2AAFG3jEiFk91TowOyYm2Y',
  authDomain: 'finanzas-48c01.firebaseapp.com',
  projectId: 'finanzas-48c01',
  storageBucket: 'finanzas-48c01.firebasestorage.app',
  messagingSenderId: '886324079199',
  appId: '1:886324079199:web:d72c3de565f801c047c9ea',
}

export const isConfigured = firebaseConfig.apiKey !== 'PENDIENTE'
