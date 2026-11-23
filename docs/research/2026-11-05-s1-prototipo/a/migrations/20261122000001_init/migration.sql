-- CreateEnum
CREATE TYPE "CvKind" AS ENUM ('BASE', 'VERSION');

-- CreateTable
CREATE TABLE "Cv" (
    "id" UUID NOT NULL,
    "kind" "CvKind" NOT NULL,
    "baseCvId" UUID,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "schemaVersion" INTEGER NOT NULL,
    "content" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Cv_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubmittedCv" (
    "id" UUID NOT NULL,
    "sourceCvId" UUID NOT NULL,
    "schemaVersion" INTEGER NOT NULL,
    "content" JSONB NOT NULL,
    "contentSha256" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SubmittedCv_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "Cv" ADD CONSTRAINT "Cv_baseCvId_fkey" FOREIGN KEY ("baseCvId") REFERENCES "Cv"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubmittedCv" ADD CONSTRAINT "SubmittedCv_sourceCvId_fkey" FOREIGN KEY ("sourceCvId") REFERENCES "Cv"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE FUNCTION "reject_submitted_cv_change"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'SubmittedCv % is immutable', OLD."id";
END;
$$;

CREATE TRIGGER "SubmittedCv_immutable" BEFORE UPDATE OR DELETE ON "SubmittedCv"
  FOR EACH ROW EXECUTE FUNCTION "reject_submitted_cv_change"();
