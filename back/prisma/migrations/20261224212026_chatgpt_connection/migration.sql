-- CreateEnum
CREATE TYPE "LlmCredentialType" AS ENUM ('api_key', 'chatgpt_plan');

-- AlterEnum
ALTER TYPE "LlmProvider" ADD VALUE 'openai';

-- AlterTable
ALTER TABLE "llm_settings" ADD COLUMN     "credential_type" "LlmCredentialType" NOT NULL DEFAULT 'api_key',
ALTER COLUMN "credential" DROP NOT NULL;

-- CreateTable
CREATE TABLE "chatgpt_connections" (
    "account_id" UUID NOT NULL,
    "host_id" UUID NOT NULL,
    "client_id" TEXT,
    "subject_hash" TEXT,
    "session" BYTEA,
    "models" JSONB NOT NULL DEFAULT '[]',
    "check_problem" TEXT,
    "last_model" TEXT,
    "login_id" UUID,
    "revision" UUID NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "chatgpt_connections_pkey" PRIMARY KEY ("account_id")
);

-- AddForeignKey
ALTER TABLE "chatgpt_connections" ADD CONSTRAINT "chatgpt_connections_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
