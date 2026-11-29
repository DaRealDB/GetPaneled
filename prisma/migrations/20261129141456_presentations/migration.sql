-- CreateTable
CREATE TABLE "public"."Presentation" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "manuscriptId" TEXT NOT NULL,
    "slidesName" TEXT,
    "slidesKey" TEXT,
    "slides" JSONB NOT NULL DEFAULT '[]',
    "audioKey" TEXT,
    "audioMime" TEXT,
    "audioConsentAt" TIMESTAMP(3),
    "transcript" TEXT,
    "transcriptSource" TEXT,
    "durationSec" INTEGER,
    "targetMinutes" INTEGER NOT NULL,
    "status" "public"."ProcessingStatus" NOT NULL DEFAULT 'PENDING',
    "stage" TEXT,
    "errorMessage" TEXT,
    "analysis" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Presentation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Presentation_slidesKey_key" ON "public"."Presentation"("slidesKey");

-- CreateIndex
CREATE UNIQUE INDEX "Presentation_audioKey_key" ON "public"."Presentation"("audioKey");

-- CreateIndex
CREATE INDEX "Presentation_projectId_idx" ON "public"."Presentation"("projectId");

-- AddForeignKey
ALTER TABLE "public"."Presentation" ADD CONSTRAINT "Presentation_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "public"."ResearchProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
