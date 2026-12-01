const mongoose = require("mongoose");

async function main() {
  await mongoose.connect(process.env.MONGO_URI, { dbName: process.env.MONGODB_DB || undefined });
  const db = mongoose.connection.db;
  const user = await db.collection("clubdeskusers").findOne({ email: "syedshahid1215@gmail.com" });
  const club = await db.collection("clubdeskclubs").findOne({ slug: "zwaluwen" });
  const membership = user && club
    ? await db.collection("clubdeskmemberships").findOne({ userId: user._id, clubId: club._id })
    : null;
  console.log(JSON.stringify({
    user: Boolean(user),
    userId: user ? String(user._id) : null,
    club: Boolean(club),
    clubId: club ? String(club._id) : null,
    membership: membership ? membership.role : null,
  }));
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
