import { initializeApp } from "firebase/app";
import {
  browserPopupRedirectResolver,
  browserLocalPersistence,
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
import { FirebaseJournal, JournalOpenError } from "../../storage/firebaseJournal";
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
      persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
      popupRedirectResolver: isAndroidApp() ? undefined : browserPopupRedirectResolver,
    });
    const emulator = firebaseEmulatorUrl();
    if (emulator)
      connectAuthEmulator(service, emulator, { disableWarnings: true });
  }
  return service;
}

async function openJournal(service: Auth, user: User, displayName?: string) {
  try {
    return await new FirebaseJournal(service, user, displayName).load();
  } catch (cause) {
    if (cause instanceof JournalOpenError) throw cause;
    throw new JournalOpenError(cause);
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

export async function endSignIn() {
  if (firebaseAvailable() && auth().currentUser) await auth().signOut();
}

export async function loginWithGoogle(progress: (message: string) => void) {
  const service = auth();
  progress("Choose a Google account to continue…");
  if (isAndroidApp()) {
    const token = await nativeGoogleToken();
    progress("Signing in with Google…");
    const { user } = await signInWithCredential(service, GoogleAuthProvider.credential(token));
    progress("Opening your journal…");
    return openJournal(service, user);
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const { user } = await signInWithPopup(service, provider);
  progress("Opening your journal…");
  return openJournal(service, user);
}

export async function firebaseEmailLogin(
  email: string,
  password: string,
  name: string | undefined,
  progress: (message: string) => void,
) {
  email = checkedEmail(email);
  checkPassword(password, name !== undefined);
  const service = auth();
  const { user } = name
    ? await createUserWithEmailAndPassword(service, email, password)
    : await signInWithEmailAndPassword(service, email, password);
  if (name) void updateProfile(user, { displayName: name }).catch(() => {});
  progress("Opening your journal…");
  return openJournal(service, user, name);
}

export async function resetFirebasePassword(email: string) {
  await sendPasswordResetEmail(auth(), checkedEmail(email));
}
