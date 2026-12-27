-- AlterTable
ALTER TABLE "lessons" ADD COLUMN "content" TEXT,
ADD COLUMN "is_published" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "lesson_materials" (
    "id" SERIAL NOT NULL,
    "lesson_id" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "order" INTEGER NOT NULL,

    CONSTRAINT "lesson_materials_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "lesson_materials_lesson_id_order_key" ON "lesson_materials"("lesson_id", "order");

-- AddForeignKey
ALTER TABLE "lesson_materials" ADD CONSTRAINT "lesson_materials_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;
