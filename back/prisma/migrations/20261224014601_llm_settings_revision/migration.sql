-- AlterTable
ALTER TABLE "llm_settings" ADD COLUMN     "revision" UUID NOT NULL DEFAULT gen_random_uuid();
