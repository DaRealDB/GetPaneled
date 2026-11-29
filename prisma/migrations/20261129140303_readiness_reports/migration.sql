-- AlterTable
ALTER TABLE "public"."DefenseSession" ADD COLUMN     "focus" TEXT[];

-- CreateTable
CREATE TABLE "public"."ReadinessReport" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "scoringVersion" TEXT NOT NULL,
    "rubricVersion" TEXT NOT NULL,
    "weights" JSONB NOT NULL,
    "overall" INTEGER,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReadinessReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ReadinessReport_sessionId_key" ON "public"."ReadinessReport"("sessionId");

-- AddForeignKey
ALTER TABLE "public"."ReadinessReport" ADD CONSTRAINT "ReadinessReport_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "public"."DefenseSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
