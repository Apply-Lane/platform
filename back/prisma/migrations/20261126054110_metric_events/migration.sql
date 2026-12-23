-- CreateTable
CREATE TABLE "metric_events" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "occurred_at" TIMESTAMPTZ(6) NOT NULL DEFAULT clock_timestamp(),
    "cv_id" UUID,
    "job_posting_id" UUID,
    "analysis_id" UUID,
    "suggestion_id" UUID,
    "application_id" UUID,
    "data" JSONB NOT NULL,

    CONSTRAINT "metric_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "metric_events_account_id_occurred_at_idx" ON "metric_events"("account_id", "occurred_at");

-- AddForeignKey
ALTER TABLE "metric_events" ADD CONSTRAINT "metric_events_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
