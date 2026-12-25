-- CreateEnum
CREATE TYPE "WebhookOutcome" AS ENUM ('APPLIED', 'IGNORED', 'FAILED');

-- AlterTable
ALTER TABLE "access_grants" ADD COLUMN "source_version" INTEGER;

-- AlterTable
ALTER TABLE "product_external_refs" ADD COLUMN "access_days" INTEGER;

-- CreateTable
CREATE TABLE "webhook_events" (
    "id" SERIAL NOT NULL,
    "source" "AccessSource" NOT NULL,
    "type" TEXT,
    "external_id" TEXT,
    "outcome" "WebhookOutcome" NOT NULL,
    "detail" TEXT,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "webhook_events_source_external_id_idx" ON "webhook_events"("source", "external_id");

-- CreateIndex
CREATE INDEX "webhook_events_outcome_received_at_idx" ON "webhook_events"("outcome", "received_at");
