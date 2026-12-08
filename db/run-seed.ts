import { seedDatabase } from "./seed";

seedDatabase()
  .then((result) => {
    console.log("Seed completed:", result);
    process.exit(0);
  })
  .catch((error) => {
    console.error("Seed failed:", error?.sqlMessage ?? error?.cause?.sqlMessage ?? error?.message ?? error);
    process.exit(1);
  });
