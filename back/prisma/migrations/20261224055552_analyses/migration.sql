-- CreateTable
CREATE TABLE "analyses" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "job_posting_id" UUID NOT NULL,
    "cv_id" UUID NOT NULL,
    "cv_revision" INTEGER NOT NULL,
    "analyzed_on" DATE NOT NULL,
    "result" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analyses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "analyses_account_id_job_posting_id_created_at_idx" ON "analyses"("account_id", "job_posting_id", "created_at");

-- CreateIndex
CREATE INDEX "analyses_job_posting_id_idx" ON "analyses"("job_posting_id");

-- CreateIndex
CREATE INDEX "analyses_cv_id_idx" ON "analyses"("cv_id");

-- AddForeignKey
ALTER TABLE "analyses" ADD CONSTRAINT "analyses_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analyses" ADD CONSTRAINT "analyses_job_posting_id_fkey" FOREIGN KEY ("job_posting_id") REFERENCES "job_postings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analyses" ADD CONSTRAINT "analyses_cv_id_fkey" FOREIGN KEY ("cv_id") REFERENCES "cv"("id") ON DELETE CASCADE ON UPDATE CASCADE;
