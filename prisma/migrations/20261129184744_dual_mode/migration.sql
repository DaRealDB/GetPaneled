-- AlterTable
ALTER TABLE "public"."DefenseSession" ADD COLUMN     "aiModel" TEXT,
ADD COLUMN     "aiProvider" TEXT,
ADD COLUMN     "bankVersion" TEXT,
ADD COLUMN     "mode" TEXT NOT NULL DEFAULT 'ai',
ADD COLUMN     "researchType" TEXT;

-- AlterTable
ALTER TABLE "public"."DefenseTurn" ADD COLUMN     "outcome" TEXT,
ADD COLUMN     "questionId" TEXT,
ADD COLUMN     "reason" TEXT,
ADD COLUMN     "review" JSONB,
ADD COLUMN     "selfCheck" JSONB;

-- AlterTable
ALTER TABLE "public"."Presentation" ADD COLUMN     "mode" TEXT NOT NULL DEFAULT 'ai';

-- AlterTable
ALTER TABLE "public"."ReadinessReport" ADD COLUMN     "mode" TEXT NOT NULL DEFAULT 'ai';

-- AlterTable
ALTER TABLE "public"."User" ADD COLUMN     "mode" TEXT;

-- CreateTable
CREATE TABLE "public"."AIUsageEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "task" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "error" TEXT,
    "latencyMs" INTEGER NOT NULL,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AIUsageEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AIUsageEvent_userId_createdAt_idx" ON "public"."AIUsageEvent"("userId", "createdAt");
