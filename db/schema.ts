import {
  mysqlTable,
  mysqlEnum,
  serial,
  varchar,
  text,
  timestamp,
  double,
  int,
  boolean,
  bigint,
} from "drizzle-orm/mysql-core";

const timestamps = {
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
} as const;

const sourceColumns = {
  sourceQuestion: text("sourceQuestion"),
  sourceAnswer: text("sourceAnswer"),
  extractionStatus: varchar("extractionStatus", { length: 32 }).default("extracted").notNull(),
  needsReview: boolean("needsReview").default(false).notNull(),
} as const;

export const users = mysqlTable("users", {
  id: serial("id").primaryKey(),
  unionId: varchar("unionId", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 255 }),
  email: varchar("email", { length: 320 }),
  avatar: text("avatar"),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  ...timestamps,
  lastSignInAt: timestamp("lastSignInAt").defaultNow().notNull(),
});

export const communities = mysqlTable("communities", {
  id: serial("id").primaryKey(),
  optionLabel: varchar("optionLabel", { length: 160 }).notNull(),
  region: varchar("region", { length: 64 }).notNull(),
  name: varchar("name", { length: 128 }).notNull(),
  lon: double("lon"),
  lat: double("lat"),
  summary: text("summary"),
  advice: text("advice").notNull(),
  weightedScore: double("weightedScore").notNull(),
  isAggregate: boolean("isAggregate").notNull().default(false),
  sourceDate: varchar("sourceDate", { length: 20 }).notNull().default("2026-12-07"),
  ...timestamps,
});

export const communityScores = mysqlTable("communityScores", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  dimension: varchar("dimension", { length: 32 }).notNull(),
  score: double("score").notNull(),
  weight: double("weight"),
  sort: int("sort").notNull(),
  ...timestamps,
});

export const communityStaticFacts = mysqlTable("communityStaticFacts", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  builtYear: int("builtYear"),
  totalUnits: int("totalUnits"),
  totalBuildings: int("totalBuildings"),
  plotRatio: double("plotRatio"),
  greenRatio: double("greenRatio"),
  landNature: varchar("landNature", { length: 32 }),
  houseUsage: varchar("houseUsage", { length: 64 }),
  pureCommercial: boolean("pureCommercial"),
  resettlementRelated: boolean("resettlementRelated"),
  structureType: varchar("structureType", { length: 32 }),
  pedestrianVehicleSeparated: boolean("pedestrianVehicleSeparated"),
  ...sourceColumns,
  ...timestamps,
});

export const communityPhases = mysqlTable("communityPhases", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  phaseNumber: int("phaseNumber"),
  completedYear: int("completedYear"),
  note: text("note"),
  ...sourceColumns,
  ...timestamps,
});

export const communityBuildings = mysqlTable("communityBuildings", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  buildingNo: varchar("buildingNo", { length: 32 }),
  phaseNumber: int("phaseNumber"),
  ownershipType: varchar("ownershipType", { length: 64 }),
  hasElevator: boolean("hasElevator"),
  totalFloors: int("totalFloors"),
  structureType: varchar("structureType", { length: 32 }),
  isRoadFacing: boolean("isRoadFacing"),
  isCentral: boolean("isCentral"),
  isQualityBuilding: boolean("isQualityBuilding"),
  sunlightRisk: boolean("sunlightRisk"),
  note: text("note"),
  ...sourceColumns,
  ...timestamps,
});

export const propertyServices = mysqlTable("propertyServices", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  propertyCompany: varchar("propertyCompany", { length: 128 }),
  propertyFeeYuanPerSqmMonth: double("propertyFeeYuanPerSqmMonth"),
  managementModel: varchar("managementModel", { length: 128 }),
  changedAt: varchar("changedAt", { length: 20 }),
  parkingTotal: int("parkingTotal"),
  parkingRatio: double("parkingRatio"),
  parkingMonthlyRentYuan: int("parkingMonthlyRentYuan"),
  parkingTension: varchar("parkingTension", { length: 32 }),
  complaintSummary: text("complaintSummary"),
  note: text("note"),
  ...sourceColumns,
  ...timestamps,
});

export const legalFinancing = mysqlTable("legalFinancing", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  landNature: varchar("landNature", { length: 32 }),
  houseUsage: varchar("houseUsage", { length: 64 }),
  ownershipType: varchar("ownershipType", { length: 64 }),
  structureType: varchar("structureType", { length: 32 }),
  pureCommercial: boolean("pureCommercial"),
  resettlementRelated: boolean("resettlementRelated"),
  saleRestrictionPassed: boolean("saleRestrictionPassed"),
  bankLoanNote: text("bankLoanNote"),
  agencyFeeMinPercent: double("agencyFeeMinPercent"),
  agencyFeeMaxPercent: double("agencyFeeMaxPercent"),
  taxSummary: text("taxSummary"),
  fullFiveOnlyCount: int("fullFiveOnlyCount"),
  fullFiveNotOnlyCount: int("fullFiveNotOnlyCount"),
  fullTwoOnlyCount: int("fullTwoOnlyCount"),
  fullTwoNotOnlyCount: int("fullTwoNotOnlyCount"),
  underTwoCount: int("underTwoCount"),
  note: text("note"),
  ...sourceColumns,
  ...timestamps,
});

export const marketMetrics = mysqlTable("marketMetrics", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  asOfDate: varchar("asOfDate", { length: 20 }),
  month: int("month"),
  listingCount: int("listingCount"),
  dealCount: int("dealCount"),
  recent3MonthDealCount: int("recent3MonthDealCount"),
  recent6MonthDealCount: int("recent6MonthDealCount"),
  listingAvgUnitPriceYuan: int("listingAvgUnitPriceYuan"),
  dealAvgUnitPriceYuan: int("dealAvgUnitPriceYuan"),
  listingDealSpreadYuan: int("listingDealSpreadYuan"),
  avgDiscountRate: double("avgDiscountRate"),
  listingsUnder90Days: int("listingsUnder90Days"),
  listingsOver90Days: int("listingsOver90Days"),
  newListings30d: int("newListings30d"),
  showings30d: int("showings30d"),
  source: varchar("source", { length: 255 }),
  note: text("note"),
  ...sourceColumns,
  ...timestamps,
});

export const listings = mysqlTable("listings", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  sourceListingKey: varchar("sourceListingKey", { length: 191 }),
  source: varchar("source", { length: 255 }),
  buildingNo: varchar("buildingNo", { length: 32 }),
  areaSqm: double("areaSqm"),
  roomCount: int("roomCount"),
  hallCount: int("hallCount"),
  currentListingPriceWan: double("currentListingPriceWan"),
  unitPriceYuan: int("unitPriceYuan"),
  floorLevel: varchar("floorLevel", { length: 16 }),
  totalFloors: int("totalFloors"),
  hasElevator: boolean("hasElevator"),
  decoration: varchar("decoration", { length: 32 }),
  listedDate: varchar("listedDate", { length: 20 }),
  listingDays: int("listingDays"),
  views30d: int("views30d"),
  taxStatus: varchar("taxStatus", { length: 64 }),
  isOnlyHome: boolean("isOnlyHome"),
  negotiableWan: double("negotiableWan"),
  isRoadFacing: boolean("isRoadFacing"),
  isCentral: boolean("isCentral"),
  note: text("note"),
  ...sourceColumns,
  ...timestamps,
});

export const listingPriceChanges = mysqlTable("listingPriceChanges", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  listingId: bigint("listingId", { mode: "number", unsigned: true }).references(() => listings.id, { onDelete: "set null" }),
  buildingNo: varchar("buildingNo", { length: 32 }),
  areaSqm: double("areaSqm"),
  changedDate: varchar("changedDate", { length: 20 }),
  oldPriceWan: double("oldPriceWan"),
  newPriceWan: double("newPriceWan"),
  cumulativeDropWan: double("cumulativeDropWan"),
  note: text("note"),
  ...sourceColumns,
  ...timestamps,
});

export const communityTransactions = mysqlTable("communityTransactions", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  sourceTransactionKey: varchar("sourceTransactionKey", { length: 191 }),
  source: varchar("source", { length: 255 }),
  dealDate: varchar("dealDate", { length: 20 }),
  areaSqm: double("areaSqm"),
  roomCount: int("roomCount"),
  hallCount: int("hallCount"),
  floorLevel: varchar("floorLevel", { length: 16 }),
  totalFloors: int("totalFloors"),
  hasElevator: boolean("hasElevator"),
  decoration: varchar("decoration", { length: 32 }),
  initialListingPriceWan: double("initialListingPriceWan"),
  dealPriceWan: double("dealPriceWan"),
  listingUnitPriceYuan: int("listingUnitPriceYuan"),
  dealUnitPriceYuan: int("dealUnitPriceYuan"),
  listingCycleDays: int("listingCycleDays"),
  listingDurationMonths: double("listingDurationMonths"),
  discountWan: double("discountWan"),
  discountRate: double("discountRate"),
  note: text("note"),
  ...sourceColumns,
  ...timestamps,
});

export const rentals = mysqlTable("rentals", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  areaSqm: double("areaSqm"),
  layout: varchar("layout", { length: 128 }),
  rentType: varchar("rentType", { length: 32 }),
  monthlyRentYuan: double("monthlyRentYuan"),
  source: varchar("source", { length: 255 }),
  note: text("note"),
  ...sourceColumns,
  ...timestamps,
});

export const schools = mysqlTable("schools", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  schoolLevel: varchar("schoolLevel", { length: 32 }).notNull(),
  schoolName: varchar("schoolName", { length: 128 }).notNull(),
  isPublic: boolean("isPublic"),
  address: varchar("address", { length: 255 }),
  distanceMeters: int("distanceMeters"),
  walkingMinutes: int("walkingMinutes"),
  sourceYear: varchar("sourceYear", { length: 20 }),
  certainty: varchar("certainty", { length: 32 }),
  note: text("note"),
  ...sourceColumns,
  ...timestamps,
});

export const facilities = mysqlTable("facilities", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 128 }).notNull(),
  category: varchar("category", { length: 32 }).notNull(),
  tier: varchar("tier", { length: 32 }),
  distanceMeters: int("distanceMeters"),
  walkingMinutes: int("walkingMinutes"),
  driveMinutes: int("driveMinutes"),
  openingDate: varchar("openingDate", { length: 20 }),
  address: varchar("address", { length: 255 }),
  note: text("note"),
  ...sourceColumns,
  ...timestamps,
});

export const transportStations = mysqlTable("transportStations", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  stationName: varchar("stationName", { length: 128 }).notNull(),
  lineName: varchar("lineName", { length: 64 }),
  stationType: varchar("stationType", { length: 32 }),
  distanceMeters: int("distanceMeters"),
  walkingMinutes: int("walkingMinutes"),
  note: text("note"),
  ...sourceColumns,
  ...timestamps,
});

export const commutes = mysqlTable("commutes", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  originName: varchar("originName", { length: 128 }),
  originType: varchar("originType", { length: 32 }),
  destinationName: varchar("destinationName", { length: 128 }),
  destinationType: varchar("destinationType", { length: 32 }),
  departureTime: varchar("departureTime", { length: 32 }),
  mode: varchar("mode", { length: 32 }),
  durationMinutes: int("durationMinutes"),
  distanceKm: double("distanceKm"),
  route: text("route"),
  isPeak: boolean("isPeak"),
  note: text("note"),
  ...sourceColumns,
  ...timestamps,
});

export const supplyForecasts = mysqlTable("supplyForecasts", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  projectName: varchar("projectName", { length: 128 }),
  supplyType: varchar("supplyType", { length: 64 }),
  expectedDate: varchar("expectedDate", { length: 20 }),
  units: int("units"),
  distanceMeters: int("distanceMeters"),
  source: varchar("source", { length: 255 }),
  expectedSupplyText: text("expectedSupplyText"),
  note: text("note"),
  ...sourceColumns,
  ...timestamps,
});

export const competitors = mysqlTable("competitors", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  competitorName: varchar("competitorName", { length: 128 }),
  avgUnitPriceYuan: int("avgUnitPriceYuan"),
  dealAvgUnitPriceYuan: int("dealAvgUnitPriceYuan"),
  asOfDate: varchar("asOfDate", { length: 20 }),
  distanceMeters: int("distanceMeters"),
  competitorText: text("competitorText"),
  note: text("note"),
  ...sourceColumns,
  ...timestamps,
});

export const riskFlags = mysqlTable("riskFlags", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  riskType: varchar("riskType", { length: 64 }).notNull(),
  hasRisk: boolean("hasRisk"),
  severity: varchar("severity", { length: 32 }),
  buildingNo: varchar("buildingNo", { length: 32 }),
  evidence: text("evidence"),
  source: varchar("source", { length: 255 }),
  note: text("note"),
  ...sourceColumns,
  ...timestamps,
});

export const ownerReviews = mysqlTable("ownerReviews", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  sentiment: varchar("sentiment", { length: 32 }),
  tags: varchar("tags", { length: 255 }),
  reviewText: text("reviewText").notNull(),
  source: varchar("source", { length: 255 }),
  note: text("note"),
  ...sourceColumns,
  ...timestamps,
});

export const aiConclusions = mysqlTable("aiConclusions", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  model: varchar("model", { length: 128 }),
  generatedAt: varchar("generatedAt", { length: 20 }),
  note: text("note"),
  ...sourceColumns,
  ...timestamps,
});

export const questionnaires = mysqlTable("questionnaires", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 128 }).notNull(),
  ...timestamps,
});

export const questionnaireAnswers = mysqlTable("questionnaireAnswers", {
  id: serial("id").primaryKey(),
  questionnaireId: bigint("questionnaireId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => questionnaires.id, { onDelete: "cascade" }),
  sort: int("sort").notNull(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  ...timestamps,
});

export const unresolvedFacts = mysqlTable("unresolvedFacts", {
  id: serial("id").primaryKey(),
  communityId: bigint("communityId", { mode: "number", unsigned: true })
    .notNull()
    .references(() => communities.id, { onDelete: "cascade" }),
  topic: varchar("topic", { length: 255 }).notNull(),
  rawAnswer: text("rawAnswer").notNull(),
  nextAction: varchar("nextAction", { length: 255 }),
  ...sourceColumns,
  ...timestamps,
});

export const anchors = mysqlTable("anchors", {
  id: serial("id").primaryKey(),
  key: varchar("key", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 128 }).notNull(),
  lon: double("lon").notNull(),
  lat: double("lat").notNull(),
  ...timestamps,
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type Community = typeof communities.$inferSelect;
export type InsertCommunity = typeof communities.$inferInsert;
export type CommunityScore = typeof communityScores.$inferSelect;
export type CommunityStaticFact = typeof communityStaticFacts.$inferSelect;
export type CommunityPhase = typeof communityPhases.$inferSelect;
export type CommunityBuilding = typeof communityBuildings.$inferSelect;
export type PropertyService = typeof propertyServices.$inferSelect;
export type LegalFinancing = typeof legalFinancing.$inferSelect;
export type MarketMetric = typeof marketMetrics.$inferSelect;
export type Listing = typeof listings.$inferSelect;
export type ListingPriceChange = typeof listingPriceChanges.$inferSelect;
export type CommunityTransaction = typeof communityTransactions.$inferSelect;
export type Rental = typeof rentals.$inferSelect;
export type School = typeof schools.$inferSelect;
export type Facility = typeof facilities.$inferSelect;
export type TransportStation = typeof transportStations.$inferSelect;
export type Commute = typeof commutes.$inferSelect;
export type SupplyForecast = typeof supplyForecasts.$inferSelect;
export type Competitor = typeof competitors.$inferSelect;
export type RiskFlag = typeof riskFlags.$inferSelect;
export type OwnerReview = typeof ownerReviews.$inferSelect;
export type AiConclusion = typeof aiConclusions.$inferSelect;
export type Questionnaire = typeof questionnaires.$inferSelect;
export type QuestionnaireAnswer = typeof questionnaireAnswers.$inferSelect;
export type UnresolvedFact = typeof unresolvedFacts.$inferSelect;
export type Anchor = typeof anchors.$inferSelect;
