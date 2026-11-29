-- CreateEnum
CREATE TYPE "public"."SessionStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED');

-- CreateTable
CREATE TABLE "public"."DefenseSession" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "manuscriptId" TEXT NOT NULL,
    "difficulty" INTEGER NOT NULL,
    "strictness" INTEGER NOT NULL,
    "panelistIds" TEXT[],
    "questionCount" INTEGER NOT NULL,
    "feedbackMode" TEXT NOT NULL,
    "allowHints" BOOLEAN NOT NULL DEFAULT true,
    "timeLimitSec" INTEGER,
    "confidence" INTEGER,
    "rubricVersion" TEXT NOT NULL,
    "status" "public"."SessionStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "endedEarly" BOOLEAN NOT NULL DEFAULT false,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "DefenseSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."DefenseTurn" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "ord" INTEGER NOT NULL,
    "panelistId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "basis" TEXT NOT NULL,
    "sources" INTEGER[],
    "assists" JSONB NOT NULL DEFAULT '[]',
    "answer" TEXT,
    "answeredAt" TIMESTAMP(3),
    "evaluation" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DefenseTurn_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DefenseSession_projectId_idx" ON "public"."DefenseSession"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "DefenseTurn_sessionId_ord_key" ON "public"."DefenseTurn"("sessionId", "ord");

-- AddForeignKey
ALTER TABLE "public"."DefenseSession" ADD CONSTRAINT "DefenseSession_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "public"."ResearchProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."DefenseSession" ADD CONSTRAINT "DefenseSession_manuscriptId_fkey" FOREIGN KEY ("manuscriptId") REFERENCES "public"."Manuscript"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."DefenseTurn" ADD CONSTRAINT "DefenseTurn_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "public"."DefenseSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
