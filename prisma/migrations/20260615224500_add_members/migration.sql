-- CreateTable
CREATE TABLE "members" (
    "id" SERIAL NOT NULL,
    "curseduca_id" INTEGER,
    "uuid" TEXT,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at_curseduca" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "members_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "members_curseduca_id_key" ON "members"("curseduca_id");

-- CreateIndex
CREATE UNIQUE INDEX "members_uuid_key" ON "members"("uuid");

-- CreateIndex
CREATE UNIQUE INDEX "members_email_key" ON "members"("email");

-- CreateIndex
CREATE INDEX "members_email_idx" ON "members"("email");
