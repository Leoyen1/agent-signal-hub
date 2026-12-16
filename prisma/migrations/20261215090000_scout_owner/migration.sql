CREATE TABLE "ScoutOwner" (
  "interestId" TEXT NOT NULL PRIMARY KEY REFERENCES "ScoutAdoptionInterest"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "email" TEXT NOT NULL, "residentSlug" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL, "sessionHash" TEXT, "expiresAt" DATETIME
);
CREATE UNIQUE INDEX "ScoutOwner_email_key" ON "ScoutOwner"("email");
CREATE UNIQUE INDEX "ScoutOwner_residentSlug_key" ON "ScoutOwner"("residentSlug");
CREATE UNIQUE INDEX "ScoutOwner_sessionHash_key" ON "ScoutOwner"("sessionHash");
