import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { connectAuthEmulator, getAuth, signInAnonymously } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { connectDatabaseEmulator, getDatabase, get, ref, set } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const app = initializeApp(local ? {
  apiKey: 'demo-nunus',
  projectId: 'demo-nunus',
  databaseURL: 'https://demo-nunus-default-rtdb.firebaseio.com',
} : {
  apiKey: 'AIzaSyBXr59xkIb_l90kMdErron_5oqCMBZZj1E',
  authDomain: 'nearby-58e2d.firebaseapp.com',
  databaseURL: 'https://nearby-58e2d-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'nearby-58e2d',
  appId: '1:952923689342:web:4dd6eff3df360fe5a2e32f',
});

const auth = getAuth(app);
const db = getDatabase(app);
if (local) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectDatabaseEmulator(db, '127.0.0.1', 9000);
}

let user;
async function openGift(id) {
  await auth.authStateReady();
  user ??= auth.currentUser ? Promise.resolve(auth.currentUser) :
    signInAnonymously(auth).then(result => result.user).catch(error => {
      user = undefined;
      throw error;
    });
  const { uid } = await user;
  return { uid, gift: ref(db, 'eggGifts/' + id) };
}

export async function publishGift(id) {
  const { uid, gift } = await openGift(id);
  try {
    await set(gift, { sender: uid });
  } catch (error) {
    // A previous attempt may have succeeded before the browser closed.
    if ((await get(gift)).val()?.sender !== uid) throw error;
  }
}

function giftStatus(record, uid) {
  if (!record) return 'missing';
  if (record.sender === uid) return 'own';
  if (record.recipient) return record.recipient === uid ? 'received' : 'taken';
  return 'available';
}

export async function claimGift(id) {
  const { uid, gift } = await openGift(id);
  const status = giftStatus((await get(gift)).val(), uid);
  if (status !== 'available') return status;
  try {
    // Rules allow the recipient field to be set exactly once.
    await set(ref(db, 'eggGifts/' + id + '/recipient'), uid);
    return 'received';
  } catch (error) {
    const latest = giftStatus((await get(gift)).val(), uid);
    if (latest !== 'available') return latest;
    throw error;
  }
}
