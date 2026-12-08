// Conexión con Firebase: autenticación (login) y Firestore (base de datos).
import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore'
import { firebaseConfig } from './config'

export const app = initializeApp(firebaseConfig)

// getAuth recuerda la sesión en el dispositivo: solo inicias sesión una vez.
export const auth = getAuth(app)

// persistentLocalCache = guarda una copia de los datos en el dispositivo.
// Así la app funciona sin conexión y sincroniza sola cuando vuelve la cobertura.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
})
