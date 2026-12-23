import { initializeApp } from "firebase/app";
import {
  browserPopupRedirectResolver,
  browserSessionPersistence,
  indexedDBLocalPersistence,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  initializeAuth,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithCredential,
  signInWithPopup,
  updateProfile,
  type Auth,
  type User,
} from "firebase/auth";
import { FirebaseJournal } from "../../storage/firebaseJournal";
import { checkedEmail, checkPassword } from "../../storage/credentials";
import { isAndroidApp } from "../../shared/androidBridge";
import { nativeGoogleToken } from "./androidGoogle";
import {
  firebaseAvailable,
  firebaseEmulatorUrl,
  firebaseOptions,
} from "./firebaseConfig";

let service: Auth | undefined;
function auth() {
  if (!firebaseAvailable())
    throw Error("Sign-in is unavailable here.");
  if (!service) {
    const app = initializeApp(firebaseOptions, "Fibrune");
    service = initializeAuth(app, {
      persistence: [indexedDBLocalPersistence, browserSessionPersistence],
      popupRedirectResolver: isAndroidApp() ? undefined : browserPopupRedirectResolver,
    });
    const emulator = firebaseEmulatorUrl();
    if (emulator)
      connectAuthEmulator(service, emulator, { disableWarnings: true });
  }
  return service;
}

async function openJournal(service: Auth, user: User) {
  try {
    return await new FirebaseJournal(service, user).load();
  } catch (cause) {
    await service.signOut().catch(() => {});
    throw cause;
  }
}

export async function resumeFirebase() {
  const service = auth();
  await service.authStateReady();
  const user = service.currentUser;
  return user ? openJournal(service, user) : null;
}

export function watchFirebaseSession(uid: string, leave: () => void) {
  return auth().onAuthStateChanged((user) => {
    if (user?.uid !== uid) leave();
  });
}

export async function loginWithGoogle() {
  const service = auth();
  if (isAndroidApp()) {
    const token = await nativeGoogleToken();
    const { user } = await signInWithCredential(service, GoogleAuthProvider.credential(token));
    return openJournal(service, user);
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const { user } = await signInWithPopup(service, provider);
  return openJournal(service, user);
}

export async function firebaseEmailLogin(
  email: string,
  password: string,
  name?: string,
) {
  email = checkedEmail(email);
  checkPassword(password, name !== undefined);
  const service = auth();
  const { user } = name
    ? await createUserWithEmailAndPassword(service, email, password)
    : await signInWithEmailAndPassword(service, email, password);
  if (name) await updateProfile(user, { displayName: name }).catch(() => {});
  return openJournal(service, user);
}

export async function resetFirebasePassword(email: string) {
  await sendPasswordResetEmail(auth(), checkedEmail(email));
}
