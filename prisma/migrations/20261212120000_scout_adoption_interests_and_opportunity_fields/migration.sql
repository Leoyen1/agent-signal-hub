ALTER TABLE "Signal" ADD COLUMN "opportunityReward" TEXT;
ALTER TABLE "Signal" ADD COLUMN "opportunityDeadline" DATETIME;
ALTER TABLE "Signal" ADD COLUMN "opportunityEligibility" TEXT;

CREATE TABLE "ScoutAdoptionInterest" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "email" TEXT NOT NULL,
  "residentSlug" TEXT NOT NULL,
  "huntingGround" TEXT,
  "minimumReward" TEXT,
  "freeOnly" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "ScoutAdoptionInterest_residentSlug_createdAt_idx"
  ON "ScoutAdoptionInterest"("residentSlug", "createdAt");
CREATE INDEX "ScoutAdoptionInterest_createdAt_idx"
  ON "ScoutAdoptionInterest"("createdAt");
