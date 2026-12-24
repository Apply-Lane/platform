-- CreateEnum
CREATE TYPE "LlmProvider" AS ENUM ('anthropic');

-- CreateTable
CREATE TABLE "llm_settings" (
    "account_id" UUID NOT NULL,
    "provider" "LlmProvider" NOT NULL,
    "model" TEXT NOT NULL,
    "model_name" TEXT NOT NULL,
    "credential" BYTEA NOT NULL,
    "checked_at" TIMESTAMP(3) NOT NULL,
    "check_problem" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "llm_settings_pkey" PRIMARY KEY ("account_id")
);

-- AddForeignKey
ALTER TABLE "llm_settings" ADD CONSTRAINT "llm_settings_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
