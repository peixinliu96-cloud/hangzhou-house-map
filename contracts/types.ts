import { z } from "zod";

export const scoreSchema = z.object({
  房龄: z.number(),
  通勤: z.number(),
  成本: z.number(),
  流动性: z.number(),
  医院: z.number(),
  商业: z.number(),
  物业性质: z.number(),
  学校: z.number(),
});

export const questionnaireItemSchema = z.object({
  question: z.string(),
  answer: z.string(),
});

export const marketMetricSchema = z.object({
  id: z.number(),
  asOfDate: z.string().nullable(),
  month: z.number().nullable(),
  listingCount: z.number().nullable(),
  dealCount: z.number().nullable(),
  recent3MonthDealCount: z.number().nullable(),
  recent6MonthDealCount: z.number().nullable(),
  listingAvgUnitPriceYuan: z.number().nullable(),
  dealAvgUnitPriceYuan: z.number().nullable(),
  listingDealSpreadYuan: z.number().nullable(),
  avgDiscountRate: z.number().nullable(),
  listingsUnder90Days: z.number().nullable(),
  listingsOver90Days: z.number().nullable(),
  newListings30d: z.number().nullable(),
  showings30d: z.number().nullable(),
  source: z.string().nullable(),
  note: z.string().nullable(),
});

export const listingSchema = z.object({
  id: z.number(),
  sourceListingKey: z.string().nullable(),
  source: z.string().nullable(),
  buildingNo: z.string().nullable(),
  areaSqm: z.number().nullable(),
  roomCount: z.number().nullable(),
  hallCount: z.number().nullable(),
  currentListingPriceWan: z.number().nullable(),
  unitPriceYuan: z.number().nullable(),
  floorLevel: z.string().nullable(),
  totalFloors: z.number().nullable(),
  hasElevator: z.boolean().nullable(),
  decoration: z.string().nullable(),
  listedDate: z.string().nullable(),
  listingDays: z.number().nullable(),
  views30d: z.number().nullable(),
  taxStatus: z.string().nullable(),
  isOnlyHome: z.boolean().nullable(),
  negotiableWan: z.number().nullable(),
  isRoadFacing: z.boolean().nullable(),
  isCentral: z.boolean().nullable(),
  note: z.string().nullable(),
});

export const communityTransactionSchema = z.object({
  id: z.number(),
  sourceTransactionKey: z.string().nullable(),
  source: z.string().nullable(),
  dealDate: z.string().nullable(),
  areaSqm: z.number().nullable(),
  roomCount: z.number().nullable(),
  hallCount: z.number().nullable(),
  floorLevel: z.string().nullable(),
  totalFloors: z.number().nullable(),
  hasElevator: z.boolean().nullable(),
  decoration: z.string().nullable(),
  initialListingPriceWan: z.number().nullable(),
  dealPriceWan: z.number().nullable(),
  listingUnitPriceYuan: z.number().nullable(),
  dealUnitPriceYuan: z.number().nullable(),
  listingCycleDays: z.number().nullable(),
  listingDurationMonths: z.number().nullable(),
  discountWan: z.number().nullable(),
  discountRate: z.number().nullable(),
  note: z.string().nullable(),
});

export const anchorSchema = z.object({
  id: z.number(),
  key: z.string(),
  name: z.string(),
  lon: z.number(),
  lat: z.number(),
});

export const communitySummarySchema = z.object({
  id: z.number(),
  optionLabel: z.string(),
  region: z.string(),
  name: z.string(),
  lon: z.number().nullable(),
  lat: z.number().nullable(),
  summary: z.string().nullable(),
  advice: z.string(),
  scores: scoreSchema,
  weightedScore: z.number(),
  isAggregate: z.boolean(),
  questionnaireTitle: z.string().nullable(),
  hasQuestionnaire: z.boolean(),
  sourceDate: z.string(),
  updatedAt: z.date().nullable(),
});

export const communityInputSchema = z.object({
  id: z.number().optional(),
  optionLabel: z.string().min(1),
  region: z.string().min(1),
  name: z.string().min(1),
  lon: z.number().nullable(),
  lat: z.number().nullable(),
  summary: z.string().nullable(),
  advice: z.string().min(1),
  weightedScore: z.number(),
  isAggregate: z.boolean(),
  sourceDate: z.string(),
});

export const mapDataSchema = z.object({
  communities: z.array(communitySummarySchema),
  anchors: z.array(anchorSchema),
});

export type Score = z.infer<typeof scoreSchema>;
export type CommunitySummaryDto = z.infer<typeof communitySummarySchema>;
export type AnchorDto = z.infer<typeof anchorSchema>;
export type CommunityInput = z.infer<typeof communityInputSchema>;
export type MapDataDto = z.infer<typeof mapDataSchema>;
export type MarketMetricDto = z.infer<typeof marketMetricSchema>;
export type ListingDto = z.infer<typeof listingSchema>;
export type CommunityTransactionDto = z.infer<typeof communityTransactionSchema>;

export type * from "../db/schema";
export * from "./errors";
