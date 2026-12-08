import { asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { communityInputSchema, type CommunitySummaryDto } from "../contracts/types";
import {
  aiConclusions,
  anchors,
  commutes,
  communities,
  communityScores,
  communityTransactions,
  facilities,
  listings,
  marketMetrics,
  ownerReviews,
  questionnaireAnswers,
  questionnaires,
  rentals,
  riskFlags,
  schools,
  transportStations,
} from "../db/schema";
import { getDb } from "./queries/connection";
import { adminQuery, createRouter, publicQuery } from "./middleware";

const db = getDb();

const DIMENSIONS = ["房龄", "通勤", "成本", "流动性", "医院", "商业", "物业性质", "学校"] as const;

async function listCommunitySummaries(): Promise<CommunitySummaryDto[]> {
  const [communityRows, scoreRows] = await Promise.all([
    db
      .select({ community: communities, questionnaire: questionnaires })
      .from(communities)
      .leftJoin(questionnaires, eq(questionnaires.communityId, communities.id))
      .orderBy(desc(communities.weightedScore), asc(communities.name)),
    db.select().from(communityScores).orderBy(asc(communityScores.sort)),
  ]);

  const scoresByCommunity = new Map<number, Record<string, number>>();
  for (const row of scoreRows) {
    const current = scoresByCommunity.get(row.communityId) ?? {};
    current[row.dimension] = row.score;
    scoresByCommunity.set(row.communityId, current);
  }

  return communityRows.map(({ community, questionnaire }): CommunitySummaryDto => {
    const scoreRecord = scoresByCommunity.get(community.id) ?? {};
    return {
      id: community.id,
      optionLabel: community.optionLabel,
      region: community.region,
      name: community.name,
      lon: community.lon,
      lat: community.lat,
      summary: community.summary,
      advice: community.advice,
      scores: Object.fromEntries(DIMENSIONS.map((dimension) => [dimension, scoreRecord[dimension] ?? 0])) as CommunitySummaryDto["scores"],
      weightedScore: community.weightedScore,
      isAggregate: community.isAggregate,
      questionnaireTitle: questionnaire?.title ?? null,
      hasQuestionnaire: Boolean(questionnaire),
      sourceDate: community.sourceDate,
      updatedAt: community.updatedAt,
    };
  });
}

export const mapRouter = createRouter({
  data: publicQuery.query(async () => ({
    communities: await listCommunitySummaries(),
    anchors: await db.select().from(anchors),
  })),

  detail: publicQuery.input(z.object({ id: z.number() })).query(async ({ input }) => {
    const community = await db.select().from(communities).where(eq(communities.id, input.id)).then((rows) => rows[0] ?? null);
    if (!community) return null;

    const [
      scoreRows,
      questionnaireRows,
      answerRows,
      marketMetricRows,
      listingRows,
      transactionRows,
      rentalRows,
      schoolRows,
      facilityRows,
      stationRows,
      commuteRows,
      riskFlagRows,
      ownerReviewRows,
      aiConclusionRows,
    ] = await Promise.all([
      db.select().from(communityScores).where(eq(communityScores.communityId, input.id)).orderBy(asc(communityScores.sort)),
      db.select().from(questionnaires).where(eq(questionnaires.communityId, input.id)).then((rows) => rows[0] ?? null),
      db.select().from(questionnaireAnswers).innerJoin(questionnaires, eq(questionnaireAnswers.questionnaireId, questionnaires.id)).where(eq(questionnaires.communityId, input.id)).orderBy(asc(questionnaireAnswers.sort)),
      db.select().from(marketMetrics).where(eq(marketMetrics.communityId, input.id)),
      db.select().from(listings).where(eq(listings.communityId, input.id)),
      db.select().from(communityTransactions).where(eq(communityTransactions.communityId, input.id)),
      db.select().from(rentals).where(eq(rentals.communityId, input.id)),
      db.select().from(schools).where(eq(schools.communityId, input.id)),
      db.select().from(facilities).where(eq(facilities.communityId, input.id)),
      db.select().from(transportStations).where(eq(transportStations.communityId, input.id)),
      db.select().from(commutes).where(eq(commutes.communityId, input.id)),
      db.select().from(riskFlags).where(eq(riskFlags.communityId, input.id)),
      db.select().from(ownerReviews).where(eq(ownerReviews.communityId, input.id)),
      db.select().from(aiConclusions).where(eq(aiConclusions.communityId, input.id)),
    ]);

    const scoreRecord = Object.fromEntries(scoreRows.map((row) => [row.dimension, row.score]));

    return {
      ...community,
      scores: Object.fromEntries(DIMENSIONS.map((dimension) => [dimension, scoreRecord[dimension] ?? 0])),
      questionnaireTitle: questionnaireRows?.title ?? null,
      questionnaire: answerRows.map((row) => ({ question: row.questionnaireAnswers.question, answer: row.questionnaireAnswers.answer })),
      marketMetrics: marketMetricRows,
      listings: listingRows,
      transactions: transactionRows,
      rentals: rentalRows,
      schools: schoolRows,
      facilities: facilityRows,
      transportStations: stationRows,
      commutes: commuteRows,
      riskFlags: riskFlagRows,
      ownerReviews: ownerReviewRows,
      aiConclusions: aiConclusionRows,
    };
  }),

  snapshot: publicQuery.query(async () => {
    const communities = await listCommunitySummaries();
    const anchorRows = await db.select().from(anchors);
    return {
      generatedAt: new Date().toISOString(),
      sourceDate: communities[0]?.sourceDate ?? "2026-12-07",
      communityCount: communities.length,
      communities,
      anchors: anchorRows,
    };
  }),

  upsert: adminQuery.input(communityInputSchema).mutation(async ({ input }) => {
    const values = {
      optionLabel: input.optionLabel,
      region: input.region,
      name: input.name,
      lon: input.lon,
      lat: input.lat,
      summary: input.summary,
      advice: input.advice,
      weightedScore: input.weightedScore,
      isAggregate: input.isAggregate,
      sourceDate: input.sourceDate,
    };

    if (input.id) {
      await db.update(communities).set(values).where(eq(communities.id, input.id));
      return { id: input.id };
    }

    const inserted = await db.insert(communities).values(values);
    return { id: Number(inserted[0].insertId) };
  }),

  updateCoordinates: adminQuery
    .input(z.object({ id: z.number(), lon: z.number(), lat: z.number() }))
    .mutation(async ({ input }) => {
      await db.update(communities).set({ lon: input.lon, lat: input.lat }).where(eq(communities.id, input.id));
      return { ok: true };
    }),

  remove: adminQuery.input(z.object({ id: z.number() })).mutation(async ({ input }) => {
    await db.delete(communities).where(eq(communities.id, input.id));
    return { ok: true };
  }),
});
