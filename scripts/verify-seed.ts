import "dotenv/config";
import mysql from "mysql2/promise";

const expectedCounts: Record<string, number> = {
  communities: 37,
  communityScores: 296,
  questionnaires: 35,
  communityStaticFacts: 24,
  communityPhases: 0,
  communityBuildings: 10,
  propertyServices: 43,
  legalFinancing: 62,
  marketMetrics: 75,
  listings: 73,
  listingPriceChanges: 31,
  communityTransactions: 61,
  rentals: 20,
  schools: 1,
  facilities: 21,
  transportStations: 23,
  commutes: 27,
  supplyForecasts: 9,
  competitors: 11,
  riskFlags: 116,
  ownerReviews: 0,
  aiConclusions: 5,
  unresolvedFacts: 118,
};

const connection = await mysql.createConnection({ uri: process.env.DATABASE_URL });

const counts: Record<string, number> = {};
for (const table of Object.keys(expectedCounts)) {
  const [rows] = await connection.query(`SELECT COUNT(*) AS count FROM \`${table}\``);
  counts[table] = Number((rows as { count: number }[])[0].count);
}

const [questionnaireAnswerRows] = await connection.query(
  "SELECT COUNT(*) AS count FROM questionnaireAnswers",
);
const questionnaireAnswers = Number((questionnaireAnswerRows as { count: number }[])[0].count);

const [sampleRows] = await connection.query(
  `SELECT
     c.id,
     c.name,
     (SELECT COUNT(*) FROM communityScores s WHERE s.communityId = c.id) AS scoreCount,
     (SELECT COUNT(*) FROM questionnaires q WHERE q.communityId = c.id) AS questionnaireCount,
     (SELECT COUNT(*) FROM listings l WHERE l.communityId = c.id) AS listingCount,
     (SELECT COUNT(*) FROM communityTransactions t WHERE t.communityId = c.id) AS transactionCount,
     (SELECT COUNT(*) FROM riskFlags r WHERE r.communityId = c.id) AS riskCount
   FROM communities c
   WHERE c.name IN ('悦风荷锦庭', '万科江湾城', '阳光名城')
   ORDER BY c.name`,
);

const mismatches = Object.entries(expectedCounts).filter(([table, expected]) => counts[table] !== expected);

console.log(
  JSON.stringify(
    {
      ok: mismatches.length === 0,
      counts,
      questionnaireAnswers,
      sample: sampleRows,
      mismatches,
    },
    null,
    2,
  ),
);

await connection.end();

if (mismatches.length > 0) {
  process.exit(1);
}
