import "server-only";

import bcrypt from "bcryptjs";
import { connectMongo } from "@/lib/server/mongodb";
import { ClubdeskClub, ClubdeskMembership, ClubdeskUser } from "@/lib/server/models";

export async function ensureClubTestAccounts() {
  await connectMongo();
  const clubs: { slug: "zwaluwen" | "rietveld"; name: string }[] = [
    { slug: "zwaluwen", name: "VV De Zwaluwen" },
    { slug: "rietveld", name: "HC Rietveld" },
  ];
  const accountNames = [
    { email: "syedshahid1215@gmail.com", password: "12345678", clubSlug: "zwaluwen" },
    { email: "shahidashiqali1@gmail.com", password: "123456778", clubSlug: "rietveld" },
  ];
  await Promise.all(clubs.map((club) => {
    const slug: "zwaluwen" | "rietveld" = club.slug;
    return ClubdeskClub.updateOne({ slug }, { $set: club }, { upsert: true });
  }));
  for (const account of accountNames) {
    const passwordHash = await bcrypt.hash(account.password, 12);
    let user = await ClubdeskUser.findOne({ email: account.email.toLowerCase() });
    if (!user) {
      user = await ClubdeskUser.create({ email: account.email, passwordHash, name: "Club administrator" });
    } else if (!await bcrypt.compare(account.password, user.passwordHash)) {
      user.passwordHash = passwordHash;
      await user.save();
    }
    const club = await ClubdeskClub.findOne({ slug: account.clubSlug as "zwaluwen" | "rietveld" }).lean();
    if (club) {
      await ClubdeskMembership.updateOne(
        { userId: user._id, clubId: club._id },
        { $set: { role: "admin" } },
        { upsert: true },
      );
    }
  }
}
