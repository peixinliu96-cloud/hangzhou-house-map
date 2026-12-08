ALTER TABLE `communityScores`
  ADD CONSTRAINT `communityScores_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `communityStaticFacts`
  ADD CONSTRAINT `communityStaticFacts_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `communityPhases`
  ADD CONSTRAINT `communityPhases_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `communityBuildings`
  ADD CONSTRAINT `communityBuildings_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `propertyServices`
  ADD CONSTRAINT `propertyServices_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `legalFinancing`
  ADD CONSTRAINT `legalFinancing_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `marketMetrics`
  ADD CONSTRAINT `marketMetrics_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `listings`
  ADD CONSTRAINT `listings_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `listingPriceChanges`
  ADD CONSTRAINT `listingPriceChanges_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT,
  ADD CONSTRAINT `listingPriceChanges_listingId_fkey` FOREIGN KEY (`listingId`) REFERENCES `listings`(`id`) ON DELETE SET NULL ON UPDATE RESTRICT;

ALTER TABLE `communityTransactions`
  ADD CONSTRAINT `communityTransactions_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `rentals`
  ADD CONSTRAINT `rentals_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `schools`
  ADD CONSTRAINT `schools_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `facilities`
  ADD CONSTRAINT `facilities_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `transportStations`
  ADD CONSTRAINT `transportStations_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `commutes`
  ADD CONSTRAINT `commutes_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `supplyForecasts`
  ADD CONSTRAINT `supplyForecasts_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `competitors`
  ADD CONSTRAINT `competitors_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `riskFlags`
  ADD CONSTRAINT `riskFlags_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `ownerReviews`
  ADD CONSTRAINT `ownerReviews_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `aiConclusions`
  ADD CONSTRAINT `aiConclusions_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `questionnaires`
  ADD CONSTRAINT `questionnaires_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `questionnaireAnswers`
  ADD CONSTRAINT `questionnaireAnswers_questionnaireId_fkey` FOREIGN KEY (`questionnaireId`) REFERENCES `questionnaires`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE `unresolvedFacts`
  ADD CONSTRAINT `unresolvedFacts_communityId_fkey` FOREIGN KEY (`communityId`) REFERENCES `communities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;
