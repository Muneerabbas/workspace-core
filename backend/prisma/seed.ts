import { PrismaClient, RoleName } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Idempotent role seed. Memberships reference roles by FK, so the five roles
 * must exist before any organization can be created. Safe to run repeatedly.
 */
const ROLES: Array<{ name: RoleName; description: string }> = [
  { name: RoleName.OWNER, description: "Full control of the organization; unique per org." },
  { name: RoleName.ADMIN, description: "Manages members and organization settings." },
  { name: RoleName.REVIEWER, description: "Reviews and approves work; cannot manage members." },
  { name: RoleName.DEVELOPER, description: "Contributes work; read access to members." },
  { name: RoleName.VIEWER, description: "Read-only access." },
];

async function main() {
  for (const role of ROLES) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: { description: role.description },
      create: role,
    });
  }
  console.log(`✅ Seeded ${ROLES.length} roles`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
