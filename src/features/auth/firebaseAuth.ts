import { initializeApp } from "firebase/app";
import {
  browserPopupRedirectResolver,
  browserSessionPersistence,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  initializeAuth,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
  type Auth,
  type User,
} from "firebase/auth";
import { FirebaseJournal } from "../../storage/firebaseJournal";
import {
  firebaseAvailable,
  firebaseEmulatorUrl,
  firebaseOptions,
} from "./firebaseConfig";

let service: Auth | undefined;
function auth() {
  if (!firebaseAvailable())
    throw Error("Firebase sign-in is unavailable here.");
  if (!service) {
    const app = initializeApp(firebaseOptions, "Fibrune");
    service = initializeAuth(app, {
      persistence: browserSessionPersistence,
      popupRedirectResolver: browserPopupRedirectResolver,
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
    throw new Error(
      "This browser could not open your local journal. Check whether site storage is available.",
      { cause },
    );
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
  const service = auth();
  const { user } = name
    ? await createUserWithEmailAndPassword(service, email.trim(), password)
    : await signInWithEmailAndPassword(service, email.trim(), password);
  if (name) await updateProfile(user, { displayName: name }).catch(() => {});
  return openJournal(service, user);
}

export async function resetFirebasePassword(email: string) {
  await sendPasswordResetEmail(auth(), email.trim());
}
