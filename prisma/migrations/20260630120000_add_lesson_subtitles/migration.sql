-- CreateEnum
CREATE TYPE "VideoProvider" AS ENUM ('PANDA', 'CURSEDUCA', 'UNKNOWN');

-- AlterTable
ALTER TABLE "lessons" ADD COLUMN "video_provider" "VideoProvider",
ADD COLUMN "video_external_id" TEXT;

-- CreateTable
CREATE TABLE "lesson_subtitles" (
    "id" SERIAL NOT NULL,
    "lesson_id" INTEGER NOT NULL,
    "language" TEXT NOT NULL,
    "format" TEXT NOT NULL DEFAULT 'vtt',
    "content" TEXT NOT NULL,
    "label" TEXT,
    "source" "VideoProvider" NOT NULL,
    "synced_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lesson_subtitles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lessons_video_provider_idx" ON "lessons"("video_provider");

-- CreateIndex
CREATE INDEX "lesson_subtitles_lesson_id_idx" ON "lesson_subtitles"("lesson_id");

-- CreateIndex
CREATE UNIQUE INDEX "lesson_subtitles_lesson_id_language_key" ON "lesson_subtitles"("lesson_id", "language");

-- AddForeignKey
ALTER TABLE "lesson_subtitles" ADD CONSTRAINT "lesson_subtitles_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;
