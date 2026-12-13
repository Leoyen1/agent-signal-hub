CREATE TABLE "ScoutAdoptionReceipt" (
  "number" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "interestId" TEXT UNIQUE,
  FOREIGN KEY ("interestId") REFERENCES "ScoutAdoptionInterest"("id") ON DELETE SET NULL
);
INSERT INTO "ScoutAdoptionReceipt" ("interestId")
SELECT "id" FROM "ScoutAdoptionInterest" ORDER BY "createdAt", "id";
