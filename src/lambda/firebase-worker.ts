/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
import * as admin from 'firebase-admin';

let initialized = false;

interface FirebaseDeleteEvent {
  detail: {
    userId: string;
    firebaseUid: string;
    deletedAt: string;
  };
}

function initFirebase(): void {
  if (initialized) return;

  const { FIREBASE_PROJECT_ID, FIREBASE_PRIVATE_KEY, FIREBASE_CLIENT_EMAIL } =
    process.env;

  if (!FIREBASE_PROJECT_ID || !FIREBASE_PRIVATE_KEY || !FIREBASE_CLIENT_EMAIL) {
    throw new Error('Missing Firebase environment variables');
  }

  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: FIREBASE_PROJECT_ID,
      privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      clientEmail: FIREBASE_CLIENT_EMAIL,
    }),
  });

  initialized = true;
}

export const handler = async (event: FirebaseDeleteEvent): Promise<void> => {
  initFirebase();

  const { firebaseUid, userId } = event.detail;

  if (!firebaseUid) {
    throw new Error('firebaseUid is required');
  }

  try {
    console.log(`Deleting Firebase user: ${firebaseUid} (userId: ${userId})`);
    await admin.auth().deleteUser(firebaseUid);
    console.log(`Deleted Firebase user: ${firebaseUid} (userId: ${userId})`);
  } catch (err) {
    const error = err as { code?: string };
    if (error.code === 'auth/user-not-found') {
      console.log(`User already deleted: ${firebaseUid}`);
      return;
    }
    console.error(`Deletion failed: ${firebaseUid}`, err);
    throw err;
  }
};
