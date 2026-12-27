// Carries progress from a linked device to the parent. Built into ../sync.js with: npm run build
import { initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator, onAuthStateChanged, signInAnonymously, signInWithCredential, signInWithPopup, signOut, GoogleAuthProvider } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator, collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc } from "firebase/firestore/lite";

const LINKED = "ten-words-v1-linked";
const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => [...crypto.getRandomValues(new Uint8Array(10))].map(n => letters[n % 32]).join("");
const pretty = c => c.slice(0, 5) + "-" + c.slice(5);
const keep = v => { try { v ? localStorage.setItem(LINKED, v) : localStorage.removeItem(LINKED); } catch {} };
const kept = () => { try { return localStorage.getItem(LINKED); } catch { return null; } };

if (window.FIREBASE_CONFIG) {
  const app = initializeApp(window.FIREBASE_CONFIG), auth = getAuth(app), db = getFirestore(app);
  if (window.FIREBASE_TEST) { connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true }); connectFirestoreEmulator(db, "127.0.0.1", 8080); }
  const secret = doc(db, "family", "link");
  // Each device writes only its own copies, so no device can change or read another one's.
  const write = (id, text) => { const uid = auth.currentUser.uid; return setDoc(doc(db, "progress", `${uid}_${id}`), { by: uid, data: text, at: serverTimestamp() }); };

  const parent = async () => {
    const me = { owner: true, linked: true, code: "", devices: 0, write };
    const setUp = async () => { const code = newCode(); await setDoc(secret, { code }); me.code = pretty(code); };
    me.readAll = async () => {
      const [all, link, devices] = await Promise.all([getDocs(collection(db, "progress")), getDoc(secret), getDocs(collection(db, "devices"))]);
      me.devices = devices.size;
      if (link.exists()) me.code = pretty(link.data().code); else await setUp();
      return all.docs.map(d => d.data().data);
    };
    me.reset = async () => { await setUp(); await Promise.all((await getDocs(collection(db, "devices"))).docs.map(d => deleteDoc(d.ref))); me.devices = 0; };
    return me;
  };
  const kid = async user => {
    const me = { owner: false, linked: !!user && kept() === user.uid, write };
    if (user) try { me.linked = (await getDoc(doc(db, "devices", user.uid))).exists(); keep(me.linked && user.uid); } catch {}
    me.link = async typed => {
      const code = typed.toUpperCase().replace(/[^A-Z0-9]/g, ""), who = auth.currentUser || (linking = true, await signInAnonymously(auth).finally(() => { linking = false; })).user;
      await setDoc(doc(db, "devices", who.uid), { code, at: serverTimestamp() });
      me.linked = true; keep(who.uid);
    };
    return me;
  };
  let linking = false;
  window.Sync = {
    start: tell => new Promise(done => onAuthStateChanged(auth, async user => {
      if (linking) return;
      await tell(user && !user.isAnonymous ? await parent() : await kid(user)); done();
    })),
    // The test run uses the local emulator, which accepts a made-up account.
    signIn: () => window.FIREBASE_TEST ? signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify(window.FIREBASE_TEST))) : signInWithPopup(auth, new GoogleAuthProvider()),
    signOut: () => signOut(auth)
  };
}
