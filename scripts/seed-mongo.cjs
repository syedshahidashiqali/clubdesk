const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

async function main() {
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGO_URI is required");
  await mongoose.connect(uri, { dbName: process.env.MONGODB_DB || undefined });

  const Club = mongoose.model(
    "ClubSeed",
    new mongoose.Schema(
      { slug: { type: String, unique: true }, name: String },
      { timestamps: true },
    ),
    "clubdeskclubs",
  );
  const User = mongoose.model(
    "UserSeed",
    new mongoose.Schema(
      { email: { type: String, unique: true }, passwordHash: String, name: String },
      { timestamps: true },
    ),
    "clubdeskusers",
  );
  const Membership = mongoose.model(
    "MembershipSeed",
    new mongoose.Schema(
      {
        userId: mongoose.Schema.Types.ObjectId,
        clubId: mongoose.Schema.Types.ObjectId,
        role: String,
      },
      { timestamps: true },
    ),
    "clubdeskmemberships",
  );

  await Club.updateOne(
    { slug: "zwaluwen" },
    { $set: { slug: "zwaluwen", name: "VV De Zwaluwen" } },
    { upsert: true },
  );
  await Club.updateOne(
    { slug: "rietveld" },
    { $set: { slug: "rietveld", name: "HC Rietveld" } },
    { upsert: true },
  );

  const accounts = [
    { email: "syedshahid1215@gmail.com", password: "12345678", clubSlug: "zwaluwen" },
    { email: "shahidashiqali1@gmail.com", password: "123456778", clubSlug: "rietveld" },
  ];

  for (const account of accounts) {
    let user = await User.findOne({ email: account.email });
    if (!user) {
      user = await User.create({
        email: account.email,
        passwordHash: await bcrypt.hash(account.password, 12),
        name: "Club administrator",
      });
    } else if (!await bcrypt.compare(account.password, user.passwordHash)) {
      user.passwordHash = await bcrypt.hash(account.password, 12);
      await user.save();
    }

    const club = await Club.findOne({ slug: account.clubSlug });
    await Membership.updateOne(
      { userId: user._id, clubId: club._id },
      { $set: { role: "admin" } },
      { upsert: true },
    );
    console.log(`${account.clubSlug}=seeded`);
  }

  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
