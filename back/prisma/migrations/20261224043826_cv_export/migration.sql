-- CreateTable
CREATE TABLE "cv_export" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "cv_id" UUID NOT NULL,
    "revision" INTEGER NOT NULL,
    "template_version" INTEGER NOT NULL,
    "content" JSONB NOT NULL,
    "schema_version" INTEGER NOT NULL,
    "content_sha256" TEXT NOT NULL,
    "pdf" BYTEA NOT NULL,
    "pdf_sha256" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cv_export_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cv_export_account_id_idx" ON "cv_export"("account_id");

-- CreateIndex
CREATE UNIQUE INDEX "cv_export_cv_id_revision_template_version_key" ON "cv_export"("cv_id", "revision", "template_version");

-- AddForeignKey
ALTER TABLE "cv_export" ADD CONSTRAINT "cv_export_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cv_export" ADD CONSTRAINT "cv_export_cv_id_fkey" FOREIGN KEY ("cv_id") REFERENCES "cv"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
