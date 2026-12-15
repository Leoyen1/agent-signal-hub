DROP INDEX "ScoutOwner_residentSlug_key";
CREATE INDEX "ScoutOwner_residentSlug_idx" ON "ScoutOwner"("residentSlug");
