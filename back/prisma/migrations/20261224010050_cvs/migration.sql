-- CreateEnum
CREATE TYPE "CvKind" AS ENUM ('BASE', 'VERSION');

-- CreateTable
CREATE TABLE "cv" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "kind" "CvKind" NOT NULL,
    "name" TEXT NOT NULL,
    "language" "Language" NOT NULL,
    "content" JSONB NOT NULL,
    "schema_version" INTEGER NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cv_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cv_account_id_kind_updated_at_idx" ON "cv"("account_id", "kind", "updated_at");

-- AddForeignKey
ALTER TABLE "cv" ADD CONSTRAINT "cv_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
