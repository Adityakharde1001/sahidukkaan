import "dotenv/config";
import { PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("🔌 Connecting to database...");

  const user = await prisma.user.create({
    data: {
      fullName: "Database Test User",
      email: "database-test@sahidukkaan.local",
      passwordHash: "TEST_HASH",
    },
  });

  console.log("✅ User created:", user.id);

  const foundUser = await prisma.user.findUnique({
    where: {
      id: user.id,
    },
  });

  console.log("✅ User retrieved:", foundUser?.fullName);

  await prisma.user.delete({
    where: {
      id: user.id,
    },
  });

  console.log("✅ Test user deleted.");
  console.log("🎉 DATABASE READ/WRITE TEST PASSED!");
}

main()
  .catch((error) => {
    console.error("❌ DATABASE TEST FAILED");
    console.error(error);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });