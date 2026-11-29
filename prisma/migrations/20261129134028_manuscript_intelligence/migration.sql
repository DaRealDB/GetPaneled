-- AlterTable
ALTER TABLE "public"."Manuscript" ADD COLUMN     "charCount" INTEGER,
ADD COLUMN     "lowText" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pageCount" INTEGER,
ADD COLUMN     "stage" TEXT;

-- CreateTable
CREATE TABLE "public"."DocumentChunk" (
    "id" TEXT NOT NULL,
    "manuscriptId" TEXT NOT NULL,
    "ord" INTEGER NOT NULL,
    "page" INTEGER,
    "heading" TEXT,
    "text" TEXT NOT NULL,

    CONSTRAINT "DocumentChunk_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ResearchProfile" (
    "id" TEXT NOT NULL,
    "manuscriptId" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "userEdited" BOOLEAN NOT NULL DEFAULT false,
    "confirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ResearchProfile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DocumentChunk_manuscriptId_ord_key" ON "public"."DocumentChunk"("manuscriptId", "ord");

-- CreateIndex
CREATE UNIQUE INDEX "ResearchProfile_manuscriptId_key" ON "public"."ResearchProfile"("manuscriptId");

-- AddForeignKey
ALTER TABLE "public"."DocumentChunk" ADD CONSTRAINT "DocumentChunk_manuscriptId_fkey" FOREIGN KEY ("manuscriptId") REFERENCES "public"."Manuscript"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ResearchProfile" ADD CONSTRAINT "ResearchProfile_manuscriptId_fkey" FOREIGN KEY ("manuscriptId") REFERENCES "public"."Manuscript"("id") ON DELETE CASCADE ON UPDATE CASCADE;
