import { getDb } from "../api/queries/connection";
import {
  aiConclusions,
  anchors,
  commutes,
  communities,
  communityBuildings,
  communityPhases,
  communityScores,
  communityStaticFacts,
  communityTransactions,
  competitors,
  facilities,
  legalFinancing,
  listings,
  listingPriceChanges,
  marketMetrics,
  ownerReviews,
  propertyServices,
  questionnaireAnswers,
  questionnaires,
  rentals,
  riskFlags,
  schools,
  supplyForecasts,
  transportStations,
  unresolvedFacts,
} from "./schema";
import sourceData from "./source-data.json";
import normalizedData from "./normalized-data.json";
import { ANCHOR_SEED } from "./house-seed";

const db = getDb();

const QUESTIONNAIRE_NAME_ALIAS: Record<string, string> = {
  阳光名城: "江东阳光名城",
  滨望之宸: "德信滨望之宸",
  临澜之城: "滨江交投临澜之城",
  补贴三盘: "钱塘补贴三盘",
  回澜南园: "回澜南苑",
};

const SCORE_DIMENSIONS = ["房龄", "通勤", "成本", "流动性", "医院", "商业", "物业性质", "学校"] as const;

type QuestionnaireRow = { question: string; answer: string };
type NormalizedRow = Record<string, unknown> & { communityName: string };

const questionnaireSource = sourceData.questionnaires as Record<string, QuestionnaireRow[]>;

async function clearHouseTables() {
  await db.delete(questionnaireAnswers);
  await db.delete(questionnaires);
  await db.delete(unresolvedFacts);
  await db.delete(aiConclusions);
  await db.delete(ownerReviews);
  await db.delete(riskFlags);
  await db.delete(competitors);
  await db.delete(supplyForecasts);
  await db.delete(commutes);
  await db.delete(transportStations);
  await db.delete(facilities);
  await db.delete(schools);
  await db.delete(rentals);
  await db.delete(communityTransactions);
  await db.delete(listingPriceChanges);
  await db.delete(listings);
  await db.delete(marketMetrics);
  await db.delete(legalFinancing);
  await db.delete(propertyServices);
  await db.delete(communityBuildings);
  await db.delete(communityPhases);
  await db.delete(communityStaticFacts);
  await db.delete(communityScores);
  await db.delete(communities);
}

function canonicalCommunityName(name: string, communityIdByName: Map<string, number>) {
  if (communityIdByName.has(name)) return name;
  for (const [scoreName, questionnaireName] of Object.entries(QUESTIONNAIRE_NAME_ALIAS)) {
    if (questionnaireName === name) return scoreName;
  }
  return name;
}

async function insertNormalizedRows(
  table: Parameters<typeof db.insert>[0],
  rows: NormalizedRow[],
  communityIdByName: Map<string, number>,
) {
  const prepared = rows
    .map((row) => {
      const { communityName, ...rest } = row;
      const canonicalName = canonicalCommunityName(communityName, communityIdByName);
      const communityId = communityIdByName.get(canonicalName);
      if (!communityId) return null;
      return { ...rest, communityId };
    })
    .filter((row) => row !== null) as { communityId: number; [key: string]: unknown }[];

  if (prepared.length > 0) {
    await db.insert(table).values(prepared as never);
  }
}

export async function seedDatabase() {
  for (const anchor of ANCHOR_SEED) {
    await db.insert(anchors).values(anchor).onDuplicateKeyUpdate({
      set: { name: anchor.name, lon: anchor.lon, lat: anchor.lat },
    });
  }

  await clearHouseTables();
  const communityIdByName = new Map<string, number>();

  for (const item of sourceData.scores) {
    const insertedCommunity = await db.insert(communities).values({
      optionLabel: item.option,
      region: item.region,
      name: item.name,
      lon: null,
      lat: null,
      summary: item.advice,
      advice: item.advice,
      weightedScore: item.weightedScore ?? 0,
      isAggregate: item.name === "补贴三盘",
      sourceDate: sourceData.sourceDate,
    });
    const communityId = Number(insertedCommunity[0].insertId);
    communityIdByName.set(item.name, communityId);

    await db.insert(communityScores).values(
      SCORE_DIMENSIONS.map((dimension, index) => ({
        communityId,
        dimension,
        score: item.scores[dimension] ?? 0,
        sort: index + 1,
      })),
    );

    const questionnaireTitle = QUESTIONNAIRE_NAME_ALIAS[item.name] ?? item.name;
    const qa = questionnaireSource[questionnaireTitle];
    if (qa?.length) {
      const insertedQuestionnaire = await db.insert(questionnaires).values({
        communityId,
        title: questionnaireTitle,
      });
      const questionnaireId = Number(insertedQuestionnaire[0].insertId);
      await db.insert(questionnaireAnswers).values(
        qa.map((row, index) => ({
          questionnaireId,
          sort: index + 1,
          question: row.question,
          answer: row.answer,
        })),
      );
    }
  }

  await insertNormalizedRows(communityStaticFacts, normalizedData.communityStaticFacts as NormalizedRow[], communityIdByName);
  await insertNormalizedRows(communityPhases, normalizedData.communityPhases as NormalizedRow[], communityIdByName);
  await insertNormalizedRows(communityBuildings, normalizedData.communityBuildings as NormalizedRow[], communityIdByName);
  await insertNormalizedRows(propertyServices, normalizedData.propertyServices as NormalizedRow[], communityIdByName);
  await insertNormalizedRows(legalFinancing, normalizedData.legalFinancing as NormalizedRow[], communityIdByName);
  await insertNormalizedRows(marketMetrics, normalizedData.marketMetrics as NormalizedRow[], communityIdByName);
  await insertNormalizedRows(listings, normalizedData.listings as NormalizedRow[], communityIdByName);
  await insertNormalizedRows(listingPriceChanges, normalizedData.listingPriceChanges as NormalizedRow[], communityIdByName);
  await insertNormalizedRows(communityTransactions, normalizedData.transactions as NormalizedRow[], communityIdByName);
  await insertNormalizedRows(rentals, normalizedData.rentals as NormalizedRow[], communityIdByName);
  await insertNormalizedRows(schools, normalizedData.schools as NormalizedRow[], communityIdByName);
  await insertNormalizedRows(facilities, normalizedData.facilities as NormalizedRow[], communityIdByName);
  await insertNormalizedRows(transportStations, normalizedData.transportStations as NormalizedRow[], communityIdByName);
  await insertNormalizedRows(commutes, normalizedData.commutes as NormalizedRow[], communityIdByName);
  await insertNormalizedRows(supplyForecasts, normalizedData.supplyForecasts as NormalizedRow[], communityIdByName);
  await insertNormalizedRows(competitors, normalizedData.competitors as NormalizedRow[], communityIdByName);
  await insertNormalizedRows(riskFlags, normalizedData.riskFlags as NormalizedRow[], communityIdByName);
  await insertNormalizedRows(ownerReviews, normalizedData.ownerReviews as NormalizedRow[], communityIdByName);
  await insertNormalizedRows(aiConclusions, normalizedData.aiConclusions as NormalizedRow[], communityIdByName);

  const unresolvedRows = (normalizedData.unresolvedFacts as NormalizedRow[]).map((row) => {
    const { sourceAnswer, ...rest } = row;
    return { ...rest, rawAnswer: sourceAnswer };
  });
  await insertNormalizedRows(unresolvedFacts, unresolvedRows, communityIdByName);

  return {
    communities: sourceData.scores.length,
    questionnaires: Object.keys(questionnaireSource).length,
    normalizedScoreRows: sourceData.scores.length * SCORE_DIMENSIONS.length,
    normalizedFactRows: Object.values(normalizedData).reduce((sum, rows) => sum + rows.length, 0),
  };
}
