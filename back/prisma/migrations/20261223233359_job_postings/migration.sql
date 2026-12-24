-- CreateEnum
CREATE TYPE "Language" AS ENUM ('es', 'en');

-- CreateTable
CREATE TABLE "job_postings" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "company" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "language" "Language" NOT NULL,
    "published_on" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_postings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "job_postings_account_id_created_at_idx" ON "job_postings"("account_id", "created_at");

-- AddForeignKey
ALTER TABLE "job_postings" ADD CONSTRAINT "job_postings_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
