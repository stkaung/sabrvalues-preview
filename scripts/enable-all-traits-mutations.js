const { initializeApp, getApps } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const path = require("path");

function getFirebaseAdmin() {
  if (getApps().length === 0) {
    const serviceAccountPath = path.join(__dirname, "..", "serviceAccountKey.json");
    
    console.log("🔑 Initializing Firebase Admin with service account...");
    
    initializeApp({
      credential: require("firebase-admin").credential.cert(serviceAccountPath),
    });
    
    console.log("✅ Firebase Admin initialized\n");
  }

  return getFirestore();
}

async function enableAllTraitsAndMutations() {
  const db = getFirebaseAdmin();

  console.log("🔍 Fetching all mutations...");
  const mutationsSnapshot = await db.collection("mutations").get();
  const allMutationIds = mutationsSnapshot.docs.map((doc) => doc.id);
  console.log(`✅ Found ${allMutationIds.length} mutations:`, allMutationIds);

  console.log("\n🔍 Fetching all traits...");
  const traitsSnapshot = await db.collection("traits").get();
  const allTraitIds = traitsSnapshot.docs.map((doc) => doc.id);
  console.log(`✅ Found ${allTraitIds.length} traits:`, allTraitIds);

  console.log("\n🔍 Fetching all brainrots...");
  const brainrotsSnapshot = await db.collection("brainrots").get();
  console.log(`✅ Found ${brainrotsSnapshot.docs.length} brainrots\n`);

  let updatedCount = 0;
  let skippedCount = 0;

  for (const doc of brainrotsSnapshot.docs) {
    const brainrot = doc.data();
    const brainrotName = brainrot.name || doc.id;

    const currentMutationIds = brainrot.mutationsConfig?.enabledMutationIds || [];
    const currentTraitIds = brainrot.traitsConfig?.enabledTraitIds || [];

    const needsUpdate =
      currentMutationIds.length !== allMutationIds.length ||
      currentTraitIds.length !== allTraitIds.length;

    if (!needsUpdate) {
      console.log(`⏭️  Skipping "${brainrotName}" - already has all traits and mutations enabled`);
      skippedCount++;
      continue;
    }

    console.log(`🔄 Updating "${brainrotName}"...`);
    console.log(`   Mutations: ${currentMutationIds.length} → ${allMutationIds.length}`);
    console.log(`   Traits: ${currentTraitIds.length} → ${allTraitIds.length}`);

    const existingMutationOverrides = brainrot.mutationsConfig?.overridesById || {};
    const existingTraitOverrides = brainrot.traitsConfig?.overridesById || {};

    await doc.ref.update({
      mutationsConfig: {
        enabledMutationIds: allMutationIds,
        overridesById: existingMutationOverrides,
      },
      traitsConfig: {
        enabledTraitIds: allTraitIds,
        overridesById: existingTraitOverrides,
      },
      updatedAt: new Date(),
    });

    console.log(`✅ Updated "${brainrotName}"\n`);
    updatedCount++;
  }

  console.log("\n" + "=".repeat(60));
  console.log("📊 Summary:");
  console.log(`   Total brainrots: ${brainrotsSnapshot.docs.length}`);
  console.log(`   Updated: ${updatedCount}`);
  console.log(`   Skipped (already up-to-date): ${skippedCount}`);
  console.log("=".repeat(60));
  console.log("\n✨ All done!");
}

enableAllTraitsAndMutations()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Error:", error);
    process.exit(1);
  });
